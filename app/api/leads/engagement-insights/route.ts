import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'

interface EngagementInsightsRequest {
  analysis: {
    timeRange: {
      startDate: string
      endDate: string
    }
    segments?: {
      byIndustry?: boolean
      bySource?: boolean
      byQualityTier?: boolean
      byGeography?: boolean
      byCompanySize?: boolean
    }
    metrics: string[] // 'response_rate', 'engagement_depth', 'conversion_funnel', 'time_to_response', etc.
  }
  predictions?: {
    engagementProbability?: boolean
    responseTimePrediction?: boolean
    conversionLikelihood?: boolean
    churnRisk?: boolean
  }
  recommendations?: {
    optimizationSuggestions?: boolean
    personalizationTips?: boolean
    timingRecommendations?: boolean
    contentRecommendations?: boolean
  }
}

interface EngagementMetrics {
  leadId: string
  companyName: string
  industry?: string
  source?: string
  qualityTier: string

  engagement: {
    // Response metrics
    responseRate: number
    avgResponseTime: number // hours
    lastResponseDate?: string

    // Interaction depth
    emailOpens: number
    emailClicks: number
    websiteVisits: number
    documentDownloads: number
    meetingsScheduled: number
    meetingsAttended: number

    // Engagement quality
    engagementScore: number
    interactionDepth: 'surface' | 'moderate' | 'deep'
    communicationFrequency: number // interactions per week

    // Behavioral indicators
    proactiveReachOuts: number
    informationRequests: number
    referrals: number
    socialEngagement: number
  }

  progression: {
    currentStage: string
    stageHistory: Array<{
      stage: string
      enteredAt: string
      duration: number // days
    }>
    stageVelocity: number // days per stage
    stuckStages: string[]
    conversionProbability: number
  }

  predictions: {
    nextEngagementProbability: number
    responseTimePrediction: number
    conversionLikelihood: number
    churnRisk: number
    optimalContactTime?: string
    recommendedApproach?: string
  }
}

interface EngagementTrends {
  period: string
  metrics: {
    totalEngagements: number
    uniqueLeadsEngaged: number
    avgEngagementScore: number
    responseRate: number
    conversionRate: number
    churnRate: number
    avgTimeToResponse: number
  }
  segmentBreakdown: Record<string, {
    count: number
    engagementRate: number
    conversionRate: number
  }>
}

interface EngagementInsights {
  overview: {
    totalLeads: number
    activelyEngaged: number
    dormantLeads: number
    highEngagementLeads: number
    analysisDate: string
    timeRange: { startDate: string, endDate: string }
  }

  engagementMetrics: EngagementMetrics[]

  trends: EngagementTrends[]

  segmentAnalysis: {
    byIndustry?: Record<string, {
      avgEngagementScore: number
      responseRate: number
      conversionRate: number
      leadCount: number
      trends: { metric: string, change: number }[]
    }>
    bySource?: Record<string, any>
    byQualityTier?: Record<string, any>
    byGeography?: Record<string, any>
    byCompanySize?: Record<string, any>
  }

  conversionFunnel: {
    stage: string
    leadsEntered: number
    leadsProgressed: number
    conversionRate: number
    avgTimeInStage: number
    dropoffReasons: string[]
  }[]

  recommendations: {
    immediate: Array<{
      type: 'timing' | 'content' | 'channel' | 'personalization'
      leadId: string
      companyName: string
      recommendation: string
      expectedImpact: 'low' | 'medium' | 'high'
      confidence: number
    }>
    strategic: Array<{
      category: string
      recommendation: string
      impact: string
      implementation: string[]
    }>
  }

  insights: {
    patterns: string[]
    opportunities: string[]
    risks: string[]
    actionItems: string[]
  }
}

