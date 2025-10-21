import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { LeadDiscoveryManager } from '@/lib/lead-discovery-manager'
import { executeQuery } from '@/lib/db'

interface ComprehensiveLeadCriteria {
  industries: string[]
  locations: string[]
  companySizes: string[]
  keywords: string[]
  jobTitles: string[]
  technologies: string[]
}

interface LeadDiscoveryRequest {
  searchCriteria: ComprehensiveLeadCriteria
  sources: string[]
  limits?: {
    maxResults: number
    maxTimeMinutes: number
  }
  enrichment?: {
    contactEnrichment: boolean
    companyIntelligence: boolean
    hiringSignalsAnalysis: boolean
    competitorResearch: boolean
  }
  filters?: {
    minEmployees?: number
    maxEmployees?: number
    fundingStage?: string[]
    growthIndicators?: string[]
  }
  // Legacy fields for backward compatibility
  maxResults?: number
  findEmails?: boolean
  verifyContacts?: boolean
  aiAnalysis?: boolean
  socialProfiles?: boolean
}

// GET - Fetch available lead sources
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch all active sources for the tenant
    const sourcesQuery = `
      SELECT
        id,
        name,
        type,
        status,
        configuration,
        rate_limits,
        total_leads_collected,
        last_sync_at,
        sync_status
      FROM lead_sources
      WHERE tenant_id = $1 AND status = 'active'
      ORDER BY name ASC
    `

    const result = await executeQuery(sourcesQuery, [user.tenantId])

    return NextResponse.json({
      success: true,
      sources: result.rows,
      total: result.rows.length
    })

  } catch (error) {
    console.error('Error fetching lead sources:', error)
    return NextResponse.json({
      error: "Failed to fetch lead sources"
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_discovery',
    estimatedTokens: 1000,
    maxRequestsPerMinute: 3
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('🔍 Enhanced Lead Discovery API Started')

    const requestData: LeadDiscoveryRequest = await request.json()
    console.log(`Discovering leads for user: ${user.email}`)

    // Normalize request data for backward compatibility
    const criteria: ComprehensiveLeadCriteria = requestData.searchCriteria
    const sources = requestData.sources || []

    // Handle legacy maxResults field
    const maxResults = requestData.limits?.maxResults || requestData.maxResults || 100

    // Validate request
    const hasAnyCriteria = Object.values(criteria).some(arr => arr && arr.length > 0)
    if (!hasAnyCriteria) {
      return NextResponse.json({
        error: "Please provide at least one search criteria"
      }, { status: 400 })
    }

    if (!sources || sources.length === 0) {
      return NextResponse.json({
        error: "At least one discovery source must be specified"
      }, { status: 400 })
    }

    if (maxResults > 1000) {
      return NextResponse.json({
        error: "Maximum 1000 results allowed per discovery"
      }, { status: 400 })
    }

    // Map legacy source names to new format
    const sourceMapping: Record<string, string> = {
      'linkedin': 'ai_search',
      'naukri': 'jobspy',
      'indeed': 'jobspy',
      'google': 'crawl4ai',
      'company_databases': 'ai_search',
      'custom_crawler': 'custom_crawler',
      'jobspy': 'jobspy',
      'crawl4ai': 'crawl4ai',
      'ai_search': 'ai_search'
    }

    const mappedSources = sources.map(source => sourceMapping[source] || source)
    const uniqueSources = [...new Set(mappedSources)]

    // Initialize Lead Discovery Manager
    const discoveryManager = new LeadDiscoveryManager(user.tenantId!, user.id)

    const startTime = Date.now()

    // Execute discovery
    const discoveryResult = await discoveryManager.discoverLeads(
      criteria,
      maxResults,
      uniqueSources
    )

    const processingTime = Date.now() - startTime

    if (!discoveryResult.success) {
      await AIUsageLogger.logUsage({
        tenantId: user.tenantId!,
        userId: user.id,
        operationType: 'lead_discovery',
        requestData: {
          sources: uniqueSources,
          maxResults,
          criteriaCount: Object.keys(criteria).length
        },
        tokensUsed: 0,
        success: false,
        errorMessage: discoveryResult.errors.join(', ') || 'Discovery failed'
      })

      return NextResponse.json({
        error: discoveryResult.errors.join(', ') || "Discovery failed. Please try again."
      }, { status: 500 })
    }

    // Consume tokens
    await consumeTokens(discoveryResult.tokensUsed, {
      operation: 'lead_discovery',
      sources: uniqueSources,
      leadsFound: discoveryResult.leads.length
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_discovery',
      requestData: {
        sources: uniqueSources,
        maxResults,
        criteriaCount: Object.keys(criteria).length
      },
      responseData: {
        leadsFound: discoveryResult.leads.length,
        sourcesUsed: uniqueSources.length,
        avgConfidence: discoveryResult.leads.reduce((sum, l) => sum + (l.quality?.confidence || 0), 0) / discoveryResult.leads.length
      },
      tokensUsed: discoveryResult.tokensUsed,
      success: true,
      processingTimeMs: processingTime
    })

    console.log(`✅ Successfully discovered ${discoveryResult.leads.length} leads, used ${discoveryResult.tokensUsed} tokens`)

    // Return enhanced response format
    return NextResponse.json({
      success: true,
      leads: discoveryResult.leads,
      processingTime,
      tokensUsed: discoveryResult.tokensUsed,
      sourceBreakdown: discoveryResult.sourceBreakdown,
      summary: {
        totalLeads: discoveryResult.leads.length,
        avgConfidence: Math.round((discoveryResult.leads.reduce((sum, l) => sum + (l.quality?.confidence || 0), 0) / discoveryResult.leads.length) * 100) || 0,
        highQualityLeads: discoveryResult.leads.filter(l => (l.quality?.score || 0) >= 70).length,
        enrichedLeads: discoveryResult.leads.filter(l => l.enrichment).length
      }
    })

  } catch (error) {
    console.error('❌ Error in enhanced lead discovery:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_discovery',
      requestData: {},
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Discovery failed. Please try again."
    }, { status: 500 })
  }
}