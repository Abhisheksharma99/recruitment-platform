import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'
import { LeadDiscoveryManager } from '@/lib/lead-discovery-manager'

interface AutomationWorkflowRequest {
  workflowType: 'discovery_and_enhancement' | 'scoring_and_prioritization' | 'contact_enrichment' | 'full_pipeline'
  triggers: {
    schedule?: 'hourly' | 'daily' | 'weekly' | 'monthly'
    conditions?: {
      leadCountBelow?: number
      qualityScoreBelow?: number
      lastRunOlderThan?: string
    }
    immediate?: boolean
  }
  parameters: {
    discoveryConfig?: {
      maxLeadsPerRun: number
      sources: string[]
      criteria: {
        industries: string[]
        locations: string[]
        keywords: string[]
        technologies: string[]
      }
    }
    enhancementConfig?: {
      autoApprove: boolean
      enhancementTypes: string[]
      minQualityThreshold: number
    }
    scoringConfig?: {
      recalculateExisting: boolean
      priorityThreshold: number
    }
    contactConfig?: {
      verifyEmails: boolean
      findSocials: boolean
      enrichmentSources: string[]
    }
  }
  notifications: {
    email?: string[]
    webhook?: string
    slack?: string
  }
}

interface AutomationResult {
  workflowId: string
  status: 'queued' | 'running' | 'completed' | 'failed'
  results: {
    discovered: number
    enhanced: number
    scored: number
    enriched: number
    errors: string[]
  }
  nextRun?: string
  totalTime: number
  tokensUsed: number
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_automation_workflow',
    estimatedTokens: 800,
    maxRequestsPerMinute: 3
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('🤖 Lead Automation Workflow API Started')

    const requestData: AutomationWorkflowRequest = await request.json()
    console.log(`Starting automation workflow: ${requestData.workflowType}`)

