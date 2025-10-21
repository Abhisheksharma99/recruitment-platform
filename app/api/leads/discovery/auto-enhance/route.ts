import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'

interface LeadEnhancementRequest {
  leadIds?: string[]
  criteria?: {
    minQualityScore?: number
    platforms?: string[]
    industries?: string[]
    enhancementTypes?: ('company_data' | 'contact_enrichment' | 'tech_stack' | 'hiring_signals' | 'competitor_analysis' | 'market_insights')[]
  }
  autoApprove?: boolean
}

interface EnhancedLeadData {
  leadId: string
  originalData: any
  enhancedData: {
    companyDetails?: {
      revenue?: string
      employeeCount?: number
      growthStage?: string
      recentNews?: string[]
      keyDecisionMakers?: any[]
    }
    contactEnrichment?: {
      verifiedEmail?: string
      phoneNumber?: string
      socialProfiles?: any
      jobTitle?: string
      seniority?: string
    }
    techStack?: {
      technologies?: string[]
      frameworks?: string[]
      platforms?: string[]
      confidence?: number
    }
    hiringSignals?: {
      recentJobPostings?: number
      hiringVelocity?: string
      openPositions?: any[]
      urgencyIndicators?: string[]
    }
    competitorAnalysis?: {
      directCompetitors?: string[]
      marketPosition?: string
      differentiators?: string[]
    }
    marketInsights?: {
      industryTrends?: string[]
      growthOpportunities?: string[]
      challenges?: string[]
      recommendations?: string[]
    }
  }
  enhancementScore: number
  confidence: number
  recommendations: string[]
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_auto_enhancement',
    estimatedTokens: 400,
    maxRequestsPerMinute: 5
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('🔍 Lead Auto-Enhancement API Started')

    const requestData: LeadEnhancementRequest = await request.json()
    console.log(`Enhancing leads for user: ${user.email}`)

    // Determine leads to enhance
    let leadsToEnhance: any[] = []

    if (requestData.leadIds && requestData.leadIds.length > 0) {
      // Enhance specific leads
      const leadsQuery = `
        SELECT l.*, ls.name as source_name
        FROM leads l
        LEFT JOIN lead_sources ls ON l.source_id = ls.id
        WHERE l.id = ANY($1) AND l.tenant_id = $2
        ORDER BY l.created_at DESC
      `
      const result = await executeQuery(leadsQuery, [requestData.leadIds, user.tenantId])
      leadsToEnhance = result.rows
    } else {
      // Auto-select leads for enhancement based on criteria
      const criteria = requestData.criteria || {}
      let whereClause = 'WHERE l.tenant_id = $1'
      let queryParams: any[] = [user.tenantId]
      let paramIndex = 2

      if (criteria.minQualityScore) {
        whereClause += ` AND (l.quality_score IS NULL OR l.quality_score >= $${paramIndex})`
        queryParams.push(criteria.minQualityScore)
        paramIndex++
      }

      if (criteria.platforms && criteria.platforms.length > 0) {
        whereClause += ` AND l.platform = ANY($${paramIndex})`
        queryParams.push(criteria.platforms)
        paramIndex++
      }

      if (criteria.industries && criteria.industries.length > 0) {
        whereClause += ` AND l.industry = ANY($${paramIndex})`
        queryParams.push(criteria.industries)
        paramIndex++
      }

      // Prioritize leads that haven't been enhanced recently
      whereClause += ` AND (l.last_enhanced_at IS NULL OR l.last_enhanced_at < CURRENT_TIMESTAMP - INTERVAL '7 days')`

      const autoSelectQuery = `
        SELECT l.*, ls.name as source_name
        FROM leads l
        LEFT JOIN lead_sources ls ON l.source_id = ls.id
        ${whereClause}
        ORDER BY
          l.quality_score DESC NULLS LAST,
          l.created_at DESC
        LIMIT 10
      `

      const result = await executeQuery(autoSelectQuery, queryParams)
      leadsToEnhance = result.rows
    }

