// app/api/stats/route.ts - Real-time Stats API using Database
import { NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET() {
  try {
    console.log('=== Stats API GET Started ===')
    
    // Check authentication - only admins can access platform stats
    const user = await getCurrentUser()
    console.log(user, 'is trying to fetch platform stats')
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching platform stats for admin: ${user.email}`)

    // Execute all database queries in parallel for better performance
    const [
      tenantsResult,
      usersResult,
      jobsResult,
      testsResult,
      revenueResult
    ] = await Promise.all([
      // Get tenant statistics
      executeQuery(`
        SELECT 
          COUNT(*) as total_tenants,
          COUNT(CASE WHEN subscription_status = 'active' THEN 1 END) as active_tenants,
          COUNT(CASE WHEN subscription_status = 'suspended' THEN 1 END) as suspended_tenants,
          COUNT(CASE WHEN subscription_status = 'cancelled' THEN 1 END) as cancelled_tenants
        FROM tenants
      `),
      
      // Get total users count
      executeQuery(`
        SELECT COUNT(*) as total_users
        FROM users
        WHERE is_active = true
      `),
      
      // Get total jobs count
      executeQuery(`
        SELECT COUNT(*) as total_jobs
        FROM jobs
        WHERE status != 'deleted'
      `),
      
      // Get total tests count
      executeQuery(`
        SELECT COUNT(*) as total_tests
        FROM test_assignments
        WHERE status = 'active'
      `),
      
      // Get revenue statistics
      executeQuery(`
        SELECT 
          SUM(CASE 
            WHEN subscription_status = 'active' AND billing IS NOT NULL 
            AND billing->>'paymentStatus' = 'paid'
            THEN CAST(billing->>'monthlyPrice' AS DECIMAL) 
            ELSE 0 
          END) as monthly_revenue,
          SUM(CASE 
            WHEN subscription_status = 'active' AND billing IS NOT NULL 
            AND billing->>'paymentStatus' = 'paid'
            THEN CAST(billing->>'monthlyPrice' AS DECIMAL) * 12
            ELSE 0 
          END) as annual_revenue
        FROM tenants
      `)
    ])

    // Calculate revenue growth (comparing this month vs last month)
    const revenueGrowthResult = await executeQuery(`
      WITH current_month AS (
        SELECT SUM(CAST(billing->>'monthlyPrice' AS DECIMAL)) as revenue
        FROM tenants 
        WHERE subscription_status = 'active' 
        AND billing IS NOT NULL
        AND billing->>'paymentStatus' = 'paid'
        AND DATE_TRUNC('month', updated_at) = DATE_TRUNC('month', CURRENT_DATE)
      ),
      last_month AS (
        SELECT SUM(CAST(billing->>'monthlyPrice' AS DECIMAL)) as revenue
        FROM tenants 
        WHERE subscription_status = 'active' 
        AND billing IS NOT NULL
        AND billing->>'paymentStatus' = 'paid'
        AND DATE_TRUNC('month', updated_at) = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
      )
      SELECT 
        ROUND(
          CASE 
            WHEN last_month.revenue > 0 THEN 
              ((current_month.revenue - last_month.revenue) / last_month.revenue) * 100
            ELSE 0 
          END, 2
        ) as revenue_growth
      FROM current_month, last_month
    `)

    // Extract data from query results
    const tenantStats = tenantsResult.rows[0]
    const userStats = usersResult.rows[0]
    const jobStats = jobsResult.rows[0]
    const testStats = testsResult.rows[0]
    const revenueStats = revenueResult.rows[0]
    const growthStats = revenueGrowthResult.rows[0]

    console.log('Successfully fetched all platform statistics')

    // Return the aggregated stats
    return NextResponse.json({
      totalTenants: parseInt(tenantStats.total_tenants) || 0,
      activeTenants: parseInt(tenantStats.active_tenants) || 0,
      suspendedTenants: parseInt(tenantStats.suspended_tenants) || 0,
      cancelledTenants: parseInt(tenantStats.cancelled_tenants) || 0,
      totalUsers: parseInt(userStats.total_users) || 0,
      totalJobs: parseInt(jobStats.total_jobs) || 0,
      totalTests: parseInt(testStats.total_tests) || 0,
      monthlyRevenue: parseFloat(revenueStats.monthly_revenue) || 0,
      annualRevenue: parseFloat(revenueStats.annual_revenue) || 0,
      revenueGrowth: parseFloat(growthStats.revenue_growth) || 0,
      lastUpdated: new Date().toISOString()
    })
    
  } catch (error) {
    console.error('=== Stats API GET Error ===')
    const dbError = error as Error
    console.error('Error type:', dbError.constructor.name)
    console.error('Error message:', dbError.message)
    
    // Specific error handling
    if (dbError.message.includes('timeout')) {
      return NextResponse.json({ 
        error: "Database connection timeout. Please try again in a moment.",
        code: "TIMEOUT"
      }, { status: 503 })
    }
    
    if (dbError.message.includes('does not exist')) {
      return NextResponse.json({ 
        error: "Required database tables do not exist. Please run database migrations.",
        code: "TABLE_NOT_FOUND"
      }, { status: 500 })
    }
    
    return NextResponse.json({ 
      error: "Failed to fetch platform statistics. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}