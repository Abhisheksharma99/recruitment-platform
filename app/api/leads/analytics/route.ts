import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface AnalyticsFilter {
  dateRange: string // '7d', '30d', '90d', '1y', 'all'
  sources?: string[]
  industries?: string[]
  priorities?: string[]
  assignedTo?: string
}

interface LeadAnalytics {
  overview: {
    totalLeads: number
    newLeadsThisMonth: number
    totalValue: number
    avgQualityScore: number
    conversionRate: number
    responseRate: number
    totalHiringPosts: number
    avgLeadScore: number
    avgEngagementScore: number
  }
  pipeline: {
    new: number
    qualified: number
    contacted: number
    interested: number
    proposalSent: number
    closedWon: number
    closedLost: number
  }
  trends: {
    date: string
    newLeads: number
    qualifiedLeads: number
    wonDeals: number
    totalValue: number
    hiringPosts: number
  }[]
  sources: {
    source: string
    leads: number
    conversionRate: number
    avgQualityScore: number
    avgLeadScore: number
    hiringPosts: number
    platforms: string[]
  }[]
  platforms: {
    platform: string
    leads: number
    hiringPosts: number
    avgConfidence: number
    avgEngagement: number
  }[]
  industries: {
    industry: string
    leads: number
    avgValue: number
    winRate: number
  }[]
  urgency: {
    urgent: number
    high: number
    medium: number
    low: number
  }
  techStack: {
    technology: string
    occurrences: number
    avgLeadScore: number
  }[]
  performance: {
    avgTimeToContact: number
    avgTimeToClose: number
    topPerformer: string
    totalActivities: number
  }
  forecast: {
    predictedWins: number
    predictedValue: number
    confidenceLevel: number
  }
}

