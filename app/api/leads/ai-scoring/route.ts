import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'

interface LeadScoringRequest {
  leadIds: string[]
  analysisType: 'quick' | 'comprehensive'
  criteria: {
    industryMatch: number
    companySizePreference: number
    locationPreference: number
    technicalFitWeight: number
    budgetWeight: number
    urgencyWeight: number
  }
}

interface LeadScoringResult {
  leadId: string
  qualityScore: number
  matchScore: number
  hiringLikelihood: number
  decisionMakerConfidence: number
  aiAnalysis: {
    strengths: string[]
    concerns: string[]
    recommendations: string[]
    nextBestActions: string[]
    qualityReasons: string[]
    marketInsights: string[]
  }
  budgetEstimate: string
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent'
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'ai_lead_scoring',
    estimatedTokens: 800,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('🧠 AI Lead Scoring API Started')

    const requestData: LeadScoringRequest = await request.json()
    console.log(`Analyzing ${requestData.leadIds.length} leads for user: ${user.email}`)

    // Validate request
    if (!requestData.leadIds || requestData.leadIds.length === 0) {
      return NextResponse.json({
        error: "Lead IDs are required"
      }, { status: 400 })
    }

    if (requestData.leadIds.length > 50) {
      return NextResponse.json({
        error: "Maximum 50 leads can be analyzed at once"
      }, { status: 400 })
    }

    // Fetch leads data
    const leadsQuery = `
      SELECT
        l.*,
        ls.name as source_name,
        ls.type as source_type,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          WHERE la.lead_id = l.id
          AND la.activity_type IN ('email_sent', 'linkedin_connection', 'phone_call')
        ) as contact_attempts,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          WHERE la.lead_id = l.id
          AND la.outcome = 'replied'
        ) as responses_received,
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'type', la.activity_type,
              'outcome', la.outcome,
              'created_at', la.created_at
            )
          )
          FROM lead_activities la
          WHERE la.lead_id = l.id
          ORDER BY la.created_at DESC
          LIMIT 10
        ) as recent_activities
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.id = ANY($1)
      AND l.tenant_id = $2
    `

    const leadsResult = await executeQuery(leadsQuery, [requestData.leadIds, user.tenantId])
    const leads = leadsResult.rows

    if (leads.length === 0) {
      return NextResponse.json({
        error: "No leads found"
      }, { status: 404 })
    }

    // Get company criteria for matching
    const criteriaQuery = `
      SELECT
        industry_preferences,
        company_size_preferences,
        location_preferences,
        service_offerings,
        target_budget_range
      FROM tenants
      WHERE id = $1
    `

    const criteriaResult = await executeQuery(criteriaQuery, [user.tenantId])
    const companyCriteria = criteriaResult.rows[0] || {}