export async function GET(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'engagement_insights_analytics',
    estimatedTokens: 200,
    maxRequestsPerMinute: 15
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    console.log('💡 Lead Engagement Insights API Started')

    const { searchParams } = new URL(request.url)

    // Parse request parameters
    const timeRange = {
      startDate: searchParams.get('startDate') || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: searchParams.get('endDate') || new Date().toISOString()
    }

    const includeSegments = searchParams.get('segments') === 'true'
    const includePredictions = searchParams.get('predictions') === 'true'
    const includeRecommendations = searchParams.get('recommendations') === 'true'

    console.log(`Analyzing engagement insights from ${timeRange.startDate} to ${timeRange.endDate}`)

    // Get engagement metrics for all leads
    const engagementMetrics = await getEngagementMetrics(user.tenantId!, timeRange)

    // Get engagement trends over time
    const trends = await getEngagementTrends(user.tenantId!, timeRange)

    // Get segment analysis if requested
    let segmentAnalysis = {}
    if (includeSegments) {
      segmentAnalysis = await getSegmentAnalysis(user.tenantId!, timeRange)
    }

    // Get conversion funnel analysis
    const conversionFunnel = await getConversionFunnel(user.tenantId!, timeRange)

    // Generate predictions if requested
    if (includePredictions) {
      await addEngagementPredictions(engagementMetrics, user)
    }

    // Generate recommendations if requested
    let recommendations: { immediate: any[]; strategic: any[] } = { immediate: [], strategic: [] }
    if (includeRecommendations) {
      recommendations = await generateEngagementRecommendations(engagementMetrics, user)
    }

    // Generate insights
    const insights = generateEngagementInsights(engagementMetrics, trends, conversionFunnel)

    const result: EngagementInsights = {
      overview: {
        totalLeads: engagementMetrics.length,
        activelyEngaged: engagementMetrics.filter(e => e.engagement.engagementScore > 70).length,
        dormantLeads: engagementMetrics.filter(e => e.engagement.engagementScore < 30).length,
        highEngagementLeads: engagementMetrics.filter(e => e.engagement.interactionDepth === 'deep').length,
        analysisDate: new Date().toISOString(),
        timeRange
      },
      engagementMetrics: engagementMetrics.slice(0, 100), // Limit for performance
      trends,
      segmentAnalysis,
      conversionFunnel,
      recommendations,
      insights
    }

    console.log(`✅ Engagement insights completed for ${engagementMetrics.length} leads`)

    return NextResponse.json({
      success: true,
      result
    })

  } catch (error) {
    console.error('❌ Error in engagement insights:', error)
    return NextResponse.json({
      error: "Engagement insights analysis failed"
    }, { status: 500 })
  }
}

