// Crawl4AI Integration Service for Enhanced Web Crawling
import { executeQuery } from '@/lib/db'

export interface Crawl4AIConfig {
  endpoint: string
  timeout: number
  maxPages: number
}

export interface CrawlRequest {
  urls: string[]
  extractionSchema?: any
  waitFor?: number
  excludeTags?: string[]
  includeTags?: string[]
  removeOverlays?: boolean
  screenshot?: boolean
}

export interface CrawledCompanyData {
  id: string
  companyName: string
  companyWebsite: string
  companyDomain: string
  industry?: string
  location?: string
  companySize?: string
  description?: string
  employees?: any[]
  technologies?: string[]
  recentNews?: any[]
  socialProfiles?: any
  contactInfo?: any
  financialInfo?: any
  jobPostings?: any[]
  confidence: number
  source: 'crawl4ai'
  metadata: any
  lastCrawled: string
}

export interface Crawl4AIResult {
  success: boolean
  companies: CrawledCompanyData[]
  totalCrawled: number
  message?: string
  error?: string
  processingTime?: number
}

export class Crawl4AIService {
  private static config: Crawl4AIConfig = {
    endpoint: process.env.CRAWL4AI_ENDPOINT || 'http://localhost:11235',
    timeout: 30000,
    maxPages: 100
  }

  static async initialize(config?: Partial<Crawl4AIConfig>) {
    if (config) {
      this.config = { ...this.config, ...config }
    }

    console.log('🕷️ Crawl4AI Service initialized:', this.config.endpoint)
  }

