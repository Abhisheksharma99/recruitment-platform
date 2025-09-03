import { NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET() {
  try {
    console.log('=== Subscriptions API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only super admin can access subscription data
    if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    console.log('Fetching subscriptions from database...')

    // Query to get subscription data from tenants table
    const subscriptionsQuery = `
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
        t.updated_at as "updatedAt",
        
        -- Get tenant admin info from admins array
        admin.name as admin_name,
        admin.email as admin_email
        
      FROM tenants t
      LEFT JOIN users admin ON admin.id = ANY(
        SELECT UNNEST(
          CASE 
            WHEN jsonb_typeof(t.admins) = 'array' THEN 
              ARRAY(SELECT jsonb_array_elements_text(t.admins))
            ELSE ARRAY[]::TEXT[]
          END
        )
      ) AND admin.role = 'admin'
      ORDER BY t.created_at DESC
    `

    const result = await executeQuery(subscriptionsQuery, [])

    // Transform the data to match the expected subscription format
    const subscriptions = result.rows.map(row => {
      const plan = row.plan || 'free'
      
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

      const settings = parseJsonField(row.settings)
      const billing = parseJsonField(row.billing)
      const usage = parseJsonField(row.usage)
      
      // Define plan pricing and limits
      const planConfig = {
        free: { monthlyPrice: 0, maxUsers: 10, maxJobs: 5, features: ['basic-matching'] },
        pro: { monthlyPrice: 299, maxUsers: 100, maxJobs: 50, features: ['ai-matching', 'video-interviews', 'advanced-analytics'] },
        enterprise: { monthlyPrice: 999, maxUsers: 500, maxJobs: 200, features: ['ai-matching', 'video-interviews', 'advanced-analytics', 'custom-integrations'] }
      }

      const currentPlan = planConfig[plan as keyof typeof planConfig] || planConfig.free

      return {
        id: `sub_${row.id}`,
        tenantId: row.id,
        companyName: row.companyName,
        plan: plan,
        status: row.subscriptionStatus || 'active',
        monthlyPrice: billing.monthlyPrice || currentPlan.monthlyPrice,
        nextBillingDate: billing.nextBillingDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        paymentStatus: billing.paymentStatus || (plan === 'free' ? 'free' : 'paid'),
        trialEndsAt: billing.trialEndsAt || null,
        features: settings.featuresEnabled || currentPlan.features,
        adminName: row.admin_name,
        adminEmail: row.admin_email,
        usage: {
          users: usage.activeUsers || 0,
          maxUsers: settings.maxUsers || currentPlan.maxUsers,
          jobs: usage.jobsPosted || 0,
          maxJobs: settings.maxJobs || currentPlan.maxJobs,
        },
        createdAt: row.createdAt,
        updatedAt: row.updatedAt
      }
    })

    console.log(`Successfully fetched ${subscriptions.length} subscriptions`)
    return NextResponse.json({ subscriptions })

  } catch (error) {
    console.error("Failed to fetch subscriptions:", error)
    const dbError = error as Error
    return NextResponse.json({ 
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
