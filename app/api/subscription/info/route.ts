import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    console.log('=== Subscription Info API Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching subscription info for user: ${user.email}`)

    // Get subscription information from the user's company
    const subscriptionQuery = `
      SELECT 
        c.id as company_id,
        c.name as company_name,
        c.subscription_plan as plan,
        c.subscription_status as status,
        c.billing_info,
        
        -- Count active users in this company
        COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'active') as active_users,
        
        -- Count jobs for this company
        COALESCE(job_stats.job_count, 0) as job_count
        
      FROM companies c
      LEFT JOIN users u ON c.id = u.company_id
      LEFT JOIN (
        SELECT company_id, COUNT(*) as job_count
        FROM jobs 
        WHERE status = 'active'
        GROUP BY company_id
      ) job_stats ON c.id = job_stats.company_id
      
      WHERE c.id = $1
      GROUP BY c.id, c.name, c.subscription_plan, c.subscription_status, c.billing_info, job_stats.job_count
    `

    const result = await executeQuery(subscriptionQuery, [user.companyId])

    if (result.rows.length === 0) {
      return NextResponse.json({ 
        error: "Subscription not found",
        details: "Company or subscription information not available"
      }, { status: 404 })
    }

    const row = result.rows[0]
    
    // Parse billing info
    let billingInfo = {}
    try {
      billingInfo = row.billing_info ? 
        (typeof row.billing_info === 'string' ? JSON.parse(row.billing_info) : row.billing_info) 
        : {}
    } catch {
      billingInfo = {}
    }

    const plan = row.plan || 'free'

    // Define subscription tiers for backward compatibility
    const subscriptionTiers = {
      free: { 
        name: 'Free',
        amount: 0, 
        maxUsers: 10, 
        maxJobs: 5, 
        features: ['basic-matching'] 
      },
      pro: {
        name: 'Pro',
        amount: 299,
        maxUsers: 100,
        maxJobs: 50,
        features: ['ai-matching', 'video-interviews', 'advanced-analytics']
      },
      enterprise: {
        name: 'Enterprise',
        amount: 999,
        maxUsers: 500,
        maxJobs: 200,
        features: ['ai-matching', 'video-interviews', 'advanced-analytics', 'custom-integrations']
      }
    }

    const currentTier = subscriptionTiers[plan as keyof typeof subscriptionTiers] || subscriptionTiers.free
    const billing = billingInfo as any

    console.log(`Successfully fetched subscription info for ${row.company_name} (${plan} plan)`)

    return NextResponse.json({
      userSubscription: {
        tier: plan,
        plan: plan,
        status: row.status || 'active',
        companyId: row.company_id,
        companyName: row.company_name,
        features: billing.features || currentTier.features,
        billing: {
          amount: billing.monthlyPrice || currentTier.amount,
          period: 'monthly',
          nextBillingDate: billing.nextBillingDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          paymentStatus: billing.paymentStatus || (plan === 'free' ? 'free' : 'paid')
        },
        usage: {
          users: parseInt(row.active_users) || 0,
          maxUsers: billing.maxUsers || currentTier.maxUsers,
          jobs: parseInt(row.job_count) || 0,
          maxJobs: billing.maxJobs || currentTier.maxJobs
        }
      },
      tiers: subscriptionTiers
    })

  } catch (error) {
    console.error("Subscription info error:", error)
    const dbError = error as Error
    return NextResponse.json({ 
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
