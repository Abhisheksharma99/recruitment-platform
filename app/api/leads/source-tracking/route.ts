import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface SourceTrackingRequest {
  analysis: {
    timeRange?: {
      startDate: string
      endDate: string
    }
    granularity?: 'daily' | 'weekly' | 'monthly'
    metrics?: string[]
    comparisons?: {
      sources?: boolean
      platforms?: boolean
      timeComparison?: boolean
    }
  }
  attribution: {
    model?: 'first_touch' | 'last_touch' | 'multi_touch' | 'weighted'
    touchpointWindow?: number // days
    includeInfluencers?: boolean
  }
  performance: {
    includeConversionMetrics?: boolean
    includeQualityMetrics?: boolean
    includeEngagementMetrics?: boolean
    includeROIMetrics?: boolean
  }
}

interface SourcePerformance {
  sourceId: string
  sourceName: string
  platform?: string
  metrics: {
    // Volume metrics
    totalLeads: number
    newLeads: number
    qualifiedLeads: number
    conversionRate: number

    // Quality metrics
    avgQualityScore: number
    avgMatchScore: number
    avgHiringLikelihood: number
    highQualityLeadsPercent: number

    // Engagement metrics
    avgEngagementScore: number
    responseRate: number
    meetingBookedRate: number
    activeLeads: number

    // Outcome metrics
    closedWonLeads: number
    closedLostLeads: number
    avgDealSize: number
    totalRevenue: number

    // Efficiency metrics
    costPerLead?: number
    timeToQualify: number
    timeToClose: number
    leadVelocity: number
  }
  trends: {
    leadVolumeTrend: number // percentage change
    qualityTrend: number
    conversionTrend: number
  }
  attribution: {
    firstTouchCount: number
    lastTouchCount: number
    assistedConversions: number
    influenceScore: number
  }
}

interface SourceAttribution {
  journey: {
    leadId: string
    companyName: string
    touchpoints: Array<{
      sourceId: string
      sourceName: string
      platform: string
      timestamp: string
      touchType: 'discovery' | 'engagement' | 'conversion'
      influenceWeight: number
    }>
    firstTouch: {
      sourceId: string
      sourceName: string
      timestamp: string
    }
    lastTouch: {
      sourceId: string
      sourceName: string
      timestamp: string
    }
    conversionPath: string[]
    journeyDuration: number // days
  }
}

interface SourceTrackingResult {
  overview: {
    totalSources: number
    totalLeads: number
    timeRange: { startDate: string, endDate: string }
    analysisDate: string
  }
  sourcePerformance: SourcePerformance[]
  attribution: {
    modelUsed: string
    conversionPaths: {
      path: string[]
      count: number
      conversionRate: number
      avgDealSize: number
    }[]
    touchpointAnalysis: {
      sourceId: string
      sourceName: string
      firstTouchPercent: number
      lastTouchPercent: number
      assistedPercent: number
      overallInfluence: number
    }[]
  }
  insights: {
    topPerformingSources: string[]
    underperformingSources: string[]
    emergingOpportunities: string[]
    recommendations: string[]
  }
  trends: {
    volumeTrends: Array<{
      date: string
      sourceBreakdown: Record<string, number>
    }>
    qualityTrends: Array<{
      date: string
      avgQualityBySource: Record<string, number>
    }>
    conversionTrends: Array<{
      date: string
      conversionBySource: Record<string, number>
    }>
  }
}

export async function GET(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'source_tracking_analytics',
    estimatedTokens: 100,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    console.log('📊 Source Tracking Analytics API Started')

    const { searchParams } = new URL(request.url)

    // Parse request parameters
    const timeRange = {
      startDate: searchParams.get('startDate') || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: searchParams.get('endDate') || new Date().toISOString()
    }

    const granularity = (searchParams.get('granularity') as 'daily' | 'weekly' | 'monthly') || 'daily'
    const attributionModel = (searchParams.get('attribution') as 'first_touch' | 'last_touch' | 'multi_touch') || 'last_touch'

    console.log(`Analyzing source performance from ${timeRange.startDate} to ${timeRange.endDate}`)

    // Get source performance data
    const sourcePerformance = await getSourcePerformance(user.tenantId!, timeRange)

    // Get attribution analysis
    const attributionAnalysis = await getAttributionAnalysis(user.tenantId!, timeRange, attributionModel)

    // Get trend data
    const trends = await getTrendAnalysis(user.tenantId!, timeRange, granularity)

    // Generate insights and recommendations
    const insights = generateInsights(sourcePerformance, attributionAnalysis)

    const result: SourceTrackingResult = {
      overview: {
        totalSources: sourcePerformance.length,
        totalLeads: sourcePerformance.reduce((sum, s) => sum + s.metrics.totalLeads, 0),
        timeRange,
        analysisDate: new Date().toISOString()
      },
      sourcePerformance,
      attribution: attributionAnalysis,
      insights,
      trends
    }

    console.log(`✅ Source tracking analysis completed for ${sourcePerformance.length} sources`)

    return NextResponse.json({
      success: true,
      result
    })

  } catch (error) {
    console.error('❌ Error in source tracking:', error)
    return NextResponse.json({
      error: "Source tracking analysis failed"
    }, { status: 500 })
  }
}

