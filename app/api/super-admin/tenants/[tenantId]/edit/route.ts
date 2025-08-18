// app/api/super-admin/tenants/[tenantId]/edit/route.ts - Database-based Tenant Edit API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// GET /api/super-admin/tenants/[tenantId]/edit - Get single tenant for editing
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Tenant Edit API GET Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Await params before accessing properties (Next.js 15 requirement)
    const { tenantId } = await params
    console.log("Looking for tenant with ID:", tenantId)

    // Get tenant data with all related information
    const tenantResult = await executeQuery(`
      SELECT 
        t.id, 
        t.company_id as "companyId", 
        t.company_name as "companyName",
        t.subscription_status as "subscriptionStatus", 
        t.plan, 
        t.admins, 
        t.recruiters, 
        t.candidates, 
        t.settings, 
        t.billing, 
        t.usage,
        t.company_details as "companyDetails", 
        t.created_at as "createdAt",
        t.last_active as "lastActive", 
        t.updated_at as "updatedAt"
      FROM tenants t
      WHERE t.id = $1
    `, [tenantId])

    if (tenantResult.rows.length === 0) {
      console.log("Tenant not found")
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]
    console.log("Found tenant:", tenant.companyName)

    // Get admin user details
    let adminUser = null
    if (tenant.admins && tenant.admins.length > 0) {
      const adminResult = await executeQuery(`
        SELECT id, email, name
        FROM users 
        WHERE id = $1 AND role = 'admin'
      `, [tenant.admins[0]])
      
      if (adminResult.rows.length > 0) {
        adminUser = adminResult.rows[0]
      }
    }

    // If admin not found by ID, try to find by tenant_id
    if (!adminUser) {
      const adminResult = await executeQuery(`
        SELECT id, email, name
        FROM users 
        WHERE tenant_id = $1 AND role = 'admin'
        LIMIT 1
      `, [tenantId])
      
      if (adminResult.rows.length > 0) {
        adminUser = adminResult.rows[0]
      }
    }

    console.log("Found admin user:", adminUser)

    // Get recruiter users for this tenant
    const recruitersResult = await executeQuery(`
      SELECT email
      FROM users 
      WHERE tenant_id = $1 AND role = 'recruiter'
    `, [tenantId])

    const recruiterEmails = recruitersResult.rows.map(r => r.email)

    // Get candidate users for this tenant
    const candidatesResult = await executeQuery(`
      SELECT email
      FROM users 
      WHERE tenant_id = $1 AND role = 'candidate'
    `, [tenantId])

    const candidateEmails = candidatesResult.rows.map(c => c.email)

    // Prepare data for the form
    const tenantForEdit = {
      id: tenant.id,
      companyId: tenant.companyId,
      companyName: tenant.companyName || "",
      subscriptionStatus: tenant.subscriptionStatus,
      plan: tenant.plan || "free",
      createdAt: tenant.createdAt,
      lastActive: tenant.lastActive,
      updatedAt: tenant.updatedAt,
      
      // Admin details
      adminName: adminUser?.name || "",
      adminEmail: adminUser?.email || "",
      
      // Company details
      industry: tenant.companyDetails?.industry || "",
      location: tenant.companyDetails?.location || "",
      website: tenant.companyDetails?.website || "",
      description: tenant.companyDetails?.description || "",
      
      // Users
      recruiters: recruiterEmails,
      candidates: candidateEmails,
      
      // Settings
      settings: {
        maxUsers: tenant.settings?.maxUsers || 10,
        maxJobs: tenant.settings?.maxJobs || 5,
        featuresEnabled: tenant.settings?.featuresEnabled || ["basic-matching"],
        customBranding: tenant.settings?.customBranding || false,
      },
      
      // Billing
      billing: {
        monthlyPrice: tenant.billing?.monthlyPrice || 0,
        paymentStatus: tenant.billing?.paymentStatus || "free",
        nextBillingDate: tenant.billing?.nextBillingDate || null,
        trialEndsAt: tenant.billing?.trialEndsAt || null,
      },
      
      // Usage
      usage: {
        activeUsers: tenant.usage?.activeUsers || 0,
        jobsPosted: tenant.usage?.jobsPosted || 0,
        testsAssigned: tenant.usage?.testsAssigned || 0,
        storageUsed: tenant.usage?.storageUsed || "0MB",
      }
    }

    console.log("Returning tenant data for editing")
    return NextResponse.json(tenantForEdit)
    
  } catch (error) {
    console.error('=== Tenant Edit API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    if (dbError.message.includes('timeout')) {
      return NextResponse.json({ 
        error: "Database connection timeout. Please try again in a moment.",
        code: "TIMEOUT"
      }, { status: 503 })
    }
    
    return NextResponse.json({ 
      error: "Failed to fetch tenant data. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// Updated DELETE function with selective deletion options
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Selective Tenant Delete Started ===')
    
    const user = await getCurrentUser()
    if (!user || user.role !== "super_admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { tenantId } = await params
    console.log('Selective deletion for tenant:', tenantId)
    
    // Parse deletion options from request body
    const body = await request.json()
    const options = body.options || {}
    
    console.log('Deletion options:', options)
    
    // Get tenant info
    const tenantResult = await executeQuery(
      'SELECT id, company_id, company_name FROM tenants WHERE id = $1', 
      [tenantId]
    )
    
    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]
    const companyId = tenant.company_id
    
    await executeQuery('BEGIN')

    try {
      const deletionSummary = {
        candidates: 0,
        users: 0,
        jobs: 0,
        applications: 0,
        auditLogs: 0,
        notifications: 0,
        tenant: false,
        company: false
      }

      // 1. Delete candidates (if selected)
      if (options.candidates) {
        console.log('Deleting candidates...')
        const candidatesResult = await executeQuery(
          'DELETE FROM candidates WHERE tenant_id = $1 RETURNING id',
          [tenantId]
        )
        deletionSummary.candidates = candidatesResult.rowCount || 0
        console.log(`Deleted ${deletionSummary.candidates} candidates`)
      }

      // 2. Delete audit logs (if selected)
      if (options.auditLogs) {
        console.log('Deleting audit logs...')
        const auditResult = await executeQuery(
          'DELETE FROM audit_logs WHERE tenant_id = $1',
          [tenantId]
        )
        deletionSummary.auditLogs = auditResult.rowCount || 0
        console.log(`Deleted ${deletionSummary.auditLogs} audit logs`)
      }

      // 3. Delete applications (if selected)
      if (options.applications) {
        console.log('Deleting applications...')
        try {
          const appsResult = await executeQuery('DELETE FROM applications WHERE tenant_id = $1', [tenantId])
          deletionSummary.applications = appsResult.rowCount || 0
          console.log(`Deleted ${deletionSummary.applications} applications`)
        } catch (e) { 
          console.log('No applications table or no applications to delete')
        }
      }

      // 4. Delete jobs (if selected)
      if (options.jobs) {
        console.log('Deleting jobs...')
        try {
          const jobsResult = await executeQuery('DELETE FROM jobs WHERE tenant_id = $1', [tenantId])
          deletionSummary.jobs = jobsResult.rowCount || 0
          console.log(`Deleted ${deletionSummary.jobs} jobs`)
        } catch (e) { 
          console.log('No jobs table or no jobs to delete')
        }
      }

      // 5. Delete notifications (if selected)
      if (options.notifications) {
        console.log('Deleting notifications...')
        try {
          const notifResult = await executeQuery('DELETE FROM notifications WHERE tenant_id = $1', [tenantId])
          deletionSummary.notifications = notifResult.rowCount || 0
          console.log(`Deleted ${deletionSummary.notifications} notifications`)
        } catch (e) { 
          console.log('No notifications table or no notifications to delete')
        }
      }

      // 6. Delete users (if selected)
      if (options.users) {
        console.log('Deleting users...')
        const usersResult = await executeQuery(
          'DELETE FROM users WHERE tenant_id = $1',
          [tenantId]
        )
        deletionSummary.users = usersResult.rowCount || 0
        console.log(`Deleted ${deletionSummary.users} users`)
      }

      // 7. Delete tenant (if selected and safe to do so)
      if (options.tenant) {
        console.log('Deleting tenant...')
        
        // Check for remaining foreign key references
        const remainingCandidates = await executeQuery(
          'SELECT COUNT(*) as count FROM candidates WHERE tenant_id = $1',
          [tenantId]
        )
        
        if (!options.candidates && parseInt(remainingCandidates.rows[0].count) > 0) {
          throw new Error("Cannot delete tenant: there are still candidates associated with it. Please delete candidates first.")
        }
        
        await executeQuery('DELETE FROM tenants WHERE id = $1', [tenantId])
        deletionSummary.tenant = true
        console.log('Tenant deleted successfully')
      }

      // 8. Delete company (if selected)
      if (options.company && companyId) {
        console.log('Deleting company...')
        try {
          await executeQuery('DELETE FROM companies WHERE id = $1', [companyId])
          deletionSummary.company = true
          console.log('Company deleted successfully')
        } catch (e) {
          console.log('Could not delete company:', e.message)
          // Don't fail the operation if company deletion fails
        }
      }

      await executeQuery('COMMIT')
      
      // Create a summary message
      const deletedItems = []
      if (deletionSummary.candidates > 0) deletedItems.push(`${deletionSummary.candidates} candidates`)
      if (deletionSummary.users > 0) deletedItems.push(`${deletionSummary.users} users`)
      if (deletionSummary.jobs > 0) deletedItems.push(`${deletionSummary.jobs} jobs`)
      if (deletionSummary.applications > 0) deletedItems.push(`${deletionSummary.applications} applications`)
      if (deletionSummary.auditLogs > 0) deletedItems.push(`${deletionSummary.auditLogs} audit logs`)
      if (deletionSummary.notifications > 0) deletedItems.push(`${deletionSummary.notifications} notifications`)
      if (deletionSummary.tenant) deletedItems.push('tenant record')
      if (deletionSummary.company) deletedItems.push('company record')
      
      const summaryMessage = deletedItems.length > 0 
        ? `Deleted: ${deletedItems.join(', ')}`
        : 'No data was deleted'
      
      return NextResponse.json({
        success: true,
        message: `Selective deletion completed for "${tenant.company_name}"`,
        summary: summaryMessage,
        deleted: deletionSummary
      })
      
    } catch (innerError) {
      await executeQuery('ROLLBACK')
      console.error('Selective delete failed:', innerError)
      throw innerError
    }
    
  } catch (error) {
    console.error('Selective delete error:', error)
    return NextResponse.json({ 
      error: "Failed to delete selected data",
      details: error.message 
    }, { status: 500 })
  }
}

// PUT /api/super-admin/tenants/[tenantId]/edit - Update tenant
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Tenant Edit API PUT Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    if (!user || user.role !== "super_admin") {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Await params before accessing properties
    const { tenantId } = await params
    const data = await request.json()
    
    console.log('Updating tenant:', tenantId, 'with data:', data)
    
    const { 
      companyName, 
      adminName, 
      adminEmail, 
      plan, 
      industry, 
      location, 
      website, 
      description, 
      customBranding,
      recruiters,
      candidates,
      featuresEnabled,
      maxUsers,
      maxJobs,
      subscriptionStatus,
      paymentStatus,
      monthlyPrice,
      nextBillingDate,
      trialEndsAt
    } = data

    // Validate required fields
    if (!companyName || !adminName || !adminEmail || !plan) {
      return NextResponse.json({ 
        error: "Missing required fields: companyName, adminName, adminEmail, and plan are required" 
      }, { status: 400 })
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(adminEmail)) {
      return NextResponse.json({ 
        error: "Invalid admin email format" 
      }, { status: 400 })
    }

    const currentTimestamp = new Date().toISOString()

    // Check if tenant exists
    const tenantResult = await executeQuery(
      'SELECT id, company_id, admins FROM tenants WHERE id = $1', 
      [tenantId]
    )
    
    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Tenant not found" 
      }, { status: 404 })
    }

    const currentTenant = tenantResult.rows[0]
    const companyId = currentTenant.company_id

    // Start transaction
    await executeQuery('BEGIN')

    try {
      // 1. Update company record
      await executeQuery(`
        UPDATE companies 
        SET name = $1, industry = $2, location = $3, website = $4, 
            description = $5, updated_at = $6
        WHERE id = $7
      `, [
        companyName,
        industry || null,
        location || null,
        website || null,
        description || null,
        currentTimestamp,
        companyId
      ])

      // 2. Update tenant record
      const companyDetails = {
        name: companyName,
        industry: industry || null,
        location: location || null,
        website: website || null,
        description: description || null
      }

      const settings = {
        maxUsers: maxUsers || 10,
        maxJobs: maxJobs || 5,
        featuresEnabled: featuresEnabled || ["basic-matching"],
        customBranding: customBranding || false
      }

      const billing = {
        monthlyPrice: monthlyPrice !== undefined ? monthlyPrice : 0,
        paymentStatus: paymentStatus || "free",
        nextBillingDate: nextBillingDate || null,
        trialEndsAt: trialEndsAt || null
      }

      const updatedTenantResult = await executeQuery(`
        UPDATE tenants 
        SET 
          company_name = $1,
          plan = $2,
          subscription_status = $3,
          recruiters = $4,
          candidates = $5,
          settings = $6,
          billing = $7,
          company_details = $8,
          updated_at = $9
        WHERE id = $10
        RETURNING 
          id, company_id as "companyId", company_name as "companyName",
          subscription_status as "subscriptionStatus", plan, admins, 
          recruiters, candidates, settings, billing, usage,
          company_details as "companyDetails", created_at as "createdAt",
          last_active as "lastActive", updated_at as "updatedAt"
      `, [
        companyName,
        plan,
        subscriptionStatus || 'active',
        JSON.stringify(recruiters || []),
        JSON.stringify(candidates || []),
        JSON.stringify(settings),
        JSON.stringify(billing),
        JSON.stringify(companyDetails),
        currentTimestamp,
        tenantId
      ])

      // 3. Update admin user
      let adminUserId = null
      if (currentTenant.admins && currentTenant.admins.length > 0) {
        adminUserId = currentTenant.admins[0]
      } else {
        // Find admin by tenant_id
        const adminResult = await executeQuery(
          'SELECT id FROM users WHERE tenant_id = $1 AND role = $2', 
          [tenantId, 'admin']
        )
        if (adminResult.rows.length > 0) {
          adminUserId = adminResult.rows[0].id
        }
      }

      if (adminUserId) {
        await executeQuery(`
          UPDATE users 
          SET name = $1, email = $2, updated_at = $3
          WHERE id = $4
        `, [adminName, adminEmail, currentTimestamp, adminUserId])
      }

      // 4. Handle recruiter updates (simplified - would need more complex logic for full CRUD)
      // For now, we'll just update the tenant's recruiters array
      // In a full implementation, you'd sync with actual user records

      // 5. Handle candidate updates (similar to recruiters)

      // Commit transaction
      await executeQuery('COMMIT')

      const updatedTenant = updatedTenantResult.rows[0]
      console.log(`Successfully updated tenant: ${updatedTenant.id}`)
      
      return NextResponse.json({
        success: true,
        tenant: updatedTenant,
        message: "Tenant updated successfully"
      })
      
    } catch (innerError) {
      // Rollback transaction on error
      await executeQuery('ROLLBACK')
      throw innerError
    }
    
  } catch (error) {
    console.error('=== Tenant Edit API PUT Error ===')
    const dbError = error as any
    console.error('Error message:', dbError.message)
    
    // Handle specific database errors
    if (dbError.code === '23505') {
      if (dbError.detail?.includes('email')) {
        return NextResponse.json({ 
          error: "A user with this email already exists",
          code: "DUPLICATE_EMAIL"
        }, { status: 409 })
      } else if (dbError.detail?.includes('company_name') || dbError.detail?.includes('name')) {
        return NextResponse.json({ 
          error: "A tenant with this company name already exists",
          code: "DUPLICATE_COMPANY"
        }, { status: 409 })
      }
    }
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Foreign key constraint violation",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 500 })
    }
    
    if (dbError.message.includes('timeout')) {
      return NextResponse.json({ 
        error: "Database connection timeout. Please try again in a moment.",
        code: "TIMEOUT"
      }, { status: 503 })
    }
    
    return NextResponse.json({ 
      error: "Failed to update tenant. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}