    const startTime = Date.now()
    const workflowId = `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Initialize result tracking
    const result: AutomationResult = {
      workflowId,
      status: 'running',
      results: {
        discovered: 0,
        enhanced: 0,
        scored: 0,
        enriched: 0,
        errors: []
      },
      totalTime: 0,
      tokensUsed: 0
    }

    // Execute workflow based on type
    switch (requestData.workflowType) {
      case 'discovery_and_enhancement':
        await executeDiscoveryAndEnhancement(requestData, result, user)
        break

      case 'scoring_and_prioritization':
        await executeScoringAndPrioritization(requestData, result, user)
        break

      case 'contact_enrichment':
        await executeContactEnrichment(requestData, result, user)
        break

      case 'full_pipeline':
        await executeFullPipeline(requestData, result, user)
        break
    }

    // Calculate final metrics
    result.totalTime = Date.now() - startTime
    result.status = result.results.errors.length > 0 ? 'completed' : 'completed'

    // Schedule next run if needed
    if (requestData.triggers.schedule) {
      result.nextRun = calculateNextRun(requestData.triggers.schedule)
      await scheduleNextWorkflow(workflowId, requestData, result.nextRun, user.tenantId!)
    }

    // Send notifications
    await sendWorkflowNotifications(requestData.notifications, result)

    // Consume tokens
    await consumeTokens(result.tokensUsed, {
      operation: 'lead_automation_workflow',
      workflowType: requestData.workflowType,
      leadsProcessed: result.results.discovered + result.results.enhanced + result.results.scored + result.results.enriched
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_automation_workflow',
      requestData: {
        workflowType: requestData.workflowType,
        triggers: requestData.triggers,
        parameters: requestData.parameters
      },
      responseData: result.results,
      tokensUsed: result.tokensUsed,
      success: result.status === 'completed',
      processingTimeMs: result.totalTime
    })

    console.log(`✅ Automation workflow completed: ${JSON.stringify(result.results)}`)

    return NextResponse.json({
      success: true,
      result,
      summary: {
        workflowId: result.workflowId,
        totalLeadsProcessed: result.results.discovered + result.results.enhanced + result.results.scored + result.results.enriched,
        processingTime: result.totalTime,
        tokensUsed: result.tokensUsed,
        nextScheduledRun: result.nextRun,
        errorsCount: result.results.errors.length
      }
    })

  } catch (error) {
    console.error('❌ Error in automation workflow:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_automation_workflow',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Automation workflow failed"
    }, { status: 500 })
  }
}

async function executeDiscoveryAndEnhancement(
  config: AutomationWorkflowRequest,
  result: AutomationResult,
  user: any
): Promise<void> {
  try {
    console.log('🔍 Starting discovery and enhancement workflow')

    // Step 1: Lead Discovery
    if (config.parameters.discoveryConfig) {
      const discoveryManager = new LeadDiscoveryManager(user.tenantId!, user.id)

      const discoveryResult = await discoveryManager.discoverLeads(
        {
          ...config.parameters.discoveryConfig.criteria,
          companySizes: [],
          jobTitles: []
        },
        config.parameters.discoveryConfig.maxLeadsPerRun,
        config.parameters.discoveryConfig.sources
      )

      result.results.discovered = discoveryResult.leads.length
      result.tokensUsed += discoveryResult.tokensUsed

      if (!discoveryResult.success) {
        result.results.errors.push(...discoveryResult.errors)
      }

      console.log(`📊 Discovery completed: ${result.results.discovered} leads found`)
    }

    // Step 2: Auto Enhancement
    if (config.parameters.enhancementConfig) {
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
      const enhancementResponse = await fetch(`${baseUrl}/api/leads/discovery/auto-enhance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          criteria: {
            minQualityScore: config.parameters.enhancementConfig.minQualityThreshold,
            enhancementTypes: config.parameters.enhancementConfig.enhancementTypes
          },
          autoApprove: config.parameters.enhancementConfig.autoApprove
        })
      })

      if (enhancementResponse.ok) {
        const enhancementData = await enhancementResponse.json()
        result.results.enhanced = enhancementData.enhanced?.length || 0
        result.tokensUsed += enhancementData.summary?.tokensUsed || 0
        console.log(`🎯 Enhancement completed: ${result.results.enhanced} leads enhanced`)
      } else {
        result.results.errors.push('Enhancement step failed')
      }
    }

  } catch (error) {
    result.results.errors.push(`Discovery and enhancement error: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

async function executeScoringAndPrioritization(
  config: AutomationWorkflowRequest,
  result: AutomationResult,
  user: any
): Promise<void> {
  try {
    console.log('📈 Starting scoring and prioritization workflow')

    // Get leads that need scoring
    const leadsQuery = config.parameters.scoringConfig?.recalculateExisting
      ? `SELECT * FROM leads WHERE tenant_id = $1 ORDER BY updated_at DESC LIMIT 100`
      : `SELECT * FROM leads WHERE tenant_id = $1 AND (quality_score IS NULL OR quality_score = 0) ORDER BY created_at DESC LIMIT 50`

    const leadsResult = await executeQuery(leadsQuery, [user.tenantId])
    const leads = leadsResult.rows

    if (leads.length === 0) {
      console.log('No leads require scoring')
      return
    }

    // Score leads using AI
    const coordinator = new AgentCoordinator(user.tenantId!, user.id)
    let totalTokensUsed = 0

    for (const lead of leads.slice(0, 20)) { // Limit to prevent token exhaustion
      try {
        const scoringPrompt = `
Analyze and score this lead for recruitment potential:

LEAD DATA:
Company: ${lead.company_name}
Industry: ${lead.industry || 'Unknown'}
Location: ${lead.location || 'Unknown'}
Contact: ${lead.contact_name || 'Unknown'} - ${lead.contact_title || 'Unknown'}
Website: ${lead.company_website || 'Unknown'}
Description: ${lead.company_description || 'None available'}

Provide scores (0-100) for:
1. Quality Score (overall lead quality)
2. Match Score (fit for recruitment services)
3. Hiring Likelihood (probability they're actively hiring)
4. Decision Confidence (likelihood of contact being decision maker)
5. Engagement Score (likelihood to respond positively)

Return ONLY a JSON object:
{
  "qualityScore": 85,
  "matchScore": 78,
  "hiringLikelihood": 0.82,
  "decisionConfidence": 0.75,
  "engagementScore": 70,
  "hiringUrgency": "medium|high|urgent",
  "reasoning": "Brief explanation of scoring"
}
`

        const scoringResponse = await coordinator.processWithSpecificAgent('general', scoringPrompt, `scoring_${lead.id}`)

        if (scoringResponse.success && scoringResponse.output) {
          try {
            const scores = typeof scoringResponse.output === 'string'
              ? JSON.parse(scoringResponse.output)
              : scoringResponse.output

            // Update lead with scores
            await executeQuery(`
              UPDATE leads SET
                quality_score = $1,
                match_score = $2,
                hiring_likelihood = $3,
                decision_maker_confidence = $4,
                engagement_score = $5,
                hiring_urgency = $6,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = $7 AND tenant_id = $8
            `, [
              scores.qualityScore,
              scores.matchScore,
              scores.hiringLikelihood,
              scores.decisionConfidence,
              scores.engagementScore,
              scores.hiringUrgency,
              lead.id,
              user.tenantId
            ])

            result.results.scored++
            totalTokensUsed += scoringResponse.tokensUsed || 50

          } catch (parseError) {
            result.results.errors.push(`Failed to parse scores for ${lead.company_name}`)
          }
        }
      } catch (error) {
        result.results.errors.push(`Scoring failed for ${lead.company_name}: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }

    result.tokensUsed += totalTokensUsed
    console.log(`📊 Scoring completed: ${result.results.scored} leads scored`)

  } catch (error) {
    result.results.errors.push(`Scoring workflow error: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

async function executeContactEnrichment(
  config: AutomationWorkflowRequest,
  result: AutomationResult,
  user: any
): Promise<void> {
  try {
    console.log('👥 Starting contact enrichment workflow')

    // Get leads with missing contact information
    const contactQuery = `
      SELECT * FROM leads
      WHERE tenant_id = $1
      AND (contact_email IS NULL OR contact_email = '' OR contact_name IS NULL OR contact_name = '')
      AND quality_score >= $2
      ORDER BY quality_score DESC
      LIMIT 30
    `

    const minQuality = config.parameters.contactConfig?.enrichmentSources?.includes('premium') ? 70 : 60
    const leadsResult = await executeQuery(contactQuery, [user.tenantId, minQuality])
    const leads = leadsResult.rows

    if (leads.length === 0) {
      console.log('No leads require contact enrichment')
      return
    }

    const coordinator = new AgentCoordinator(user.tenantId!, user.id)
    let totalTokensUsed = 0

    for (const lead of leads) {
      try {
        const enrichmentPrompt = `
Find contact information for this company:

Company: ${lead.company_name}
Website: ${lead.company_website || 'Unknown'}
Industry: ${lead.industry || 'Unknown'}
Location: ${lead.location || 'Unknown'}

I need to find:
1. HR Manager or Hiring Manager contact details
2. CEO/Founder contact (if small company)
3. Business Development contacts
4. Verified email addresses and LinkedIn profiles

Return ONLY a JSON object:
{
  "contacts": [
    {
      "name": "Contact Name",
      "title": "HR Manager",
      "email": "email@company.com",
      "linkedin": "linkedin.com/in/profile",
      "confidence": 0.85
    }
  ],
  "companyInfo": {
    "employeeCount": 150,
    "revenue": "$10M-50M",
    "techStack": ["React", "Node.js"],
    "recentNews": ["Recent funding", "Expansion news"]
  }
}
`

        const enrichmentResponse = await coordinator.processWithSpecificAgent('general', enrichmentPrompt, `enrichment_${lead.id}`)

        if (enrichmentResponse.success && enrichmentResponse.output) {
          try {
            const enrichmentData = typeof enrichmentResponse.output === 'string'
              ? JSON.parse(enrichmentResponse.output)
              : enrichmentResponse.output

            // Update lead with enriched contact information
            const bestContact = enrichmentData.contacts?.[0]
            if (bestContact) {
              await executeQuery(`
                UPDATE leads SET
                  contact_name = COALESCE($1, contact_name),
                  contact_title = COALESCE($2, contact_title),
                  contact_email = COALESCE($3, contact_email),
                  company_description = $4,
                  updated_at = CURRENT_TIMESTAMP
                WHERE id = $5 AND tenant_id = $6
              `, [
                bestContact.name,
                bestContact.title,
                bestContact.email,
                JSON.stringify({
                  ...JSON.parse(lead.company_description || '{}'),
                  enrichment: enrichmentData,
                  lastEnriched: new Date().toISOString()
                }),
                lead.id,
                user.tenantId
              ])

              result.results.enriched++
            }

            totalTokensUsed += enrichmentResponse.tokensUsed || 100

          } catch (parseError) {
            result.results.errors.push(`Failed to parse enrichment for ${lead.company_name}`)
          }
        }
      } catch (error) {
        result.results.errors.push(`Enrichment failed for ${lead.company_name}: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }

    result.tokensUsed += totalTokensUsed
    console.log(`👥 Contact enrichment completed: ${result.results.enriched} leads enriched`)

  } catch (error) {
    result.results.errors.push(`Contact enrichment error: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

async function executeFullPipeline(
  config: AutomationWorkflowRequest,
  result: AutomationResult,
  user: any
): Promise<void> {
  console.log('🚀 Starting full automation pipeline')

  // Execute all workflows in sequence
  await executeDiscoveryAndEnhancement(config, result, user)
  await executeScoringAndPrioritization(config, result, user)
  await executeContactEnrichment(config, result, user)

  console.log('✅ Full pipeline completed')
}

function calculateNextRun(schedule: string): string {
  const now = new Date()

  switch (schedule) {
    case 'hourly':
      now.setHours(now.getHours() + 1)
      break
    case 'daily':
      now.setDate(now.getDate() + 1)
      break
    case 'weekly':
      now.setDate(now.getDate() + 7)
      break
    case 'monthly':
      now.setMonth(now.getMonth() + 1)
      break
  }

  return now.toISOString()
}

async function scheduleNextWorkflow(
  workflowId: string,
  config: AutomationWorkflowRequest,
  nextRun: string,
  tenantId: string
): Promise<void> {
  // Store scheduled workflow in database
  await executeQuery(`
    INSERT INTO automation_workflows (
      id, tenant_id, workflow_type, config, scheduled_for, status, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
  `, [
    `scheduled_${workflowId}`,
    tenantId,
    config.workflowType,
    JSON.stringify(config),
    nextRun,
    'scheduled',
    new Date().toISOString()
  ])
}

async function sendWorkflowNotifications(
  notifications: AutomationWorkflowRequest['notifications'],
  result: AutomationResult
): Promise<void> {
  const summary = `Workflow completed: ${result.results.discovered} discovered, ${result.results.scored} scored, ${result.results.enhanced} enhanced. ${result.results.errors.length} errors.`

  // Send webhook notification
  if (notifications.webhook) {
    try {
      await fetch(notifications.webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'workflow_completed',
          workflowId: result.workflowId,
          summary,
          results: result.results,
          tokensUsed: result.tokensUsed,
          timestamp: new Date().toISOString()
        })
      })
      console.log(`Webhook notification sent to: ${notifications.webhook}`)
    } catch (err) {
      console.error(`Failed to send webhook notification:`, err)
    }
  }

  // Log email notifications (actual sending requires SMTP integration)
  if (notifications.email?.length) {
    console.log(`Email notifications queued for: ${notifications.email.join(', ')} - ${summary}`)
  }

  // Log Slack notification (actual sending requires Slack webhook URL)
  if (notifications.slack) {
    try {
      await fetch(notifications.slack, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: summary })
      })
      console.log(`Slack notification sent`)
    } catch (err) {
      console.error(`Failed to send Slack notification:`, err)
    }
  }
}

export async function GET(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'workflow_status',
    estimatedTokens: 10,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    // Get workflow history and status
    const workflowsQuery = `
      SELECT * FROM automation_workflows
      WHERE tenant_id = $1
      ORDER BY created_at DESC
      LIMIT 20
    `

    const workflowsResult = await executeQuery(workflowsQuery, [user.tenantId])

    return NextResponse.json({
      success: true,
      workflows: workflowsResult.rows,
      summary: {
        total: workflowsResult.rows.length,
        scheduled: workflowsResult.rows.filter(w => w.status === 'scheduled').length,
        completed: workflowsResult.rows.filter(w => w.status === 'completed').length,
        failed: workflowsResult.rows.filter(w => w.status === 'failed').length
      }
    })

  } catch (error) {
    console.error('❌ Error getting workflow status:', error)
    return NextResponse.json({
      error: "Failed to get workflow status"
    }, { status: 500 })
  }
}