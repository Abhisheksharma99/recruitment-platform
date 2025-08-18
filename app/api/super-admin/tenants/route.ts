// app/api/super-admin/tenants/route.ts - Complete Tenants API with POST
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Tenants API GET Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limit = searchParams.get("limit")

    let query = `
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
      ORDER BY t.created_at DESC
    `

    const queryParams: any[] = []

    if (limit) {
      query += ` LIMIT $1`
      queryParams.push(Number.parseInt(limit))
    }

    const result = await executeQuery(query, queryParams)
    
    console.log(`Successfully fetched ${result.rows.length} tenants`)
    return NextResponse.json({ tenants: result.rows })
    
  } catch (error) {
    console.error("Failed to fetch tenants:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Tenants API POST Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    console.log(user, 'is trying to create a new tenant')
    if (!user || user.role !== "super_admin") {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const tenantData = await request.json()
    console.log('👑 Super admin creating tenant:', tenantData.companyName)
    console.log('👑 Full tenant payload received:', JSON.stringify(tenantData, null, 2))
    
    // Basic validation
    if (!tenantData.companyName || !tenantData.adminName || !tenantData.adminEmail) {
      return NextResponse.json({ 
        error: "Missing required fields: companyName, adminName, and adminEmail are required" 
      }, { status: 400 })
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(tenantData.adminEmail)) {
      return NextResponse.json({ 
        error: "Invalid admin email format" 
      }, { status: 400 })
    }

    // Validate recruiter emails
    if (tenantData.recruiters && tenantData.recruiters.length > 0) {
      for (const recruiterEmail of tenantData.recruiters) {
        if (!emailRegex.test(recruiterEmail)) {
          return NextResponse.json({ 
            error: `Invalid recruiter email format: ${recruiterEmail}` 
          }, { status: 400 })
        }
      }
    }

    // Validate candidate emails
    if (tenantData.candidates && tenantData.candidates.length > 0) {
      for (const candidateEmail of tenantData.candidates) {
        if (!emailRegex.test(candidateEmail)) {
          return NextResponse.json({ 
            error: `Invalid candidate email format: ${candidateEmail}` 
          }, { status: 400 })
        }
      }
    }

    const currentTimestamp = new Date().toISOString()
    const tenantId = `tenant-${Date.now()}`
    const companyId = `company-${Date.now()}`

    // Prepare comprehensive data structures
    const companyDetails = {
      name: tenantData.companyName,
      industry: tenantData.industry || null,
      location: tenantData.location || null,
      website: tenantData.website || null,
      description: tenantData.description || null
    }

    const settings = {
      featuresEnabled: tenantData.featuresEnabled || ["basic-matching"],
      maxUsers: tenantData.maxUsers || 10,
      maxJobs: tenantData.maxJobs || 5,
      customBranding: tenantData.customBranding || false
    }

    const billing = {
      monthlyPrice: tenantData.monthlyPrice || 0,
      paymentStatus: tenantData.paymentStatus || "free",
      nextBillingDate: tenantData.nextBillingDate || null,
      trialEndsAt: tenantData.trialEndsAt || null
    }

    const usage = {
      activeUsers: 1, // Start with 1 (the admin user)
      jobsPosted: 0,
      testsAssigned: 0,
      storageUsed: "0MB"
    }

    // Initialize AI tokens for the new tenant
    const aiTokens = {
      monthly_limit: 50000, // Default monthly limit
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    }

    console.log('👑 Prepared tenant data:', {
      companyDetails,
      settings,
      billing,
      usage,
      aiTokens
    })

    // Check for duplicate company names (case-insensitive)
    const existingCompany = await executeQuery(
      'SELECT id FROM companies WHERE LOWER(name) = LOWER($1)', 
      [tenantData.companyName]
    )
    
    if (existingCompany.rows.length > 0) {
      return NextResponse.json({ 
        error: "A company with this name already exists",
        code: "DUPLICATE_COMPANY"
      }, { status: 409 })
    }

    const existingTenant = await executeQuery(
      'SELECT id FROM tenants WHERE LOWER(company_name) = LOWER($1)', 
      [tenantData.companyName]
    )
    
    if (existingTenant.rows.length > 0) {
      return NextResponse.json({ 
        error: "A tenant with this company name already exists",
        code: "DUPLICATE_COMPANY"
      }, { status: 409 })
    }

    // Start transaction
    await executeQuery('BEGIN')

    try {
      // 1. Create company record first
      await executeQuery(`
        INSERT INTO companies (
          id, name, industry, location, website, description, 
          created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        companyId,
        tenantData.companyName,
        tenantData.industry || null,
        tenantData.location || null,
        tenantData.website || null,
        tenantData.description || null,
        currentTimestamp,
        currentTimestamp
      ])

      // 2. Insert tenant record
      const tenantResult = await executeQuery(`
        INSERT INTO tenants (
          id, company_id, company_name, subscription_status, plan,
          admins, recruiters, candidates, settings, billing, usage,
          company_details, ai_tokens, created_at, last_active, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING 
          id, company_id as "companyId", company_name as "companyName",
          subscription_status as "subscriptionStatus", plan, admins, 
          recruiters, candidates, settings, billing, usage,
          company_details as "companyDetails", ai_tokens as "aiTokens",
          created_at as "createdAt", last_active as "lastActive", updated_at as "updatedAt"
      `, [
        tenantId,
        companyId,
        tenantData.companyName,
        tenantData.subscriptionStatus || 'active',
        tenantData.plan || 'free',
        JSON.stringify([]), // Will be updated after admin creation
        JSON.stringify(tenantData.recruiters || []),
        JSON.stringify(tenantData.candidates || []),
        JSON.stringify(settings),
        JSON.stringify(billing),
        JSON.stringify(usage),
        JSON.stringify(companyDetails),
        JSON.stringify(aiTokens),
        currentTimestamp,
        currentTimestamp,
        currentTimestamp
      ])

      const newTenant = tenantResult.rows[0]
      console.log('✅ Tenant created successfully:', newTenant.id)

      // 3. Create admin user by calling your existing create-user API
      console.log('📞 Calling create-user API for admin user')
      
      const adminUserPayload = {
        email: tenantData.adminEmail,
        name: tenantData.adminName,
        role: 'admin',
        tenantId: tenantId,
        companyId: companyId,
        phone: tenantData.adminDetails?.phone || null,
        location: tenantData.location || tenantData.adminDetails?.location || null,
        department: tenantData.adminDetails?.department || 'Administration',
        title: tenantData.adminDetails?.title || 'Administrator'
      }

      console.log('📞 Admin user payload:', JSON.stringify(adminUserPayload, null, 2))

      // Internal API call to create-user endpoint
      const createUserUrl = new URL('/api/super-admin/create-user', request.url)
      const adminUserResponse = await fetch(createUserUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': request.headers.get('cookie') || '' // Forward auth cookies
        },
        body: JSON.stringify(adminUserPayload)
      })

      if (!adminUserResponse.ok) {
        const adminUserError = await adminUserResponse.json()
        console.error('❌ Failed to create admin user:', adminUserError)
        await executeQuery('ROLLBACK')
        return NextResponse.json({ 
          error: `Failed to create admin user: ${adminUserError.error}` 
        }, { status: 500 })
      }

      const adminUserResult = await adminUserResponse.json()
      const adminUser = adminUserResult.user
      console.log('✅ Admin user created successfully:', adminUser.id)

      // Update tenant with admin ID
      await executeQuery(`
        UPDATE tenants SET admins = $1 WHERE id = $2
      `, [JSON.stringify([adminUser.id]), tenantId])

      // 4. Create recruiter users by calling your existing create-user API
      const createdRecruiters: string[] = []
      if (tenantData.recruiters && tenantData.recruiters.length > 0) {
        console.log('📞 Creating recruiter users')
        for (const recruiterEmail of tenantData.recruiters) {
          try {
            const recruiterUserPayload = {
              email: recruiterEmail,
              name: recruiterEmail.split('@')[0],
              role: 'recruiter',
              tenantId: tenantId,
              companyId: companyId,
              phone: null,
              location: null,
              department: 'Recruitment',
              title: 'Recruiter'
            }

            const recruiterUserResponse = await fetch(createUserUrl.toString(), {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Cookie': request.headers.get('cookie') || ''
              },
              body: JSON.stringify(recruiterUserPayload)
            })

            if (recruiterUserResponse.ok) {
              const recruiterResult = await recruiterUserResponse.json()
              console.log('✅ Recruiter user created:', recruiterResult.user.id)
              createdRecruiters.push(recruiterResult.user.id)
            } else {
              const recruiterError = await recruiterUserResponse.json()
              console.error(`❌ Failed to create recruiter ${recruiterEmail}:`, recruiterError)
            }
          } catch (recruiterError) {
            console.error(`❌ Error creating recruiter ${recruiterEmail}:`, recruiterError)
          }
        }
      }

      // 5. Create candidate users by calling your existing create-user API
      const createdCandidates: string[] = []
      if (tenantData.candidates && tenantData.candidates.length > 0) {
        console.log('📞 Creating candidate users')
        for (const candidateEmail of tenantData.candidates) {
          try {
            const candidateUserPayload = {
              email: candidateEmail,
              name: candidateEmail.split('@')[0],
              role: 'candidate',
              tenantId: tenantId,
              companyId: companyId,
              phone: null,
              location: null,
              department: null,
              title: 'Job Seeker'
            }

            const candidateUserResponse = await fetch(createUserUrl.toString(), {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Cookie': request.headers.get('cookie') || ''
              },
              body: JSON.stringify(candidateUserPayload)
            })

            if (candidateUserResponse.ok) {
              const candidateResult = await candidateUserResponse.json()
              console.log('✅ Candidate user created:', candidateResult.user.id)
              createdCandidates.push(candidateResult.user.id)
            } else {
              const candidateError = await candidateUserResponse.json()
              console.error(`❌ Failed to create candidate ${candidateEmail}:`, candidateError)
            }
          } catch (candidateError) {
            console.error(`❌ Error creating candidate ${candidateEmail}:`, candidateError)
          }
        }
      }

      // Update tenant with all created user IDs and updated usage
      const totalUsers = 1 + createdRecruiters.length + createdCandidates.length
      await executeQuery(`
        UPDATE tenants SET 
          admins = $1,
          recruiters = $2, 
          candidates = $3,
          usage = $4
        WHERE id = $5
      `, [
        JSON.stringify([adminUser.id]),
        JSON.stringify(createdRecruiters),
        JSON.stringify(createdCandidates),
        JSON.stringify({
          ...usage,
          activeUsers: totalUsers
        }),
        tenantId
      ])

      // Commit transaction
      await executeQuery('COMMIT')
      
      console.log(`✅ Tenant and all users created successfully: ${newTenant.id} by ${user.email}`)
      
      return NextResponse.json({
        success: true,
        message: "Tenant created successfully",
        tenant: newTenant,
        adminUser: {
          id: adminUser.id,
          email: adminUser.email,
          name: adminUser.name,
          role: adminUser.role,
          defaultPassword: adminUser.defaultPassword
        },
        summary: {
          totalUsers: totalUsers,
          recruitersCreated: createdRecruiters.length,
          candidatesCreated: createdCandidates.length
        }
      }, { status: 201 })
      
    } catch (innerError) {
      await executeQuery('ROLLBACK')
      throw innerError
    }
    
  } catch (error) {
    console.error('=== Tenants API POST Error ===')
    const dbError = error as any
    console.error('Error type:', dbError.constructor.name)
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
        error: "Foreign key constraint violation. Please check your database schema.",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 500 })
    }
    
    if (dbError.code === '42P01') {
      return NextResponse.json({ 
        error: "Required database table does not exist. Please run database migrations.",
        code: "TABLE_NOT_FOUND"
      }, { status: 500 })
    }
    
    if (dbError.message.includes('timeout')) {
      return NextResponse.json({ 
        error: "Database connection timeout. Please try again in a moment.",
        code: "TIMEOUT"
      }, { status: 503 })
    }

    if (dbError.message.includes('already exists')) {
      return NextResponse.json({ 
        error: dbError.message,
        code: "DUPLICATE_ERROR"
      }, { status: 409 })
    }
    
    return NextResponse.json({ 
      error: dbError.message || "Failed to create tenant. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}