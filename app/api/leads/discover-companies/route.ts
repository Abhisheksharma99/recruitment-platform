import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { LeadDiscoveryManager, type ComprehensiveLeadCriteria } from '@/lib/lead-discovery-manager'

interface CompanyDiscoveryRequest {
  searchCriteria: {
    industries: string[]
    locations: string[]
    companySizes: string[]
    keywords: string[]
    jobTitles: string[]
    technologies: string[]
    platforms: string[]
    hiringUrgency: string[]
    budgetRange: string[]
    companyStage: string[]
  }
  sources: {
    reddit: boolean
    linkedin: boolean
    naukri: boolean
    indeed: boolean
    github: boolean
    stackoverflow: boolean
    angellist: boolean
    glassdoor: boolean
    hackernews: boolean
    twitter: boolean
    jobspy: boolean
    custom_crawler: boolean
    ai_search: boolean
    phantombuster: boolean
    crawl4ai: boolean
  }
  limits: {
    maxResults: number
    maxTimeMinutes: number
  }
  enrichment: {
    contactEnrichment: boolean
    companyIntelligence: boolean
    hiringSignalsAnalysis: boolean
    platformPresenceAnalysis: boolean
    techStackDetection: boolean
    hiringPostsAggregation: boolean
    socialSignalsAnalysis: boolean
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'company_discovery',
    estimatedTokens: 1000,
    maxRequestsPerMinute: 5
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('🏢 Enhanced Company Discovery API Started')

    const requestData: CompanyDiscoveryRequest = await request.json()
    const { searchCriteria, sources, limits, enrichment } = requestData

    console.log(`Company discovery for user: ${user.email}`)
    console.log(`Search criteria:`, searchCriteria)
    console.log(`Sources enabled:`, sources)

    const startTime = Date.now()

    // Initialize LeadDiscoveryManager
    const leadDiscoveryManager = new LeadDiscoveryManager(user.tenantId!, user.id)

    // Convert the sources object to enabled sources array
    const enabledSources = Object.entries(sources)
      .filter(([_, enabled]) => enabled)
      .map(([source, _]) => source)

    console.log(`🚀 Starting discovery with sources: ${enabledSources.join(', ')}`)

    // Use LeadDiscoveryManager for discovery
    const discoveryResult = await leadDiscoveryManager.discoverLeads(
      searchCriteria as ComprehensiveLeadCriteria,
      limits.maxResults,
      enabledSources
    )

    // Calculate processing time
    const processingTime = Date.now() - startTime

    // Consume tokens
    await consumeTokens(discoveryResult.tokensUsed, {
      operation: 'company_discovery',
      companiesFound: discoveryResult.leads.length,
      sourcesUsed: enabledSources,
      processingTimeMs: processingTime
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'company_discovery',
      requestData: {
        searchCriteria,
        sourcesEnabled: enabledSources.length,
        maxResults: limits.maxResults
      },
      responseData: {
        companiesFound: discoveryResult.leads.length,
        avgQualityScore: discoveryResult.leads.reduce((sum, c: any) => sum + (c.quality?.score || 0), 0) / discoveryResult.leads.length || 0,
        avgLeadScore: discoveryResult.leads.reduce((sum, c: any) => sum + (c.leadScore || 0), 0) / discoveryResult.leads.length || 0,
        avgEngagementScore: discoveryResult.leads.reduce((sum, c: any) => sum + (c.engagementScore || 0), 0) / discoveryResult.leads.length || 0,
        totalHiringPosts: discoveryResult.leads.reduce((sum, c: any) => sum + (c.hiringPosts?.length || 0), 0),
        platformsCovered: [...new Set(discoveryResult.leads.flatMap((c: any) => c.platforms || []))].length,
        sourcesUsed: enabledSources
      },
      tokensUsed: discoveryResult.tokensUsed,
      success: discoveryResult.success,
      processingTimeMs: processingTime
    })

    console.log(`✅ Company discovery completed: ${discoveryResult.leads.length} companies in ${processingTime}ms`)

    return NextResponse.json({
      success: discoveryResult.success,
      companies: discoveryResult.leads,
      summary: {
        totalFound: discoveryResult.leads.length,
        processingTimeMs: processingTime,
        tokensUsed: discoveryResult.tokensUsed,
        sourcesUsed: enabledSources,
        avgQualityScore: Math.round((discoveryResult.leads.reduce((sum, c: any) => sum + (c.quality?.score || 0), 0) / discoveryResult.leads.length || 0) * 100) / 100,
        avgLeadScore: Math.round((discoveryResult.leads.reduce((sum, c: any) => sum + (c.leadScore || 0), 0) / discoveryResult.leads.length || 0) * 100) / 100,
        avgEngagementScore: Math.round((discoveryResult.leads.reduce((sum, c: any) => sum + (c.engagementScore || 0), 0) / discoveryResult.leads.length || 0) * 100) / 100,
        totalHiringPosts: discoveryResult.leads.reduce((sum, c: any) => sum + (c.hiringPosts?.length || 0), 0),
        platformsCovered: [...new Set(discoveryResult.leads.flatMap((c: any) => c.platforms || []))].length,
        hiringUrgencyBreakdown: {
          urgent: discoveryResult.leads.filter((c: any) => c.hiringUrgency === 'urgent').length,
          high: discoveryResult.leads.filter((c: any) => c.hiringUrgency === 'high').length,
          medium: discoveryResult.leads.filter((c: any) => c.hiringUrgency === 'medium').length,
          low: discoveryResult.leads.filter((c: any) => c.hiringUrgency === 'low').length
        },
        sourceBreakdown: discoveryResult.sourceBreakdown,
        errors: discoveryResult.errors,
        warnings: discoveryResult.warnings
      },
      criteria: searchCriteria
    })

  } catch (error) {
    console.error('❌ Error in company discovery:', error)

    // Log the error
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'company_discovery',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      success: false,
      error: "Company discovery failed. Please try again.",
      companies: [],
      summary: {
        totalFound: 0,
        processingTimeMs: 0,
        tokensUsed: 0,
        sourcesUsed: [],
        avgQualityScore: 0
      }
    }, { status: 500 })
  }
}