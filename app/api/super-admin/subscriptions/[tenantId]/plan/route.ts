import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function PUT(request: NextRequest, { params }: { params: Promise<{ tenantId: string }> }) {
  try {
    console.log('=== Subscription Plan Update API Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only super admin can update subscription plans
    if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { plan, paymentStatus, trialEndsAt, features } = await request.json()
    const { tenantId } = await params

    console.log(`Updating subscription plan for tenant ${tenantId} to ${plan}`)

    // Define plan configurations
    const planPricing = {
      free: { price: 0, maxUsers: 10, maxJobs: 5, features: ["basic-matching"] },
      pro: {
        price: 299,
        maxUsers: 100,
        maxJobs: 50,
        features: ["ai-matching", "video-interviews", "advanced-analytics"],
      },
      enterprise: {
        price: 999,
        maxUsers: 500,
        maxJobs: 200,
        features: ["ai-matching", "video-interviews", "advanced-analytics", "custom-integrations"],
      },
    }

    const planConfig = planPricing[plan as keyof typeof planPricing]
    if (!planConfig) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 })
    }

    const client = await getClient()

    try {
      await client.query('BEGIN')

      // First, check if the tenant exists and get current subscription data
      const tenantResult = await client.query(`
        SELECT id, company_name, plan, subscription_status, billing, settings
        FROM tenants 
        WHERE id = $1
      `, [tenantId])

      if (tenantResult.rows.length === 0) {
        await client.query('ROLLBACK')
        client.release()
        return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
      }

      const tenant = tenantResult.rows[0]
      const oldPlan = tenant.plan || 'free'
      
      // Parse JSON fields
      const parseJsonField = (field: any) => {
        if (!field) return {}
        if (typeof field === 'object') return field
        if (typeof field === 'string') {
          try {
            return JSON.parse(field)
          } catch {
            return {}
          }
        }
        return {}
      }

      const currentBillingInfo = parseJsonField(tenant.billing)
      const currentSettings = parseJsonField(tenant.settings)

      // Update billing info with new plan configuration
      const updatedBillingInfo = {
        ...currentBillingInfo,
        monthlyPrice: planConfig.price,
        nextBillingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        paymentStatus: paymentStatus || (plan === 'free' ? 'free' : 'paid'),
        trialEndsAt: trialEndsAt || null,
        lastUpdated: new Date().toISOString()
      }

      // Update settings with new plan configuration
      const updatedSettings = {
        ...currentSettings,
        maxUsers: planConfig.maxUsers,
        maxJobs: planConfig.maxJobs,
        featuresEnabled: features || planConfig.features // Use custom features if provided, otherwise use plan defaults
      }

      // Update the tenant's subscription plan, billing info, and settings
      await client.query(`
        UPDATE tenants 
        SET plan = $1, 
            billing = $2,
            settings = $3,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $4
      `, [
        plan, 
        JSON.stringify(updatedBillingInfo), 
        JSON.stringify(updatedSettings),
        tenantId
      ])

      console.log(`Successfully updated tenant ${tenant.company_name} from ${oldPlan} to ${plan}`)

      // Log the action in audit_logs table (if it exists)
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
          'subscription_plan_updated',
          user.id,
          user.name || 'Super Admin',
          tenantId,
          tenant.company_name,
          JSON.stringify({
            description: `Subscription plan updated from ${oldPlan} to ${plan}`,
            oldValue: oldPlan,
            newValue: plan,
            pricing: planConfig,
            billingInfo: updatedBillingInfo,
            settingsUpdated: updatedSettings
          }),
          request.ip || '127.0.0.1',
          request.headers.get('user-agent') || 'Super Admin Panel',
          'medium'
        ])
      } catch (auditError) {
        console.warn('Failed to log audit entry:', auditError)
        // Continue even if audit logging fails
      }

      await client.query('COMMIT')
      client.release()

      console.log(`Successfully updated subscription plan for ${tenant.company_name}`)

      return NextResponse.json({ 
        success: true,
        message: "Subscription plan updated successfully",
        updatedPlan: {
          tenantId,
          companyName: tenant.company_name,
          oldPlan,
          newPlan: plan,
          pricing: planConfig,
          billingInfo: updatedBillingInfo,
          settings: updatedSettings
        }
      })

    } catch (error) {
      await client.query('ROLLBACK')
      client.release()
      throw error
    }

  } catch (error) {
    console.error("Failed to update subscription plan:", error)
    const dbError = error as any
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Invalid tenant ID provided",
        details: "Tenant does not exist"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
