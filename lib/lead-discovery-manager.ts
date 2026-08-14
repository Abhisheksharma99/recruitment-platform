// Enhanced Lead Discovery Manager - Multi-source integration
import { Crawl4AIService } from './crawl4ai-integration'
import { AgentCoordinator } from './agents/agent-coordinator'
import { executeQuery } from './db'
import { AIUsageLogger } from './ai-usage-logger'
import { GEMINI_MODEL } from '@/lib/ai-models'
// Note: Task management uses in-memory tracking on server side
// The client-side Zustand store is updated via API responses

export interface ComprehensiveLeadCriteria {
  industries: string[]
  locations: string[]
  companySizes: string[]
  keywords: string[]
  jobTitles: string[]
  technologies: string[]
  excludeCompanies?: string[]
  minEmployees?: number
  maxEmployees?: number
  fundingStages?: string[]
  revenueRange?: string
}

export interface DiscoverySource {
  id: string
  name: string
  enabled: boolean
  priority: number
  config: any
}

export interface EnhancedLead {
  id: string
  companyName: string
  companyWebsite?: string
  companyDomain?: string
  industry?: string
  location?: string
  companySize?: string
  employeeCount?: number
  revenue?: string
  foundingYear?: number

  // Contact Information
  contacts: {
    name?: string
    title?: string
    email?: string
    phone?: string
    linkedin?: string
    department?: string
  }[]

  // Hiring Signals
  hiringSignals: {
    totalJobPostings: number
    recentJobPostings: number
    urgentPositions: string[]
    growthIndicators: string[]
    expansionSigns: string[]
    technicalRoles: string[]
  }

  // Company Intelligence
  intelligence: {
    technologies: string[]
    competitors: string[]
    recentNews: any[]
    socialPresence: any
    fundingInfo?: any
    keyPeople: any[]
  }

  // Lead Quality
  quality: {
    score: number
    confidence: number
    completeness: number
    freshness: number
    relevance: number
  }

  // Source Attribution
  sources: {
    primary: string
    secondary: string[]
    lastUpdated: Record<string, string>
    verificationStatus: 'pending' | 'verified' | 'failed'
  }

  // Enrichment Data
  enrichment?: {
    emailVerified: boolean
    phoneVerified: boolean
    socialLinked: boolean
    companyVerified: boolean
    contactsFound: number
    lastEnriched: string
  }

  metadata: {
    createdAt: string
    updatedAt: string
    processedBy: string[]
    errors: string[]
    rawData: Record<string, any>
  }
}

export interface DiscoveryResult {
  success: boolean
  leads: EnhancedLead[]
  totalProcessed: number
  sourceBreakdown: Record<string, { found: number, errors: number }>
  processingTime: number
  tokensUsed: number
  errors: string[]
  warnings: string[]
}

export class LeadDiscoveryManager {
  private sources: Map<string, DiscoverySource> = new Map()
  private processingQueue: Map<string, LeadDiscoveryTask> = new Map()
  private tenantId: string
  private userId: string

  constructor(tenantId: string, userId: string) {
    this.tenantId = tenantId
    this.userId = userId
    this.initializeSources()
  }

  private initializeSources() {
    const sources: DiscoverySource[] = [
      {
        id: 'jobspy',
        name: 'Enhanced JobSpy Service',
        enabled: !!process.env.JOBSPY_URL,
        priority: 1,
        config: {
          endpoint: process.env.JOBSPY_URL || 'http://localhost:5002',
          timeout: 60000,
          maxResults: 50
        }
      },
      {
        id: 'custom_crawler',
        name: 'Custom Web Crawler',
        enabled: !!process.env.CUSTOM_CRAWLER_URL,
        priority: 2,
        config: {
          endpoint: process.env.CUSTOM_CRAWLER_URL || 'http://localhost:5003',
          timeout: 180000,
          maxResults: 50
        }
      },
      {
        id: 'crawl4ai',
        name: 'Crawl4AI Web Intelligence',
        enabled: !!process.env.CRAWL4AI_URL,
        priority: 3,
        config: {
          endpoint: process.env.CRAWL4AI_URL || 'http://localhost:11235',
          timeout: 180000,
          maxPages: 50
        }
      },
      {
        id: 'ai_search',
        name: 'AI-Powered Search',
        enabled: true,
        priority: 4,
        config: {
          model: GEMINI_MODEL,
          maxTokens: 2000,
          temperature: 0.3
        }
      }
    ]

    sources.forEach(source => this.sources.set(source.id, source))
  }