async function getSourcePerformance(tenantId: string, timeRange: any): Promise<SourcePerformance[]> {
  const query = `
    WITH source_metrics AS (
      SELECT
        COALESCE(l.source_id, 'unknown') as source_id,
        COALESCE(ls.name, 'Unknown Source') as source_name,
        COALESCE(l.platform, 'Unknown') as platform,
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE l.created_at >= $2) as new_leads,
        COUNT(*) FILTER (WHERE l.quality_score >= 70) as qualified_leads,
        AVG(l.quality_score) as avg_quality_score,
        AVG(l.match_score) as avg_match_score,
        AVG(l.hiring_likelihood) as avg_hiring_likelihood,
        AVG(l.engagement_score) as avg_engagement_score,
        COUNT(*) FILTER (WHERE l.status = 'closed_won') as closed_won_leads,
        COUNT(*) FILTER (WHERE l.status = 'closed_lost') as closed_lost_leads,
        COUNT(*) FILTER (WHERE l.status IN ('contacted', 'qualified', 'proposal', 'negotiation')) as active_leads,
        COUNT(*) FILTER (WHERE l.last_contacted_at IS NOT NULL) as contacted_leads,
        AVG(EXTRACT(EPOCH FROM (l.updated_at - l.created_at)) / 86400) as avg_time_to_qualify,
        COUNT(*) FILTER (WHERE l.quality_score >= 80) as high_quality_leads
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1
        AND l.created_at BETWEEN $2 AND $3
      GROUP BY l.source_id, ls.name, l.platform
    ),
    source_trends AS (
      SELECT
        source_id,
        COUNT(*) FILTER (WHERE created_at >= $3 - INTERVAL '30 days') as recent_leads,
        COUNT(*) FILTER (WHERE created_at >= $3 - INTERVAL '60 days' AND created_at < $3 - INTERVAL '30 days') as previous_leads
      FROM leads
      WHERE tenant_id = $1
      GROUP BY source_id
    )
    SELECT
      sm.*,
      st.recent_leads,
      st.previous_leads,
      CASE
        WHEN st.previous_leads > 0 THEN
          ROUND(((st.recent_leads - st.previous_leads) * 100.0 / st.previous_leads), 2)
        ELSE 0
      END as lead_volume_trend
    FROM source_metrics sm
    LEFT JOIN source_trends st ON sm.source_id = st.source_id
    ORDER BY sm.total_leads DESC
  `

  const result = await executeQuery(query, [tenantId, timeRange.startDate, timeRange.endDate])

  return result.rows.map(row => ({
    sourceId: row.source_id,
    sourceName: row.source_name,
    platform: row.platform,
    metrics: {
      totalLeads: parseInt(row.total_leads) || 0,
      newLeads: parseInt(row.new_leads) || 0,
      qualifiedLeads: parseInt(row.qualified_leads) || 0,
      conversionRate: row.total_leads > 0 ? Math.round((row.qualified_leads / row.total_leads) * 100) : 0,

      avgQualityScore: Math.round(parseFloat(row.avg_quality_score) || 0),
      avgMatchScore: Math.round(parseFloat(row.avg_match_score) || 0),
      avgHiringLikelihood: Math.round((parseFloat(row.avg_hiring_likelihood) || 0) * 100),
      highQualityLeadsPercent: row.total_leads > 0 ? Math.round((row.high_quality_leads / row.total_leads) * 100) : 0,

      avgEngagementScore: Math.round(parseFloat(row.avg_engagement_score) || 0),
      responseRate: row.contacted_leads > 0 ? Math.round((row.contacted_leads / row.total_leads) * 100) : 0,
      meetingBookedRate: 0, // Would calculate from activities
      activeLeads: parseInt(row.active_leads) || 0,

      closedWonLeads: parseInt(row.closed_won_leads) || 0,
      closedLostLeads: parseInt(row.closed_lost_leads) || 0,
      avgDealSize: 0, // Would calculate from deal values
      totalRevenue: 0, // Would calculate from closed won deals

      timeToQualify: Math.round(parseFloat(row.avg_time_to_qualify) || 0),
      timeToClose: 0, // Would calculate from closed deals
      leadVelocity: row.total_leads > 0 ? Math.round(row.total_leads / 30) : 0 // leads per day
    },
    trends: {
      leadVolumeTrend: parseFloat(row.lead_volume_trend) || 0,
      qualityTrend: 0, // Would calculate quality trend
      conversionTrend: 0 // Would calculate conversion trend
    },
    attribution: {
      firstTouchCount: 0, // Will be calculated in attribution analysis
      lastTouchCount: parseInt(row.total_leads) || 0,
      assistedConversions: 0,
      influenceScore: 1.0
    }
  }))
}