export async function GET(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_analytics',
    estimatedTokens: 100,
    maxRequestsPerMinute: 30
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('📊 Lead Analytics API Started')

    const { searchParams } = new URL(request.url)
    const filters: AnalyticsFilter = {
      dateRange: searchParams.get('dateRange') || '30d',
      sources: searchParams.get('sources')?.split(',') || undefined,
      industries: searchParams.get('industries')?.split(',') || undefined,
      priorities: searchParams.get('priorities')?.split(',') || undefined,
      assignedTo: searchParams.get('assignedTo') || undefined
    }

    console.log(`Fetching analytics for user: ${user.email} with filters:`, filters)

    // Calculate date range
    const now = new Date()
    let startDate: Date

    switch (filters.dateRange) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        break
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
        break
      case '1y':
        startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000)
        break
      default:
        startDate = new Date('2020-01-01')
    }

    // Build parameterized filters
    const queryParams: any[] = [user.tenantId]
    let paramIndex = 2
    let dateFilter = ''
    let dateFilterHP = ''

    if (filters.dateRange !== 'all') {
      dateFilter = ` AND l.created_at >= $${paramIndex}`
      dateFilterHP = ` AND hp.created_at >= $${paramIndex}`
      queryParams.push(startDate.toISOString())
      paramIndex++
    }

    let additionalFilters = ''
    if (filters.sources && filters.sources.length > 0) {
      additionalFilters += ` AND ls.type = ANY($${paramIndex})`
      queryParams.push(filters.sources)
      paramIndex++
    }
    if (filters.industries && filters.industries.length > 0) {
      additionalFilters += ` AND l.industry = ANY($${paramIndex})`
      queryParams.push(filters.industries)
      paramIndex++
    }
    if (filters.priorities && filters.priorities.length > 0) {
      additionalFilters += ` AND l.priority = ANY($${paramIndex})`
      queryParams.push(filters.priorities)
      paramIndex++
    }
    if (filters.assignedTo) {
      additionalFilters += ` AND l.assigned_to = $${paramIndex}`
      queryParams.push(filters.assignedTo)
      paramIndex++
    }

    // Overview Analytics
    const overviewQuery = `
      SELECT
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE l.created_at >= CURRENT_DATE - INTERVAL '30 days') as new_leads_this_month,
        COALESCE(SUM(CASE
          WHEN l.budget_estimate ~ '^[0-9]+' THEN
            CAST(REGEXP_REPLACE(l.budget_estimate, '[^0-9]', '', 'g') AS INTEGER)
          ELSE 0
        END), 0) as total_value,
        COALESCE(AVG(l.quality_score), 0) as avg_quality_score,
        COALESCE(AVG(l.lead_score), 0) as avg_lead_score,
        COALESCE(AVG(l.engagement_score), 0) as avg_engagement_score,
        CASE
          WHEN COUNT(*) > 0 THEN
            ROUND((COUNT(*) FILTER (WHERE l.status = 'closed_won') * 100.0 / COUNT(*)), 2)
          ELSE 0
        END as conversion_rate,
        CASE
          WHEN COUNT(*) FILTER (WHERE l.status IN ('contacted', 'interested', 'proposal_sent', 'closed_won', 'closed_lost')) > 0 THEN
            ROUND((COUNT(*) FILTER (WHERE l.status IN ('interested', 'proposal_sent', 'closed_won')) * 100.0 /
                   COUNT(*) FILTER (WHERE l.status IN ('contacted', 'interested', 'proposal_sent', 'closed_won', 'closed_lost'))), 2)
          ELSE 0
        END as response_rate,
        (
          SELECT COUNT(*)
          FROM hiring_posts hp
          WHERE hp.tenant_id = $1 ${dateFilterHP}
        ) as total_hiring_posts
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const overviewResult = await executeQuery(overviewQuery, queryParams)
    const overview = overviewResult.rows[0] || {}

    // Pipeline Analytics
    const pipelineQuery = `
      SELECT
        COUNT(*) FILTER (WHERE l.status = 'new') as new,
        COUNT(*) FILTER (WHERE l.status = 'qualified') as qualified,
        COUNT(*) FILTER (WHERE l.status = 'contacted') as contacted,
        COUNT(*) FILTER (WHERE l.status = 'interested') as interested,
        COUNT(*) FILTER (WHERE l.status = 'proposal_sent') as proposal_sent,
        COUNT(*) FILTER (WHERE l.status = 'closed_won') as closed_won,
        COUNT(*) FILTER (WHERE l.status = 'closed_lost') as closed_lost
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const pipelineResult = await executeQuery(pipelineQuery, queryParams)
    const pipeline = pipelineResult.rows[0] || {}

    // Trends Analytics (last 30 days) - uses only tenant_id and additional filters (not date filter)
    const trendsParams: any[] = [user.tenantId]
    let trendsParamIndex = 2
    let trendsAdditionalFilters = ''
    if (filters.sources && filters.sources.length > 0) {
      trendsAdditionalFilters += ` AND ls.type = ANY($${trendsParamIndex})`
      trendsParams.push(filters.sources)
      trendsParamIndex++
    }
    if (filters.industries && filters.industries.length > 0) {
      trendsAdditionalFilters += ` AND l.industry = ANY($${trendsParamIndex})`
      trendsParams.push(filters.industries)
      trendsParamIndex++
    }
    if (filters.priorities && filters.priorities.length > 0) {
      trendsAdditionalFilters += ` AND l.priority = ANY($${trendsParamIndex})`
      trendsParams.push(filters.priorities)
      trendsParamIndex++
    }
    if (filters.assignedTo) {
      trendsAdditionalFilters += ` AND l.assigned_to = $${trendsParamIndex}`
      trendsParams.push(filters.assignedTo)
      trendsParamIndex++
    }

    const trendsQuery = `
      SELECT
        DATE(l.created_at) as date,
        COUNT(*) as new_leads,
        COUNT(*) FILTER (WHERE l.status = 'qualified') as qualified_leads,
        COUNT(*) FILTER (WHERE l.status = 'closed_won') as won_deals,
        COALESCE(SUM(CASE
          WHEN l.budget_estimate ~ '^[0-9]+' THEN
            CAST(REGEXP_REPLACE(l.budget_estimate, '[^0-9]', '', 'g') AS INTEGER)
          ELSE 0
        END), 0) as total_value,
        0 as hiring_posts
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1
        AND l.created_at >= CURRENT_DATE - INTERVAL '30 days'
        ${trendsAdditionalFilters}
      GROUP BY DATE(l.created_at)
      ORDER BY date DESC
      LIMIT 30
    `

    const trendsResult = await executeQuery(trendsQuery, trendsParams)
    const trends = trendsResult.rows.map(row => ({
      date: row.date,
      newLeads: parseInt(row.new_leads),
      qualifiedLeads: parseInt(row.qualified_leads),
      wonDeals: parseInt(row.won_deals),
      totalValue: parseInt(row.total_value),
      hiringPosts: parseInt(row.hiring_posts) || 0
    }))

    // Sources Analytics
    const sourcesQuery = `
      SELECT
        COALESCE(ls.name, 'Direct') as source,
        COUNT(*) as leads,
        CASE
          WHEN COUNT(*) > 0 THEN
            ROUND((COUNT(*) FILTER (WHERE l.status = 'closed_won') * 100.0 / COUNT(*)), 2)
          ELSE 0
        END as conversion_rate,
        COALESCE(AVG(l.quality_score), 0) as avg_quality_score,
        COALESCE(AVG(l.quality_score), 0) as avg_lead_score,
        (
          SELECT COUNT(*)
          FROM hiring_posts hp
          WHERE hp.tenant_id = $1
            AND (ls.name IS NULL OR hp.platform = ls.type)
        ) as hiring_posts,
        ARRAY_AGG(DISTINCT l.platform) FILTER (WHERE l.platform IS NOT NULL) as platforms
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
      GROUP BY ls.name, ls.type
      ORDER BY leads DESC
      LIMIT 10
    `

    const sourcesResult = await executeQuery(sourcesQuery, queryParams)
    const sources = sourcesResult.rows.map(row => ({
      source: row.source,
      leads: parseInt(row.leads),
      conversionRate: parseFloat(row.conversion_rate),
      avgQualityScore: parseFloat(row.avg_quality_score),
      avgLeadScore: parseFloat(row.avg_lead_score),
      hiringPosts: parseInt(row.hiring_posts) || 0,
      platforms: row.platforms || []
    }))

    // Industries Analytics
    const industriesQuery = `
      SELECT
        COALESCE(l.industry, 'Unknown') as industry,
        COUNT(*) as leads,
        COALESCE(AVG(CASE
          WHEN l.budget_estimate ~ '^[0-9]+' THEN
            CAST(REGEXP_REPLACE(l.budget_estimate, '[^0-9]', '', 'g') AS INTEGER)
          ELSE 0
        END), 0) as avg_value,
        CASE
          WHEN COUNT(*) > 0 THEN
            ROUND((COUNT(*) FILTER (WHERE l.status = 'closed_won') * 100.0 / COUNT(*)), 2)
          ELSE 0
        END as win_rate
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
      GROUP BY l.industry
      ORDER BY leads DESC
      LIMIT 10
    `

    const industriesResult = await executeQuery(industriesQuery, queryParams)
    const industries = industriesResult.rows.map(row => ({
      industry: row.industry,
      leads: parseInt(row.leads),
      avgValue: parseFloat(row.avg_value),
      winRate: parseFloat(row.win_rate)
    }))

    // Platforms Analytics
    const platformsQuery = `
      SELECT
        COALESCE(l.platform, 'Unknown') as platform,
        COUNT(*) as leads,
        (
          SELECT COUNT(*)
          FROM hiring_posts hp
          WHERE hp.platform = COALESCE(l.platform, 'Unknown')
            AND hp.tenant_id = $1
        ) as hiring_posts,
        COALESCE(AVG(l.confidence), 0) as avg_confidence,
        COALESCE(AVG(l.engagement_score), 0) as avg_engagement
      FROM leads l
      WHERE l.tenant_id = $1 ${dateFilter}
      GROUP BY l.platform
      ORDER BY leads DESC
      LIMIT 10
    `

    const platformsResult = await executeQuery(platformsQuery, queryParams.slice(0, filters.dateRange !== 'all' ? 2 : 1))
    const platforms = platformsResult.rows.map(row => ({
      platform: row.platform,
      leads: parseInt(row.leads),
      hiringPosts: parseInt(row.hiring_posts) || 0,
      avgConfidence: parseFloat(row.avg_confidence),
      avgEngagement: parseFloat(row.avg_engagement)
    }))

    // Urgency Analytics
    const urgencyQuery = `
      SELECT
        COUNT(*) FILTER (WHERE hiring_urgency = 'urgent') as urgent,
        COUNT(*) FILTER (WHERE hiring_urgency = 'high') as high,
        COUNT(*) FILTER (WHERE hiring_urgency = 'medium') as medium,
        COUNT(*) FILTER (WHERE hiring_urgency = 'low') as low
      FROM leads l
      WHERE l.tenant_id = $1 ${dateFilter}
    `

    const urgencyResult = await executeQuery(urgencyQuery, queryParams.slice(0, filters.dateRange !== 'all' ? 2 : 1))
    const urgency = urgencyResult.rows[0] || {}

    // Tech Stack Analytics
    const techStackQuery = `
      SELECT
        tech,
        COUNT(*) as occurrences,
        AVG(l.quality_score) as avg_lead_score
      FROM (
        SELECT
          l.id,
          l.quality_score,
          jsonb_array_elements_text(l.tech_stack) as tech
        FROM leads l
        WHERE l.tenant_id = $1
          AND l.tech_stack IS NOT NULL
          ${dateFilter}
      ) tech_breakdown
      JOIN leads l ON tech_breakdown.id = l.id
      GROUP BY tech
      ORDER BY occurrences DESC
      LIMIT 15
    `

    const techStackResult = await executeQuery(techStackQuery, queryParams.slice(0, filters.dateRange !== 'all' ? 2 : 1))
    const techStack = techStackResult.rows.map(row => ({
      technology: row.tech,
      occurrences: parseInt(row.occurrences),
      avgLeadScore: parseFloat(row.avg_lead_score) || 0
    }))

    // Performance Analytics
    const performanceQuery = `
      SELECT
        COALESCE(AVG(EXTRACT(EPOCH FROM (l.last_contacted_at - l.created_at)) / 3600), 0) as avg_time_to_contact,
        COALESCE(AVG(CASE
          WHEN l.status = 'closed_won' THEN
            EXTRACT(EPOCH FROM (l.updated_at - l.created_at)) / 86400
          ELSE NULL
        END), 0) as avg_time_to_close,
        'N/A' as top_performer,
        0 as total_activities
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const performanceResult = await executeQuery(performanceQuery, queryParams)
    const performance = performanceResult.rows[0] || {}

    // Simplified forecast query to avoid GROUP BY issues
    const forecastQuery = `
      SELECT
        COUNT(*) FILTER (WHERE l.status IN ('interested', 'proposal_sent')) as pipeline_leads,
        COUNT(*) FILTER (WHERE l.status = 'qualified') as qualified_leads,
        COALESCE(AVG(l.quality_score), 50) as avg_quality_score,
        0 as pipeline_value,
        0 as qualified_value,
        COUNT(*) FILTER (WHERE l.hiring_urgency IN ('urgent', 'high')) as high_priority_leads
      FROM leads l
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const forecastResult = await executeQuery(forecastQuery, queryParams)
    const forecastData = forecastResult.rows[0] || {}

    // Simplified forecast calculation
    const qualityWeight = parseFloat(forecastData.avg_quality_score || 50) / 100
    const combinedScore = qualityWeight * 0.4 + 0.3 // Default confidence

    const forecast = {
      predictedWins: Math.round(parseInt(forecastData.pipeline_leads || 0) * combinedScore),
      predictedValue: Math.round(parseInt(forecastData.pipeline_value || 0) * combinedScore),
      confidenceLevel: Math.round(combinedScore * 100),
      qualifiedLeads: parseInt(forecastData.qualified_leads || 0),
      qualifiedValue: parseInt(forecastData.qualified_value || 0),
      highPriorityLeads: parseInt(forecastData.high_priority_leads || 0),
      avgQualityScore: parseFloat(forecastData.avg_quality_score || 0),
      avgDecisionConfidence: 0.5 // Default value
    }

    const analytics: LeadAnalytics = {
      overview: {
        totalLeads: parseInt(overview.total_leads) || 0,
        newLeadsThisMonth: parseInt(overview.new_leads_this_month) || 0,
        totalValue: parseInt(overview.total_value) || 0,
        avgQualityScore: parseFloat(overview.avg_quality_score) || 0,
        avgLeadScore: parseFloat(overview.avg_lead_score) || 0,
        avgEngagementScore: parseFloat(overview.avg_engagement_score) || 0,
        conversionRate: parseFloat(overview.conversion_rate) || 0,
        responseRate: parseFloat(overview.response_rate) || 0,
        totalHiringPosts: parseInt(overview.total_hiring_posts) || 0
      },
      pipeline: {
        new: parseInt(pipeline.new) || 0,
        qualified: parseInt(pipeline.qualified) || 0,
        contacted: parseInt(pipeline.contacted) || 0,
        interested: parseInt(pipeline.interested) || 0,
        proposalSent: parseInt(pipeline.proposal_sent) || 0,
        closedWon: parseInt(pipeline.closed_won) || 0,
        closedLost: parseInt(pipeline.closed_lost) || 0
      },
      trends,
      sources,
      platforms,
      industries,
      urgency: {
        urgent: parseInt(urgency.urgent) || 0,
        high: parseInt(urgency.high) || 0,
        medium: parseInt(urgency.medium) || 0,
        low: parseInt(urgency.low) || 0
      },
      techStack,
      performance: {
        avgTimeToContact: parseFloat(performance.avg_time_to_contact) || 0,
        avgTimeToClose: parseFloat(performance.avg_time_to_close) || 0,
        topPerformer: performance.top_performer || 'N/A',
        totalActivities: parseInt(performance.total_activities) || 0
      },
      forecast
    }

    // Consume tokens
    await consumeTokens(50, {
      operation: 'lead_analytics',
      dateRange: filters.dateRange,
      totalLeads: analytics.overview.totalLeads
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_analytics',
      requestData: { filters },
      responseData: {
        totalLeads: analytics.overview.totalLeads,
        dateRange: filters.dateRange
      },
      tokensUsed: 50,
      success: true,
      processingTimeMs: Date.now() - Date.parse(new Date().toISOString())
    })

    console.log(`✅ Successfully generated analytics for ${analytics.overview.totalLeads} leads`)

    return NextResponse.json({
      success: true,
      analytics
    })

  } catch (error) {
    console.error('❌ Error in lead analytics:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_analytics',
      requestData: {},
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    }).catch(() => {})

    return NextResponse.json({
      error: "Failed to generate analytics"
    }, { status: 500 })
  }
}