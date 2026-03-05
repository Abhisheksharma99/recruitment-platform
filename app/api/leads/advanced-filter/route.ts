import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface AdvancedFilterRequest {
  filters: {
    basic: {
      industries?: string[]
      locations?: string[]
      companySizes?: string[]
      status?: string[]
      priority?: string[]
      sources?: string[]
      platforms?: string[]
    }
    scoring: {
      qualityScoreRange?: { min: number, max: number }
      matchScoreRange?: { min: number, max: number }
      hiringLikelihoodRange?: { min: number, max: number }
      engagementScoreRange?: { min: number, max: number }
      decisionConfidenceRange?: { min: number, max: number }
    }
    timeline: {
      createdAfter?: string
      createdBefore?: string
      updatedAfter?: string
      updatedBefore?: string
      lastContactedAfter?: string
      lastContactedBefore?: string
    }
    contact: {
      hasEmail?: boolean
      hasPhone?: boolean
      hasLinkedIn?: boolean
      hasValidContact?: boolean
      contactTitles?: string[]
      contactDepartments?: string[]
    }
    hiring: {
      hiringUrgency?: string[]
      hasJobPostings?: boolean
      minJobPostings?: number
      maxJobPostings?: number
      hiringKeywords?: string[]
      recentHiringActivity?: boolean
    }
    technology: {
      technologies?: string[]
      frameworks?: string[]
      platforms?: string[]
      techStackMaturity?: 'basic' | 'intermediate' | 'advanced'
    }
    business: {
      employeeCountRange?: { min: number, max: number }
      revenueRange?: string[]
      fundingStages?: string[]
      growthIndicators?: string[]
      companyAge?: { min: number, max: number }
    }
    engagement: {
      responseRate?: { min: number, max: number }
      engagementHistory?: 'active' | 'dormant' | 'new'
      lastEngagementDays?: number
      campaignResponses?: boolean
    }
    custom: {
      keywordSearch?: string
      excludeKeywords?: string[]
      customField?: string
      customValue?: string
      advancedQuery?: string
    }
  }
  sorting: {
    field: string
    direction: 'asc' | 'desc'
    secondarySort?: {
      field: string
      direction: 'asc' | 'desc'
    }
  }
  pagination: {
    page: number
    limit: number
  }
  aggregations?: {
    groupBy?: string[]
    metrics?: string[]
    includeDistribution?: boolean
  }
}

interface FilterResult {
  leads: any[]
  totalCount: number
  filteredCount: number
  aggregations?: any
  filterSummary: {
    appliedFilters: string[]
    resultDistribution: any
    performanceMetrics: {
      avgQualityScore: number
      avgMatchScore: number
      avgHiringLikelihood: number
      highPriorityCount: number
      recentActivityCount: number
    }
  }
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'advanced_lead_filtering',
    estimatedTokens: 100,
    maxRequestsPerMinute: 30
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    console.log('🔍 Advanced Lead Filtering API Started')

    const requestData: AdvancedFilterRequest = await request.json()
    const { filters, sorting, pagination, aggregations } = requestData

    console.log(`Advanced filtering for user: ${user.email}`)

    // Build dynamic query with comprehensive filtering
    const queryBuilder = new AdvancedQueryBuilder(user.tenantId!, filters, sorting, pagination)
    const { query, countQuery, params } = queryBuilder.build()

    console.log('📊 Executing advanced filter query...')

    // Execute main query and count query in parallel
    const [leadsResult, countResult] = await Promise.all([
      executeQuery(query, params),
      executeQuery(countQuery, params.slice(0, -2)) // Remove pagination params for count
    ])

    const leads = leadsResult.rows
    const totalCount = parseInt(countResult.rows[0]?.total_count || '0')
    const filteredCount = leads.length

    // Calculate performance metrics
    const performanceMetrics = calculatePerformanceMetrics(leads)