async function getAttributionAnalysis(tenantId: string, timeRange: any, model: string) {
  // Get conversion paths
  const pathsQuery = `
    WITH lead_sources AS (
      SELECT
        l.id as lead_id,
        l.company_name,
        l.source_id,
        ls.name as source_name,
        l.platform,
        l.created_at,
        l.status,
        CASE WHEN l.status = 'closed_won' THEN 1 ELSE 0 END as converted
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1
        AND l.created_at BETWEEN $2 AND $3
    )
    SELECT
      source_id,
      source_name,
      COUNT(*) as total_leads,
      SUM(converted) as conversions,
      CASE WHEN COUNT(*) > 0 THEN ROUND((SUM(converted) * 100.0 / COUNT(*)), 2) ELSE 0 END as conversion_rate
    FROM lead_sources
    GROUP BY source_id, source_name
    ORDER BY conversions DESC, total_leads DESC
  `

  const pathsResult = await executeQuery(pathsQuery, [tenantId, timeRange.startDate, timeRange.endDate])

  // Build conversion paths (simplified for demo)
  const conversionPaths = pathsResult.rows.map(row => ({
    path: [row.source_name],
    count: parseInt(row.total_leads),
    conversionRate: parseFloat(row.conversion_rate),
    avgDealSize: 0 // Would calculate from actual deal data
  }))

  // Build touchpoint analysis
  const touchpointAnalysis = pathsResult.rows.map(row => ({
    sourceId: row.source_id,
    sourceName: row.source_name,
    firstTouchPercent: model === 'first_touch' ? 100 : 0,
    lastTouchPercent: model === 'last_touch' ? 100 : 0,
    assistedPercent: model === 'multi_touch' ? 50 : 0,
    overallInfluence: 1.0
  }))

  return {
    modelUsed: model,
    conversionPaths,
    touchpointAnalysis
  }
}

async function getTrendAnalysis(tenantId: string, timeRange: any, granularity: string) {
  // Whitelist granularity to prevent SQL injection
  const granularityMap: Record<string, { truncUnit: string, interval: string }> = {
    'daily': { truncUnit: 'day', interval: '1 day' },
    'weekly': { truncUnit: 'week', interval: '1 week' },
    'monthly': { truncUnit: 'month', interval: '1 month' },
  }
  const safeGranularity = granularityMap[granularity] || granularityMap['daily']

  const trendsQuery = `
    WITH date_series AS (
      SELECT generate_series(
        DATE_TRUNC('${safeGranularity.truncUnit}', $2::timestamp),
        DATE_TRUNC('${safeGranularity.truncUnit}', $3::timestamp),
        INTERVAL '${safeGranularity.interval}'
      ) as period_date
    ),
    lead_stats AS (
      SELECT
        DATE_TRUNC('${safeGranularity.truncUnit}', l.created_at) as period_date,
        COALESCE(ls.name, 'Unknown') as source_name,
        COUNT(*) as lead_count,
        AVG(l.quality_score) as avg_quality,
        COUNT(*) FILTER (WHERE l.status = 'closed_won') as conversions
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1
        AND l.created_at BETWEEN $2 AND $3
      GROUP BY DATE_TRUNC('${safeGranularity.truncUnit}', l.created_at), ls.name
    )
    SELECT
      ds.period_date as date,
      COALESCE(
        json_object_agg(
          ls.source_name,
          ls.lead_count
        ) FILTER (WHERE ls.source_name IS NOT NULL),
        '{}'::json
      ) as source_breakdown,
      COALESCE(
        json_object_agg(
          ls.source_name,
          ROUND(ls.avg_quality)
        ) FILTER (WHERE ls.source_name IS NOT NULL AND ls.avg_quality IS NOT NULL),
        '{}'::json
      ) as quality_breakdown,
      COALESCE(
        json_object_agg(
          ls.source_name,
          ls.conversions
        ) FILTER (WHERE ls.source_name IS NOT NULL),
        '{}'::json
      ) as conversion_breakdown
    FROM date_series ds
    LEFT JOIN lead_stats ls ON ds.period_date = ls.period_date
    GROUP BY ds.period_date
    ORDER BY ds.period_date
  `

  const trendsResult = await executeQuery(trendsQuery, [tenantId, timeRange.startDate, timeRange.endDate])

  return {
    volumeTrends: trendsResult.rows.map(row => ({
      date: row.date,
      sourceBreakdown: row.source_breakdown || {}
    })),
    qualityTrends: trendsResult.rows.map(row => ({
      date: row.date,
      avgQualityBySource: row.quality_breakdown || {}
    })),
    conversionTrends: trendsResult.rows.map(row => ({
      date: row.date,
      conversionBySource: row.conversion_breakdown || {}
    }))
  }
}