  /**
   * Discover companies by crawling websites and extracting company information
   */
  static async discoverCompanies(
    tenantId: string,
    searchCriteria: any,
    maxResults: number = 50
  ): Promise<Crawl4AIResult> {
    try {
      console.log('🕷️ Starting Crawl4AI company discovery...')

      // Check if Crawl4AI service is available
      const isServiceAvailable = await this.checkServiceHealth()
      if (!isServiceAvailable) {
        console.log('🕷️ Crawl4AI service not available, skipping this source')
        return {
          success: false,
          error: 'Crawl4AI Docker service not available. Please start Docker and run: docker run -d -p 11235:11235 --name crawl4ai unclecode/crawl4ai:latest',
          companies: []
        }
      }

      // Generate target URLs based on search criteria
      const targetUrls = this.generateTargetUrls(searchCriteria)

      // Crawl and extract company data
      const crawledData = await this.crawlCompanyWebsites(targetUrls, maxResults)

      if (!crawledData.success) {
        return crawledData
      }

      // Store discovered companies in database
      await this.storeDiscoveredCompanies(tenantId, crawledData.companies)

      return {
        success: true,
        companies: crawledData.companies,
        totalCrawled: crawledData.companies.length,
        processingTime: crawledData.processingTime
      }

    } catch (error) {
      console.error('❌ Crawl4AI discovery error:', error)
      return {
        success: false,
        companies: [],
        totalCrawled: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }

  /**
   * Generate target URLs for crawling based on search criteria
   */
  private static generateTargetUrls(criteria: any): string[] {
    const urls: string[] = []

    const { industries, locations, keywords, companySizes } = criteria

    // Industry-specific directories and listing sites
    if (industries?.length) {
      industries.forEach((industry: string) => {
        // Add industry-specific URLs
        urls.push(`https://www.crunchbase.com/discover/organization.companies/${industry}`)
        urls.push(`https://www.glassdoor.com/Reviews/company-reviews.htm?suggestCount=0&suggestChosen=false&clickSource=searchBtn&typedKeyword=${industry}`)
        urls.push(`https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(industry)}`)
      })
    }

    // Location-specific business directories
    if (locations?.length) {
      locations.forEach((location: string) => {
        urls.push(`https://www.google.com/search?q="companies+in+${encodeURIComponent(location)}"`)
        urls.push(`https://www.justdial.com/search/sp/${encodeURIComponent(location)}`)
      })
    }

    // Technology and keyword-specific searches
    if (keywords?.length) {
      keywords.forEach((keyword: string) => {
        urls.push(`https://builtwith.com/technologies/${encodeURIComponent(keyword)}`)
        urls.push(`https://www.google.com/search?q="${keyword}+companies+hiring"`)
      })
    }

    // General business directories
    urls.push(
      'https://www.startupindia.gov.in/content/sih/en/search.html',
      'https://www.indiamart.com/impcat/software-development-services.html',
      'https://www.sulekha.com/software-companies',
      'https://www.naukri.com/companies-hiring'
    )

    return urls.slice(0, 20) // Limit to prevent overwhelming
  }

  /**
   * Crawl company websites and extract structured data
   */
  private static async crawlCompanyWebsites(
    urls: string[],
    maxResults: number
  ): Promise<Crawl4AIResult> {
    try {
      const startTime = Date.now()
      const companies: CrawledCompanyData[] = []

      // Define extraction schema for company data
      const extractionSchema = {
        companyName: "string - The official company name",
        description: "string - Company description or about section",
        industry: "string - Industry or business sector",
        location: "string - Company headquarters location",
        employees: "array - List of employee information if available",
        technologies: "array - Technologies and tools used by the company",
        contactInfo: {
          email: "string - Contact email",
          phone: "string - Contact phone",
          address: "string - Physical address"
        },
        socialProfiles: {
          linkedin: "string - LinkedIn profile URL",
          twitter: "string - Twitter profile URL",
          facebook: "string - Facebook page URL"
        },
        jobPostings: "array - Current job openings if available",
        recentNews: "array - Recent news or press releases"
      }

      // Process URLs in batches
      const batchSize = 5
      for (let i = 0; i < urls.length && companies.length < maxResults; i += batchSize) {
        const batch = urls.slice(i, i + batchSize)
        const batchResults = await Promise.allSettled(
          batch.map(url => this.crawlSingleUrl(url, extractionSchema))
        )

        for (const result of batchResults) {
          if (result.status === 'fulfilled' && result.value.companies) {
            companies.push(...result.value.companies.slice(0, maxResults - companies.length))
          }
        }

        // Add delay between batches to be respectful
        await new Promise(resolve => setTimeout(resolve, 2000))
      }

      const processingTime = Date.now() - startTime

      return {
        success: true,
        companies: companies.slice(0, maxResults),
        totalCrawled: companies.length,
        processingTime
      }

    } catch (error) {
      console.error('❌ Error crawling websites:', error)
      return {
        success: false,
        companies: [],
        totalCrawled: 0,
        error: error instanceof Error ? error.message : 'Crawling failed'
      }
    }
  }

  /**
   * Crawl a single URL and extract company data
   */
  private static async crawlSingleUrl(url: string, schema: any): Promise<{ companies: CrawledCompanyData[] }> {
    try {
      console.log(`🕷️ Crawling: ${url}`)

      const crawlRequest = {
        url: url,
        extraction_schema: schema,
        wait_for: 3000,
        remove_overlays: true,
        exclude_tags: ['script', 'style', 'nav', 'footer', 'header'],
        include_tags: ['main', 'article', 'section', 'div'],
        screenshot: false
      }

      const response = await fetch(`${this.config.endpoint}/crawl`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(crawlRequest),
        signal: AbortSignal.timeout(this.config.timeout)
      })

      if (!response.ok) {
        console.warn(`⚠️ Crawl failed for ${url}: ${response.status}`)
        return { companies: [] }
      }

      const data = await response.json()

      if (!data.success || !data.extracted_content) {
        return { companies: [] }
      }

      // Process extracted content into company format
      const companies = this.processExtractedContent(data.extracted_content, url)

      return { companies }

    } catch (error) {
      console.warn(`⚠️ Error crawling ${url}:`, error)
      return { companies: [] }
    }
  }

  /**
   * Process extracted content into standardized company format
   */
  private static processExtractedContent(extractedContent: any, sourceUrl: string): CrawledCompanyData[] {
    try {
      const companies: CrawledCompanyData[] = []

      // Handle different content structures
      let contentData = extractedContent
      if (typeof extractedContent === 'string') {
        try {
          contentData = JSON.parse(extractedContent)
        } catch {
          // If it's just text, try to extract company info with regex
          return this.extractCompaniesFromText(extractedContent, sourceUrl)
        }
      }

      // If it's already structured data
      if (contentData.companyName) {
        const company: CrawledCompanyData = {
          id: `crawl4ai_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          companyName: contentData.companyName || this.extractCompanyNameFromUrl(sourceUrl),
          companyWebsite: sourceUrl,
          companyDomain: this.extractDomain(sourceUrl),
          industry: contentData.industry,
          location: contentData.location,
          companySize: this.estimateCompanySize(contentData),
          description: contentData.description,
          employees: contentData.employees || [],
          technologies: contentData.technologies || [],
          recentNews: contentData.recentNews || [],
          socialProfiles: contentData.socialProfiles || {},
          contactInfo: contentData.contactInfo || {},
          jobPostings: contentData.jobPostings || [],
          confidence: 0.75,
          source: 'crawl4ai',
          metadata: {
            sourceUrl,
            crawledAt: new Date().toISOString(),
            extractionMethod: 'structured'
          },
          lastCrawled: new Date().toISOString()
        }

        companies.push(company)
      }

      // If it's an array of companies
      if (Array.isArray(contentData)) {
        contentData.forEach((item: any) => {
          if (item.companyName) {
            companies.push(this.createCompanyFromData(item, sourceUrl))
          }
        })
      }

      return companies

    } catch (error) {
      console.error('❌ Error processing extracted content:', error)
      return []
    }
  }

  /**
   * Extract companies from plain text using regex patterns
   */
  private static extractCompaniesFromText(text: string, sourceUrl: string): CrawledCompanyData[] {
    const companies: CrawledCompanyData[] = []

    // Company name patterns
    const companyPatterns = [
      /([A-Z][a-zA-Z\s&]+(?:Inc|Ltd|LLC|Corp|Corporation|Company|Technologies|Tech|Solutions|Systems|Software|Services)\.?)/g,
      /([A-Z][a-zA-Z\s&]{2,30}(?:\s+Private\s+Limited|\s+Pvt\s+Ltd))/g
    ]

    const foundCompanies = new Set<string>()

    companyPatterns.forEach(pattern => {
      const matches = text.match(pattern)
      if (matches) {
        matches.forEach(match => {
          const cleanName = match.trim()
          if (cleanName.length > 3 && !foundCompanies.has(cleanName)) {
            foundCompanies.add(cleanName)

            companies.push({
              id: `crawl4ai_text_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
              companyName: cleanName,
              companyWebsite: sourceUrl,
              companyDomain: this.extractDomain(sourceUrl),
              confidence: 0.6,
              source: 'crawl4ai',
              metadata: {
                sourceUrl,
                extractionMethod: 'text_pattern',
                crawledAt: new Date().toISOString()
              },
              lastCrawled: new Date().toISOString()
            })
          }
        })
      }
    })

    return companies.slice(0, 10) // Limit results from text extraction
  }

  /**
   * Helper methods
   */
  private static createCompanyFromData(data: any, sourceUrl: string): CrawledCompanyData {
    return {
      id: `crawl4ai_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      companyName: data.companyName || data.name || 'Unknown Company',
      companyWebsite: data.website || sourceUrl,
      companyDomain: this.extractDomain(data.website || sourceUrl),
      industry: data.industry,
      location: data.location,
      companySize: this.estimateCompanySize(data),
      description: data.description,
      employees: data.employees || [],
      technologies: data.technologies || [],
      recentNews: data.recentNews || [],
      socialProfiles: data.socialProfiles || {},
      contactInfo: data.contactInfo || {},
      jobPostings: data.jobPostings || [],
      confidence: 0.75,
      source: 'crawl4ai',
      metadata: {
        sourceUrl,
        crawledAt: new Date().toISOString(),
        extractionMethod: 'structured'
      },
      lastCrawled: new Date().toISOString()
    }
  }

  private static extractDomain(url: string): string {
    try {
      return new URL(url).hostname.replace('www.', '')
    } catch {
      return ''
    }
  }

  private static extractCompanyNameFromUrl(url: string): string {
    try {
      const domain = new URL(url).hostname.replace('www.', '')
      return domain.split('.')[0].charAt(0).toUpperCase() + domain.split('.')[0].slice(1)
    } catch {
      return 'Unknown Company'
    }
  }

  private static estimateCompanySize(data: any): string {
    if (data.employees?.length) {
      const count = data.employees.length
      if (count < 10) return 'startup'
      if (count < 50) return 'small'
      if (count < 200) return 'medium'
      return 'large'
    }
    return 'unknown'
  }

  /**
   * Store discovered companies in database
   */
  private static async storeDiscoveredCompanies(tenantId: string, companies: CrawledCompanyData[]): Promise<void> {
    for (const company of companies) {
      try {
        // Check if company already exists
        const existingCompany = await executeQuery(`
          SELECT id FROM leads
          WHERE tenant_id = $1 AND (
            company_name = $2 OR
            (company_domain IS NOT NULL AND company_domain = $3)
          )
        `, [tenantId, company.companyName, company.companyDomain])

        if (existingCompany.rows.length === 0) {
          // Insert new company
          await executeQuery(`
            INSERT INTO leads (
              id, tenant_id, source_id, company_name, company_website, company_domain,
              company_size, industry, location, company_description, status, priority,
              notes, created_at, updated_at, created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
          `, [
            company.id, tenantId, 'crawl4ai', company.companyName, company.companyWebsite,
            company.companyDomain, company.companySize, company.industry, company.location,
            company.description, 'new', 'medium',
            `Discovered via Crawl4AI web crawling. Confidence: ${company.confidence}`,
            new Date().toISOString(), new Date().toISOString(), 'crawl4ai'
          ])
        }
      } catch (error) {
        console.error('❌ Error storing company:', company.companyName, error)
      }
    }
  }

  /**
   * Check if Crawl4AI service is available
   */
  static async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.endpoint}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000)
      })
      return response.ok
    } catch {
      return false
    }
  }

  /**
   * Check if Crawl4AI service is healthy
   */
  private static async checkServiceHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.endpoint}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000)
      })
      return response.ok
    } catch (error) {
      console.log('🕷️ Crawl4AI service health check failed:', error.message)
      return false
    }
  }

  /**
   * Fallback discovery method when Crawl4AI service is not available
   */
}

// Initialize on import
Crawl4AIService.initialize()