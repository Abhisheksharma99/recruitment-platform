import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware, TenantResourceManager } from '@/lib/tenant-security-middleware'

interface TenantAnalyticsRequest {
  timeRange: {
    startDate: string
    endDate: string
  }
  metrics: string[] // 'leads', 'activities', 'conversions', 'usage', 'performance', 'users'
  granularity: 'daily' | 'weekly' | 'monthly'
  comparisons?: {
    previousPeriod?: boolean
    industryBenchmarks?: boolean
    goalTargets?: boolean
  }
  segmentation?: {
    byUser?: boolean
    bySource?: boolean
    byIndustry?: boolean
    byStatus?: boolean
  }
}

interface TenantAnalytics {
  tenantInfo: {
    tenantId: string
    companyName: string
    plan: string
    status: string
    membersSince: string
    activeUsers: number
  }

  leadMetrics: {
    totalLeads: number
    newLeadsThisPeriod: number
    qualifiedLeads: number
    conversionRate: number
    avgQualityScore: number
    avgTimeToContact: number

    trends: Array<{
      date: string
      newLeads: number
      qualifiedLeads: number
      conversions: number
      qualityScore: number
    }>

    segmentation: {
      byStatus: Record<string, number>
      bySource: Record<string, number>
      byIndustry: Record<string, number>
      byUser: Record<string, { leads: number, conversions: number }>
    }
  }

  activityMetrics: {
    totalActivities: number
    emailsSent: number
    callsMade: number
    meetingsScheduled: number
    responseRate: number

    trends: Array<{
      date: string
      activities: number
      emails: number
      calls: number
      meetings: number
    }>
  }

  usageMetrics: {
    currentUsage: {
      leads: number
      campaigns: number
      exports: number
      aiOperations: number
    }
    limits: {
      leads: number
      campaigns: number
      exports: number
      aiOperations: number
    }
    utilizationPercent: {
      leads: number
      campaigns: number
      exports: number
      aiOperations: number
    }
    projectedMonthlyUsage: {
      leads: number
      campaigns: number
      exports: number
      aiOperations: number
    }
  }

  performanceMetrics: {
    efficiency: {
      leadsPerUser: number
      activitiesPerLead: number
      conversionVelocity: number
      responseTimeAvg: number
    }
    quality: {
      duplicateRate: number
      dataCompleteness: number
      scoreDistribution: Record<string, number>
    }
    roi: {
      estimatedRevenue: number
      costPerLead: number
      ltv: number
      paybackPeriod: number
    }
  }

  comparisons?: {
    previousPeriod?: {
      leadsChange: number
      conversionsChange: number
      qualityChange: number
      activityChange: number
    }
    industryBenchmarks?: {
      conversionRateVsBenchmark: number
      qualityScoreVsBenchmark: number
      activityVsBenchmark: number
    }
    goalProgress?: {
      leadsGoalProgress: number
      conversionsGoalProgress: number
      revenueGoalProgress: number
    }
  }

  recommendations: Array<{
    category: 'optimization' | 'usage' | 'quality' | 'growth'
    priority: 'high' | 'medium' | 'low'
    title: string
    description: string
    expectedImpact: string
    actionItems: string[]
  }>

  alerts: Array<{
    type: 'warning' | 'info' | 'success' | 'error'
    message: string
    action?: string
    severity: number
  }>
}

export async function GET(request: NextRequest) {
  const securityResult = await TenantSecurityMiddleware.validateTenantAccess(request)

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { context } = securityResult

  try {
    console.log('📊 Tenant Analytics API Started')

    const { searchParams } = new URL(request.url)

    // Parse request parameters
    const timeRange = {
      startDate: searchParams.get('startDate') || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: searchParams.get('endDate') || new Date().toISOString()
    }

    const metrics = searchParams.get('metrics')?.split(',') || ['leads', 'activities', 'usage', 'performance']
    const granularity = (searchParams.get('granularity') as 'daily' | 'weekly' | 'monthly') || 'daily'
    const includeComparisons = searchParams.get('comparisons') === 'true'
    const includeSegmentation = searchParams.get('segmentation') === 'true'

    console.log(`Generating analytics for tenant: ${context!.tenantId}`)

    // Get tenant information
    const tenantInfo = await getTenantInfo(context!.tenantId)

    // Initialize analytics result
    const analytics: TenantAnalytics = {
      tenantInfo,
      leadMetrics: await getLeadMetrics(context!, timeRange, granularity, includeSegmentation),
      activityMetrics: await getActivityMetrics(context!, timeRange, granularity),
      usageMetrics: await getUsageMetrics(context!.tenantId),
      performanceMetrics: await getPerformanceMetrics(context!, timeRange),
      recommendations: [],
      alerts: []
    }

    // Add comparisons if requested
    if (includeComparisons) {
      analytics.comparisons = await getComparisons(context!, timeRange)
    }

    // Generate recommendations and alerts
    analytics.recommendations = generateRecommendations(analytics)
    analytics.alerts = generateAlerts(analytics)

    // Log tenant analytics access
    await TenantSecurityMiddleware.logTenantActivity(
      context!,
      'analytics_access',
      'tenant',
      context!.tenantId,
      { metrics, timeRange, granularity }
    )

    console.log(`✅ Tenant analytics generated for ${context!.tenantId}`)

    return NextResponse.json({
      success: true,
      analytics
    })

  } catch (error) {
    console.error('❌ Error in tenant analytics:', error)
    return NextResponse.json({
      error: "Failed to generate tenant analytics"
    }, { status: 500 })
  }
}