function generateInsights(sourcePerformance: SourcePerformance[], attributionAnalysis: any) {
  const topPerformingSources = sourcePerformance
    .filter(s => s.metrics.totalLeads >= 5) // Minimum threshold
    .sort((a, b) => (b.metrics.conversionRate * b.metrics.avgQualityScore) - (a.metrics.conversionRate * a.metrics.avgQualityScore))
    .slice(0, 3)
    .map(s => s.sourceName)

  const underperformingSources = sourcePerformance
    .filter(s => s.metrics.totalLeads >= 10 && s.metrics.conversionRate < 20)
    .map(s => s.sourceName)

  const emergingOpportunities = sourcePerformance
    .filter(s => s.trends.leadVolumeTrend > 50 && s.metrics.avgQualityScore > 70)
    .map(s => s.sourceName)

  const recommendations = []

  if (topPerformingSources.length > 0) {
    recommendations.push(`Focus investment on top-performing sources: ${topPerformingSources.join(', ')}`)
  }

  if (underperformingSources.length > 0) {
    recommendations.push(`Review and optimize underperforming sources: ${underperformingSources.join(', ')}`)
  }

  if (emergingOpportunities.length > 0) {
    recommendations.push(`Scale up emerging opportunities: ${emergingOpportunities.join(', ')}`)
  }

  // Quality-based recommendations
  const lowQualitySources = sourcePerformance
    .filter(s => s.metrics.totalLeads >= 10 && s.metrics.avgQualityScore < 60)

  if (lowQualitySources.length > 0) {
    recommendations.push(`Improve lead quality filters for: ${lowQualitySources.map(s => s.sourceName).join(', ')}`)
  }

  // Volume-based recommendations
  const highVolumeLowConversion = sourcePerformance
    .filter(s => s.metrics.totalLeads >= 20 && s.metrics.conversionRate < 15)

  if (highVolumeLowConversion.length > 0) {
    recommendations.push(`Optimize conversion process for high-volume sources: ${highVolumeLowConversion.map(s => s.sourceName).join(', ')}`)
  }

  return {
    topPerformingSources,
    underperformingSources,
    emergingOpportunities,
    recommendations
  }
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'source_tracking_update',
    estimatedTokens: 50,
    maxRequestsPerMinute: 30
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    console.log('🔄 Source Tracking Update API Started')

    const requestData = await request.json()
    const { action, sourceId, updates } = requestData

    switch (action) {
      case 'update_source_config':
        await updateSourceConfiguration(sourceId, updates, user.tenantId!)
        break

      case 'update_attribution_settings':
        await updateAttributionSettings(updates, user.tenantId!)
        break

      case 'refresh_source_data':
        await refreshSourceData(sourceId, user.tenantId!)
        break

      default:
        return NextResponse.json({
          error: `Unknown action: ${action}`
        }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      message: `Source tracking ${action} completed successfully`
    })

  } catch (error) {
    console.error('❌ Error in source tracking update:', error)
    return NextResponse.json({
      error: "Source tracking update failed"
    }, { status: 500 })
  }
}

async function updateSourceConfiguration(sourceId: string, updates: any, tenantId: string): Promise<void> {
  // Update source configuration in lead_sources table
  await executeQuery(`
    UPDATE lead_sources
    SET
      configuration = COALESCE(configuration, '{}')::jsonb || $1::jsonb,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = $2 AND tenant_id = $3
  `, [JSON.stringify(updates), sourceId, tenantId])
}

async function updateAttributionSettings(updates: any, tenantId: string): Promise<void> {
  // Store attribution settings (would typically go in a tenant_settings table)
  console.log(`Updating attribution settings for tenant ${tenantId}:`, updates)
}

async function refreshSourceData(sourceId: string, tenantId: string): Promise<void> {
  // Trigger a refresh of source data and metrics
  console.log(`Refreshing source data for ${sourceId} in tenant ${tenantId}`)
}