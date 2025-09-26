import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { AIUsageLogger } from '@/lib/ai-usage-logger'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const timeRange = searchParams.get('timeRange') || '7d'
    const tenantId = searchParams.get('tenantId') || 'global'

    // Calculate date range
    const endDate = new Date()
    const startDate = new Date()
    const days = timeRange === '1d' ? 1 : timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90
    startDate.setDate(endDate.getDate() - days)

    // Get hybrid analytics
    const analytics = await AIUsageLogger.getHybridAnalytics(
      tenantId,
      startDate,
      endDate
    )

    return NextResponse.json({
      success: true,
      analytics
    })

  } catch (error) {
    console.error('Hybrid analytics API error:', error)
    return NextResponse.json({
      success: false,
      error: "Internal server error"
    }, { status: 500 })
  }
}