async function getTenantInfo(tenantId: string): Promise<TenantAnalytics['tenantInfo']> {
  const tenantQuery = `
    SELECT
      t.id,
      t.company_name,
      t.plan,
      t.status,
      t.created_at,
      COUNT(DISTINCT tu.user_id) as active_users
    FROM tenants t
    LEFT JOIN tenant_users tu ON t.id = tu.tenant_id AND tu.status = 'active'
    WHERE t.id = $1
    GROUP BY t.id, t.company_name, t.plan, t.status, t.created_at
  `

  const result = await executeQuery(tenantQuery, [tenantId])
  const tenant = result.rows[0]

  return {
    tenantId: tenant.id,
    companyName: tenant.company_name || 'Unknown Company',
    plan: tenant.plan || 'free',
    status: tenant.status || 'active',
    membersSince: tenant.created_at,
    activeUsers: parseInt(tenant.active_users) || 0
  }
}

async function getLeadMetrics(
  context: any,
  timeRange: any,
  granularity: string,
  includeSegmentation: boolean
): Promise<TenantAnalytics['leadMetrics']> {
  const tenantFilter = TenantSecurityMiddleware.buildTenantResourceFilter(context)

  // Main metrics query
  const metricsQuery = `
    SELECT
      COUNT(*) as total_leads,
      COUNT(*) FILTER (WHERE l.created_at BETWEEN $2 AND $3) as new_leads_period,
      COUNT(*) FILTER (WHERE l.quality_score >= 70) as qualified_leads,
      COUNT(*) FILTER (WHERE l.status = 'closed_won') as conversions,
      AVG(l.quality_score) as avg_quality_score,
      AVG(EXTRACT(EPOCH FROM (l.last_contacted_at - l.created_at)) / 3600) as avg_time_to_contact
    FROM leads l
    WHERE ${tenantFilter.baseWhereClause}
  `

  const metricsResult = await executeQuery(metricsQuery, [
    ...tenantFilter.params,
    timeRange.startDate,
    timeRange.endDate
  ])

  const metrics = metricsResult.rows[0]
  const totalLeads = parseInt(metrics.total_leads) || 0
  const conversions = parseInt(metrics.conversions) || 0

  // Trends query
  const interval = granularity === 'daily' ? '1 day' : granularity === 'weekly' ? '1 week' : '1 month'
  const trendsQuery = `
    WITH date_series AS (
      SELECT generate_series(
        DATE_TRUNC('${granularity}', $2::timestamp),
        DATE_TRUNC('${granularity}', $3::timestamp),
        INTERVAL '${interval}'
      ) as period_date
    ),
    lead_trends AS (
      SELECT
        DATE_TRUNC('${granularity}', l.created_at) as period_date,
        COUNT(*) as new_leads,
        COUNT(*) FILTER (WHERE l.quality_score >= 70) as qualified_leads,
        COUNT(*) FILTER (WHERE l.status = 'closed_won') as conversions,
        AVG(l.quality_score) as avg_quality_score
      FROM leads l
      WHERE ${tenantFilter.baseWhereClause}
        AND l.created_at BETWEEN $2 AND $3
      GROUP BY DATE_TRUNC('${granularity}', l.created_at)
    )
    SELECT
      ds.period_date,
      COALESCE(lt.new_leads, 0) as new_leads,
      COALESCE(lt.qualified_leads, 0) as qualified_leads,
      COALESCE(lt.conversions, 0) as conversions,
      COALESCE(lt.avg_quality_score, 0) as avg_quality_score
    FROM date_series ds
    LEFT JOIN lead_trends lt ON ds.period_date = lt.period_date
    ORDER BY ds.period_date
  `

  const trendsResult = await executeQuery(trendsQuery, [
    ...tenantFilter.params,
    timeRange.startDate,
    timeRange.endDate
  ])

  // Segmentation data
  let segmentation: any = {
    byStatus: {},
    bySource: {},
    byIndustry: {},
    byUser: {}
  }

  if (includeSegmentation) {
    // By status
    const statusQuery = `
      SELECT status, COUNT(*) as count
      FROM leads l
      WHERE ${tenantFilter.baseWhereClause}
      GROUP BY status
    `
    const statusResult = await executeQuery(statusQuery, tenantFilter.params)
    segmentation.byStatus = statusResult.rows.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count)
      return acc
    }, {})

    // By source
    const sourceQuery = `
      SELECT COALESCE(ls.name, 'Unknown') as source_name, COUNT(*) as count
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE ${tenantFilter.baseWhereClause}
      GROUP BY ls.name
    `
    const sourceResult = await executeQuery(sourceQuery, tenantFilter.params)
    segmentation.bySource = sourceResult.rows.reduce((acc, row) => {
      acc[row.source_name] = parseInt(row.count)
      return acc
    }, {})

    // By industry
    const industryQuery = `
      SELECT COALESCE(industry, 'Unknown') as industry, COUNT(*) as count
      FROM leads l
      WHERE ${tenantFilter.baseWhereClause}
      GROUP BY industry
    `
    const industryResult = await executeQuery(industryQuery, tenantFilter.params)
    segmentation.byIndustry = industryResult.rows.reduce((acc, row) => {
      acc[row.industry] = parseInt(row.count)
      return acc
    }, {})

    // By user (if user-level access)
    if (context.userRole === 'admin' || context.userRole === 'super_admin') {
      const userQuery = `
        SELECT
          COALESCE(u.name, 'Unassigned') as user_name,
          COUNT(*) as leads,
          COUNT(*) FILTER (WHERE l.status = 'closed_won') as conversions
        FROM leads l
        LEFT JOIN users u ON l.assigned_to = u.id
        WHERE l.tenant_id = $1
        GROUP BY u.name
      `
      const userResult = await executeQuery(userQuery, [context.tenantId])
      segmentation.byUser = userResult.rows.reduce((acc, row) => {
        acc[row.user_name] = {
          leads: parseInt(row.leads),
          conversions: parseInt(row.conversions)
        }
        return acc
      }, {})
    }
  }

  return {
    totalLeads,
    newLeadsThisPeriod: parseInt(metrics.new_leads_period) || 0,
    qualifiedLeads: parseInt(metrics.qualified_leads) || 0,
    conversionRate: totalLeads > 0 ? Math.round((conversions / totalLeads) * 100) : 0,
    avgQualityScore: Math.round(parseFloat(metrics.avg_quality_score) || 0),
    avgTimeToContact: Math.round(parseFloat(metrics.avg_time_to_contact) || 0),
    trends: trendsResult.rows.map(row => ({
      date: row.period_date,
      newLeads: parseInt(row.new_leads),
      qualifiedLeads: parseInt(row.qualified_leads),
      conversions: parseInt(row.conversions),
      qualityScore: Math.round(parseFloat(row.avg_quality_score) || 0)
    })),
    segmentation
  }
}