    // Generate aggregations if requested
    let aggregationResults = undefined
    if (aggregations) {
      aggregationResults = await generateAggregations(user.tenantId!, filters, aggregations)
    }

    // Create filter summary
    const filterSummary = {
      appliedFilters: getAppliedFilters(filters),
      resultDistribution: generateResultDistribution(leads),
      performanceMetrics
    }

    const result: FilterResult = {
      leads,
      totalCount,
      filteredCount,
      aggregations: aggregationResults,
      filterSummary
    }

    console.log(`✅ Advanced filtering completed: ${filteredCount} leads from ${totalCount} total`)

    return NextResponse.json({
      success: true,
      result,
      metadata: {
        filtersApplied: filterSummary.appliedFilters.length,
        executionTime: Date.now(),
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.ceil(totalCount / pagination.limit)
        }
      }
    })

  } catch (error) {
    console.error('❌ Error in advanced lead filtering:', error)
    return NextResponse.json({
      error: "Advanced filtering failed"
    }, { status: 500 })
  }
}

class AdvancedQueryBuilder {
  private tenantId: string
  private filters: AdvancedFilterRequest['filters']
  private sorting: AdvancedFilterRequest['sorting']
  private pagination: AdvancedFilterRequest['pagination']
  private whereConditions: string[] = []
  private params: any[] = []
  private paramIndex: number = 1

  constructor(
    tenantId: string,
    filters: AdvancedFilterRequest['filters'],
    sorting: AdvancedFilterRequest['sorting'],
    pagination: AdvancedFilterRequest['pagination']
  ) {
    this.tenantId = tenantId
    this.filters = filters
    this.sorting = sorting
    this.pagination = pagination
  }

  build(): { query: string, countQuery: string, params: any[] } {
    // Start with base tenant filter
    this.whereConditions.push(`l.tenant_id = $${this.paramIndex}`)
    this.params.push(this.tenantId)
    this.paramIndex++

    // Apply all filter categories
    this.applyBasicFilters()
    this.applyScoringFilters()
    this.applyTimelineFilters()
    this.applyContactFilters()
    this.applyHiringFilters()
    this.applyTechnologyFilters()
    this.applyBusinessFilters()
    this.applyEngagementFilters()
    this.applyCustomFilters()

    const baseQuery = this.buildBaseQuery()
    const whereClause = this.whereConditions.length > 0 ? `WHERE ${this.whereConditions.join(' AND ')}` : ''
    const orderClause = this.buildOrderClause()
    const limitClause = this.buildLimitClause()

    const query = `${baseQuery} ${whereClause} ${orderClause} ${limitClause}`
    const countQuery = `
      SELECT COUNT(*) as total_count
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      ${whereClause}
    `

    return { query, countQuery, params: this.params }
  }

  private buildBaseQuery(): string {
    return `
      SELECT
        l.*,
        ls.name as source_name,
        CASE
          WHEN l.updated_at > CURRENT_TIMESTAMP - INTERVAL '7 days' THEN 'recent'
          WHEN l.updated_at > CURRENT_TIMESTAMP - INTERVAL '30 days' THEN 'moderate'
          ELSE 'old'
        END as recency_status,
        CASE
          WHEN l.quality_score >= 80 THEN 'high'
          WHEN l.quality_score >= 60 THEN 'medium'
          WHEN l.quality_score >= 40 THEN 'low'
          ELSE 'unscored'
        END as quality_tier,
        COALESCE(l.quality_score, 0) + COALESCE(l.match_score, 0) + COALESCE(l.hiring_likelihood * 100, 0) as composite_score
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
    `
  }

