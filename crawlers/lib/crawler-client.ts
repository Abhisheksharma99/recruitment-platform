/**
 * Crawler Service Client
 * Client library for connecting main application to separate crawler VM
 */

interface CrawlerConfig {
  baseUrl: string
  timeout?: number
  retries?: number
}

interface LinkedInCrawlRequest {
  keywords?: string[]
  limit?: number
}

interface JobSpySearchRequest {
  search_term: string
  location?: string
  site_name?: string[]
  results_wanted?: number
}

interface CompanyDiscoveryRequest {
  industries?: string[]
  locations?: string[]
  company_sizes?: string[]
  keywords?: string[]
  max_results?: number
}

export class CrawlerServiceClient {
  private config: Required<CrawlerConfig>

  constructor(config: CrawlerConfig) {
    this.config = {
      baseUrl: config.baseUrl,
      timeout: config.timeout || 30000,
      retries: config.retries || 3
    }
  }

  /**
   * LinkedIn Crawler Methods
   */
  async crawlLinkedInPosts(request: LinkedInCrawlRequest = {}) {
    return this.makeRequest('/crawl-hiring-posts', {
      method: 'POST',
      body: JSON.stringify({
        keywords: request.keywords || ['hiring', 'we\'re hiring'],
        limit: request.limit || 15
      })
    })
  }

  async searchCompaniesHiring(limit: number = 10) {
    return this.makeRequest('/search-companies-hiring', {
      method: 'POST',
      body: JSON.stringify({ limit })
    })
  }

  /**
   * JobSpy Service Methods
   */
  async searchJobs(request: JobSpySearchRequest) {
    const url = `${this.config.baseUrl.replace(':5004', ':5002')}/search-jobs`
    return this.makeRequest(url, {
      method: 'POST',
      body: JSON.stringify({
        search_term: request.search_term,
        location: request.location || '',
        site_name: request.site_name || ['linkedin', 'indeed'],
        results_wanted: request.results_wanted || 20
      })
    }, true)
  }

  async discoverCompanies(request: CompanyDiscoveryRequest) {
    const url = `${this.config.baseUrl.replace(':5004', ':5002')}/discover-companies`
    return this.makeRequest(url, {
      method: 'POST',
      body: JSON.stringify({
        industries: request.industries || [],
        locations: request.locations || [],
        company_sizes: request.company_sizes || [],
        keywords: request.keywords || [],
        max_results: request.max_results || 50
      })
    }, true)
  }

  /**
   * API Lead Generator Methods
   */
  async crawlRedditHiring(subreddits: string[] = ['forhire', 'remotework'], limit: number = 50) {
    const url = `${this.config.baseUrl.replace(':5004', ':5001')}/crawl-reddit-hiring`
    return this.makeRequest(url, {
      method: 'POST',
      body: JSON.stringify({ subreddits, limit })
    }, true)
  }

  async getCompaniesHiring(limit: number = 20) {
    const url = `${this.config.baseUrl.replace(':5004', ':5001')}/get-companies-hiring?limit=${limit}`
    return this.makeRequest(url, { method: 'GET' }, true)
  }

  /**
   * Health Check
   */
  async healthCheck(): Promise<{ linkedin: boolean; jobspy: boolean; apiLeadGen: boolean }> {
    const results = {
      linkedin: false,
      jobspy: false,
      apiLeadGen: false
    }

    try {
      await this.makeRequest('/health', { method: 'GET' })
      results.linkedin = true
    } catch { }

    try {
      const url = `${this.config.baseUrl.replace(':5004', ':5002')}/health`
      await this.makeRequest(url, { method: 'GET' }, true)
      results.jobspy = true
    } catch { }

    try {
      const url = `${this.config.baseUrl.replace(':5004', ':5001')}/health`
      await this.makeRequest(url, { method: 'GET' }, true)
      results.apiLeadGen = true
    } catch { }

    return results
  }

  /**
   * Private helper methods
   */
  private async makeRequest(
    urlOrPath: string,
    options: RequestInit,
    isFullUrl: boolean = false
  ): Promise<any> {
    const url = isFullUrl ? urlOrPath : `${this.config.baseUrl}${urlOrPath}`

    let lastError: Error | null = null

    for (let attempt = 0; attempt < this.config.retries; attempt++) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout)

        const response = await fetch(url, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            ...options.headers
          },
          signal: controller.signal
        })

        clearTimeout(timeoutId)

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }

        return await response.json()

      } catch (error) {
        lastError = error as Error
        console.warn(`Attempt ${attempt + 1}/${this.config.retries} failed:`, error)

        if (attempt < this.config.retries - 1) {
          await this.delay(1000 * (attempt + 1)) // Exponential backoff
        }
      }
    }

    throw lastError || new Error('Request failed after retries')
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
}

/**
 * Factory function to create crawler client
 */
export function createCrawlerClient(baseUrl?: string): CrawlerServiceClient {
  const crawlerUrl = baseUrl ||
    process.env.CRAWLER_SERVICE_URL ||
    process.env.LINKEDIN_CRAWLER_URL ||
    'http://localhost:5004'

  return new CrawlerServiceClient({
    baseUrl: crawlerUrl,
    timeout: 30000,
    retries: 3
  })
}

/**
 * Singleton instance for convenience
 */
export const crawlerClient = createCrawlerClient()