async function getEngagementMetrics(tenantId: string, timeRange: any): Promise<EngagementMetrics[]> {
  const query = `
    WITH lead_activities AS (
      SELECT
        l.id,
        l.company_name,
        l.industry,
        ls.name as source,
        l.status,
        l.quality_score,
        l.engagement_score,
        l.created_at,
        l.updated_at,
        l.last_contacted_at,
        CASE
          WHEN l.quality_score >= 80 THEN 'High'
          WHEN l.quality_score >= 60 THEN 'Medium'
          WHEN l.quality_score >= 40 THEN 'Low'
          ELSE 'Unscored'
        END as quality_tier,

        -- Count activities (would join with lead_activities table)
        COALESCE(activity_counts.email_opens, 0) as email_opens,
        COALESCE(activity_counts.email_clicks, 0) as email_clicks,
        COALESCE(activity_counts.meetings_scheduled, 0) as meetings_scheduled,
        COALESCE(activity_counts.meetings_attended, 0) as meetings_attended,

        -- Calculate response metrics
        CASE
          WHEN l.last_contacted_at IS NOT NULL THEN
            EXTRACT(EPOCH FROM (l.last_contacted_at - l.created_at)) / 3600
          ELSE NULL
        END as response_time_hours,

        -- Engagement depth calculation
        CASE
          WHEN COALESCE(activity_counts.total_interactions, 0) >= 10 THEN 'deep'
          WHEN COALESCE(activity_counts.total_interactions, 0) >= 3 THEN 'moderate'
          ELSE 'surface'
        END as interaction_depth

      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      LEFT JOIN (
        -- This would be a more complex join with actual activity tracking
        SELECT
          lead_id,
          COUNT(*) FILTER (WHERE activity_type = 'email_open') as email_opens,
          COUNT(*) FILTER (WHERE activity_type = 'email_click') as email_clicks,
          COUNT(*) FILTER (WHERE activity_type = 'meeting_scheduled') as meetings_scheduled,
          COUNT(*) FILTER (WHERE activity_type = 'meeting_attended') as meetings_attended,
          COUNT(*) as total_interactions
        FROM lead_activities
        WHERE created_at BETWEEN $2 AND $3
        GROUP BY lead_id
      ) activity_counts ON l.id = activity_counts.lead_id

      WHERE l.tenant_id = $1
        AND l.created_at BETWEEN $2 AND $3
    ),
    stage_progression AS (
      SELECT
        lead_id,
        array_agg(
          json_build_object(
            'stage', status,
            'enteredAt', updated_at,
            'duration', EXTRACT(EPOCH FROM (LEAD(updated_at) OVER (PARTITION BY lead_id ORDER BY updated_at) - updated_at)) / 86400
          )
          ORDER BY updated_at
        ) as stage_history
      FROM (
        SELECT DISTINCT
          id as lead_id,
          status,
          updated_at
        FROM leads
        WHERE tenant_id = $1
      ) status_changes
      GROUP BY lead_id
    )
    SELECT
      la.*,
      sp.stage_history
    FROM lead_activities la
    LEFT JOIN stage_progression sp ON la.id = sp.lead_id
    ORDER BY la.engagement_score DESC NULLS LAST
  `

  const result = await executeQuery(query, [tenantId, timeRange.startDate, timeRange.endDate])

  return result.rows.map(row => ({
    leadId: row.id,
    companyName: row.company_name,
    industry: row.industry,
    source: row.source,
    qualityTier: row.quality_tier,

    engagement: {
      responseRate: row.last_contacted_at ? 100 : 0, // Simplified calculation
      avgResponseTime: row.response_time_hours || 0,
      lastResponseDate: row.last_contacted_at,

      emailOpens: parseInt(row.email_opens) || 0,
      emailClicks: parseInt(row.email_clicks) || 0,
      websiteVisits: 0, // Would track from web analytics
      documentDownloads: 0, // Would track from document system
      meetingsScheduled: parseInt(row.meetings_scheduled) || 0,
      meetingsAttended: parseInt(row.meetings_attended) || 0,

      engagementScore: row.engagement_score || 0,
      interactionDepth: row.interaction_depth as 'surface' | 'moderate' | 'deep',
      communicationFrequency: 0, // Would calculate from activity frequency

      proactiveReachOuts: 0, // Would track proactive vs reactive communications
      informationRequests: 0, // Would track from activities
      referrals: 0, // Would track referral activities
      socialEngagement: 0 // Would track social media interactions
    },

    progression: {
      currentStage: row.status,
      stageHistory: row.stage_history || [],
      stageVelocity: 0, // Would calculate from stage history
      stuckStages: [], // Would identify from stage duration analysis
      conversionProbability: (row.quality_score || 0) / 100
    },

    predictions: {
      nextEngagementProbability: 0.5, // Would use ML model
      responseTimePrediction: 24, // Would predict based on historical data
      conversionLikelihood: (row.quality_score || 0) / 100,
      churnRisk: row.engagement_score > 50 ? 0.2 : 0.8,
      optimalContactTime: '10:00 AM', // Would analyze best contact times
      recommendedApproach: 'email' // Would recommend based on past success
    }
  }))
}

