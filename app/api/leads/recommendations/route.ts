import { NextRequest, NextResponse } from 'next/server'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface RecommendationRequest {
  leadIds?: string[]
  analysisDepth: 'basic' | 'advanced' | 'comprehensive'
  recommendationType: 'next_actions' | 'optimization' | 'prioritization' | 'all'
  contextData?: {
    currentCampaigns?: string[]
    recentActivities?: any[]
    userPreferences?: any
  }
}

interface Recommendation {
  type: 'action' | 'optimization' | 'priority' | 'insight'
  priority: 'low' | 'medium' | 'high' | 'critical'
  title: string
  description: string
  impact: 'low' | 'medium' | 'high'
  effort: 'low' | 'medium' | 'high'
  category: string
  actionItems: string[]
  expectedOutcome: string
  timeframe: string
  confidence: number
}

interface LeadRecommendations {
  leadId: string
  companyName: string
  overallScore: number
  recommendations: Recommendation[]
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent'
  nextBestAction: string
  estimatedConversionProbability: number
}

export async function POST(request: NextRequest) {
  try {
    // Apply security middleware
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!

    // Apply token security
    const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
      operationType: 'ai_recommendations',
      estimatedTokens: 600,
      maxRequestsPerMinute: 15
    })

    if (!securityResult.success) {
      return securityResult.errorResponse!
    }

    const requestData: RecommendationRequest = await request.json()

    // Validate request
    if (!requestData.analysisDepth || !requestData.recommendationType) {
      return NextResponse.json({
        error: "Analysis depth and recommendation type are required"
      }, { status: 400 })
    }

    // Get leads data
    let leads = []
    if (requestData.leadIds && requestData.leadIds.length > 0) {
      // Get specific leads
      const leadIds = requestData.leadIds.map((_, index) => `$${index + 2}`).join(',')
      const leadsQuery = `
        SELECT
          l.*,
          ls.name as source_name,
          ls.type as source_type,
          (
            SELECT COUNT(*)
            FROM lead_activities la
            WHERE la.lead_id = l.id
            AND la.created_at >= CURRENT_DATE - INTERVAL '30 days'
          ) as recent_activities,
          (
            SELECT AVG(CASE
              WHEN activity_type = 'email_opened' THEN 5
              WHEN activity_type = 'email_clicked' THEN 8
              WHEN activity_type = 'website_visit' THEN 6
              WHEN activity_type = 'linkedin_connection' THEN 10
              ELSE 3
            END)
            FROM lead_activities la
            WHERE la.lead_id = l.id
          ) as engagement_score
        FROM leads l
        LEFT JOIN lead_sources ls ON l.source_id = ls.id
        WHERE l.tenant_id = $1 AND l.id IN (${leadIds})
        ORDER BY l.quality_score DESC NULLS LAST, l.created_at DESC
      `

      const result = await executeQuery(leadsQuery, [context.tenantId, ...requestData.leadIds])
      leads = result.rows
    } else {
      // Get top leads for recommendations
      const topLeadsQuery = `
        SELECT
          l.*,
          ls.name as source_name,
          ls.type as source_type,
          (
            SELECT COUNT(*)
            FROM lead_activities la
            WHERE la.lead_id = l.id
            AND la.created_at >= CURRENT_DATE - INTERVAL '30 days'
          ) as recent_activities,
          (
            SELECT AVG(CASE
              WHEN activity_type = 'email_opened' THEN 5
              WHEN activity_type = 'email_clicked' THEN 8
              WHEN activity_type = 'website_visit' THEN 6
              WHEN activity_type = 'linkedin_connection' THEN 10
              ELSE 3
            END)
            FROM lead_activities la
            WHERE la.lead_id = l.id
          ) as engagement_score
        FROM leads l
        LEFT JOIN lead_sources ls ON l.source_id = ls.id
        WHERE l.tenant_id = $1
        AND l.status IN ('new', 'qualified', 'contacted')
        ORDER BY
          COALESCE(l.quality_score, 0) DESC,
          COALESCE(l.engagement_score, 0) DESC,
          l.created_at DESC
        LIMIT 20
      `

      const result = await executeQuery(topLeadsQuery, [context.tenantId])
      leads = result.rows
    }

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        recommendations: [],
        summary: {
          totalLeads: 0,
          highPriorityActions: 0,
          estimatedImpact: 'none'
        }
      })
    }

    // Generate AI-powered recommendations for each lead
    const leadRecommendations: LeadRecommendations[] = await Promise.all(
      leads.map(async (lead) => {
        const recommendations = await generateLeadRecommendations(lead, requestData, context)
        return recommendations
      })
    )

    // Generate overall recommendations
    const overallRecommendations = generateOverallRecommendations(leadRecommendations, requestData)

    // Log AI usage
    await AIUsageLogger.logUsage({
      tenantId: context.tenantId,
      userId: context.userId,
      operationType: 'ai_recommendations',
      requestData: {
        leadCount: leads.length,
        analysisDepth: requestData.analysisDepth,
        recommendationType: requestData.recommendationType
      },
      responseData: {
        recommendationsGenerated: leadRecommendations.length,
        totalRecommendations: leadRecommendations.reduce((sum, lr) => sum + lr.recommendations.length, 0)
      },
      tokensUsed: leads.length * 50, // Estimate
      success: true
    })

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'generate_lead_recommendations',
      'lead_recommendations',
      undefined,
      {
        leads_analyzed: leads.length,
        recommendation_type: requestData.recommendationType,
        analysis_depth: requestData.analysisDepth
      }
    )

    return NextResponse.json({
      success: true,
      leadRecommendations,
      overallRecommendations,
      summary: {
        totalLeads: leads.length,
        highPriorityActions: leadRecommendations.filter(lr => lr.priorityLevel === 'urgent' || lr.priorityLevel === 'high').length,
        averageConversionProbability: Math.round(
          leadRecommendations.reduce((sum, lr) => sum + lr.estimatedConversionProbability, 0) / leadRecommendations.length
        ),
        estimatedImpact: calculateOverallImpact(leadRecommendations)
      }
    })

  } catch (error) {
    console.error('Error generating recommendations:', error)

    // Log error
    await AIUsageLogger.logUsage({
      tenantId: validation.context?.tenantId || 'unknown',
      userId: validation.context?.userId || 'unknown',
      operationType: 'ai_recommendations',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to generate recommendations"
    }, { status: 500 })
  }
}

