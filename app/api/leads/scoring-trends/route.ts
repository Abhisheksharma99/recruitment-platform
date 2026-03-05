import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface ScoringTrend {
  date: string
  avgQualityScore: number
  avgMatchScore: number
  avgHiringLikelihood: number
  avgDecisionConfidence: number
  avgEngagementScore: number
  totalLeadsScored: number
  highQualityLeads: number
  urgentLeads: number
  scoringAccuracy: number
}

interface ScoringInsights {
  trends: ScoringTrend[]
  scoreDistribution: {
    qualityScore: { range: string, count: number, percentage: number }[]
    matchScore: { range: string, count: number, percentage: number }[]
    hiringLikelihood: { range: string, count: number, percentage: number }[]
  }
  platformPerformance: {
    platform: string
    avgQualityScore: number
    avgMatchScore: number
    avgEngagement: number
    leadsCount: number
  }[]
  industryInsights: {
    industry: string
    avgScores: {
      quality: number
      match: number
      likelihood: number
    }
    leadsCount: number
    conversionRate: number
  }[]
  scoringPerformance: {
    totalScored: number
    avgProcessingTime: number
    accuracyRate: number
    improvementTrend: number
  }
}

export async function GET(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'scoring_trends_analytics',
    estimatedTokens: 50,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    console.log('📈 Lead Scoring Trends API Started')

    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || '30d'
    const granularity = searchParams.get('granularity') || 'daily'

    // Validate and map period/granularity to safe SQL intervals (prevent injection)
    const periodMap: Record<string, { interval: string, limit: number }> = {
      '7d': { interval: '7 days', limit: 7 },
      '30d': { interval: '30 days', limit: 30 },
      '90d': { interval: '90 days', limit: 90 },
      '1y': { interval: '1 year', limit: 12 },
    }

    const safePeriod = periodMap[period] || periodMap['30d']

    const granularityMap: Record<string, string> = {
      'daily': '1 day',
      'weekly': '1 week',
      'monthly': '1 month',
    }

    const safeInterval = granularityMap[granularity] || '1 day'
    let limit = safePeriod.limit
    if (granularity === 'weekly') {
      limit = Math.ceil(limit / 7)
    }

    // Use parameterized start date instead of interpolating period
    const startDate = new Date()
    switch (period) {
      case '7d': startDate.setDate(startDate.getDate() - 7); break
      case '30d': startDate.setDate(startDate.getDate() - 30); break
      case '90d': startDate.setDate(startDate.getDate() - 90); break
      case '1y': startDate.setFullYear(startDate.getFullYear() - 1); break
      default: startDate.setDate(startDate.getDate() - 30)
    }

    // Scoring Trends Query - using parameterized dates and whitelisted intervals
    const trendsQuery = `
      WITH date_series AS (
        SELECT generate_series(
          $2::date,
          CURRENT_DATE,
          INTERVAL '${safeInterval}'
        )::date as date
      ),
      daily_scores AS (
        SELECT
          DATE(l.updated_at) as score_date,
          AVG(l.quality_score) as avg_quality_score,
          AVG(l.match_score) as avg_match_score,
          AVG(l.hiring_likelihood) as avg_hiring_likelihood,
          AVG(l.decision_maker_confidence) as avg_decision_confidence,
          AVG(l.engagement_score) as avg_engagement_score,
          COUNT(*) FILTER (WHERE l.quality_score IS NOT NULL) as total_leads_scored,
          COUNT(*) FILTER (WHERE l.quality_score >= 80) as high_quality_leads,
          COUNT(*) FILTER (WHERE l.hiring_urgency IN ('urgent', 'high')) as urgent_leads
        FROM leads l
        WHERE l.tenant_id = $1
          AND l.updated_at >= $2
          AND (l.quality_score IS NOT NULL OR l.match_score IS NOT NULL)
        GROUP BY DATE(l.updated_at)
      )
      SELECT
        ds.date,
        COALESCE(sc.avg_quality_score, 0) as avg_quality_score,
        COALESCE(sc.avg_match_score, 0) as avg_match_score,
        COALESCE(sc.avg_hiring_likelihood, 0) as avg_hiring_likelihood,
        COALESCE(sc.avg_decision_confidence, 0) as avg_decision_confidence,
        COALESCE(sc.avg_engagement_score, 0) as avg_engagement_score,
        COALESCE(sc.total_leads_scored, 0) as total_leads_scored,
        COALESCE(sc.high_quality_leads, 0) as high_quality_leads,
        COALESCE(sc.urgent_leads, 0) as urgent_leads,
        CASE
          WHEN sc.total_leads_scored > 0 THEN
            ROUND((sc.high_quality_leads::float / sc.total_leads_scored * 100), 2)
          ELSE 0
        END as scoring_accuracy
      FROM date_series ds
      LEFT JOIN daily_scores sc ON ds.date = sc.score_date
      ORDER BY ds.date
      LIMIT $3
    `

    const trendsResult = await executeQuery(trendsQuery, [user.tenantId, startDate.toISOString().split('T')[0], limit])
    const trends = trendsResult.rows.map(row => ({
      date: row.date,
      avgQualityScore: parseFloat(row.avg_quality_score) || 0,
      avgMatchScore: parseFloat(row.avg_match_score) || 0,
      avgHiringLikelihood: parseFloat(row.avg_hiring_likelihood) || 0,
      avgDecisionConfidence: parseFloat(row.avg_decision_confidence) || 0,
      avgEngagementScore: parseFloat(row.avg_engagement_score) || 0,
      totalLeadsScored: parseInt(row.total_leads_scored) || 0,
      highQualityLeads: parseInt(row.high_quality_leads) || 0,
      urgentLeads: parseInt(row.urgent_leads) || 0,
      scoringAccuracy: parseFloat(row.scoring_accuracy) || 0
    }))

    // Score Distribution Analysis
    const distributionQuery = `
      SELECT
        'quality_score' as score_type,
        CASE
          WHEN quality_score >= 90 THEN '90-100'
          WHEN quality_score >= 80 THEN '80-89'
          WHEN quality_score >= 70 THEN '70-79'
          WHEN quality_score >= 60 THEN '60-69'
          WHEN quality_score >= 50 THEN '50-59'
          ELSE '0-49'
        END as score_range,
        COUNT(*) as count
      FROM leads
      WHERE tenant_id = $1 AND quality_score IS NOT NULL
      GROUP BY score_range

      UNION ALL

      SELECT
        'match_score' as score_type,
        CASE
          WHEN match_score >= 90 THEN '90-100'
          WHEN match_score >= 80 THEN '80-89'
          WHEN match_score >= 70 THEN '70-79'
          WHEN match_score >= 60 THEN '60-69'
          WHEN match_score >= 50 THEN '50-59'
          ELSE '0-49'
        END as score_range,
        COUNT(*) as count
      FROM leads
      WHERE tenant_id = $1 AND match_score IS NOT NULL
      GROUP BY score_range

      UNION ALL

      SELECT
        'hiring_likelihood' as score_type,
        CASE
          WHEN hiring_likelihood >= 0.8 THEN 'Very High (80-100%)'
          WHEN hiring_likelihood >= 0.6 THEN 'High (60-79%)'
          WHEN hiring_likelihood >= 0.4 THEN 'Medium (40-59%)'
          WHEN hiring_likelihood >= 0.2 THEN 'Low (20-39%)'
          ELSE 'Very Low (0-19%)'
        END as score_range,
        COUNT(*) as count
      FROM leads
      WHERE tenant_id = $1 AND hiring_likelihood IS NOT NULL
      GROUP BY score_range
      ORDER BY score_type, score_range
    `

    const distributionResult = await executeQuery(distributionQuery, [user.tenantId])

    // Process distribution data
    const scoreDistribution = {
      qualityScore: [] as any[],
      matchScore: [] as any[],
      hiringLikelihood: [] as any[]
    }

    const totalCounts = {
      quality_score: 0,
      match_score: 0,
      hiring_likelihood: 0
    }

    // Calculate totals first
    distributionResult.rows.forEach(row => {
      totalCounts[row.score_type as keyof typeof totalCounts] += parseInt(row.count)
    })

    // Build distribution arrays
    distributionResult.rows.forEach(row => {
      const count = parseInt(row.count)
      const total = totalCounts[row.score_type as keyof typeof totalCounts]
      const percentage = total > 0 ? Math.round((count / total) * 100) : 0

      const item = {
        range: row.score_range,
        count,
        percentage
      }

      switch (row.score_type) {
        case 'quality_score':
          scoreDistribution.qualityScore.push(item)
          break
        case 'match_score':
          scoreDistribution.matchScore.push(item)
          break
        case 'hiring_likelihood':
          scoreDistribution.hiringLikelihood.push(item)
          break
      }
    })

    // Platform Performance Analysis
    const platformQuery = `
      SELECT
        COALESCE(platform, 'Unknown') as platform,
        AVG(quality_score) as avg_quality_score,
        AVG(match_score) as avg_match_score,
        AVG(engagement_score) as avg_engagement,
        COUNT(*) as leads_count
      FROM leads
      WHERE tenant_id = $1
        AND (quality_score IS NOT NULL OR match_score IS NOT NULL)
      GROUP BY platform
      ORDER BY leads_count DESC
      LIMIT 10
    `

    const platformResult = await executeQuery(platformQuery, [user.tenantId])
    const platformPerformance = platformResult.rows.map(row => ({
      platform: row.platform,
      avgQualityScore: parseFloat(row.avg_quality_score) || 0,
      avgMatchScore: parseFloat(row.avg_match_score) || 0,
      avgEngagement: parseFloat(row.avg_engagement) || 0,
      leadsCount: parseInt(row.leads_count) || 0
    }))

    // Industry Insights
    const industryQuery = `
      SELECT
        COALESCE(industry, 'Unknown') as industry,
        AVG(quality_score) as avg_quality,
        AVG(match_score) as avg_match,
        AVG(hiring_likelihood) as avg_likelihood,
        COUNT(*) as leads_count,
        CASE
          WHEN COUNT(*) > 0 THEN
            ROUND((COUNT(*) FILTER (WHERE status = 'closed_won') * 100.0 / COUNT(*)), 2)
          ELSE 0
        END as conversion_rate
      FROM leads
      WHERE tenant_id = $1
        AND (quality_score IS NOT NULL OR match_score IS NOT NULL)
      GROUP BY industry
      ORDER BY leads_count DESC
      LIMIT 10
    `

    const industryResult = await executeQuery(industryQuery, [user.tenantId])
    const industryInsights = industryResult.rows.map(row => ({
      industry: row.industry,
      avgScores: {
        quality: parseFloat(row.avg_quality) || 0,
        match: parseFloat(row.avg_match) || 0,
        likelihood: parseFloat(row.avg_likelihood) || 0
      },
      leadsCount: parseInt(row.leads_count) || 0,
      conversionRate: parseFloat(row.conversion_rate) || 0
    }))

    // Overall Scoring Performance
    const performanceQuery = `
      SELECT
        COUNT(*) FILTER (WHERE quality_score IS NOT NULL OR match_score IS NOT NULL) as total_scored,
        COUNT(*) FILTER (WHERE quality_score >= 70 OR match_score >= 70) as high_quality_count,
        AVG(EXTRACT(EPOCH FROM (updated_at - created_at)) / 3600) as avg_processing_time
      FROM leads
      WHERE tenant_id = $1
        AND updated_at >= CURRENT_DATE - INTERVAL '30 days'
    `

    const performanceResult = await executeQuery(performanceQuery, [user.tenantId])
    const perfData = performanceResult.rows[0] || {}

    const totalScored = parseInt(perfData.total_scored) || 0
    const highQualityCount = parseInt(perfData.high_quality_count) || 0
    const accuracyRate = totalScored > 0 ? Math.round((highQualityCount / totalScored) * 100) : 0

    const scoringPerformance = {
      totalScored,
      avgProcessingTime: parseFloat(perfData.avg_processing_time) || 0,
      accuracyRate,
      improvementTrend: trends.length > 1 ?
        Math.round(((trends[trends.length - 1].avgQualityScore - trends[0].avgQualityScore) / trends[0].avgQualityScore) * 100) || 0 : 0
    }

    const insights: ScoringInsights = {
      trends,
      scoreDistribution,
      platformPerformance,
      industryInsights,
      scoringPerformance
    }

    console.log(`✅ Successfully generated scoring trends for ${trends.length} data points`)

    return NextResponse.json({
      success: true,
      insights,
      metadata: {
        period,
        granularity,
        dataPoints: trends.length,
        generatedAt: new Date().toISOString()
      }
    })

  } catch (error) {
    console.error('❌ Error in scoring trends:', error)
    return NextResponse.json({
      error: "Failed to generate scoring trends"
    }, { status: 500 })
  }
}