async function getEngagementTrends(tenantId: string, timeRange: any): Promise<EngagementTrends[]> {
  const query = `
    WITH daily_metrics AS (
      SELECT
        DATE(l.created_at) as period_date,
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE l.engagement_score > 0) as engaged_leads,
        AVG(l.engagement_score) as avg_engagement_score,
        COUNT(*) FILTER (WHERE l.last_contacted_at IS NOT NULL) as responded_leads,
        COUNT(*) FILTER (WHERE l.status = 'closed_won') as converted_leads,
        COUNT(*) FILTER (WHERE l.status = 'closed_lost') as churned_leads
      FROM leads l
      WHERE l.tenant_id = $1
        AND l.created_at BETWEEN $2 AND $3
      GROUP BY DATE(l.created_at)
      ORDER BY period_date
    )
    SELECT
      period_date,
      total_leads,
      engaged_leads,
      ROUND(avg_engagement_score) as avg_engagement_score,
      CASE WHEN total_leads > 0 THEN ROUND((responded_leads * 100.0 / total_leads), 2) ELSE 0 END as response_rate,
      CASE WHEN total_leads > 0 THEN ROUND((converted_leads * 100.0 / total_leads), 2) ELSE 0 END as conversion_rate,
      CASE WHEN total_leads > 0 THEN ROUND((churned_leads * 100.0 / total_leads), 2) ELSE 0 END as churn_rate
    FROM daily_metrics
  `

  const result = await executeQuery(query, [tenantId, timeRange.startDate, timeRange.endDate])

  return result.rows.map(row => ({
    period: row.period_date,
    metrics: {
      totalEngagements: parseInt(row.total_leads) || 0,
      uniqueLeadsEngaged: parseInt(row.engaged_leads) || 0,
      avgEngagementScore: parseFloat(row.avg_engagement_score) || 0,
      responseRate: parseFloat(row.response_rate) || 0,
      conversionRate: parseFloat(row.conversion_rate) || 0,
      churnRate: parseFloat(row.churn_rate) || 0,
      avgTimeToResponse: 24 // Would calculate from actual response times
    },
    segmentBreakdown: {} // Would populate with actual segment data
  }))
}

async function getSegmentAnalysis(tenantId: string, timeRange: any) {
  const industryQuery = `
    SELECT
      COALESCE(industry, 'Unknown') as industry,
      COUNT(*) as lead_count,
      AVG(engagement_score) as avg_engagement_score,
      COUNT(*) FILTER (WHERE last_contacted_at IS NOT NULL) * 100.0 / COUNT(*) as response_rate,
      COUNT(*) FILTER (WHERE status = 'closed_won') * 100.0 / COUNT(*) as conversion_rate
    FROM leads
    WHERE tenant_id = $1
      AND created_at BETWEEN $2 AND $3
    GROUP BY industry
    ORDER BY lead_count DESC
  `

  const industryResult = await executeQuery(industryQuery, [tenantId, timeRange.startDate, timeRange.endDate])

  const byIndustry = industryResult.rows.reduce((acc, row) => {
    acc[row.industry] = {
      avgEngagementScore: Math.round(parseFloat(row.avg_engagement_score) || 0),
      responseRate: Math.round(parseFloat(row.response_rate) || 0),
      conversionRate: Math.round(parseFloat(row.conversion_rate) || 0),
      leadCount: parseInt(row.lead_count) || 0,
      trends: [
        { metric: 'engagement', change: 0 }, // Would calculate trend
        { metric: 'conversion', change: 0 }
      ]
    }
    return acc
  }, {})

  return { byIndustry }
}

async function getConversionFunnel(tenantId: string, timeRange: any) {
  const funnelQuery = `
    WITH funnel_stages AS (
      SELECT
        status as stage,
        COUNT(*) as leads_entered,
        LAG(COUNT(*)) OVER (ORDER BY
          CASE status
            WHEN 'new' THEN 1
            WHEN 'contacted' THEN 2
            WHEN 'qualified' THEN 3
            WHEN 'proposal' THEN 4
            WHEN 'negotiation' THEN 5
            WHEN 'closed_won' THEN 6
            WHEN 'closed_lost' THEN 7
            ELSE 8
          END
        ) as previous_stage_count,
        AVG(EXTRACT(EPOCH FROM (updated_at - created_at)) / 86400) as avg_time_in_stage
      FROM leads
      WHERE tenant_id = $1
        AND created_at BETWEEN $2 AND $3
      GROUP BY status
      ORDER BY
        CASE status
          WHEN 'new' THEN 1
          WHEN 'contacted' THEN 2
          WHEN 'qualified' THEN 3
          WHEN 'proposal' THEN 4
          WHEN 'negotiation' THEN 5
          WHEN 'closed_won' THEN 6
          WHEN 'closed_lost' THEN 7
          ELSE 8
        END
    )
    SELECT
      stage,
      leads_entered,
      COALESCE(previous_stage_count, leads_entered) as leads_progressed,
      CASE
        WHEN previous_stage_count > 0 THEN
          ROUND((leads_entered * 100.0 / previous_stage_count), 2)
        ELSE 100
      END as conversion_rate,
      ROUND(avg_time_in_stage) as avg_time_in_stage
    FROM funnel_stages
  `

  const result = await executeQuery(funnelQuery, [tenantId, timeRange.startDate, timeRange.endDate])

  return result.rows.map(row => ({
    stage: row.stage,
    leadsEntered: parseInt(row.leads_entered) || 0,
    leadsProgressed: parseInt(row.leads_progressed) || 0,
    conversionRate: parseFloat(row.conversion_rate) || 0,
    avgTimeInStage: parseFloat(row.avg_time_in_stage) || 0,
    dropoffReasons: [] // Would analyze from activity data
  }))
}

