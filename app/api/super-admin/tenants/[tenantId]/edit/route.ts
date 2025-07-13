import { type NextRequest, NextResponse } from "next/server"
import { readJsonFile, writeJsonFile } from "@/lib/json-db"

// GET /api/super-admin/tenants/edit/[id] - Get single tenant for editing
export async function GET(
  request: NextRequest,
  { params }: { params: { tenantId: string } }
) {
  try {
    const tenantId = params.tenantId
    console.log("Looking for tenant with ID:", tenantId)

    const tenantsData = await readJsonFile("data/tenants.json")
    const tenant = tenantsData.tenants.find((t: any) => t.id === tenantId)

    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    // Get admin details for the form - updated to match your users.json structure
    const usersData = await readJsonFile("data/users.json")
    
    // First try to find admin by the ID in tenant.admins array
    let adminUser = null
    if (tenant.admins && tenant.admins[0]) {
      adminUser = usersData.users.find((u: any) => u.id === tenant.admins[0])
    }
    
    // If not found, try to find admin by tenantId matching
    if (!adminUser) {
      adminUser = usersData.users.find((u: any) => 
        u.role === "admin" && 
        (u.tenantId === tenantId || u.tenantId === tenant.companyId)
      )
    }
    
    console.log("Found admin user:", adminUser)

    // Get recruiters for this tenant
    const recruiters = usersData.users
      .filter((u: any) => u.role === "recruiter" && (u.tenantId === tenantId || u.companyId === tenant.companyId))
      .map((r: any) => r.id)

    // Get candidates - they seem to have null tenantId in your structure, so we'll use the tenant's candidates array
    const candidates = tenant.candidates || []

    // Prepare data for the form - properly map all fields
    const tenantForEdit = {
      id: tenant.id,
      companyId: tenant.companyId,
      companyName: tenant.companyName || "",
      subscriptionStatus: tenant.subscriptionStatus,
      plan: tenant.plan || "free",
      createdAt: tenant.createdAt,
      lastActive: tenant.lastActive,
      admins: tenant.admins || [],
      recruiters: recruiters,
      candidates: candidates,
      settings: tenant.settings || {},
      billing: tenant.billing || {},
      usage: tenant.usage || {},
      
      // Form-specific fields
      adminName: adminUser?.name || "",
      adminEmail: adminUser?.email || "",
      industry: tenant.companyDetails?.industry || "",
      location: tenant.companyDetails?.location || "",
      website: tenant.companyDetails?.website || "",
      description: tenant.companyDetails?.description || "",
      customBranding: tenant.settings?.customBranding || false,
    }

    console.log("Returning tenant data:", tenantForEdit)
    return NextResponse.json(tenantForEdit)
  } catch (error) {
    console.error("Failed to fetch tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT /api/super-admin/tenants/edit/[id] - Update tenant
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tenantId = params.id
    const data = await request.json()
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
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Read current data
    const [tenantsData, usersData, companiesData] = await Promise.all([
      readJsonFile("data/tenants.json"),
      readJsonFile("data/users.json"),
      readJsonFile("data/companies.json"),
    ])

    // Find tenant
    const tenantIndex = tenantsData.tenants.findIndex((t: any) => t.id === tenantId)
    if (tenantIndex === -1) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const currentTenant = tenantsData.tenants[tenantIndex]

    // Update tenant - preserve existing structure while updating new values
    const updatedTenant = {
      ...currentTenant,
      companyName,
      plan,
      subscriptionStatus: subscriptionStatus || currentTenant.subscriptionStatus,
      recruiters: recruiters || [],
      candidates: candidates || [],
      settings: {
        ...currentTenant.settings,
        maxUsers: maxUsers || currentTenant.settings?.maxUsers || 10,
        maxJobs: maxJobs || currentTenant.settings?.maxJobs || 5,
        featuresEnabled: featuresEnabled || ["basic-matching"],
        customBranding: customBranding || false,
      },
      billing: {
        ...currentTenant.billing,
        monthlyPrice: monthlyPrice !== undefined ? monthlyPrice : currentTenant.billing?.monthlyPrice || 0,
        paymentStatus: paymentStatus || currentTenant.billing?.paymentStatus || "free",
        nextBillingDate: nextBillingDate || currentTenant.billing?.nextBillingDate,
        ...(trialEndsAt && { trialEndsAt }),
      },
      // Ensure companyDetails exists and merge properly
      companyDetails: {
        ...(currentTenant.companyDetails || {}), 
        industry: industry || "",
        location: location || "",
        website: website || "",
        description: description || "",
      },
    }

    // Update admin user - find by ID first, then by tenantId/role
    let adminUser = null
    let adminIndex = -1
    
    // Try to find admin by ID from tenant.admins array
    if (currentTenant.admins && currentTenant.admins[0]) {
      adminIndex = usersData.users.findIndex((u: any) => u.id === currentTenant.admins[0])
      if (adminIndex !== -1) {
        adminUser = usersData.users[adminIndex]
      }
    }
    
    // If not found, try to find by role and tenantId
    if (adminIndex === -1) {
      adminIndex = usersData.users.findIndex((u: any) => 
        u.role === "admin" && 
        (u.tenantId === tenantId || u.tenantId === currentTenant.companyId)
      )
      if (adminIndex !== -1) {
        adminUser = usersData.users[adminIndex]
      }
    }

    // Update admin user if found
    if (adminIndex !== -1 && adminUser) {
      usersData.users[adminIndex] = {
        ...adminUser,
        name: adminName,
        email: adminEmail,
        // Preserve the existing structure from your users.json
        tenantId: adminUser.tenantId,
        companyId: adminUser.companyId || currentTenant.companyId,
      }
    }

    // Update company
    const companyIndex = companiesData.companies.findIndex((c: any) => c.id === currentTenant.companyId)
    if (companyIndex !== -1) {
      companiesData.companies[companyIndex] = {
        ...companiesData.companies[companyIndex],
        name: companyName,
        industry: industry || "",
        location: location || "",
        website: website || "",
        description: description || "",
      }
    }

    // Save updates
    tenantsData.tenants[tenantIndex] = updatedTenant

    await Promise.all([
      writeJsonFile("data/tenants.json", tenantsData),
      writeJsonFile("data/users.json", usersData),
      writeJsonFile("data/companies.json", companiesData),
    ])

    // Log the action
    const auditData = await readJsonFile("data/audit_logs.json")
    auditData.logs.unshift({
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString(),
      action: "tenant_updated",
      byUser: "super_admin_001",
      userName: "Platform Administrator",
      tenantId,
      companyName,
      details: {
        description: `Tenant updated: ${companyName}`,
        changes: {
          plan: currentTenant.plan !== plan ? { from: currentTenant.plan, to: plan } : undefined,
          companyName: currentTenant.companyName !== companyName ? { from: currentTenant.companyName, to: companyName } : undefined,
          recruiters: JSON.stringify(currentTenant.recruiters) !== JSON.stringify(recruiters) ? { updated: true } : undefined,
          candidates: JSON.stringify(currentTenant.candidates) !== JSON.stringify(candidates) ? { updated: true } : undefined,
          features: JSON.stringify(currentTenant.settings?.featuresEnabled) !== JSON.stringify(featuresEnabled) ? { updated: true } : undefined,
        },
      },
      ipAddress: "10.0.0.1",
      userAgent: "Super Admin Panel",
      severity: "medium",
    })
    await writeJsonFile("data/audit_logs.json", auditData)

    return NextResponse.json({
      success: true,
      tenant: updatedTenant,
    })
  } catch (error) {
    console.error("Failed to update tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}