  private applyBasicFilters(): void {
    const { basic } = this.filters

    if (basic?.industries?.length) {
      this.whereConditions.push(`l.industry = ANY($${this.paramIndex})`)
      this.params.push(basic.industries)
      this.paramIndex++
    }

    if (basic?.locations?.length) {
      this.whereConditions.push(`l.location = ANY($${this.paramIndex})`)
      this.params.push(basic.locations)
      this.paramIndex++
    }

    if (basic?.companySizes?.length) {
      this.whereConditions.push(`l.company_size = ANY($${this.paramIndex})`)
      this.params.push(basic.companySizes)
      this.paramIndex++
    }

    if (basic?.status?.length) {
      this.whereConditions.push(`l.status = ANY($${this.paramIndex})`)
      this.params.push(basic.status)
      this.paramIndex++
    }

    if (basic?.priority?.length) {
      this.whereConditions.push(`l.priority = ANY($${this.paramIndex})`)
      this.params.push(basic.priority)
      this.paramIndex++
    }

    if (basic?.sources?.length) {
      this.whereConditions.push(`l.source_id = ANY($${this.paramIndex})`)
      this.params.push(basic.sources)
      this.paramIndex++
    }

    if (basic?.platforms?.length) {
      this.whereConditions.push(`l.platform = ANY($${this.paramIndex})`)
      this.params.push(basic.platforms)
      this.paramIndex++
    }
  }

  private applyScoringFilters(): void {
    const { scoring } = this.filters

    if (scoring?.qualityScoreRange) {
      this.whereConditions.push(`l.quality_score BETWEEN $${this.paramIndex} AND $${this.paramIndex + 1}`)
      this.params.push(scoring.qualityScoreRange.min, scoring.qualityScoreRange.max)
      this.paramIndex += 2
    }

    if (scoring?.matchScoreRange) {
      this.whereConditions.push(`l.match_score BETWEEN $${this.paramIndex} AND $${this.paramIndex + 1}`)
      this.params.push(scoring.matchScoreRange.min, scoring.matchScoreRange.max)
      this.paramIndex += 2
    }

    if (scoring?.hiringLikelihoodRange) {
      this.whereConditions.push(`l.hiring_likelihood BETWEEN $${this.paramIndex} AND $${this.paramIndex + 1}`)
      this.params.push(scoring.hiringLikelihoodRange.min, scoring.hiringLikelihoodRange.max)
      this.paramIndex += 2
    }

    if (scoring?.engagementScoreRange) {
      this.whereConditions.push(`l.engagement_score BETWEEN $${this.paramIndex} AND $${this.paramIndex + 1}`)
      this.params.push(scoring.engagementScoreRange.min, scoring.engagementScoreRange.max)
      this.paramIndex += 2
    }

    if (scoring?.decisionConfidenceRange) {
      this.whereConditions.push(`l.decision_maker_confidence BETWEEN $${this.paramIndex} AND $${this.paramIndex + 1}`)
      this.params.push(scoring.decisionConfidenceRange.min, scoring.decisionConfidenceRange.max)
      this.paramIndex += 2
    }
  }

  private applyTimelineFilters(): void {
    const { timeline } = this.filters

    if (timeline?.createdAfter) {
      this.whereConditions.push(`l.created_at >= $${this.paramIndex}`)
      this.params.push(timeline.createdAfter)
      this.paramIndex++
    }

    if (timeline?.createdBefore) {
      this.whereConditions.push(`l.created_at <= $${this.paramIndex}`)
      this.params.push(timeline.createdBefore)
      this.paramIndex++
    }

    if (timeline?.updatedAfter) {
      this.whereConditions.push(`l.updated_at >= $${this.paramIndex}`)
      this.params.push(timeline.updatedAfter)
      this.paramIndex++
    }

    if (timeline?.updatedBefore) {
      this.whereConditions.push(`l.updated_at <= $${this.paramIndex}`)
      this.params.push(timeline.updatedBefore)
      this.paramIndex++
    }

    if (timeline?.lastContactedAfter) {
      this.whereConditions.push(`l.last_contacted_at >= $${this.paramIndex}`)
      this.params.push(timeline.lastContactedAfter)
      this.paramIndex++
    }

    if (timeline?.lastContactedBefore) {
      this.whereConditions.push(`l.last_contacted_at <= $${this.paramIndex}`)
      this.params.push(timeline.lastContactedBefore)
      this.paramIndex++
    }
  }