async function getActivityMetrics(
  context: any,
  timeRange: any,
  granularity: string
): Promise<TenantAnalytics['activityMetrics']> {
  // Activity metrics (simplified since we may not have full activity tracking)
  const activitiesQuery = `
    SELECT
      COUNT(*) as total_activities,
      COUNT(*) FILTER (WHERE activity_type = 'email_sent') as emails_sent,
      COUNT(*) FILTER (WHERE activity_type = 'phone_call') as calls_made,
      COUNT(*) FILTER (WHERE activity_type = 'meeting_scheduled') as meetings_scheduled
    FROM lead_activities la
    JOIN leads l ON la.lead_id = l.id
    WHERE l.tenant_id = $1
      AND la.created_at BETWEEN $2 AND $3
  `

  let activityMetrics = {
    totalActivities: 0,
    emailsSent: 0,
    callsMade: 0,
    meetingsScheduled: 0,
    responseRate: 0,
    trends: []
  }

  try {
    const result = await executeQuery(activitiesQuery, [context.tenantId, timeRange.startDate, timeRange.endDate])
    const activity = result.rows[0]

    activityMetrics = {
      totalActivities: parseInt(activity.total_activities) || 0,
      emailsSent: parseInt(activity.emails_sent) || 0,
      callsMade: parseInt(activity.calls_made) || 0,
      meetingsScheduled: parseInt(activity.meetings_scheduled) || 0,
      responseRate: 0, // Would calculate from response tracking
      trends: [] // Would build time series
    }
  } catch (error) {
    console.log('Activities table may not exist, using defaults')
  }

  return activityMetrics
}

