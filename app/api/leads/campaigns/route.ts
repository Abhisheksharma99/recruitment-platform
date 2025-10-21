import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'

interface Campaign {
  id: string
  tenantId: string
  name: string
  description?: string
  type: string
  status: string
  targetCriteria: any
  messageTemplates: any
  sequenceConfig: any
  scheduleConfig: any
  totalLeads: number
  contactedLeads: number
  responsesReceived: number
  meetingsScheduled: number
  conversions: number
  openRate?: number
  responseRate?: number
  conversionRate?: number
  costPerLead?: number
  startDate?: string
  endDate?: string
  createdAt: string
  updatedAt: string
  createdBy: string
}

interface CreateCampaignData {
  name: string
  description?: string
  type: 'email' | 'linkedin' | 'phone' | 'multi_channel'
  targetCriteria: {
    industries?: string[]
    companySizes?: string[]
    locations?: string[]
    qualityScoreMin?: number
    priorityLevels?: string[]
    leadStatuses?: string[]
    platforms?: string[]
    sources?: string[]
    techStack?: string[]
    hiringUrgency?: string[]
    leadScoreMin?: number
    engagementScoreMin?: number
    confidenceMin?: number
  }
  messageTemplates: {
    subject?: string
    emailTemplate?: string
    linkedinTemplate?: string
    followUpTemplates?: string[]
  }
  sequenceConfig: {
    followUpDays: number[]
    maxFollowUps: number
    autoStopOnReply: boolean
  }
  scheduleConfig: {
    sendDays: string[] // ['monday', 'tuesday', etc.]
    sendTimes: string[] // ['09:00', '14:00', etc.]
    timezone: string
  }
  startDate?: string
  endDate?: string
}