    // Prepare AI analysis
    const analysisPrompts = leads.map(lead => {
      const analysisPrompt = `
Analyze this lead for a recruitment company and provide comprehensive scoring:

LEAD INFORMATION:
Company: ${lead.company_name}
Industry: ${lead.industry || 'Unknown'}
Size: ${lead.company_size || 'Unknown'}
Location: ${lead.location || 'Unknown'}
Contact: ${lead.contact_name || 'Unknown'} - ${lead.contact_title || 'Unknown'}
Website: ${lead.company_website || 'Not provided'}
Description: ${lead.company_description || 'Not available'}
Recent Job Postings: ${lead.recent_job_postings || 0}
Employee Count: ${lead.employee_count || 'Unknown'}
Tech Stack: ${JSON.stringify(lead.tech_stack || {})}
Funding Info: ${JSON.stringify(lead.funding_info || {})}
Social Profiles: ${JSON.stringify(lead.social_profiles || {})}
Growth Indicators: ${JSON.stringify(lead.growth_indicators || {})}

ENGAGEMENT HISTORY:
Contact Attempts: ${lead.contact_attempts || 0}
Responses Received: ${lead.responses_received || 0}
Recent Activities: ${JSON.stringify(lead.recent_activities || [])}

ANALYSIS CRITERIA:
Industry Match Weight: ${requestData.criteria.industryMatch}%
Company Size Preference: ${requestData.criteria.companySizePreference}%
Location Preference: ${requestData.criteria.locationPreference}%
Technical Fit Weight: ${requestData.criteria.technicalFitWeight}%
Budget Weight: ${requestData.criteria.budgetWeight}%
Urgency Weight: ${requestData.criteria.urgencyWeight}%

OUR COMPANY PREFERENCES:
Industries: ${JSON.stringify(companyCriteria.industry_preferences || [])}
Company Sizes: ${JSON.stringify(companyCriteria.company_size_preferences || [])}
Locations: ${JSON.stringify(companyCriteria.location_preferences || [])}
Services: ${JSON.stringify(companyCriteria.service_offerings || [])}
Budget Range: ${companyCriteria.target_budget_range || 'Flexible'}

ANALYSIS TYPE: ${requestData.analysisType}

Please provide detailed analysis and return ONLY a JSON object with this structure:
{
  "qualityScore": number (1-100, overall lead quality),
  "matchScore": number (1-100, how well they match our ideal client),
  "hiringLikelihood": number (0.0-1.0, probability they are actively hiring),
  "decisionMakerConfidence": number (0.0-1.0, confidence the contact can make decisions),
  "budgetEstimate": string (estimated budget range for recruitment services),
  "priorityLevel": string (low/medium/high/urgent),
  "strengths": [array of key strengths/positive indicators],
  "concerns": [array of potential concerns/red flags],
  "recommendations": [array of specific recommendations for approaching this lead],
  "nextBestActions": [array of 3-5 specific next steps to take],
  "qualityReasons": [array of reasons for the quality score],
  "marketInsights": [array of market insights about their industry/situation]
}

Focus on recruitment industry perspective - growth indicators, hiring patterns, company trajectory, budget capacity, and decision-making structure.
`

      return {
        leadId: lead.id,
        prompt: analysisPrompt
      }
    })

    // Process AI analysis for each lead
    const results: LeadScoringResult[] = []
    let totalTokensUsed = 0

    for (const { leadId, prompt } of analysisPrompts) {
      try {
        console.log(`🔍 Analyzing lead: ${leadId}`)

        const agentResponse = await AgentCoordinator.processRequest({
          type: 'lead_analysis',
          data: {
            prompt,
            analysisType: requestData.analysisType
          },
          user: user,
          sessionId: `lead_scoring_${Date.now()}`
        })

        if (agentResponse.success && agentResponse.data) {
          let aiAnalysis
          try {
            // Try to parse the AI response as JSON
            aiAnalysis = typeof agentResponse.data === 'string'
              ? JSON.parse(agentResponse.data)
              : agentResponse.data
          } catch (parseError) {
            console.warn(`Failed to parse AI response for lead ${leadId}, using fallback`)
            // Fallback scoring if AI response can't be parsed
            aiAnalysis = {
              qualityScore: 60,
              matchScore: 50,
              hiringLikelihood: 0.3,
              decisionMakerConfidence: 0.5,
              budgetEstimate: "10k-50k",
              priorityLevel: "medium",
              strengths: ["Company exists", "Contact information available"],
              concerns: ["Limited information available"],
              recommendations: ["Research company further", "Verify contact details"],
              nextBestActions: ["Send initial outreach email", "Research on LinkedIn"],
              qualityReasons: ["Basic company information available"],
              marketInsights: ["Standard analysis needed"]
            }
          }

          results.push({
            leadId,
            qualityScore: aiAnalysis.qualityScore || 50,
            matchScore: aiAnalysis.matchScore || 50,
            hiringLikelihood: aiAnalysis.hiringLikelihood || 0.3,
            decisionMakerConfidence: aiAnalysis.decisionMakerConfidence || 0.5,
            budgetEstimate: aiAnalysis.budgetEstimate || "TBD",
            priorityLevel: aiAnalysis.priorityLevel || "medium",
            aiAnalysis: {
              strengths: aiAnalysis.strengths || [],
              concerns: aiAnalysis.concerns || [],
              recommendations: aiAnalysis.recommendations || [],
              nextBestActions: aiAnalysis.nextBestActions || [],
              qualityReasons: aiAnalysis.qualityReasons || [],
              marketInsights: aiAnalysis.marketInsights || []
            }
          })

          totalTokensUsed += agentResponse.tokensUsed || 100
        } else {
          console.warn(`AI analysis failed for lead ${leadId}`)
          // Add fallback result
          results.push({
            leadId,
            qualityScore: 50,
            matchScore: 50,
            hiringLikelihood: 0.3,
            decisionMakerConfidence: 0.5,
            budgetEstimate: "TBD",
            priorityLevel: "medium",
            aiAnalysis: {
              strengths: ["Requires manual review"],
              concerns: ["AI analysis unavailable"],
              recommendations: ["Manual evaluation needed"],
              nextBestActions: ["Research company manually"],
              qualityReasons: ["Analysis pending"],
              marketInsights: ["Manual research required"]
            }
          })
        }
      } catch (error) {
        console.error(`Error analyzing lead ${leadId}:`, error)
        // Add error result
        results.push({
          leadId,
          qualityScore: 30,
          matchScore: 30,
          hiringLikelihood: 0.2,
          decisionMakerConfidence: 0.3,
          budgetEstimate: "Unknown",
          priorityLevel: "low",
          aiAnalysis: {
            strengths: [],
            concerns: ["Analysis failed"],
            recommendations: ["Retry analysis later"],
            nextBestActions: ["Manual review required"],
            qualityReasons: ["Technical error occurred"],
            marketInsights: []
          }
        })
      }
    }