async function getUsageMetrics(tenantId: string): Promise<TenantAnalytics['usageMetrics']> {
  const usageQuery = `
    SELECT
      settings->'limits' as limits,
      usage->'current' as current_usage
    FROM tenants
    WHERE id = $1
  `

  const result = await executeQuery(usageQuery, [tenantId])
  const tenant = result.rows[0]

  const limits = tenant?.limits || {
    leads: 1000,
    campaigns: 10,
    exports: 50,
    aiOperations: 500
  }

  const currentUsage = tenant?.current_usage || {
    leads: 0,
    campaigns: 0,
    exports: 0,
    aiOperations: 0
  }

  const utilizationPercent = {
    leads: Math.round((currentUsage.leads / limits.leads) * 100),
    campaigns: Math.round((currentUsage.campaigns / limits.campaigns) * 100),
    exports: Math.round((currentUsage.exports / limits.exports) * 100),
    aiOperations: Math.round((currentUsage.aiOperations / limits.aiOperations) * 100)
  }

  // Project monthly usage based on current rate
  const daysInMonth = 30
  const currentDay = new Date().getDate()
  const projectionMultiplier = daysInMonth / currentDay

  const projectedMonthlyUsage = {
    leads: Math.round(currentUsage.leads * projectionMultiplier),
    campaigns: Math.round(currentUsage.campaigns * projectionMultiplier),
    exports: Math.round(currentUsage.exports * projectionMultiplier),
    aiOperations: Math.round(currentUsage.aiOperations * projectionMultiplier)
  }

  return {
    currentUsage,
    limits,
    utilizationPercent,
    projectedMonthlyUsage
  }
}

async function getPerformanceMetrics(
  context: any,
  timeRange: any
): Promise<TenantAnalytics['performanceMetrics']> {
  const tenantFilter = TenantSecurityMiddleware.buildTenantResourceFilter(context)

  // Performance calculations
  const performanceQuery = `
    SELECT
      COUNT(DISTINCT l.id) as total_leads,
      COUNT(DISTINCT l.assigned_to) as active_users,
      AVG(l.quality_score) as avg_quality,
      COUNT(*) FILTER (WHERE l.company_description IS NOT NULL AND l.company_description != '') as complete_data_count,
      COUNT(DISTINCT ld.duplicate_lead_id) as duplicate_count
    FROM leads l
    LEFT JOIN lead_duplicates ld ON l.id = ld.duplicate_lead_id
    WHERE ${tenantFilter.baseWhereClause}
      AND l.created_at BETWEEN $2 AND $3
  `

  const result = await executeQuery(performanceQuery, [
    ...tenantFilter.params,
    timeRange.startDate,
    timeRange.endDate
  ])

  const perf = result.rows[0]
  const totalLeads = parseInt(perf.total_leads) || 0
  const activeUsers = parseInt(perf.active_users) || 1

  return {
    efficiency: {
      leadsPerUser: Math.round(totalLeads / activeUsers),
      activitiesPerLead: 0, // Would calculate from activities
      conversionVelocity: 0, // Would calculate from conversion times
      responseTimeAvg: 0 // Would calculate from response tracking
    },
    quality: {
      duplicateRate: totalLeads > 0 ? Math.round((parseInt(perf.duplicate_count) / totalLeads) * 100) : 0,
      dataCompleteness: totalLeads > 0 ? Math.round((parseInt(perf.complete_data_count) / totalLeads) * 100) : 0,
      scoreDistribution: {} // Would build score distribution
    },
    roi: {
      estimatedRevenue: 0, // Would calculate from conversions and deal values
      costPerLead: 0, // Would need cost tracking
      ltv: 0, // Would need customer value tracking
      paybackPeriod: 0 // Would calculate from cost and revenue
    }
  }
}