// GET - Fetch campaigns
async function getCampaignsHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Campaigns API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const type = searchParams.get('type') || 'all'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    console.log(`Fetching campaigns for user: ${user.email}`)

    let whereClause = 'WHERE lc.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (status !== 'all') {
      whereClause += ` AND lc.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    if (type !== 'all') {
      whereClause += ` AND lc.type = $${paramIndex}`
      queryParams.push(type)
      paramIndex++
    }

    const campaignsQuery = `
      SELECT
        lc.*,
        u.name as created_by_name,
        (
          SELECT COUNT(*)
          FROM leads l
          WHERE l.tenant_id = lc.tenant_id
          AND (
            (lc.target_criteria->>'industries' IS NULL OR l.industry = ANY(string_to_array(lc.target_criteria->>'industries', ',')))
            AND (lc.target_criteria->>'companySizes' IS NULL OR l.company_size = ANY(string_to_array(lc.target_criteria->>'companySizes', ',')))
            AND (lc.target_criteria->>'locations' IS NULL OR l.location = ANY(string_to_array(lc.target_criteria->>'locations', ',')))
            AND (lc.target_criteria->>'platforms' IS NULL OR l.platform = ANY(string_to_array(lc.target_criteria->>'platforms', ',')))
            AND (lc.target_criteria->>'hiringUrgency' IS NULL OR l.hiring_urgency = ANY(string_to_array(lc.target_criteria->>'hiringUrgency', ',')))
            AND (lc.target_criteria->>'qualityScoreMin' IS NULL OR l.quality_score >= CAST(lc.target_criteria->>'qualityScoreMin' AS DECIMAL))
            AND (lc.target_criteria->>'leadScoreMin' IS NULL OR l.lead_score >= CAST(lc.target_criteria->>'leadScoreMin' AS DECIMAL))
            AND (lc.target_criteria->>'engagementScoreMin' IS NULL OR l.engagement_score >= CAST(lc.target_criteria->>'engagementScoreMin' AS INTEGER))
            AND (lc.target_criteria->>'confidenceMin' IS NULL OR l.confidence >= CAST(lc.target_criteria->>'confidenceMin' AS DECIMAL))
          )
        ) as eligible_leads,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          WHERE la.campaign_id = lc.id
          AND la.activity_type IN ('email_sent', 'linkedin_connection')
        ) as activities_sent,
        (
          SELECT COUNT(*)
          FROM hiring_posts hp
          JOIN leads l ON l.company_name = hp.company_name
          WHERE l.tenant_id = lc.tenant_id
          AND (
            (lc.target_criteria->>'platforms' IS NULL OR hp.platform = ANY(string_to_array(lc.target_criteria->>'platforms', ',')))
          )
        ) as related_hiring_posts,
        (
          SELECT COUNT(DISTINCT l.platform)
          FROM leads l
          WHERE l.tenant_id = lc.tenant_id
          AND (
            (lc.target_criteria->>'industries' IS NULL OR l.industry = ANY(string_to_array(lc.target_criteria->>'industries', ',')))
            AND (lc.target_criteria->>'companySizes' IS NULL OR l.company_size = ANY(string_to_array(lc.target_criteria->>'companySizes', ',')))
            AND (lc.target_criteria->>'locations' IS NULL OR l.location = ANY(string_to_array(lc.target_criteria->>'locations', ',')))
            AND (lc.target_criteria->>'platforms' IS NULL OR l.platform = ANY(string_to_array(lc.target_criteria->>'platforms', ',')))
          )
        ) as target_platforms_count
      FROM lead_campaigns lc
      LEFT JOIN users u ON lc.created_by = u.id
      ${whereClause}
      ORDER BY lc.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `

    queryParams.push(limit, offset)

    const result = await executeQuery(campaignsQuery, queryParams)
    const campaigns = result.rows

    console.log(`Successfully fetched ${campaigns.length} campaigns`)

    return NextResponse.json({
      success: true,
      campaigns,
      pagination: {
        limit,
        offset,
        total: campaigns.length,
        hasMore: campaigns.length === limit
      }
    })

  } catch (error) {
    console.error('Error fetching campaigns:', error)
    return NextResponse.json({
      error: "Failed to fetch campaigns"
    }, { status: 500 })
  }
}

// POST - Create new campaign
async function createCampaignHandler(request: NextRequest): Promise<NextResponse> {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'campaign_creation',
    estimatedTokens: 150,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('=== Create Campaign API Started ===')

    const campaignData: CreateCampaignData = await request.json()
    console.log('Creating campaign with data:', campaignData.name)

    // Validation
    if (!campaignData.name || !campaignData.type) {
      return NextResponse.json({
        error: "Campaign name and type are required"
      }, { status: 400 })
    }

    // Generate AI-optimized message templates if not provided
    let messageTemplates = campaignData.messageTemplates
    let tokensUsed = 0

    if (!messageTemplates.emailTemplate || !messageTemplates.linkedinTemplate) {
      console.log('🤖 Generating AI-optimized message templates')

      const templatePrompt = `
Generate highly effective outreach templates for a recruitment company campaign:

CAMPAIGN DETAILS:
Name: ${campaignData.name}
Type: ${campaignData.type}
Description: ${campaignData.description || 'Professional recruitment services'}

TARGET CRITERIA:
Industries: ${JSON.stringify(campaignData.targetCriteria.industries || [])}
Company Sizes: ${JSON.stringify(campaignData.targetCriteria.companySizes || [])}
Locations: ${JSON.stringify(campaignData.targetCriteria.locations || [])}
Platforms: ${JSON.stringify(campaignData.targetCriteria.platforms || [])}
Tech Stack: ${JSON.stringify(campaignData.targetCriteria.techStack || [])}
Hiring Urgency: ${JSON.stringify(campaignData.targetCriteria.hiringUrgency || [])}
Minimum Lead Score: ${campaignData.targetCriteria.leadScoreMin || 'Not specified'}
Minimum Quality Score: ${campaignData.targetCriteria.qualityScoreMin || 'Not specified'}