  private applyContactFilters(): void {
    const { contact } = this.filters

    if (contact?.hasEmail === true) {
      this.whereConditions.push(`l.contact_email IS NOT NULL AND l.contact_email != ''`)
    } else if (contact?.hasEmail === false) {
      this.whereConditions.push(`(l.contact_email IS NULL OR l.contact_email = '')`)
    }

    if (contact?.hasPhone === true) {
      this.whereConditions.push(`l.contact_phone IS NOT NULL AND l.contact_phone != ''`)
    } else if (contact?.hasPhone === false) {
      this.whereConditions.push(`(l.contact_phone IS NULL OR l.contact_phone = '')`)
    }

    if (contact?.hasValidContact === true) {
      this.whereConditions.push(`(
        (l.contact_email IS NOT NULL AND l.contact_email != '') OR
        (l.contact_phone IS NOT NULL AND l.contact_phone != '') OR
        (l.linkedin_url IS NOT NULL AND l.linkedin_url != '')
      )`)
    }

    if (contact?.contactTitles?.length) {
      this.whereConditions.push(`l.contact_title = ANY($${this.paramIndex})`)
      this.params.push(contact.contactTitles)
      this.paramIndex++
    }
  }

  private applyHiringFilters(): void {
    const { hiring } = this.filters

    if (hiring?.hiringUrgency?.length) {
      this.whereConditions.push(`l.hiring_urgency = ANY($${this.paramIndex})`)
      this.params.push(hiring.hiringUrgency)
      this.paramIndex++
    }

    if (hiring?.hasJobPostings === true) {
      this.whereConditions.push(`l.company_description::jsonb ? 'jobPostings' AND jsonb_array_length(l.company_description::jsonb->'jobPostings') > 0`)
    }

    if (hiring?.minJobPostings !== undefined) {
      this.whereConditions.push(`jsonb_array_length(COALESCE(l.company_description::jsonb->'jobPostings', '[]'::jsonb)) >= $${this.paramIndex}`)
      this.params.push(hiring.minJobPostings)
      this.paramIndex++
    }

    if (hiring?.recentHiringActivity === true) {
      this.whereConditions.push(`l.updated_at > CURRENT_TIMESTAMP - INTERVAL '30 days' AND l.hiring_urgency IN ('high', 'urgent')`)
    }

    if (hiring?.hiringKeywords?.length) {
      const keywordConditions = hiring.hiringKeywords.map((keyword) => {
        const condition = `l.company_description ILIKE $${this.paramIndex}`
        this.params.push(`%${keyword}%`)
        this.paramIndex++
        return condition
      })
      this.whereConditions.push(`(${keywordConditions.join(' OR ')})`)
    }
  }

  private applyTechnologyFilters(): void {
    const { technology } = this.filters

    if (technology?.technologies?.length) {
      const techConditions = technology.technologies.map((tech) => {
        const condition = `l.tech_stack::jsonb ? $${this.paramIndex}`
        this.params.push(tech)
        this.paramIndex++
        return condition
      })
      this.whereConditions.push(`(${techConditions.join(' OR ')})`)
    }
  }

  private applyBusinessFilters(): void {
    const { business } = this.filters

    if (business?.employeeCountRange) {
      this.whereConditions.push(`l.employee_count BETWEEN $${this.paramIndex} AND $${this.paramIndex + 1}`)
      this.params.push(business.employeeCountRange.min, business.employeeCountRange.max)
      this.paramIndex += 2
    }

    if (business?.revenueRange?.length) {
      this.whereConditions.push(`l.revenue_range = ANY($${this.paramIndex})`)
      this.params.push(business.revenueRange)
      this.paramIndex++
    }

    if (business?.fundingStages?.length) {
      this.whereConditions.push(`l.funding_stage = ANY($${this.paramIndex})`)
      this.params.push(business.fundingStages)
      this.paramIndex++
    }
  }