  async discoverLeads(
    criteria: ComprehensiveLeadCriteria,
    maxResults: number = 100,
    enabledSources?: string[]
  ): Promise<DiscoveryResult> {
    const startTime = Date.now()
    console.log('🚀 Starting comprehensive lead discovery...')

    try {
      // Validate and prepare discovery
      const validatedCriteria = this.validateCriteria(criteria)
      const sourcesToUse = this.selectSources(enabledSources)

      // Create master task for coordination
      const masterTaskId = this.createMasterTask(validatedCriteria, sourcesToUse)

      // Initialize result structure
      const result: DiscoveryResult = {
        success: true,
        leads: [],
        totalProcessed: 0,
        sourceBreakdown: {},
        processingTime: 0,
        tokensUsed: 0,
        errors: [],
        warnings: []
      }

      // Process sources in parallel with proper orchestration
      const sourcePromises = sourcesToUse.map(source =>
        this.processSourceWithRetry(source, validatedCriteria, maxResults)
      )

      // Execute all sources concurrently
      const sourceResults = await Promise.allSettled(sourcePromises)

      // Collect and process results
      const allLeads: EnhancedLead[] = []
      let totalTokensUsed = 0

      for (let i = 0; i < sourceResults.length; i++) {
        const sourceResult = sourceResults[i]
        const source = sourcesToUse[i]

        if (sourceResult.status === 'fulfilled') {
          const { leads, tokensUsed, errors } = sourceResult.value
          allLeads.push(...leads)
          totalTokensUsed += tokensUsed

          result.sourceBreakdown[source.id] = {
            found: leads.length,
            errors: errors.length
          }

          if (errors.length > 0) {
            result.errors.push(...errors)
          }
        } else {
          result.sourceBreakdown[source.id] = { found: 0, errors: 1 }
          result.errors.push(`${source.name}: ${sourceResult.reason}`)
        }
      }

      // Advanced lead processing pipeline
      const processedLeads = await this.runLeadProcessingPipeline(allLeads, validatedCriteria)

      // Final ranking and selection
      const finalLeads = this.rankAndSelectLeads(processedLeads, maxResults)

      // Store results in database
      await this.persistLeads(finalLeads)

      // Complete the result
      result.leads = finalLeads
      result.totalProcessed = allLeads.length
      result.processingTime = Date.now() - startTime
      result.tokensUsed = totalTokensUsed

      // Update master task completion
      this.completeMasterTask(masterTaskId, result)

      // Log comprehensive analytics
      await this.logDiscoverySession(result, validatedCriteria)

      console.log(`✅ Discovery completed: ${finalLeads.length} high-quality leads from ${allLeads.length} candidates`)
      return result

    } catch (error) {
      console.error('❌ Discovery pipeline failed:', error)
      return {
        success: false,
        leads: [],
        totalProcessed: 0,
        sourceBreakdown: {},
        processingTime: Date.now() - startTime,
        tokensUsed: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        warnings: []
      }
    }
  }

  private async processSourceWithRetry(
    source: DiscoverySource,
    criteria: ComprehensiveLeadCriteria,
    maxResults: number,
    retryCount: number = 0
  ): Promise<{ leads: EnhancedLead[], tokensUsed: number, errors: string[] }> {
    const taskId = this.createSourceTask(source.id, criteria)

    try {
      console.log(`🔄 Processing ${source.name}...`)
      this.updateTaskProgress(taskId, 10, `Initializing ${source.name}`)

      let leads: EnhancedLead[] = []
      let tokensUsed = 0
      const errors: string[] = []

      switch (source.id) {
        case 'custom_crawler':
          const ccResult = await this.processCustomCrawlerSource(criteria, maxResults, taskId)
          leads = ccResult.leads
          errors.push(...ccResult.errors)
          break

        case 'jobspy':
          const jobspyResult = await this.processJobSpySource(criteria, maxResults, taskId)
          leads = jobspyResult.leads
          tokensUsed = jobspyResult.tokensUsed
          errors.push(...jobspyResult.errors)
          break

        case 'crawl4ai':
          const c4Result = await this.processCrawl4AISource(criteria, maxResults, taskId)
          leads = c4Result.leads
          errors.push(...c4Result.errors)
          break

        case 'ai_search':
          const aiResult = await this.processAISearchSource(criteria, maxResults, taskId)
          leads = aiResult.leads
          tokensUsed = aiResult.tokensUsed
          errors.push(...aiResult.errors)
          break

        default:
          throw new Error(`Unknown source: ${source.id}`)
      }

      this.updateTaskProgress(taskId, 100, `Completed: ${leads.length} leads found`)
      console.log(`✅ ${source.name}: ${leads.length} leads, ${tokensUsed} tokens`)

      return { leads, tokensUsed, errors }

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error'
      console.error(`❌ ${source.name} failed:`, errorMsg)

      if (retryCount < 2) {
        console.log(`🔄 Retrying ${source.name} (attempt ${retryCount + 1})...`)
        await this.delay(5000) // Wait 5 seconds before retry
        return this.processSourceWithRetry(source, criteria, maxResults, retryCount + 1)
      }

      this.updateTaskProgress(taskId, 0, `Failed: ${errorMsg}`, 'failed')
      return { leads: [], tokensUsed: 0, errors: [errorMsg] }
    }
  }