Please create personalized, professional templates that:
1. Grab attention in the subject line
2. Clearly communicate value proposition
3. Include a clear call-to-action
4. Are concise and respectful
5. Follow best practices for cold outreach
6. Consider the target platforms and tech stack
7. Address hiring urgency if specified
8. Mention relevant technologies when targeting tech companies

Return ONLY a JSON object with this structure:
{
  "emailSubject": "string (compelling subject line)",
  "emailTemplate": "string (professional email template with placeholders like {{companyName}}, {{contactName}})",
  "linkedinTemplate": "string (LinkedIn connection message template)",
  "followUpTemplates": [
    "string (first follow-up message)",
    "string (second follow-up message)",
    "string (final follow-up message)"
  ]
}

Make the templates specific to recruitment services and highly converting.
`

      // Create agent coordinator instance
      const coordinator = new AgentCoordinator(user.tenantId!, user.id)

      // Process the template generation using the general agent
      const templateResponse = await coordinator.processWithSpecificAgent('general', templatePrompt, `campaign_templates_${Date.now()}`)

      if (templateResponse.success && templateResponse.output) {
        try {
          const aiTemplates = typeof templateResponse.output === 'string'
            ? JSON.parse(templateResponse.output)
            : templateResponse.output

          messageTemplates = {
            subject: aiTemplates.emailSubject || campaignData.messageTemplates.subject || "Partnership Opportunity - Recruitment Services",
            emailTemplate: aiTemplates.emailTemplate || campaignData.messageTemplates.emailTemplate || "Hello {{contactName}}, I hope this message finds you well...",
            linkedinTemplate: aiTemplates.linkedinTemplate || campaignData.messageTemplates.linkedinTemplate || "Hi {{contactName}}, I'd like to connect regarding recruitment opportunities...",
            followUpTemplates: aiTemplates.followUpTemplates || campaignData.messageTemplates.followUpTemplates || ["Following up on my previous message..."]
          }

          tokensUsed = templateResponse.tokensUsed || 100
        } catch (parseError) {
          console.warn('Failed to parse AI template response, using defaults')
          messageTemplates = campaignData.messageTemplates
        }
      }
    }

    // Generate campaign ID
    const campaignId = `campaign_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Create campaign
    const insertResult = await executeQuery(`
      INSERT INTO lead_campaigns (
        id, tenant_id, name, description, type, status,
        target_criteria, message_templates, sequence_config, schedule_config,
        start_date, end_date, created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `, [
      campaignId,
      user.tenantId,
      campaignData.name,
      campaignData.description || null,
      campaignData.type,
      'draft',
      JSON.stringify(campaignData.targetCriteria),
      JSON.stringify(messageTemplates),
      JSON.stringify(campaignData.sequenceConfig),
      JSON.stringify(campaignData.scheduleConfig),
      campaignData.startDate || null,
      campaignData.endDate || null,
      currentTimestamp,
      currentTimestamp,
      user.id
    ])

    const newCampaign = insertResult.rows[0]

    // Consume tokens if AI was used
    if (tokensUsed > 0) {
      await consumeTokens(tokensUsed, {
        operation: 'campaign_creation',
        campaignName: campaignData.name,
        templatesGenerated: true
      })
    }

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'campaign_creation',
      requestData: {
        campaignName: campaignData.name,
        campaignType: campaignData.type,
        aiTemplatesUsed: tokensUsed > 0
      },
      responseData: { campaignId: newCampaign.id },
      tokensUsed,
      success: true,
      processingTimeMs: Date.now() - Date.parse(currentTimestamp)
    })

    console.log(`Successfully created campaign: ${newCampaign.id}`)

    return NextResponse.json({
      success: true,
      campaign: newCampaign,
      tokensUsed
    })

  } catch (error) {
    console.error('Error creating campaign:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'campaign_creation',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to create campaign"
    }, { status: 500 })
  }
}

export const GET = getCampaignsHandler
export const POST = createCampaignHandler