async function generateLeadRecommendations(
  lead: any,
  request: RecommendationRequest,
  context: any
): Promise<LeadRecommendations> {
  const recommendations: Recommendation[] = []

  // Calculate overall score
  const qualityScore = lead.quality_score || 0
  const engagementScore = lead.engagement_score || 0
  const recentActivities = parseInt(lead.recent_activities) || 0

  const overallScore = Math.round((qualityScore * 0.4) + (engagementScore * 0.3) + (Math.min(recentActivities * 10, 30) * 0.3))

  // Generate action recommendations based on lead status and data
  if (lead.status === 'new') {
    recommendations.push({
      type: 'action',
      priority: 'high',
      title: 'Initial Contact Strategy',
      description: 'Reach out with personalized outreach based on company profile and hiring signals',
      impact: 'high',
      effort: 'medium',
      category: 'outreach',
      actionItems: [
        'Research company recent news and developments',
        'Craft personalized email mentioning specific pain points',
        'Connect on LinkedIn with value-first approach',
        'Schedule follow-up in 3-5 days'
      ],
      expectedOutcome: 'Initial response and engagement',
      timeframe: '1-2 days',
      confidence: 0.75
    })
  }

  if (qualityScore >= 80) {
    recommendations.push({
      type: 'priority',
      priority: 'critical',
      title: 'High-Value Lead Priority',
      description: 'This lead shows exceptional potential based on quality indicators',
      impact: 'high',
      effort: 'low',
      category: 'prioritization',
      actionItems: [
        'Move to top of outreach queue',
        'Assign to senior team member',
        'Prepare detailed proposal materials',
        'Research decision-making process'
      ],
      expectedOutcome: 'Faster conversion and higher close rate',
      timeframe: 'immediate',
      confidence: 0.9
    })
  }

  if (recentActivities === 0) {
    recommendations.push({
      type: 'action',
      priority: 'medium',
      title: 'Re-engagement Campaign',
      description: 'Lead shows no recent activity - implement re-engagement strategy',
      impact: 'medium',
      effort: 'low',
      category: 'engagement',
      actionItems: [
        'Send value-added content relevant to their industry',
        'Share case study or success story',
        'Offer free consultation or assessment',
        'Try different communication channel'
      ],
      expectedOutcome: 'Renewed interest and engagement',
      timeframe: '1 week',
      confidence: 0.6
    })
  }

  if (lead.hiring_urgency === 'urgent' || lead.hiring_urgency === 'high') {
    recommendations.push({
      type: 'action',
      priority: 'critical',
      title: 'Urgent Hiring Opportunity',
      description: 'Company shows immediate hiring needs - act quickly',
      impact: 'high',
      effort: 'medium',
      category: 'timing',
      actionItems: [
        'Contact within 24 hours',
        'Prepare immediate solution presentation',
        'Offer expedited onboarding',
        'Emphasize quick delivery capabilities'
      ],
      expectedOutcome: 'Capture time-sensitive opportunity',
      timeframe: '24 hours',
      confidence: 0.85
    })
  }

  // Generate optimization recommendations
  if (request.recommendationType === 'optimization' || request.recommendationType === 'all') {
    recommendations.push({
      type: 'optimization',
      priority: 'medium',
      title: 'Data Enhancement',
      description: 'Improve lead data quality for better targeting',
      impact: 'medium',
      effort: 'low',
      category: 'data_quality',
      actionItems: [
        'Verify contact information accuracy',
        'Research additional decision makers',
        'Update company size and revenue data',
        'Identify technology stack used'
      ],
      expectedOutcome: 'More effective targeting and personalization',
      timeframe: '2-3 days',
      confidence: 0.7
    })
  }

  // Determine priority level
  let priorityLevel: 'low' | 'medium' | 'high' | 'urgent'
  if (overallScore >= 90 || lead.hiring_urgency === 'urgent') {
    priorityLevel = 'urgent'
  } else if (overallScore >= 70 || qualityScore >= 80) {
    priorityLevel = 'high'
  } else if (overallScore >= 50) {
    priorityLevel = 'medium'
  } else {
    priorityLevel = 'low'
  }

  // Determine next best action
  const highPriorityRecs = recommendations.filter(r => r.priority === 'critical' || r.priority === 'high')
  const nextBestAction = highPriorityRecs.length > 0
    ? highPriorityRecs[0].title
    : recommendations[0]?.title || 'Review lead details'

  // Estimate conversion probability
  const estimatedConversionProbability = Math.round(
    (overallScore * 0.4) +
    (engagementScore * 0.3) +
    (recentActivities > 0 ? 20 : 0) +
    (lead.hiring_urgency === 'urgent' ? 15 : lead.hiring_urgency === 'high' ? 10 : 0)
  )

  return {
    leadId: lead.id,
    companyName: lead.company_name,
    overallScore,
    recommendations,
    priorityLevel,
    nextBestAction,
    estimatedConversionProbability: Math.min(estimatedConversionProbability, 95)
  }
}