async function addEngagementPredictions(metrics: EngagementMetrics[], user: any): Promise<void> {
  // This would integrate with ML models for predictions
  // For demo purposes, we'll use rule-based predictions

  for (const metric of metrics.slice(0, 50)) {
    // Predict next engagement probability based on engagement score and response history
    const engagementFactor = metric.engagement.engagementScore / 100
    const hasResponse = metric.engagement.responseRate > 0
    const interactionBonus = metric.engagement.interactionDepth === 'deep' ? 0.3 :
                            metric.engagement.interactionDepth === 'moderate' ? 0.15 : 0
    metric.predictions.nextEngagementProbability = Math.min(
      (hasResponse ? 0.4 : 0.15) + engagementFactor * 0.3 + interactionBonus,
      0.95
    )

    // Predict response time based on past behavior
    metric.predictions.responseTimePrediction = metric.engagement.avgResponseTime > 0
      ? metric.engagement.avgResponseTime * 1.2
      : 48

    // Update conversion likelihood based on engagement pattern
    metric.predictions.conversionLikelihood = metric.progression.conversionProbability * engagementFactor

    // Calculate churn risk based on days since last contact
    const daysSinceLastContact = metric.engagement.lastResponseDate
      ? (Date.now() - new Date(metric.engagement.lastResponseDate).getTime()) / (1000 * 60 * 60 * 24)
      : 30

    metric.predictions.churnRisk = Math.min(daysSinceLastContact / 30, 1.0)

    // Determine optimal contact time based on response patterns
    metric.predictions.optimalContactTime = daysSinceLastContact < 7 ? '10:00 AM' :
                                           daysSinceLastContact < 14 ? '2:00 PM' : '9:00 AM'

    // Recommend approach based on engagement data
    metric.predictions.recommendedApproach = metric.engagement.interactionDepth === 'deep' ? 'phone_call' :
                                            metric.engagement.interactionDepth === 'moderate' ? 'email' : 'linkedin'
  }
}