  private applyEngagementFilters(): void {
    const { engagement } = this.filters

    if (engagement?.engagementHistory === 'recent') {
      this.whereConditions.push(`l.last_contacted_at > CURRENT_TIMESTAMP - INTERVAL '30 days'`)
    } else if (engagement?.engagementHistory === 'dormant') {
      this.whereConditions.push(`l.last_contacted_at < CURRENT_TIMESTAMP - INTERVAL '90 days'`)
    } else if (engagement?.engagementHistory === 'new') {
      this.whereConditions.push(`l.last_contacted_at IS NULL`)
    }

    if (engagement?.lastEngagementDays !== undefined) {
      this.whereConditions.push(`l.last_contacted_at > CURRENT_TIMESTAMP - INTERVAL '1 day' * $${this.paramIndex}`)
      this.params.push(engagement.lastEngagementDays)
      this.paramIndex++
    }
  }

  private applyCustomFilters(): void {
    const { custom } = this.filters

    if (custom?.keywordSearch) {
      this.whereConditions.push(`(
        l.company_name ILIKE $${this.paramIndex} OR
        l.company_description ILIKE $${this.paramIndex} OR
        l.contact_name ILIKE $${this.paramIndex} OR
        l.notes ILIKE $${this.paramIndex}
      )`)
      this.params.push(`%${custom.keywordSearch}%`)
      this.paramIndex++
    }

    if (custom?.excludeKeywords?.length) {
      const excludeConditions = custom.excludeKeywords.map((keyword) => {
        const condition = `l.company_name NOT ILIKE $${this.paramIndex} AND l.company_description NOT ILIKE $${this.paramIndex}`
        this.params.push(`%${keyword}%`)
        this.paramIndex++
        return condition
      })
      this.whereConditions.push(`(${excludeConditions.join(' AND ')})`)
    }

    // Note: custom.advancedQuery is intentionally NOT supported to prevent SQL injection
  }

  private buildOrderClause(): string {
    const { field, direction, secondarySort } = this.sorting

    let orderBy = `ORDER BY ${this.mapSortField(field)} ${direction.toUpperCase()}`

    if (secondarySort) {
      orderBy += `, ${this.mapSortField(secondarySort.field)} ${secondarySort.direction.toUpperCase()}`
    }

    return orderBy
  }

  private mapSortField(field: string): string {
    const fieldMap: Record<string, string> = {
      'companyName': 'l.company_name',
      'qualityScore': 'l.quality_score',
      'matchScore': 'l.match_score',
      'hiringLikelihood': 'l.hiring_likelihood',
      'createdAt': 'l.created_at',
      'updatedAt': 'l.updated_at',
      'industry': 'l.industry',
      'location': 'l.location',
      'priority': 'l.priority',
      'status': 'l.status',
      'compositeScore': 'composite_score'
    }

    return fieldMap[field] || 'l.created_at'
  }

  private buildLimitClause(): string {
    const offset = (this.pagination.page - 1) * this.pagination.limit
    this.params.push(this.pagination.limit, offset)
    const limitIdx = this.paramIndex
    const offsetIdx = this.paramIndex + 1
    this.paramIndex += 2
    return `LIMIT $${limitIdx} OFFSET $${offsetIdx}`
  }
}

function calculatePerformanceMetrics(leads: any[]) {
  if (leads.length === 0) {
    return {
      avgQualityScore: 0,
      avgMatchScore: 0,
      avgHiringLikelihood: 0,
      highPriorityCount: 0,
      recentActivityCount: 0
    }
  }

  const avgQualityScore = leads.reduce((sum, lead) => sum + (lead.quality_score || 0), 0) / leads.length
  const avgMatchScore = leads.reduce((sum, lead) => sum + (lead.match_score || 0), 0) / leads.length
  const avgHiringLikelihood = leads.reduce((sum, lead) => sum + (lead.hiring_likelihood || 0), 0) / leads.length
  const highPriorityCount = leads.filter(lead => lead.priority === 'high').length
  const recentActivityCount = leads.filter(lead => {
    const updatedAt = new Date(lead.updated_at)
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    return updatedAt > weekAgo
  }).length

  return {
    avgQualityScore: Math.round(avgQualityScore),
    avgMatchScore: Math.round(avgMatchScore),
    avgHiringLikelihood: Math.round(avgHiringLikelihood * 100),
    highPriorityCount,
    recentActivityCount
  }
}

