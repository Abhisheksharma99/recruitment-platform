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
  }[]
  sources: {
    source: string
    leads: number
    conversionRate: number
    avgQualityScore: number
  }[]
  industries: {
    industry: string
    leads: number
    avgValue: number
    winRate: number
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
    let dateFilter = ''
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

    if (filters.dateRange !== 'all') {
      dateFilter = `AND l.created_at >= '${startDate.toISOString()}'`
    }

    // Build additional filters
    let additionalFilters = ''
    if (filters.sources && filters.sources.length > 0) {
      additionalFilters += ` AND ls.type = ANY(ARRAY[${filters.sources.map(s => `'${s}'`).join(',')}])`
    }
    if (filters.industries && filters.industries.length > 0) {
      additionalFilters += ` AND l.industry = ANY(ARRAY[${filters.industries.map(i => `'${i}'`).join(',')}])`
    }
    if (filters.priorities && filters.priorities.length > 0) {
      additionalFilters += ` AND l.priority = ANY(ARRAY[${filters.priorities.map(p => `'${p}'`).join(',')}])`
    }
    if (filters.assignedTo) {
      additionalFilters += ` AND l.assigned_to = '${filters.assignedTo}'`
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
        END as response_rate
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const overviewResult = await executeQuery(overviewQuery, [user.tenantId])
    const overview = overviewResult.rows[0] || {}

    // Pipeline Analytics
    const pipelineQuery = `
      SELECT
        COUNT(*) FILTER (WHERE status = 'new') as new,
        COUNT(*) FILTER (WHERE status = 'qualified') as qualified,
        COUNT(*) FILTER (WHERE status = 'contacted') as contacted,
        COUNT(*) FILTER (WHERE status = 'interested') as interested,
        COUNT(*) FILTER (WHERE status = 'proposal_sent') as proposal_sent,
        COUNT(*) FILTER (WHERE status = 'closed_won') as closed_won,
        COUNT(*) FILTER (WHERE status = 'closed_lost') as closed_lost
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const pipelineResult = await executeQuery(pipelineQuery, [user.tenantId])
    const pipeline = pipelineResult.rows[0] || {}

    // Trends Analytics (last 30 days)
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
        END), 0) as total_value
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1
        AND l.created_at >= CURRENT_DATE - INTERVAL '30 days'
        ${additionalFilters}
      GROUP BY DATE(l.created_at)
      ORDER BY date DESC
      LIMIT 30
    `

    const trendsResult = await executeQuery(trendsQuery, [user.tenantId])
    const trends = trendsResult.rows.map(row => ({
      date: row.date,
      newLeads: parseInt(row.new_leads),
      qualifiedLeads: parseInt(row.qualified_leads),
      wonDeals: parseInt(row.won_deals),
      totalValue: parseInt(row.total_value)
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
        COALESCE(AVG(l.quality_score), 0) as avg_quality_score
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
      GROUP BY ls.name
      ORDER BY leads DESC
      LIMIT 10
    `

    const sourcesResult = await executeQuery(sourcesQuery, [user.tenantId])
    const sources = sourcesResult.rows.map(row => ({
      source: row.source,
      leads: parseInt(row.leads),
      conversionRate: parseFloat(row.conversion_rate),
      avgQualityScore: parseFloat(row.avg_quality_score)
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

    const industriesResult = await executeQuery(industriesQuery, [user.tenantId])
    const industries = industriesResult.rows.map(row => ({
      industry: row.industry,
      leads: parseInt(row.leads),
      avgValue: parseFloat(row.avg_value),
      winRate: parseFloat(row.win_rate)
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
        (
          SELECT u.name
          FROM users u
          WHERE u.id = (
            SELECT l2.assigned_to
            FROM leads l2
            WHERE l2.tenant_id = $1
              AND l2.status = 'closed_won'
              ${dateFilter} ${additionalFilters}
            GROUP BY l2.assigned_to
            ORDER BY COUNT(*) DESC
            LIMIT 1
          )
        ) as top_performer,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          JOIN leads l3 ON la.lead_id = l3.id
          WHERE l3.tenant_id = $1
            ${dateFilter} ${additionalFilters}
        ) as total_activities
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const performanceResult = await executeQuery(performanceQuery, [user.tenantId])
    const performance = performanceResult.rows[0] || {}

    // AI-based Forecast (mock calculation)
    const forecastQuery = `
      SELECT
        COUNT(*) FILTER (WHERE l.status IN ('interested', 'proposal_sent')) as pipeline_leads,
        COALESCE(AVG(l.hiring_likelihood), 0.3) as avg_likelihood,
        COALESCE(SUM(CASE
          WHEN l.budget_estimate ~ '^[0-9]+' AND l.status IN ('interested', 'proposal_sent') THEN
            CAST(REGEXP_REPLACE(l.budget_estimate, '[^0-9]', '', 'g') AS INTEGER)
          ELSE 0
        END), 0) as pipeline_value
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1 ${dateFilter} ${additionalFilters}
    `

    const forecastResult = await executeQuery(forecastQuery, [user.tenantId])
    const forecastData = forecastResult.rows[0] || {}

    const forecast = {
      predictedWins: Math.round(parseInt(forecastData.pipeline_leads || 0) * parseFloat(forecastData.avg_likelihood || 0.3)),
      predictedValue: Math.round(parseInt(forecastData.pipeline_value || 0) * parseFloat(forecastData.avg_likelihood || 0.3)),
      confidenceLevel: Math.round(parseFloat(forecastData.avg_likelihood || 0.3) * 100)
    }

    const analytics: LeadAnalytics = {
      overview: {
        totalLeads: parseInt(overview.total_leads) || 0,
        newLeadsThisMonth: parseInt(overview.new_leads_this_month) || 0,
        totalValue: parseInt(overview.total_value) || 0,
        avgQualityScore: parseFloat(overview.avg_quality_score) || 0,
        conversionRate: parseFloat(overview.conversion_rate) || 0,
        responseRate: parseFloat(overview.response_rate) || 0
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
      industries,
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
    await AIUsageLogger.logAIUsage({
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

    await AIUsageLogger.logAIUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_analytics',
      requestData: { filters: {} },
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to generate analytics"
    }, { status: 500 })
  }
}