async function generateEngagementRecommendations(metrics: EngagementMetrics[], user: any) {
  const coordinator = new AgentCoordinator(user.tenantId!, user.id)

  const immediate = []
  const strategic = []

  // Generate immediate recommendations for top leads
  for (const metric of metrics.slice(0, 5)) {
    try {
      const recommendationPrompt = `
Analyze this lead's engagement pattern and provide specific recommendations:

Lead: ${metric.companyName}
Industry: ${metric.industry}
Engagement Score: ${metric.engagement.engagementScore}
Response Rate: ${metric.engagement.responseRate}%
Last Contact: ${metric.engagement.lastResponseDate}
Interaction Depth: ${metric.engagement.interactionDepth}
Current Stage: ${metric.progression.currentStage}
Churn Risk: ${Math.round(metric.predictions.churnRisk * 100)}%

Provide a specific, actionable recommendation for next steps. Return ONLY JSON:
{
  "type": "timing|content|channel|personalization",
  "recommendation": "specific action to take",
  "expectedImpact": "low|medium|high",
  "confidence": 0.85
}
`

      const response = await coordinator.processWithSpecificAgent('general', recommendationPrompt, `engagement_rec_${metric.leadId}`)

      if (response.success && response.output) {
        try {
          const recommendation = typeof response.output === 'string'
            ? JSON.parse(response.output)
            : response.output

          immediate.push({
            type: recommendation.type,
            leadId: metric.leadId,
            companyName: metric.companyName,
            recommendation: recommendation.recommendation,
            expectedImpact: recommendation.expectedImpact,
            confidence: recommendation.confidence
          })

        } catch (parseError) {
          console.warn(`Failed to parse recommendation for ${metric.companyName}`)
        }
      }

    } catch (error) {
      console.error(`Error generating recommendation for ${metric.companyName}:`, error)
    }
  }

  // Generate strategic recommendations
  strategic.push(
    {
      category: 'Content Optimization',
      recommendation: 'Develop industry-specific content templates based on highest-performing segments',
      impact: 'Increase engagement rates by 15-25%',
      implementation: [
        'Analyze top-performing content by industry',
        'Create templates for each major industry segment',
        'A/B test new templates against existing ones'
      ]
    },
    {
      category: 'Timing Optimization',
      recommendation: 'Implement AI-driven optimal contact timing',
      impact: 'Improve response rates by 10-20%',
      implementation: [
        'Analyze response patterns by time of day and day of week',
        'Implement scheduling system for optimal send times',
        'Monitor and adjust based on performance'
      ]
    },
    {
      category: 'Engagement Recovery',
      recommendation: 'Create automated re-engagement campaigns for dormant leads',
      impact: 'Recover 20-30% of dormant leads',
      implementation: [
        'Identify dormant lead criteria',
        'Design multi-touch re-engagement sequence',
        'Automate delivery based on engagement triggers'
      ]
    }
  )

  return { immediate, strategic }
}

function generateEngagementInsights(
  metrics: EngagementMetrics[],
  trends: EngagementTrends[],
  funnel: any[]
): any {

  const patterns = []
  const opportunities = []
  const risks = []
  const actionItems = []

  // Analyze patterns
  const highEngagementLeads = metrics.filter(m => m.engagement.engagementScore > 80)
  const lowEngagementLeads = metrics.filter(m => m.engagement.engagementScore < 30)

  if (highEngagementLeads.length > 0) {
    const topIndustries = highEngagementLeads
      .reduce((acc, lead) => {
        acc[lead.industry || 'Unknown'] = (acc[lead.industry || 'Unknown'] || 0) + 1
        return acc
      }, {} as Record<string, number>)

    const topIndustry = Object.entries(topIndustries).sort(([,a], [,b]) => b - a)[0]
    patterns.push(`${topIndustry[0]} industry shows highest engagement rates (${topIndustry[1]} highly engaged leads)`)
  }

  // Identify opportunities
  const deepEngagementLeads = metrics.filter(m => m.engagement.interactionDepth === 'deep')
  if (deepEngagementLeads.length > 0) {
    opportunities.push(`${deepEngagementLeads.length} leads showing deep engagement - priority for conversion focus`)
  }

  const moderateEngagementLeads = metrics.filter(m => m.engagement.interactionDepth === 'moderate')
  if (moderateEngagementLeads.length > 0) {
    opportunities.push(`${moderateEngagementLeads.length} leads with moderate engagement - opportunity for nurture campaigns`)
  }

  // Identify risks
  const highChurnRiskLeads = metrics.filter(m => m.predictions.churnRisk > 0.7)
  if (highChurnRiskLeads.length > 0) {
    risks.push(`${highChurnRiskLeads.length} leads at high risk of churn - immediate intervention needed`)
  }

  if (lowEngagementLeads.length > metrics.length * 0.3) {
    risks.push(`${Math.round((lowEngagementLeads.length / metrics.length) * 100)}% of leads have low engagement - review engagement strategy`)
  }

  // Generate action items
  if (highChurnRiskLeads.length > 0) {
    actionItems.push('Implement immediate re-engagement campaign for high churn-risk leads')
  }

  if (deepEngagementLeads.length > 0) {
    actionItems.push('Fast-track highly engaged leads through sales process')
  }

  if (moderateEngagementLeads.length > 0) {
    actionItems.push('Deploy targeted nurture sequences for moderately engaged leads')
  }

  actionItems.push('Review and optimize low-performing engagement touchpoints')
  actionItems.push('Implement predictive engagement scoring model')

  return {
    patterns,
    opportunities,
    risks,
    actionItems
  }
}