function generateOverallRecommendations(
  leadRecommendations: LeadRecommendations[],
  request: RecommendationRequest
): Recommendation[] {
  const overallRecs: Recommendation[] = []

  const urgentLeads = leadRecommendations.filter(lr => lr.priorityLevel === 'urgent')
  const highValueLeads = leadRecommendations.filter(lr => lr.overallScore >= 80)
  const lowEngagementLeads = leadRecommendations.filter(lr =>
    lr.recommendations.some(r => r.category === 'engagement')
  )

  if (urgentLeads.length > 0) {
    overallRecs.push({
      type: 'priority',
      priority: 'critical',
      title: 'Urgent Leads Require Immediate Action',
      description: `${urgentLeads.length} leads require immediate attention due to timing or quality`,
      impact: 'high',
      effort: 'high',
      category: 'workflow',
      actionItems: [
        'Reassign urgent leads to available senior team members',
        'Clear calendars for immediate outreach',
        'Prepare rapid response materials',
        'Set up monitoring for quick follow-ups'
      ],
      expectedOutcome: 'Maximize conversion on time-sensitive opportunities',
      timeframe: 'immediate',
      confidence: 0.9
    })
  }

  if (highValueLeads.length >= 3) {
    overallRecs.push({
      type: 'optimization',
      priority: 'high',
      title: 'High-Value Lead Campaign',
      description: `${highValueLeads.length} high-quality leads identified for targeted campaign`,
      impact: 'high',
      effort: 'medium',
      category: 'campaign',
      actionItems: [
        'Create dedicated high-value lead sequence',
        'Develop premium materials and case studies',
        'Assign to top performers',
        'Implement enhanced tracking'
      ],
      expectedOutcome: 'Higher conversion rates and deal values',
      timeframe: '1 week',
      confidence: 0.8
    })
  }

  if (lowEngagementLeads.length > leadRecommendations.length * 0.3) {
    overallRecs.push({
      type: 'optimization',
      priority: 'medium',
      title: 'Re-engagement Strategy Needed',
      description: `${lowEngagementLeads.length} leads show low engagement and need nurturing`,
      impact: 'medium',
      effort: 'medium',
      category: 'nurturing',
      actionItems: [
        'Design multi-touch nurturing sequence',
        'Create value-first content strategy',
        'Implement cross-channel approach',
        'Set up automated follow-up triggers'
      ],
      expectedOutcome: 'Improved engagement and pipeline health',
      timeframe: '2 weeks',
      confidence: 0.7
    })
  }

  return overallRecs
}

