import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = searchParams.get("limit")

    let query = `
      SELECT 
        id, company_id as "companyId", company_name as "companyName",
        subscription_status as "subscriptionStatus", plan, admins, recruiters,
        candidates, settings, billing, usage, company_details as "companyDetails",
        created_at as "createdAt", last_active as "lastActive",
        updated_at as "updatedAt"
      FROM tenants 
      ORDER BY created_at DESC
    `

    const queryParams: any[] = []

    if (limit) {
      query += ` LIMIT $1`
      queryParams.push(Number.parseInt(limit))
    }

    const result = await executeQuery(query, queryParams)
    return NextResponse.json({ tenants: result.rows })
  } catch (error) {
    console.error("Failed to fetch tenants:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = await request.json()
    const { 
      companyName, adminName, adminEmail, plan, industry, location, 
      website, description, customBranding, recruiters, candidates,
      featuresEnabled, maxUsers, maxJobs, subscriptionStatus,
      paymentStatus, monthlyPrice
    } = data

    // Validate required fields
    if (!companyName || !adminName || !adminEmail || !plan) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Generate IDs
    const tenantId = `tenant_${Date.now()}`
    const companyId = `comp_${Date.now()}`
    const adminId = `admin_${Date.now()}`

    // Plan configurations
    const planConfigs = {
      free: { price: 0, maxUsers: 10, maxJobs: 5, features: ["basic-matching"] },
      pro: { price: 299, maxUsers: 100, maxJobs: 50, features: ["ai-matching", "video-interviews", "advanced-analytics"] },
      enterprise: { price: 999, maxUsers: 500, maxJobs: 200, features: ["ai-matching", "video-interviews", "advanced-analytics", "custom-integrations"] },
    }

    const planConfig = planConfigs[plan as keyof typeof planConfigs]
    const currentTimestamp = new Date().toISOString()

    // Start transaction
    await executeQuery('BEGIN')

    try {
      // Create company
      await executeQuery(`
        INSERT INTO companies (
          id, name, industry, location, website, description, size, founded, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [
        companyId, companyName, industry || "", location || "", 
        website || "", description || "", "1-10", 
        new Date().getFullYear().toString(), currentTimestamp
      ])

      // Create tenant
      await executeQuery(`
        INSERT INTO tenants (
          id, company_id, company_name, subscription_status, plan, admins,
          recruiters, candidates, settings, billing, usage, company_details,
          created_at, last_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      `, [
        tenantId, companyId, companyName,
        subscriptionStatus || (plan === "free" ? "active" : "trial"),
        plan, JSON.stringify([adminId]), JSON.stringify(recruiters || []),
        JSON.stringify(candidates || []),
        JSON.stringify({
          maxUsers: maxUsers || planConfig.maxUsers,
          maxJobs: maxJobs || planConfig.maxJobs,
          featuresEnabled: featuresEnabled || planConfig.features,
          customBranding: customBranding || false,
        }),
        JSON.stringify({
          monthlyPrice: monthlyPrice !== undefined ? monthlyPrice : planConfig.price,
          nextBillingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          paymentStatus: paymentStatus || (plan === "free" ? "free" : "trial"),
          ...(plan !== "free" && { trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString() }),
        }),
        JSON.stringify({
          activeUsers: 1, jobsPosted: 0, testsAssigned: 0, storageUsed: "0MB",
        }),
        JSON.stringify({
          industry: industry || "", location: location || "",
          website: website || "", description: description || "",
        }),
        currentTimestamp, currentTimestamp
      ])

      // Create admin user
      await executeQuery(`
        INSERT INTO users (
          id, email, name, role, tenant_id, company_id, subscription,
          status, is_active, created_at, password
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        adminId, adminEmail, adminName, "admin", tenantId, companyId,
        JSON.stringify({
          tier: plan,
          features: featuresEnabled || planConfig.features
        }),
        "active", true, currentTimestamp, "demo123"
      ])

      await executeQuery('COMMIT')

      return NextResponse.json({
        success: true,
        tenant: { id: tenantId, companyName, plan },
        admin: { id: adminId, email: adminEmail, password: "demo123" },
      })
    } catch (error) {
      await executeQuery('ROLLBACK')
      throw error
    }
  } catch (error) {
    console.error("Failed to create tenant:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}