  private async processCustomCrawlerSource(
    criteria: ComprehensiveLeadCriteria,
    maxResults: number,
    taskId: string
  ): Promise<{ leads: EnhancedLead[], errors: string[] }> {
    this.updateTaskProgress(taskId, 20, 'Starting custom web crawler')

    try {
      const response = await fetch(`${this.sources.get('custom_crawler')?.config.endpoint}/discover-companies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          searchCriteria: {
            industries: criteria.industries,
            locations: criteria.locations,
            jobTitles: criteria.jobTitles,
            keywords: criteria.keywords,
            technologies: criteria.technologies
          },
          maxResults: Math.min(maxResults, 50)
        }),
        signal: AbortSignal.timeout(180000)
      })

      this.updateTaskProgress(taskId, 60, 'Processing crawler results')

      if (!response.ok) {
        return { leads: [], errors: [`Custom crawler service error: ${response.status}`] }
      }

      const data = await response.json()
      if (!data.success) {
        return { leads: [], errors: [data.error || 'Custom crawler failed'] }
      }

      this.updateTaskProgress(taskId, 90, 'Enhancing crawler leads')
      const enhancedLeads = data.companies.map((company: any) => this.enhanceCustomCrawlerLead(company))

      return { leads: enhancedLeads, errors: [] }

    } catch (error) {
      return { leads: [], errors: [error instanceof Error ? error.message : 'Custom crawler error'] }
    }
  }


  private async processJobSpySource(
    criteria: ComprehensiveLeadCriteria,
    maxResults: number,
    taskId: string
  ): Promise<{ leads: EnhancedLead[], tokensUsed: number, errors: string[] }> {
    this.updateTaskProgress(taskId, 20, 'Starting JobSpy company discovery')

    try {
      const searchTerms = [
        ...criteria.keywords.slice(0, 2),
        ...criteria.jobTitles.slice(0, 1),
        ...criteria.technologies.slice(0, 1)
      ].filter(Boolean).slice(0, 3)

      const locations = criteria.locations.slice(0, 2)
      const allResults: EnhancedLead[] = []
      let totalTokens = 0

      // Search for each combination of search term and location
      for (const searchTerm of searchTerms) {
        for (const location of locations) {
          this.updateTaskProgress(taskId, 30 + (searchTerms.indexOf(searchTerm) * 15),
            `Searching JobSpy: "${searchTerm}" in "${location}"`)

          try {
            const jobspyEndpoint = this.sources.get('jobspy')?.config.endpoint || process.env.JOBSPY_URL || 'http://localhost:5002'
            const response = await fetch(`${jobspyEndpoint}/get-companies`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                searchTerm,
                location,
                sites: ['linkedin', 'indeed'],
                resultsPerSite: Math.floor(maxResults / searchTerms.length / locations.length)
              }),
              signal: AbortSignal.timeout(60000)
            })

            if (!response.ok) {
              console.error(`JobSpy API error: ${response.status}`)
              continue
            }

            const data = await response.json()

            if (data.success && data.companies) {
              const enhancedLeads = data.companies.map((company: any) =>
                this.enhanceJobSpyLead(company, criteria))
              allResults.push(...enhancedLeads)
              totalTokens += 50 // Estimate token usage
            }
          } catch (error) {
            console.error(`JobSpy search error for "${searchTerm}" in "${location}":`, error)
          }
        }
      }

      this.updateTaskProgress(taskId, 90, `JobSpy found ${allResults.length} companies`)

      return {
        leads: allResults.slice(0, maxResults),
        tokensUsed: totalTokens,
        errors: []
      }

    } catch (error) {
      return {
        leads: [],
        tokensUsed: 0,
        errors: [error instanceof Error ? error.message : 'JobSpy error']
      }
    }
  }

  private async processCrawl4AISource(
    criteria: ComprehensiveLeadCriteria,
    maxResults: number,
    taskId: string
  ): Promise<{ leads: EnhancedLead[], errors: string[] }> {
    this.updateTaskProgress(taskId, 20, 'Starting Crawl4AI discovery')

    try {
      const result = await Crawl4AIService.discoverCompanies(
        this.tenantId,
        criteria,
        Math.min(maxResults, 50)
      )

      this.updateTaskProgress(taskId, 80, 'Processing Crawl4AI results')

      if (!result.success) {
        return { leads: [], errors: [result.error || 'Crawl4AI failed'] }
      }

      const enhancedLeads = result.companies.map(company => this.enhanceCrawl4AILead(company))
      return { leads: enhancedLeads, errors: [] }

    } catch (error) {
      return { leads: [], errors: [error instanceof Error ? error.message : 'Crawl4AI error'] }
    }
  }

  private async processAISearchSource(
    criteria: ComprehensiveLeadCriteria,
    maxResults: number,
    taskId: string
  ): Promise<{ leads: EnhancedLead[], tokensUsed: number, errors: string[] }> {
    this.updateTaskProgress(taskId, 20, 'Generating AI search strategy')

    try {
      // Import CompanyDataAgent here to avoid circular dependencies
      const { CompanyDataAgent } = await import('./agents/company-data-agent')
      const companyAgent = new CompanyDataAgent(this.tenantId, this.userId)

      const searchPrompt = this.buildAISearchPrompt(criteria, maxResults)

      this.updateTaskProgress(taskId, 50, 'Executing AI search')

      const response = await companyAgent.execute(searchPrompt, `ai_search_${Date.now()}`)

      this.updateTaskProgress(taskId, 80, 'Processing AI search results')

      if (!response.success || !response.output) {
        console.error('AI search failed:', response.error)
        return { leads: [], tokensUsed: response.tokensUsed || 0, errors: [response.error || 'AI search failed'] }
      }

      try {
        // Try to extract JSON from the response
        let aiLeads: any[] = []

        if (typeof response.output === 'string') {
          // Look for JSON array in the response
          const jsonMatch = response.output.match(/\[[\s\S]*\]/)
          if (jsonMatch) {
            aiLeads = JSON.parse(jsonMatch[0])
          } else {
            // If no JSON array found, try parsing the entire response
            aiLeads = JSON.parse(response.output)
          }
        } else {
          aiLeads = response.output
        }

        if (!Array.isArray(aiLeads)) {
          console.error('AI response is not an array:', aiLeads)
          return { leads: [], tokensUsed: response.tokensUsed || 0, errors: ['AI response format error: not an array'] }
        }

        console.log(`🔍 AI Search found ${aiLeads.length} potential leads`)
        const enhancedLeads = aiLeads.map(lead => this.enhanceAILead(lead))
        return { leads: enhancedLeads, tokensUsed: response.tokensUsed || 0, errors: [] }

      } catch (parseError) {
        console.error('Failed to parse AI results:', parseError)
        console.error('Raw response:', response.output)
        return { leads: [], tokensUsed: response.tokensUsed || 0, errors: [`Failed to parse AI results: ${parseError instanceof Error ? parseError.message : 'Unknown parse error'}`] }
      }

    } catch (error) {
      console.error('AI search error:', error)
      return { leads: [], tokensUsed: 0, errors: [error instanceof Error ? error.message : 'AI search error'] }
    }
  }

  private async runLeadProcessingPipeline(
    leads: EnhancedLead[],
    criteria: ComprehensiveLeadCriteria
  ): Promise<EnhancedLead[]> {
    console.log('🔄 Running lead processing pipeline...')

    // 1. Deduplication with intelligent merging
    const deduplicatedLeads = this.intelligentDeduplication(leads)
    console.log(`📊 Deduplication: ${leads.length} → ${deduplicatedLeads.length}`)

    // 2. Data validation and cleaning
    const cleanedLeads = this.validateAndCleanLeads(deduplicatedLeads)
    console.log(`🧹 Cleaning: ${deduplicatedLeads.length} → ${cleanedLeads.length}`)

    // 3. Quality scoring
    const scoredLeads = this.calculateQualityScores(cleanedLeads, criteria)
    console.log(`📈 Quality scoring completed`)

    // 4. Contact enrichment
    const enrichedLeads = await this.enrichContacts(scoredLeads.slice(0, 50)) // Limit enrichment
    console.log(`🎯 Contact enrichment: ${enrichedLeads.filter(l => l.enrichment).length} leads enhanced`)

    return enrichedLeads
  }

  private intelligentDeduplication(leads: EnhancedLead[]): EnhancedLead[] {
    const uniqueLeads = new Map<string, EnhancedLead>()

    for (const lead of leads) {
      const key = this.generateDeduplicationKey(lead)

      if (!uniqueLeads.has(key)) {
        uniqueLeads.set(key, lead)
      } else {
        // Intelligent merging
        const existing = uniqueLeads.get(key)!
        const merged = this.mergeLeads(existing, lead)
        uniqueLeads.set(key, merged)
      }
    }

    return Array.from(uniqueLeads.values())
  }

  private generateDeduplicationKey(lead: EnhancedLead): string {
    if (lead.companyDomain) {
      return `domain:${lead.companyDomain.toLowerCase()}`
    }

    if (!lead.companyName) {
      return `unknown:${Date.now()}`
    }

    const cleanName = lead.companyName.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 20)

    return `name:${cleanName}`
  }

  private mergeLeads(lead1: EnhancedLead, lead2: EnhancedLead): EnhancedLead {
    // Choose the lead with higher confidence as base
    const baseLead = lead1.quality.confidence >= lead2.quality.confidence ? lead1 : lead2
    const otherLead = baseLead === lead1 ? lead2 : lead1

    // Merge contacts
    const mergedContacts = [...baseLead.contacts]
    for (const contact of otherLead.contacts) {
      if (!mergedContacts.some(c => c.email === contact.email || c.name === contact.name)) {
        mergedContacts.push(contact)
      }
    }

    // Merge technologies and other arrays
    const mergedTechnologies = [...new Set([...baseLead.intelligence.technologies, ...otherLead.intelligence.technologies])]

    // Merge hiring signals
    const mergedHiringSignals = {
      totalJobPostings: Math.max(baseLead.hiringSignals.totalJobPostings, otherLead.hiringSignals.totalJobPostings),
      recentJobPostings: Math.max(baseLead.hiringSignals.recentJobPostings, otherLead.hiringSignals.recentJobPostings),
      urgentPositions: [...new Set([...baseLead.hiringSignals.urgentPositions, ...otherLead.hiringSignals.urgentPositions])],
      growthIndicators: [...new Set([...baseLead.hiringSignals.growthIndicators, ...otherLead.hiringSignals.growthIndicators])],
      expansionSigns: [...new Set([...baseLead.hiringSignals.expansionSigns, ...otherLead.hiringSignals.expansionSigns])],
      technicalRoles: [...new Set([...baseLead.hiringSignals.technicalRoles, ...otherLead.hiringSignals.technicalRoles])]
    }

    return {
      ...baseLead,
      contacts: mergedContacts,
      hiringSignals: mergedHiringSignals,
      intelligence: {
        ...baseLead.intelligence,
        technologies: mergedTechnologies
      },
      sources: {
        primary: baseLead.sources.primary,
        secondary: [...new Set([...baseLead.sources.secondary, ...otherLead.sources.secondary, otherLead.sources.primary])],
        lastUpdated: { ...baseLead.sources.lastUpdated, ...otherLead.sources.lastUpdated },
        verificationStatus: baseLead.sources.verificationStatus
      },
      metadata: {
        ...baseLead.metadata,
        processedBy: [...new Set([...baseLead.metadata.processedBy, ...otherLead.metadata.processedBy])],
        rawData: { ...baseLead.metadata.rawData, ...otherLead.metadata.rawData }
      }
    }
  }

  private validateAndCleanLeads(leads: EnhancedLead[]): EnhancedLead[] {
    return leads.filter(lead => {
      // Basic validation
      if (!lead.companyName || lead.companyName.length < 2) return false
      if (lead.companyName.toLowerCase().includes('unknown')) return false

      // Clean and validate data
      this.cleanLeadData(lead)

      return true
    })
  }

  private cleanLeadData(lead: EnhancedLead): void {
    // Clean company name
    lead.companyName = lead.companyName.trim().replace(/\s+/g, ' ')

    // Validate and clean email addresses
    lead.contacts = lead.contacts.filter(contact => {
      if (contact.email && !this.isValidEmail(contact.email)) {
        delete contact.email
      }
      return contact.name || contact.email || contact.title
    })

    // Clean URLs
    if (lead.companyWebsite && !this.isValidUrl(lead.companyWebsite)) {
      delete lead.companyWebsite
    }
  }

  private calculateQualityScores(leads: EnhancedLead[], criteria: ComprehensiveLeadCriteria): EnhancedLead[] {
    return leads.map(lead => {
      const scores = {
        relevance: this.calculateRelevanceScore(lead, criteria),
        completeness: this.calculateCompletenessScore(lead),
        freshness: this.calculateFreshnessScore(lead),
        confidence: lead.quality.confidence
      }

      const overallScore = (
        scores.relevance * 0.3 +
        scores.completeness * 0.25 +
        scores.freshness * 0.2 +
        scores.confidence * 0.25
      )

      lead.quality = {
        score: Math.round(overallScore * 100),
        confidence: scores.confidence,
        completeness: scores.completeness,
        freshness: scores.freshness,
        relevance: scores.relevance
      }

      return lead
    })
  }

  private calculateRelevanceScore(lead: EnhancedLead, criteria: ComprehensiveLeadCriteria): number {
    let score = 0.5 // Base score

    // Industry match
    if (criteria.industries.some(industry =>
      lead.industry?.toLowerCase().includes(industry.toLowerCase())
    )) {
      score += 0.2
    }

    // Location match
    if (criteria.locations.some(location =>
      lead.location?.toLowerCase().includes(location.toLowerCase())
    )) {
      score += 0.1
    }

    // Technology match
    const techMatches = criteria.technologies.filter(tech =>
      lead.intelligence.technologies.some(leadTech =>
        leadTech.toLowerCase().includes(tech.toLowerCase())
      )
    )
    score += Math.min(techMatches.length * 0.05, 0.15)

    // Hiring signals bonus
    if (lead.hiringSignals.totalJobPostings > 0) {
      score += 0.1
    }

    return Math.min(score, 1.0)
  }

  private calculateCompletenessScore(lead: EnhancedLead): number {
    let score = 0
    const maxScore = 10

    if (lead.companyName) score += 1
    if (lead.companyWebsite) score += 1
    if (lead.industry) score += 1
    if (lead.location) score += 1
    if (lead.companySize) score += 1
    if (lead.contacts.length > 0) score += 2
    if (lead.contacts.some(c => c.email)) score += 1
    if (lead.hiringSignals.totalJobPostings > 0) score += 1
    if (lead.intelligence.technologies.length > 0) score += 1

    return score / maxScore
  }

  private calculateFreshnessScore(lead: EnhancedLead): number {
    const now = new Date()
    const updatedAt = new Date(lead.metadata.updatedAt)
    const daysSinceUpdate = (now.getTime() - updatedAt.getTime()) / (1000 * 60 * 60 * 24)

    if (daysSinceUpdate <= 1) return 1.0
    if (daysSinceUpdate <= 7) return 0.8
    if (daysSinceUpdate <= 30) return 0.6
    if (daysSinceUpdate <= 90) return 0.4
    return 0.2
  }

  private async enrichContacts(leads: EnhancedLead[]): Promise<EnhancedLead[]> {
    // Implement contact enrichment logic here
    // This could involve email verification, social profile lookup, etc.
    return leads.map(lead => {
      // Simple enrichment simulation
      const hasValidEmail = lead.contacts.some(c => c.email && this.isValidEmail(c.email))
      const hasLinkedIn = lead.contacts.some(c => c.linkedin)

      lead.enrichment = {
        emailVerified: hasValidEmail,
        phoneVerified: lead.contacts.some(c => c.phone),
        socialLinked: hasLinkedIn,
        companyVerified: !!lead.companyWebsite,
        contactsFound: lead.contacts.length,
        lastEnriched: new Date().toISOString()
      }

      return lead
    })
  }

  private rankAndSelectLeads(leads: EnhancedLead[], maxResults: number): EnhancedLead[] {
    return leads
      .sort((a, b) => {
        // Primary sort by quality score
        if (a.quality.score !== b.quality.score) {
          return b.quality.score - a.quality.score
        }

        // Secondary sort by hiring signals
        const aHiringScore = a.hiringSignals.totalJobPostings + a.hiringSignals.recentJobPostings
        const bHiringScore = b.hiringSignals.totalJobPostings + b.hiringSignals.recentJobPostings

        if (aHiringScore !== bHiringScore) {
          return bHiringScore - aHiringScore
        }

        // Tertiary sort by contact quality
        const aContactScore = a.contacts.filter(c => c.email).length
        const bContactScore = b.contacts.filter(c => c.email).length

        return bContactScore - aContactScore
      })
      .slice(0, maxResults)
  }

  // Helper methods for lead enhancement
  private enhanceCustomCrawlerLead(company: any): EnhancedLead {
    return {
      id: company.id || `custom_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      companyName: company.company_name,
      companyWebsite: company.website,
      companyDomain: company.domain,
      industry: company.industry,
      location: company.location,
      companySize: company.company_size,
      employeeCount: this.parseEmployeeCount(company.company_size),
      contacts: company.contacts || [],
      hiringSignals: {
        totalJobPostings: company.hiring_signals?.total_job_postings || 0,
        recentJobPostings: company.hiring_signals?.recent_job_postings || 0,
        urgentPositions: company.hiring_signals?.urgent_positions || [],
        growthIndicators: company.hiring_signals?.growth_indicators || [],
        expansionSigns: [],
        technicalRoles: company.hiring_signals?.technical_roles || []
      },
      intelligence: {
        technologies: company.technologies || [],
        competitors: [],
        recentNews: [],
        socialPresence: company.social_profiles || {},
        keyPeople: []
      },
      quality: {
        score: Math.round((company.confidence_score || 0.8) * 100),
        confidence: company.confidence_score || 0.8,
        completeness: this.calculateCustomCrawlerCompleteness(company),
        freshness: 1.0,
        relevance: 0.85
      },
      sources: {
        primary: 'custom_crawler',
        secondary: [],
        lastUpdated: { custom_crawler: company.last_updated || new Date().toISOString() },
        verificationStatus: 'pending' as const
      },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: company.last_updated || new Date().toISOString(),
        processedBy: ['custom_crawler'],
        errors: [],
        rawData: { custom_crawler: company }
      }
    }
  }