function getAppliedFilters(filters: AdvancedFilterRequest['filters']): string[] {
  const applied: string[] = []

  Object.entries(filters).forEach(([category, categoryFilters]) => {
    if (categoryFilters && typeof categoryFilters === 'object') {
      Object.entries(categoryFilters).forEach(([filterName, filterValue]) => {
        if (filterValue !== undefined && filterValue !== null && filterValue !== '') {
          if (Array.isArray(filterValue) && filterValue.length > 0) {
            applied.push(`${category}.${filterName}`)
          } else if (typeof filterValue === 'object' && Object.keys(filterValue).length > 0) {
            applied.push(`${category}.${filterName}`)
          } else if (typeof filterValue !== 'object') {
            applied.push(`${category}.${filterName}`)
          }
        }
      })
    }
  })

  return applied
}

function generateResultDistribution(leads: any[]) {
  return {
    byIndustry: groupBy(leads, 'industry'),
    byLocation: groupBy(leads, 'location'),
    byQualityTier: groupBy(leads, 'quality_tier'),
    byStatus: groupBy(leads, 'status'),
    byPriority: groupBy(leads, 'priority')
  }
}

function groupBy(array: any[], key: string) {
  return array.reduce((groups, item) => {
    const group = item[key] || 'Unknown'
    groups[group] = (groups[group] || 0) + 1
    return groups
  }, {})
}

async function generateAggregations(tenantId: string, filters: any, aggregations: any) {
  const result: Record<string, any> = {}

  // Group by industry
  if (aggregations.groupBy?.includes('industry')) {
    const industryResult = await executeQuery(`
      SELECT COALESCE(industry, 'Unknown') as group_key, COUNT(*) as count,
        AVG(quality_score) as avg_quality, AVG(match_score) as avg_match
      FROM leads WHERE tenant_id = $1
      GROUP BY industry ORDER BY count DESC LIMIT 20
    `, [tenantId])
    result.byIndustry = industryResult.rows
  }

  // Group by status
  if (aggregations.groupBy?.includes('status')) {
    const statusResult = await executeQuery(`
      SELECT COALESCE(status, 'unknown') as group_key, COUNT(*) as count
      FROM leads WHERE tenant_id = $1
      GROUP BY status ORDER BY count DESC
    `, [tenantId])
    result.byStatus = statusResult.rows
  }

  // Group by platform
  if (aggregations.groupBy?.includes('platform')) {
    const platformResult = await executeQuery(`
      SELECT COALESCE(platform, 'Unknown') as group_key, COUNT(*) as count,
        AVG(quality_score) as avg_quality
      FROM leads WHERE tenant_id = $1
      GROUP BY platform ORDER BY count DESC LIMIT 20
    `, [tenantId])
    result.byPlatform = platformResult.rows
  }

  // Score distribution
  if (aggregations.includeDistribution) {
    const distResult = await executeQuery(`
      SELECT
        CASE
          WHEN quality_score >= 80 THEN 'high'
          WHEN quality_score >= 60 THEN 'medium'
          WHEN quality_score >= 40 THEN 'low'
          ELSE 'unscored'
        END as tier,
        COUNT(*) as count
      FROM leads WHERE tenant_id = $1
      GROUP BY tier ORDER BY count DESC
    `, [tenantId])
    result.scoreDistribution = distResult.rows
  }

  return result
}