function calculateOverallImpact(leadRecommendations: LeadRecommendations[]): string {
  const urgentCount = leadRecommendations.filter(lr => lr.priorityLevel === 'urgent').length
  const highCount = leadRecommendations.filter(lr => lr.priorityLevel === 'high').length
  const avgConversion = leadRecommendations.reduce((sum, lr) => sum + lr.estimatedConversionProbability, 0) / leadRecommendations.length

  if (urgentCount > 0 || avgConversion > 70) {
    return 'very_high'
  } else if (highCount > 2 || avgConversion > 50) {
    return 'high'
  } else if (avgConversion > 30) {
    return 'medium'
  } else {
    return 'low'
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get recommendations history or saved recommendation templates
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'recent'

    if (type === 'templates') {
      // Return recommendation templates
      const templates = [
        {
          name: 'High-Value Lead Workflow',
          description: 'Optimized workflow for leads with high quality scores',
          criteria: { minQualityScore: 80 },
          actions: ['immediate_contact', 'senior_assignment', 'premium_materials']
        },
        {
          name: 'Urgent Hiring Response',
          description: 'Rapid response for leads with urgent hiring needs',
          criteria: { hiringUrgency: ['urgent', 'high'] },
          actions: ['24h_contact', 'expedited_proposal', 'immediate_follow_up']
        },
        {
          name: 'Re-engagement Campaign',
          description: 'Multi-touch sequence for low-engagement leads',
          criteria: { engagementScore: { max: 3 } },
          actions: ['value_content', 'cross_channel', 'nurture_sequence']
        }
      ]

      return NextResponse.json({
        success: true,
        templates
      })
    }

    // Return recent recommendations (could be stored in database)
    return NextResponse.json({
      success: true,
      recentRecommendations: [],
      message: 'Recent recommendations will be stored and retrieved here'
    })

  } catch (error) {
    console.error('Error fetching recommendations:', error)
    return NextResponse.json({
      error: "Failed to fetch recommendations"
    }, { status: 500 })
  }
}