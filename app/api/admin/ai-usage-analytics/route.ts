// app/api/admin/ai-usage-analytics/route.ts - AI Usage Analytics API
import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

// GET - Get AI usage analytics
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate') || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const endDate = searchParams.get('endDate') || new Date().toISOString()
    const userId = searchParams.get('userId') // Optional: filter by specific user
    const limit = parseInt(searchParams.get('limit') || '50')

    console.log(`Fetching AI usage analytics for tenant: ${user.tenantId}`)

    // Get tenant-wide stats
    const tenantStats = await AIUsageLogger.getTenantUsageStats(
      user.tenantId,
      startDate,
      endDate
    )

    let userStats = null
    if (userId && (user.role === 'admin' || user.role === 'super_admin' || userId === user.id)) {
      // Get specific user stats
      userStats = await AIUsageLogger.getUserUsageStats(
        user.tenantId,
        userId,
        startDate,
        endDate
      )
    } else if (user.role !== 'admin' && user.role !== 'super_admin') {
      // Regular users can only see their own stats
      userStats = await AIUsageLogger.getUserUsageStats(
        user.tenantId,
        user.id,
        startDate,
        endDate
      )
    }

    // Get top users (admin only)
    let topUsers: { userId: string; totalTokens: number; totalRequests: number; totalCost: number }[] = []
    if (user.role === 'admin' || user.role === 'super_admin') {
      topUsers = await AIUsageLogger.getTopUsers(
        user.tenantId,
        startDate,
        endDate,
        10
      )
    }

    // Get recent logs for debugging (admin only)
    let recentLogs = []
    if (user.role === 'admin' || user.role === 'super_admin') {
      recentLogs = await AIUsageLogger.getRecentLogs(user.tenantId, limit)
    }

    return NextResponse.json({
      success: true,
      period: {
        startDate,
        endDate,
        durationDays: Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (24 * 60 * 60 * 1000))
      },
      tenantStats,
      userStats,
      topUsers,
      recentLogs,
      summary: {
        totalRequests: tenantStats.totalRequests,
        totalTokens: tenantStats.totalTokens,
        totalCost: tenantStats.totalCost,
        successRate: tenantStats.successRate,
        avgProcessingTime: tenantStats.avgProcessingTime,
        costPerToken: tenantStats.totalTokens > 0 ? tenantStats.totalCost / tenantStats.totalTokens : 0,
        requestsPerDay: tenantStats.totalRequests / Math.max(1, Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (24 * 60 * 60 * 1000))),
      }
    })

  } catch (error) {
    console.error('AI usage analytics error:', error)
    const dbError = error as Error

    return NextResponse.json({
      error: "Failed to fetch AI usage analytics",
      code: "ANALYTICS_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Run maintenance tasks
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const action = body.action

    console.log(`Running AI usage maintenance action: ${action}`)

    const results = []

    switch (action) {
      case 'cleanup_logs':
        await AIUsageLogger.cleanupOldLogs()
        results.push('✅ Old logs cleaned up (45+ days)')
        break

      case 'update_summaries':
        await AIUsageLogger.updateSummaries()
        results.push('✅ Daily and monthly summaries updated')
        break

      case 'full_maintenance':
        await AIUsageLogger.updateSummaries()
        await AIUsageLogger.cleanupOldLogs()
        results.push('✅ Daily and monthly summaries updated')
        results.push('✅ Old logs cleaned up (45+ days)')
        break

      default:
        return NextResponse.json({
          error: "Invalid action. Supported actions: cleanup_logs, update_summaries, full_maintenance"
        }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: `AI usage maintenance completed: ${action}`,
      results,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('AI usage maintenance error:', error)
    const dbError = error as Error

    return NextResponse.json({
      error: "AI usage maintenance failed",
      code: "MAINTENANCE_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}