  private parseEmployeeCount(companySize: string): number | undefined {
    if (!companySize) return undefined

    if (companySize.includes('1-10')) return 5
    if (companySize.includes('11-50')) return 30
    if (companySize.includes('51-200')) return 125
    if (companySize.includes('201-500')) return 350
    if (companySize.includes('500+')) return 1000

    return undefined
  }

  private calculateCustomCrawlerCompleteness(company: any): number {
    let score = 0
    const maxScore = 10

    if (company.company_name) score += 1
    if (company.website) score += 1
    if (company.industry) score += 1
    if (company.location) score += 1
    if (company.company_size) score += 1
    if (company.description) score += 1
    if (company.contacts && company.contacts.length > 0) score += 2
    if (company.technologies && company.technologies.length > 0) score += 1
    if (company.social_profiles && Object.keys(company.social_profiles).length > 0) score += 1

    return score / maxScore
  }

  private enhanceJobSpyLead(company: any, criteria: ComprehensiveLeadCriteria): EnhancedLead {
    return {
      id: company.id,
      companyName: company.companyName,
      companyWebsite: company.companyWebsite,
      companyDomain: company.companyDomain,
      industry: company.industry,
      location: company.location,
      companySize: company.companySize,
      contacts: company.contactInfo?.hrContacts || [],
      hiringSignals: {
        totalJobPostings: company.hiringSignals?.totalJobs || 0,
        recentJobPostings: company.hiringSignals?.recentJobs || 0,
        urgentPositions: company.hiringSignals?.urgentHiring ? ['Multiple urgent positions'] : [],
        growthIndicators: [],
        expansionSigns: company.hiringSignals?.diverseRoles ? ['Diverse role expansion'] : [],
        technicalRoles: company.activeJobPostings?.map((job: any) => job.title) || []
      },
      intelligence: {
        technologies: [],
        competitors: [],
        recentNews: [],
        socialPresence: {},
        keyPeople: []
      },
      quality: {
        score: 80,
        confidence: company.confidence || 0.8,
        completeness: 0.75,
        freshness: 1.0,
        relevance: 0.85
      },
      sources: {
        primary: 'jobspy',
        secondary: [],
        lastUpdated: { jobspy: company.lastUpdated || new Date().toISOString() },
        verificationStatus: 'pending' as const
      },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: company.lastUpdated || new Date().toISOString(),
        processedBy: ['jobspy'],
        errors: [],
        rawData: { jobspy: company }
      }
    }
  }

  private enhanceCrawl4AILead(company: any): EnhancedLead {
    return {
      id: company.id,
      companyName: company.companyName,
      companyWebsite: company.companyWebsite,
      companyDomain: company.companyDomain,
      industry: company.industry,
      location: company.location,
      companySize: company.companySize,
      employeeCount: company.employeeCount,
      contacts: [{
        name: company.contactName,
        title: company.contactTitle,
        email: company.contactEmail
      }].filter(c => c.name || c.email),
      hiringSignals: {
        totalJobPostings: company.jobPostings?.length || 0,
        recentJobPostings: company.jobPostings?.length || 0,
        urgentPositions: [],
        growthIndicators: [],
        expansionSigns: [],
        technicalRoles: company.jobPostings?.map((job: any) => job.title) || []
      },
      intelligence: {
        technologies: company.technologies || [],
        competitors: [],
        recentNews: company.recentNews || [],
        socialPresence: company.socialProfiles || {},
        keyPeople: []
      },
      quality: {
        score: 75,
        confidence: company.confidence,
        completeness: 0.6,
        freshness: 0.9,
        relevance: 0.7
      },
      sources: {
        primary: 'crawl4ai',
        secondary: [],
        lastUpdated: { crawl4ai: company.lastCrawled },
        verificationStatus: 'pending' as const
      },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: company.lastCrawled,
        processedBy: ['crawl4ai'],
        errors: [],
        rawData: { crawl4ai: company.metadata }
      }
    }
  }

  private enhanceAILead(lead: any): EnhancedLead {
    return {
      id: `ai_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      companyName: lead.companyName,
      companyWebsite: lead.companyWebsite,
      companyDomain: lead.companyDomain,
      industry: lead.industry,
      location: lead.location,
      companySize: lead.companySize,
      contacts: [{
        name: lead.contactName,
        title: lead.contactTitle,
        email: lead.contactEmail
      }].filter(c => c.name || c.email),
      hiringSignals: {
        totalJobPostings: 0,
        recentJobPostings: 0,
        urgentPositions: [],
        growthIndicators: [],
        expansionSigns: [],
        technicalRoles: []
      },
      intelligence: {
        technologies: [],
        competitors: [],
        recentNews: [],
        socialPresence: {},
        keyPeople: []
      },
      quality: {
        score: 70,
        confidence: lead.confidence || 0.7,
        completeness: 0.5,
        freshness: 1.0,
        relevance: 0.8
      },
      sources: {
        primary: 'ai_search',
        secondary: [],
        lastUpdated: { ai_search: new Date().toISOString() },
        verificationStatus: 'pending' as const
      },
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        processedBy: ['ai_search'],
        errors: [],
        rawData: { ai_search: { reasonForMatch: lead.reasonForMatch } }
      }
    }
  }

  // Task management methods - in-memory tracking for server-side processing
  private createMasterTask(criteria: ComprehensiveLeadCriteria, sources: DiscoverySource[]): string {
    const taskId = `master_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    this.processingQueue.set(taskId, {
      id: taskId,
      type: 'ai_search',
      status: 'running',
      progress: 0,
      message: `Discovering leads from ${sources.length} sources`,
      searchCriteria: criteria,
      results: [],
      startedAt: new Date().toISOString()
    } as any)
    return taskId
  }

  private createSourceTask(sourceId: string, criteria: ComprehensiveLeadCriteria): string {
    const taskId = `${sourceId}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    this.processingQueue.set(taskId, {
      id: taskId,
      type: sourceId,
      status: 'running',
      progress: 0,
      message: `Initializing ${sourceId}`,
      searchCriteria: criteria,
      results: [],
      startedAt: new Date().toISOString()
    } as any)
    return taskId
  }

  private updateTaskProgress(taskId: string, progress: number, message: string, status?: string): void {
    const task = this.processingQueue.get(taskId)
    if (task) {
      (task as any).progress = progress;
      (task as any).message = message
      if (status) (task as any).status = status
    }
  }

  private completeMasterTask(taskId: string, result: DiscoveryResult): void {
    const task = this.processingQueue.get(taskId)
    if (task) {
      (task as any).status = result.success ? 'completed' : 'failed';
      (task as any).progress = 100;
      (task as any).message = `Completed: ${result.leads.length} quality leads found`;
      (task as any).results = result.leads
    }
  }

  // Utility methods
  private validateCriteria(criteria: ComprehensiveLeadCriteria): ComprehensiveLeadCriteria {
    return {
      ...criteria,
      industries: criteria.industries.filter(Boolean),
      locations: criteria.locations.filter(Boolean),
      keywords: criteria.keywords.filter(Boolean),
      jobTitles: criteria.jobTitles.filter(Boolean),
      technologies: criteria.technologies.filter(Boolean)
    }
  }

  private selectSources(enabledSources?: string[]): DiscoverySource[] {
    const allSources = Array.from(this.sources.values())

    if (enabledSources) {
      return allSources.filter(source =>
        enabledSources.includes(source.id) && source.enabled
      )
    }

    return allSources.filter(source => source.enabled)
      .sort((a, b) => a.priority - b.priority)
  }

  private buildAISearchPrompt(criteria: ComprehensiveLeadCriteria, maxResults: number): string {
    const locations = criteria.locations.join(', ')
    const industries = criteria.industries.join(', ')

    // Determine specific real companies based on location and industry
    let exampleCompanies = ''
    if (locations.toLowerCase().includes('india') || locations.toLowerCase().includes('mumbai') || locations.toLowerCase().includes('bangalore') || locations.toLowerCase().includes('delhi')) {
      exampleCompanies = `
SPECIFIC REAL INDIAN COMPANIES TO CONSIDER:
Technology: Tata Consultancy Services, Infosys, Wipro, HCL Technologies, Tech Mahindra, Mindtree, Mphasis, L&T Infotech, Capgemini India, Accenture India, IBM India, Microsoft India, Google India, Amazon India, Adobe India, Salesforce India, Oracle India, SAP Labs India, Samsung R&D India, Intel India
Startups: Flipkart, Paytm, Zomato, Swiggy, Ola, Byju's, Unacademy, Vedantu, WhiteHat Jr, UpGrad, Myntra, BigBasket, Grofers, Dunzo, Urban Company, PolicyBazaar, Nykaa, Lenskart, Pharmeasy, 1mg
Fintech: Razorpay, Paytm, PhonePe, BharatPe, CRED, Jupiter, Fi Money, Slice, KreditBee, LazyPay
E-commerce: Flipkart, Amazon India, Myntra, Nykaa, BigBasket, Grofers, Meesho, Snapdeal
Consulting: Deloitte India, PwC India, EY India, KPMG India, McKinsey India, BCG India, Bain India`
    } else {
      exampleCompanies = `
SPECIFIC REAL GLOBAL COMPANIES TO CONSIDER:
Technology: Microsoft, Google, Apple, Amazon, Meta, Netflix, Spotify, Uber, Airbnb, Tesla, SpaceX, Palantir, Snowflake, Databricks, Stripe, Square, Shopify, Zoom, Slack, Atlassian, GitLab, GitHub, Docker, MongoDB, Redis Labs, Elastic, New Relic, Datadog, Twilio, SendGrid
Consulting: McKinsey, BCG, Bain, Deloitte, PwC, EY, KPMG, Accenture
Finance: Goldman Sachs, JPMorgan Chase, Morgan Stanley, Citi, Bank of America, Wells Fargo, American Express`
    }

    return `
You are a lead generation assistant. I need you to return EXACTLY ${Math.min(maxResults, 10)} real companies that match these criteria.

SEARCH CRITERIA:
- Industries: ${industries}
- Locations: ${locations}
- Technologies: ${criteria.technologies.join(', ')}
- Job Types: ${criteria.jobTitles.join(', ')}

${exampleCompanies}

MANDATORY REQUIREMENTS:
1. You MUST return exactly ${Math.min(maxResults, 10)} companies
2. Use ONLY real companies that exist
3. Each company must actually be located in: ${locations}
4. Companies must be in these industries: ${industries}
5. Return results as a valid JSON array

REQUIRED JSON STRUCTURE (return exactly this format):
[
  {
    "companyName": "Tata Consultancy Services",
    "companyWebsite": "https://www.tcs.com",
    "companyDomain": "tcs.com",
    "industry": "Technology",
    "location": "Mumbai, India",
    "companySize": "enterprise",
    "contactEmail": "careers@tcs.com",
    "confidence": 0.95,
    "reasonForMatch": "Leading IT services company in India"
  }
]

IMPORTANT:
- Return ONLY the JSON array, no additional text
- Include exactly ${Math.min(maxResults, 10)} companies
- Use real companies that actually exist
- Ensure all companies match the location and industry criteria
- Do not include any explanatory text before or after the JSON
`
  }

  private async persistLeads(leads: EnhancedLead[]): Promise<void> {
    console.log(`💾 Persisting ${leads.length} enhanced leads...`)

    for (const lead of leads) {
      try {
        // Check for existing lead with more specific criteria
        const existing = await executeQuery(`
          SELECT id, company_description, quality_score, updated_at FROM leads
          WHERE tenant_id = $1 AND (
            (company_name = $2 AND source_id = $3) OR
            (company_domain IS NOT NULL AND company_domain = $4 AND source_id = $3)
          )
        `, [this.tenantId, lead.companyName, lead.sources.primary, lead.companyDomain])

        if (existing.rows.length === 0) {
          // Insert new enhanced lead with all fields
          await executeQuery(`
            INSERT INTO leads (
              id, tenant_id, source_id, company_name, company_website, company_domain,
              company_size, industry, location, contact_name, contact_title, contact_email,
              company_description, status, priority, quality_score, notes,
              platform, hiring_urgency, employee_count, tech_stack,
              hiring_likelihood, engagement_score, lead_score, confidence,
              match_score, source_platforms, hiring_keywords,
              created_at, updated_at, created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31)
          `, [
            lead.id, this.tenantId, lead.sources.primary, lead.companyName,
            lead.companyWebsite, lead.companyDomain, lead.companySize, lead.industry,
            lead.location, lead.contacts[0]?.name, lead.contacts[0]?.title, lead.contacts[0]?.email,
            JSON.stringify({
              hiringSignals: lead.hiringSignals,
              intelligence: lead.intelligence,
              enrichment: lead.enrichment,
              sources: lead.sources,
              quality: lead.quality
            }),
            'new', 'high', lead.quality.score,
            `Enhanced lead from ${lead.sources.primary}. Quality: ${lead.quality.score}/100`,
            lead.sources.primary, // platform
            lead.hiringSignals.urgentPositions.length > 0 ? 'urgent' :
              lead.hiringSignals.recentJobPostings > 5 ? 'high' :
              lead.hiringSignals.totalJobPostings > 0 ? 'medium' : 'low', // hiring_urgency
            lead.employeeCount || null, // employee_count
            lead.intelligence.technologies.length > 0 ? JSON.stringify(lead.intelligence.technologies) : null, // tech_stack
            lead.quality.relevance, // hiring_likelihood
            Math.round(lead.quality.score * 0.8), // engagement_score
            lead.quality.score / 100, // lead_score
            lead.quality.confidence, // confidence
            Math.round(lead.quality.relevance * 100), // match_score
            lead.sources.secondary.length > 0 ? JSON.stringify([lead.sources.primary, ...lead.sources.secondary]) : JSON.stringify([lead.sources.primary]), // source_platforms
            lead.hiringSignals.technicalRoles.length > 0 ? JSON.stringify(lead.hiringSignals.technicalRoles.slice(0, 10)) : null, // hiring_keywords
            lead.metadata.createdAt, lead.metadata.updatedAt, lead.sources.primary
          ])
          console.log(`✅ Inserted new lead: ${lead.companyName}`)
        } else {
          // Update existing lead with new information
          const existingLead = existing.rows[0]
          const newQualityScore = Math.max(lead.quality.score, existingLead.quality_score || 0)

          // Merge job postings and other data
          let existingDescription = {}
          try {
            existingDescription = JSON.parse(existingLead.company_description || '{}')
          } catch (e) {
            existingDescription = {}
          }

          const mergedDescription = {
            ...existingDescription,
            hiringSignals: lead.hiringSignals,
            intelligence: lead.intelligence,
            enrichment: lead.enrichment,
            sources: lead.sources,
            quality: lead.quality,
            jobPostings: lead.hiringSignals,
            lastEnhanced: new Date().toISOString()
          }

          await executeQuery(`
            UPDATE leads SET
              company_website = COALESCE($1, company_website),
              company_domain = COALESCE($2, company_domain),
              quality_score = $3,
              company_description = $4,
              contact_name = COALESCE($5, contact_name),
              contact_title = COALESCE($6, contact_title),
              contact_email = COALESCE($7, contact_email),
              updated_at = $8,
              notes = $9
            WHERE id = $10
          `, [
            lead.companyWebsite, lead.companyDomain, newQualityScore,
            JSON.stringify(mergedDescription),
            lead.contacts[0]?.name, lead.contacts[0]?.title, lead.contacts[0]?.email,
            new Date().toISOString(),
            `Updated with ${lead.sources.primary} data. Quality: ${newQualityScore}/100`,
            existingLead.id
          ])
          console.log(`🔄 Updated existing lead: ${lead.companyName}`)
        }
      } catch (error) {
        console.error(`❌ Failed to persist lead ${lead.companyName}:`, error)
      }
    }
  }

  private async logDiscoverySession(result: DiscoveryResult, criteria: ComprehensiveLeadCriteria): Promise<void> {
    await AIUsageLogger.logUsage({
      tenantId: this.tenantId,
      userId: this.userId,
      operationType: 'comprehensive_lead_discovery',
      requestData: {
        criteria,
        maxSources: Object.keys(result.sourceBreakdown).length,
        maxResults: result.leads.length
      },
      responseData: {
        leadsFound: result.leads.length,
        totalProcessed: result.totalProcessed,
        sourceBreakdown: result.sourceBreakdown,
        avgQualityScore: result.leads.reduce((sum, l) => sum + l.quality.score, 0) / result.leads.length,
        highQualityLeads: result.leads.filter(l => l.quality.score >= 80).length
      },
      tokensUsed: result.tokensUsed,
      success: result.success,
      processingTimeMs: result.processingTime
    })
  }

  // Utility validators
  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}