    // Update leads with AI analysis results
    for (const result of results) {
      await executeQuery(`
        UPDATE leads
        SET
          quality_score = $1,
          match_score = $2,
          hiring_likelihood = $3,
          decision_maker_confidence = $4,
          budget_estimate = $5,
          priority = $6,
          ai_analysis = $7,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $8 AND tenant_id = $9
      `, [
        result.qualityScore,
        result.matchScore,
        result.hiringLikelihood,
        result.decisionMakerConfidence,
        result.budgetEstimate,
        result.priorityLevel,
        JSON.stringify(result.aiAnalysis),
        result.leadId,
        user.tenantId
      ])
    }

    // Consume tokens
    await consumeTokens(totalTokensUsed, {
      operation: 'ai_lead_scoring',
      leadsAnalyzed: results.length,
      analysisType: requestData.analysisType
    })

    // Log the activity
    await AIUsageLogger.logAIUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'ai_lead_scoring',
      requestData: {
        leadCount: requestData.leadIds.length,
        analysisType: requestData.analysisType
      },
      responseData: {
        results: results.length,
        avgQualityScore: results.reduce((sum, r) => sum + r.qualityScore, 0) / results.length
      },
      tokensUsed: totalTokensUsed,
      success: true,
      processingTimeMs: Date.now() - Date.parse(new Date().toISOString())
    })

    console.log(`✅ Successfully analyzed ${results.length} leads, used ${totalTokensUsed} tokens`)

    return NextResponse.json({
      success: true,
      results,
      tokensUsed: totalTokensUsed,
      summary: {
        totalLeads: results.length,
        avgQualityScore: Math.round(results.reduce((sum, r) => sum + r.qualityScore, 0) / results.length),
        highPriorityLeads: results.filter(r => r.priorityLevel === 'high' || r.priorityLevel === 'urgent').length,
        strongMatches: results.filter(r => r.matchScore >= 70).length
      }
    })

  } catch (error) {
    console.error('❌ Error in AI lead scoring:', error)

    // Log the error
    await AIUsageLogger.logAIUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'ai_lead_scoring',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to analyze leads. Please try again."
    }, { status: 500 })
  }
}