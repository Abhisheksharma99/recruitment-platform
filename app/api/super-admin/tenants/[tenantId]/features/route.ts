import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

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
    let settings = {}
    try {
      settings = tenant.settings ? 
        (typeof tenant.settings === 'string' ? JSON.parse(tenant.settings) : tenant.settings) 
        : {}
    } catch {
      settings = {}
    }

    // Available features by plan
    const availableFeatures = {
      free: ['basic-matching'],
      pro: ['basic-matching', 'ai-matching', 'video-interviews', 'advanced-analytics'],
      enterprise: ['basic-matching', 'ai-matching', 'video-interviews', 'advanced-analytics', 'custom-integrations', 'priority-support']
    }

    const tenantPlan = tenant.plan || 'free'
    const enabledFeatures = (settings as any).featuresEnabled || availableFeatures[tenantPlan as keyof typeof availableFeatures] || []

    return NextResponse.json({
      tenantId: tenant.id,
      companyName: tenant.company_name,
      plan: tenantPlan,
      availableFeatures: availableFeatures[tenantPlan as keyof typeof availableFeatures] || [],
      enabledFeatures,
      allFeatures: [
        { id: 'basic-matching', name: 'Basic Matching', description: 'Basic candidate matching functionality' },
        { id: 'ai-matching', name: 'AI-Powered Matching', description: 'Advanced AI-driven candidate matching' },
        { id: 'video-interviews', name: 'Video Interviews', description: 'Built-in video interview capabilities' },
        { id: 'advanced-analytics', name: 'Advanced Analytics', description: 'Comprehensive reporting and analytics' },
        { id: 'custom-integrations', name: 'Custom Integrations', description: 'Custom API integrations and webhooks' },
        { id: 'priority-support', name: 'Priority Support', description: 'Priority customer support and onboarding' }
      ]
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
      let currentSettings = {}
      try {
        currentSettings = tenant.settings ? 
          (typeof tenant.settings === 'string' ? JSON.parse(tenant.settings) : tenant.settings) 
          : {}
      } catch {
        currentSettings = {}
      }

      // Validate features against plan
      const availableFeatures = {
        free: ['basic-matching'],
        pro: ['basic-matching', 'ai-matching', 'video-interviews', 'advanced-analytics'],
        enterprise: ['basic-matching', 'ai-matching', 'video-interviews', 'advanced-analytics', 'custom-integrations', 'priority-support']
      }

      const tenantPlan = tenant.plan || 'free'
      const allowedFeatures = availableFeatures[tenantPlan as keyof typeof availableFeatures] || []
      
      // Filter out features not available in current plan
      const validFeatures = features.filter((feature: string) => allowedFeatures.includes(feature))
      
      if (validFeatures.length !== features.length) {
        const invalidFeatures = features.filter((feature: string) => !allowedFeatures.includes(feature))
        console.warn(`Some features not available in ${tenantPlan} plan:`, invalidFeatures)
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