    if (leadsToEnhance.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No leads found for enhancement",
        enhanced: []
      })
    }

    console.log(`🔍 Processing ${leadsToEnhance.length} leads for enhancement`)

    const enhancementTypes = requestData.criteria?.enhancementTypes || [
      'company_data',
      'contact_enrichment',
      'tech_stack',
      'hiring_signals'
    ]

    const enhancedLeads: EnhancedLeadData[] = []
    let totalTokensUsed = 0

    // Process each lead
    for (const lead of leadsToEnhance) {
      try {
        console.log(`🔍 Enhancing lead: ${lead.company_name}`)

        const enhancementPrompt = `
Enhance this lead with comprehensive data enrichment:

CURRENT LEAD DATA:
Company: ${lead.company_name}
Industry: ${lead.industry || 'Unknown'}
Location: ${lead.location || 'Unknown'}
Contact: ${lead.contact_name || 'Unknown'} - ${lead.contact_title || 'Unknown'}
Email: ${lead.contact_email || 'Unknown'}
Website: ${lead.company_website || 'Unknown'}
Current Description: ${lead.company_description || 'None available'}
Platform Source: ${lead.platform || 'Unknown'}
Hiring Urgency: ${lead.hiring_urgency || 'Unknown'}
Current Quality Score: ${lead.quality_score || 'Not scored'}

ENHANCEMENT TYPES REQUESTED: ${enhancementTypes.join(', ')}

Please provide enhanced data for this lead. Research and provide:

1. COMPANY DETAILS (if company_data requested):
   - Estimated revenue range
   - Employee count (more accurate if possible)
   - Growth stage (startup/growth/mature/enterprise)
   - Recent company news or developments
   - Key decision makers and their roles

2. CONTACT ENRICHMENT (if contact_enrichment requested):
   - Verify contact information
   - Find additional contact methods
   - Social media profiles
   - More accurate job title and seniority level

3. TECH STACK (if tech_stack requested):
   - Technologies they likely use
   - Development frameworks
   - Platforms and tools
   - Confidence level in tech stack assessment

4. HIRING SIGNALS (if hiring_signals requested):
   - Recent job postings count
   - Hiring velocity assessment
   - Types of positions they're hiring for
   - Urgency indicators from their hiring patterns

5. COMPETITOR ANALYSIS (if competitor_analysis requested):
   - Direct competitors
   - Market position
   - Key differentiators

6. MARKET INSIGHTS (if market_insights requested):
   - Industry trends affecting them
   - Growth opportunities
   - Potential challenges
   - Recruitment strategy recommendations

Return ONLY a JSON object with this structure:
{
  "companyDetails": {
    "revenue": "estimated range",
    "employeeCount": number,
    "growthStage": "startup|growth|mature|enterprise",
    "recentNews": ["recent developments"],
    "keyDecisionMakers": [{"name": "string", "title": "string", "linkedin": "url"}]
  },
  "contactEnrichment": {
    "verifiedEmail": "email if found",
    "phoneNumber": "phone if available",
    "socialProfiles": {"linkedin": "url", "twitter": "url"},
    "jobTitle": "refined title",
    "seniority": "junior|mid|senior|executive"
  },
  "techStack": {
    "technologies": ["list of technologies"],
    "frameworks": ["frameworks they use"],
    "platforms": ["platforms/tools"],
    "confidence": 0.0-1.0
  },
  "hiringSignals": {
    "recentJobPostings": number,
    "hiringVelocity": "low|medium|high",
    "openPositions": [{"title": "string", "department": "string"}],
    "urgencyIndicators": ["signals of urgent hiring"]
  },
  "competitorAnalysis": {
    "directCompetitors": ["competitor names"],
    "marketPosition": "assessment",
    "differentiators": ["key advantages"]
  },
  "marketInsights": {
    "industryTrends": ["relevant trends"],
    "growthOpportunities": ["opportunities"],
    "challenges": ["potential challenges"],
    "recommendations": ["recruitment strategy recommendations"]
  },
  "enhancementScore": 1-100,
  "confidence": 0.0-1.0,
  "recommendations": ["action items for this lead"]
}

Focus on actionable insights for recruitment services and be realistic about data availability.
`

        // Create agent coordinator instance
        const coordinator = new AgentCoordinator(user.tenantId!, user.id)

        // Process the enhancement using the general agent
        const agentResponse = await coordinator.processWithSpecificAgent('general', enhancementPrompt, `lead_enhancement_${Date.now()}`)

        if (agentResponse.success && agentResponse.output) {
          try {
            const enhancementData = typeof agentResponse.output === 'string'
              ? JSON.parse(agentResponse.output)
              : agentResponse.output

            const enhancedLead: EnhancedLeadData = {
              leadId: lead.id,
              originalData: {
                company_name: lead.company_name,
                industry: lead.industry,
                location: lead.location,
                contact_name: lead.contact_name,
                contact_title: lead.contact_title
              },
              enhancedData: {
                companyDetails: enhancementData.companyDetails || {},
                contactEnrichment: enhancementData.contactEnrichment || {},
                techStack: enhancementData.techStack || {},
                hiringSignals: enhancementData.hiringSignals || {},
                competitorAnalysis: enhancementData.competitorAnalysis || {},
                marketInsights: enhancementData.marketInsights || {}
              },
              enhancementScore: enhancementData.enhancementScore || 60,
              confidence: enhancementData.confidence || 0.7,
              recommendations: enhancementData.recommendations || []
            }

            enhancedLeads.push(enhancedLead)

            // Update the lead in database with enhanced data
            if (requestData.autoApprove !== false) {
              const updateQuery = `
                UPDATE leads
                SET
                  enhanced_data = $1,
                  enhancement_score = $2,
                  enhancement_confidence = $3,
                  last_enhanced_at = CURRENT_TIMESTAMP,
                  updated_at = CURRENT_TIMESTAMP
                WHERE id = $4 AND tenant_id = $5
              `

              await executeQuery(updateQuery, [
                JSON.stringify(enhancedLead.enhancedData),
                enhancedLead.enhancementScore,
                enhancedLead.confidence,
                lead.id,
                user.tenantId
              ])
            }

            totalTokensUsed += agentResponse.tokensUsed || 100

          } catch (parseError) {
            console.warn(`Failed to parse enhancement for lead ${lead.id}`)
            enhancedLeads.push({
              leadId: lead.id,
              originalData: { company_name: lead.company_name },
              enhancedData: {},
              enhancementScore: 30,
              confidence: 0.3,
              recommendations: ["Manual enhancement required"]
            })
          }
        } else {
          console.warn(`Enhancement failed for lead ${lead.id}`)
          enhancedLeads.push({
            leadId: lead.id,
            originalData: { company_name: lead.company_name },
            enhancedData: {},
            enhancementScore: 20,
            confidence: 0.2,
            recommendations: ["Enhancement failed - retry recommended"]
          })
        }

      } catch (error) {
        console.error(`Error enhancing lead ${lead.id}:`, error)
      }
    }

    // Consume tokens
    await consumeTokens(totalTokensUsed, {
      operation: 'lead_auto_enhancement',
      leadsEnhanced: enhancedLeads.length,
      enhancementTypes: enhancementTypes
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_auto_enhancement',
      requestData: {
        leadCount: leadsToEnhance.length,
        enhancementTypes,
        autoApprove: requestData.autoApprove
      },
      responseData: {
        enhanced: enhancedLeads.length,
        avgEnhancementScore: enhancedLeads.reduce((sum, l) => sum + l.enhancementScore, 0) / enhancedLeads.length,
        avgConfidence: enhancedLeads.reduce((sum, l) => sum + l.confidence, 0) / enhancedLeads.length
      },
      tokensUsed: totalTokensUsed,
      success: true,
      processingTimeMs: Date.now() - Date.parse(new Date().toISOString())
    })

    console.log(`✅ Successfully enhanced ${enhancedLeads.length} leads`)

    return NextResponse.json({
      success: true,
      enhanced: enhancedLeads,
      summary: {
        totalProcessed: leadsToEnhance.length,
        successfullyEnhanced: enhancedLeads.length,
        avgEnhancementScore: Math.round(enhancedLeads.reduce((sum, l) => sum + l.enhancementScore, 0) / enhancedLeads.length),
        avgConfidence: Math.round((enhancedLeads.reduce((sum, l) => sum + l.confidence, 0) / enhancedLeads.length) * 100),
        tokensUsed: totalTokensUsed,
        autoApproved: requestData.autoApprove !== false
      }
    })

  } catch (error) {
    console.error('❌ Error in lead auto-enhancement:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_auto_enhancement',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to enhance leads"
    }, { status: 500 })
  }
}