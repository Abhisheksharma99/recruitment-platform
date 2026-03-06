import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { FEATURES, TIER_FEATURES, getAllCategories, getFeaturesByCategory } from "@/lib/features"

// GET - Get tenant features
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Tenant Features GET Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only super admin can manage tenant features
    if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { tenantId } = await params

    console.log(`Fetching features for tenant: ${tenantId}`)

    // Get tenant with current settings
    const result = await executeQuery(`
      SELECT id, company_name, plan, settings
      FROM tenants
      WHERE id = $1
    `, [tenantId])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const tenant = result.rows[0]

    // Parse settings JSON
    let settings: Record<string, any> = {}
    try {
      settings = tenant.settings ?
        (typeof tenant.settings === 'string' ? JSON.parse(tenant.settings) : tenant.settings)
        : {}
    } catch {
      settings = {}
    }

    // Map plan names to tier keys used in TIER_FEATURES
    const planToTier = (plan: string): "free" | "pro" | "enterprise" => {
      if (plan === 'enterprise') return 'enterprise'
      if (plan === 'pro' || plan === 'professional') return 'pro'
      return 'free'
    }

    const tenantPlan = tenant.plan || 'free'
    const tier = planToTier(tenantPlan)
    const availableFeaturesForPlan = TIER_FEATURES[tier] || TIER_FEATURES.free
    const enabledFeatures = settings.featuresEnabled || availableFeaturesForPlan

    // Build categorized feature list from the unified FEATURES definitions
    const allFeatures = FEATURES.map(f => ({
      id: f.id,
      name: f.name,
      description: f.description,
      category: f.category,
      requiredTier: f.requiredTier
    }))

    return NextResponse.json({
      tenantId: tenant.id,
      companyName: tenant.company_name,
      plan: tenantPlan,
      availableFeatures: availableFeaturesForPlan,
      enabledFeatures,
      allFeatures,
      categories: getAllCategories()
    })

  } catch (error) {
    console.error("Failed to fetch tenant features:", error)
    const dbError = error as Error
    return NextResponse.json({
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// PUT - Update tenant features
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ tenantId: string }> }
) {
  try {
    console.log('=== Tenant Features UPDATE Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only super admin can manage tenant features
    if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { features } = await request.json()
    const { tenantId } = await params

    if (!Array.isArray(features)) {
      return NextResponse.json({ 
        error: "Invalid request - features must be an array" 
      }, { status: 400 })
    }

    console.log(`Updating features for tenant ${tenantId}:`, features)

    const client = await getClient()

    try {
      await client.query('BEGIN')

      // Get current tenant data
      const tenantResult = await client.query(`
        SELECT id, company_name, plan, settings
        FROM tenants 
        WHERE id = $1
      `, [tenantId])

      if (tenantResult.rows.length === 0) {
        await client.query('ROLLBACK')
        client.release()
        return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
      }

      const tenant = tenantResult.rows[0]
      
      // Parse current settings
      let currentSettings: Record<string, any> = {}
      try {
        currentSettings = tenant.settings ?
          (typeof tenant.settings === 'string' ? JSON.parse(tenant.settings) : tenant.settings)
          : {}
      } catch {
        currentSettings = {}
      }

      // Map plan names to tier keys
      const planToTier = (plan: string): "free" | "pro" | "enterprise" => {
        if (plan === 'enterprise') return 'enterprise'
        if (plan === 'pro' || plan === 'professional') return 'pro'
        return 'free'
      }

      const tenantPlan = tenant.plan || 'free'
      const tier = planToTier(tenantPlan)
      const allowedFeatures = TIER_FEATURES[tier] || TIER_FEATURES.free

      // Validate features - allow any feature that exists in FEATURES definitions
      // Super admin can override plan restrictions when explicitly assigning features
      const allKnownFeatureIds = FEATURES.map(f => f.id)
      const validFeatures = features.filter((feature: string) => allKnownFeatureIds.includes(feature))

      if (validFeatures.length !== features.length) {
        const invalidFeatures = features.filter((feature: string) => !allKnownFeatureIds.includes(feature))
        console.warn(`Some features are not recognized:`, invalidFeatures)
      }

      // Update settings with new features
      const updatedSettings = {
        ...currentSettings,
        featuresEnabled: validFeatures
      }

      // Update tenant settings
      await client.query(`
        UPDATE tenants 
        SET settings = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [JSON.stringify(updatedSettings), tenantId])

      // Log the action
      try {
        await client.query(`
          INSERT INTO audit_logs (
            id, timestamp, action, by_user, user_name, tenant_id, 
            company_name, details, ip_address, user_agent, severity
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `, [
          `log_${Date.now()}`,
          new Date().toISOString(),
          'tenant_features_updated',
          user.id,
          user.name || 'Super Admin',
          tenantId,
          tenant.company_name,
          JSON.stringify({
            description: `Tenant features updated`,
            oldFeatures: (currentSettings as any).featuresEnabled || [],
            newFeatures: validFeatures,
            plan: tenantPlan
          }),
          request.ip || '127.0.0.1',
          request.headers.get('user-agent') || 'Super Admin Panel',
          'medium'
        ])
      } catch (auditError) {
        console.warn('Failed to log audit entry:', auditError)
      }

      await client.query('COMMIT')
      client.release()

      console.log(`Successfully updated features for tenant ${tenant.company_name}`)

      return NextResponse.json({
        success: true,
        message: "Tenant features updated successfully",
        tenantId,
        companyName: tenant.company_name,
        plan: tenantPlan,
        enabledFeatures: validFeatures,
        availableFeatures: allowedFeatures
      })

    } catch (error) {
      await client.query('ROLLBACK')
      client.release()
      throw error
    }

  } catch (error) {
    console.error("Failed to update tenant features:", error)
    const dbError = error as any
    
    return NextResponse.json({ 
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}