async function getComparisons(context: any, timeRange: any): Promise<TenantAnalytics['comparisons']> {
  // Calculate previous period for comparison
  const periodDuration = new Date(timeRange.endDate).getTime() - new Date(timeRange.startDate).getTime()
  const previousPeriodStart = new Date(new Date(timeRange.startDate).getTime() - periodDuration)
  const previousPeriodEnd = new Date(timeRange.startDate)

  const currentStats = await TenantResourceManager.getTenantLeadStats(context.tenantId)

  // Get previous period stats (simplified)
  const previousStatsQuery = `
    SELECT
      COUNT(*) as total_leads,
      COUNT(*) FILTER (WHERE status = 'closed_won') as conversions,
      AVG(quality_score) as avg_quality
    FROM leads
    WHERE tenant_id = $1
      AND created_at BETWEEN $2 AND $3
  `

  const previousResult = await executeQuery(previousStatsQuery, [
    context.tenantId,
    previousPeriodStart.toISOString(),
    previousPeriodEnd.toISOString()
  ])

  const previousStats = previousResult.rows[0]

  return {
    previousPeriod: {
      leadsChange: calculatePercentChange(currentStats.total_leads, previousStats.total_leads),
      conversionsChange: calculatePercentChange(currentStats.won_leads, previousStats.conversions),
      qualityChange: calculatePercentChange(currentStats.avg_quality_score, previousStats.avg_quality),
      activityChange: 0 // Would calculate from activity data
    }
  }
}

function calculatePercentChange(current: number, previous: number): number {
  if (!previous || previous === 0) return current > 0 ? 100 : 0
  return Math.round(((current - previous) / previous) * 100)
}

function generateRecommendations(analytics: TenantAnalytics): TenantAnalytics['recommendations'] {
  const recommendations = []

  // Usage optimization
  if (analytics.usageMetrics.utilizationPercent.leads > 80) {
    recommendations.push({
      category: 'usage' as const,
      priority: 'high' as const,
      title: 'Lead Limit Approaching',
      description: 'You are using 80%+ of your lead quota',
      expectedImpact: 'Avoid service interruption',
      actionItems: ['Consider upgrading plan', 'Archive old leads', 'Clean up duplicates']
    })
  }

  // Quality optimization
  if (analytics.leadMetrics.avgQualityScore < 60) {
    recommendations.push({
      category: 'quality' as const,
      priority: 'medium' as const,
      title: 'Improve Lead Quality',
      description: 'Average quality score is below optimal range',
      expectedImpact: 'Increase conversion rates by 15-25%',
      actionItems: ['Review lead sources', 'Enhance scoring criteria', 'Implement better filtering']
    })
  }

  // Performance optimization
  if (analytics.performanceMetrics.quality.duplicateRate > 10) {
    recommendations.push({
      category: 'optimization' as const,
      priority: 'medium' as const,
      title: 'Reduce Duplicate Leads',
      description: `${analytics.performanceMetrics.quality.duplicateRate}% duplicate rate detected`,
      expectedImpact: 'Improve data quality and team efficiency',
      actionItems: ['Run deduplication process', 'Implement better lead validation', 'Review import processes']
    })
  }

  // Growth optimization
  if (analytics.leadMetrics.conversionRate > 0 && analytics.leadMetrics.conversionRate < 10) {
    recommendations.push({
      category: 'growth' as const,
      priority: 'high' as const,
      title: 'Optimize Conversion Process',
      description: 'Conversion rate has room for improvement',
      expectedImpact: 'Potential 2-3x increase in conversions',
      actionItems: ['Analyze conversion bottlenecks', 'Improve follow-up processes', 'Enhance lead nurturing']
    })
  }

  return recommendations
}

function generateAlerts(analytics: TenantAnalytics): TenantAnalytics['alerts'] {
  const alerts = []

  // Usage alerts
  if (analytics.usageMetrics.utilizationPercent.leads > 90) {
    alerts.push({
      type: 'error' as const,
      message: 'Lead quota 90% full - upgrade or clean up soon',
      action: 'upgrade_plan',
      severity: 9
    })
  } else if (analytics.usageMetrics.utilizationPercent.leads > 75) {
    alerts.push({
      type: 'warning' as const,
      message: 'Lead quota 75% full - consider cleanup or upgrade',
      severity: 6
    })
  }

  // Performance alerts
  if (analytics.performanceMetrics.quality.duplicateRate > 15) {
    alerts.push({
      type: 'warning' as const,
      message: `High duplicate rate detected: ${analytics.performanceMetrics.quality.duplicateRate}%`,
      action: 'run_deduplication',
      severity: 7
    })
  }

  // Quality alerts
  if (analytics.leadMetrics.avgQualityScore < 50) {
    alerts.push({
      type: 'warning' as const,
      message: 'Average lead quality score is below 50',
      action: 'review_sources',
      severity: 5
    })
  }

  // Success alerts
  if (analytics.leadMetrics.conversionRate > 20) {
    alerts.push({
      type: 'success' as const,
      message: `Excellent conversion rate: ${analytics.leadMetrics.conversionRate}%`,
      severity: 1
    })
  }

  return alerts.sort((a, b) => b.severity - a.severity)
}