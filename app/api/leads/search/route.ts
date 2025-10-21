import { NextRequest, NextResponse } from 'next/server'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'
import { executeQuery } from '@/lib/db'

interface AdvancedSearchRequest {
  query: string
  searchType: 'fuzzy' | 'exact' | 'semantic'
  filters: {
    industries?: string[]
    companySizes?: string[]
    locations?: string[]
    statuses?: string[]
    priorities?: string[]
    sourcePlatforms?: string[]
    qualityScoreRange?: { min: number; max: number }
    dateRange?: { start: string; end: string }
    hasContact?: boolean
    hasWebsite?: boolean
    engagementLevel?: 'low' | 'medium' | 'high'
    hiringUrgency?: string[]
    tags?: string[]
  }
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
  limit?: number
  offset?: number
  saveSearch?: {
    name: string
    isPublic: boolean
  }
}

interface SavedSearch {
  id: string
  name: string
  query: string
  filters: any
  createdBy: string
  createdAt: string
  isPublic: boolean
  useCount: number
}

export async function POST(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const searchRequest: AdvancedSearchRequest = await request.json()

    // Validate request
    if (!searchRequest.query && Object.keys(searchRequest.filters || {}).length === 0) {
      return NextResponse.json({
        error: "Either query or filters must be provided"
      }, { status: 400 })
    }

    // Build advanced search query
    let baseQuery = `
      SELECT
        l.*,
        ls.name as source_name,
        ls.type as source_type,
        u.name as assigned_user_name,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          WHERE la.lead_id = l.id
          AND la.created_at >= CURRENT_DATE - INTERVAL '30 days'
        ) as recent_activities,
        (
          SELECT AVG(CASE
            WHEN activity_type = 'email_opened' THEN 5
            WHEN activity_type = 'email_clicked' THEN 8
            WHEN activity_type = 'website_visit' THEN 6
            WHEN activity_type = 'linkedin_connection' THEN 10
            ELSE 3
          END)
          FROM lead_activities la
          WHERE la.lead_id = l.id
        ) as engagement_score,
        -- Text search relevance scoring
        CASE
          WHEN $2 = '' THEN 0
          ELSE (
            CASE WHEN LOWER(l.company_name) LIKE LOWER($2) THEN 100 ELSE 0 END +
            CASE WHEN LOWER(l.contact_name) LIKE LOWER($2) THEN 80 ELSE 0 END +
            CASE WHEN LOWER(l.contact_email) LIKE LOWER($2) THEN 70 ELSE 0 END +
            CASE WHEN LOWER(l.industry) LIKE LOWER($2) THEN 60 ELSE 0 END +
            CASE WHEN LOWER(l.location) LIKE LOWER($2) THEN 50 ELSE 0 END +
            CASE WHEN LOWER(l.description) LIKE LOWER($2) THEN 40 ELSE 0 END +
            CASE WHEN LOWER(l.notes) LIKE LOWER($2) THEN 30 ELSE 0 END
          )
        END as search_relevance
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      LEFT JOIN users u ON l.assigned_to = u.id
      WHERE l.tenant_id = $1
    `

    let queryParams: any[] = [context.tenantId]
    let paramIndex = 2

    // Add search query parameter
    const searchQuery = searchRequest.query || ''
    queryParams.push(searchQuery)
    paramIndex++

    let whereConditions: string[] = []

    // Text search conditions
    if (searchRequest.query) {
      if (searchRequest.searchType === 'fuzzy') {
        // Fuzzy search using ILIKE with wildcards
        const fuzzyQuery = `%${searchRequest.query.toLowerCase()}%`
        whereConditions.push(`(
          LOWER(l.company_name) LIKE $${paramIndex} OR
          LOWER(l.contact_name) LIKE $${paramIndex} OR
          LOWER(l.contact_email) LIKE $${paramIndex} OR
          LOWER(l.industry) LIKE $${paramIndex} OR
          LOWER(l.location) LIKE $${paramIndex} OR
          LOWER(l.description) LIKE $${paramIndex} OR
          LOWER(l.notes) LIKE $${paramIndex}
        )`)
        queryParams.push(fuzzyQuery)
        paramIndex++
      } else if (searchRequest.searchType === 'exact') {
        // Exact match search
        whereConditions.push(`(
          l.company_name = $${paramIndex} OR
          l.contact_name = $${paramIndex} OR
          l.contact_email = $${paramIndex}
        )`)
        queryParams.push(searchRequest.query)
        paramIndex++
      } else {
        // Default to fuzzy for semantic
        const fuzzyQuery = `%${searchRequest.query.toLowerCase()}%`
        whereConditions.push(`(
          LOWER(l.company_name) LIKE $${paramIndex} OR
          LOWER(l.contact_name) LIKE $${paramIndex} OR
          LOWER(l.contact_email) LIKE $${paramIndex} OR
          LOWER(l.industry) LIKE $${paramIndex} OR
          LOWER(l.location) LIKE $${paramIndex}
        )`)
        queryParams.push(fuzzyQuery)
        paramIndex++
      }
    }

    // Apply filters
    const filters = searchRequest.filters || {}

    if (filters.industries && filters.industries.length > 0) {
      const placeholders = filters.industries.map((_, index) => `$${paramIndex + index}`).join(',')
      whereConditions.push(`l.industry IN (${placeholders})`)
      queryParams.push(...filters.industries)
      paramIndex += filters.industries.length
    }

    if (filters.companySizes && filters.companySizes.length > 0) {
      const placeholders = filters.companySizes.map((_, index) => `$${paramIndex + index}`).join(',')
      whereConditions.push(`l.company_size IN (${placeholders})`)
      queryParams.push(...filters.companySizes)
      paramIndex += filters.companySizes.length
    }

    if (filters.locations && filters.locations.length > 0) {
      const locationConditions = filters.locations.map((_, index) => `LOWER(l.location) LIKE LOWER($${paramIndex + index})`).join(' OR ')
      whereConditions.push(`(${locationConditions})`)
      queryParams.push(...filters.locations.map(loc => `%${loc}%`))
      paramIndex += filters.locations.length
    }

    if (filters.statuses && filters.statuses.length > 0) {
      const placeholders = filters.statuses.map((_, index) => `$${paramIndex + index}`).join(',')
      whereConditions.push(`l.status IN (${placeholders})`)
      queryParams.push(...filters.statuses)
      paramIndex += filters.statuses.length
    }

    if (filters.priorities && filters.priorities.length > 0) {
      const placeholders = filters.priorities.map((_, index) => `$${paramIndex + index}`).join(',')
      whereConditions.push(`l.priority IN (${placeholders})`)
      queryParams.push(...filters.priorities)
      paramIndex += filters.priorities.length
    }

    if (filters.sourcePlatforms && filters.sourcePlatforms.length > 0) {
      const placeholders = filters.sourcePlatforms.map((_, index) => `$${paramIndex + index}`).join(',')
      whereConditions.push(`ls.type IN (${placeholders})`)
      queryParams.push(...filters.sourcePlatforms)
      paramIndex += filters.sourcePlatforms.length
    }

    if (filters.qualityScoreRange) {
      whereConditions.push(`l.quality_score BETWEEN $${paramIndex} AND $${paramIndex + 1}`)
      queryParams.push(filters.qualityScoreRange.min, filters.qualityScoreRange.max)
      paramIndex += 2
    }

    if (filters.dateRange) {
      whereConditions.push(`l.created_at BETWEEN $${paramIndex} AND $${paramIndex + 1}`)
      queryParams.push(filters.dateRange.start, filters.dateRange.end)
      paramIndex += 2
    }

    if (filters.hasContact !== undefined) {
      if (filters.hasContact) {
        whereConditions.push(`(l.contact_name IS NOT NULL AND l.contact_name != '')`)
      } else {
        whereConditions.push(`(l.contact_name IS NULL OR l.contact_name = '')`)
      }
    }

    if (filters.hasWebsite !== undefined) {
      if (filters.hasWebsite) {
        whereConditions.push(`(l.company_website IS NOT NULL AND l.company_website != '')`)
      } else {
        whereConditions.push(`(l.company_website IS NULL OR l.company_website = '')`)
      }
    }

    if (filters.engagementLevel) {
      switch (filters.engagementLevel) {
        case 'high':
          whereConditions.push(`(
            SELECT COUNT(*) FROM lead_activities la
            WHERE la.lead_id = l.id
            AND la.created_at >= CURRENT_DATE - INTERVAL '30 days'
          ) >= 5`)
          break
        case 'medium':
          whereConditions.push(`(
            SELECT COUNT(*) FROM lead_activities la
            WHERE la.lead_id = l.id
            AND la.created_at >= CURRENT_DATE - INTERVAL '30 days'
          ) BETWEEN 2 AND 4`)
          break
        case 'low':
          whereConditions.push(`(
            SELECT COUNT(*) FROM lead_activities la
            WHERE la.lead_id = l.id
            AND la.created_at >= CURRENT_DATE - INTERVAL '30 days'
          ) <= 1`)
          break
      }
    }

    if (filters.hiringUrgency && filters.hiringUrgency.length > 0) {
      const placeholders = filters.hiringUrgency.map((_, index) => `$${paramIndex + index}`).join(',')
      whereConditions.push(`l.hiring_urgency IN (${placeholders})`)
      queryParams.push(...filters.hiringUrgency)
      paramIndex += filters.hiringUrgency.length
    }

    // Add where conditions to query
    if (whereConditions.length > 0) {
      baseQuery += ' AND ' + whereConditions.join(' AND ')
    }

    // Add sorting
    const sortBy = searchRequest.sortBy || 'search_relevance'
    const sortOrder = searchRequest.sortOrder || 'desc'

    // Map frontend sort fields to database fields
    const sortFieldMap: { [key: string]: string } = {
      'relevance': 'search_relevance',
      'qualityScore': 'quality_score',
      'companyName': 'company_name',
      'createdAt': 'created_at',
      'lastActivityAt': 'last_activity_at',
      'engagementScore': 'engagement_score'
    }

    const dbSortField = sortFieldMap[sortBy] || sortBy
    baseQuery += ` ORDER BY ${dbSortField} ${sortOrder.toUpperCase()}, l.created_at DESC`

    // Add pagination
    const limit = searchRequest.limit || 50
    const offset = searchRequest.offset || 0
    baseQuery += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    queryParams.push(limit, offset)

    // Execute search
    const result = await executeQuery(baseQuery, queryParams)
    const leads = result.rows

    // Transform results
    const transformedLeads = leads.map(lead => ({
      id: lead.id,
      companyName: lead.company_name,
      website: lead.website,
      companyWebsite: lead.company_website,
      companyDomain: lead.company_domain,
      companySize: lead.company_size,
      industry: lead.industry,
      location: lead.location,
      description: lead.description,
      country: lead.country,
      contactName: lead.contact_name,
      contactTitle: lead.contact_title,
      contactEmail: lead.contact_email,
      contactPhone: lead.contact_phone,
      contactLinkedin: lead.contact_linkedin,
      status: lead.status,
      qualityScore: lead.quality_score,
      priority: lead.priority,
      matchScore: lead.match_score,
      hiringLikelihood: lead.hiring_likelihood,
      budgetEstimate: lead.budget_estimate,
      lastContactedAt: lead.last_contacted_at,
      lastActivityAt: lead.last_activity_at,
      contactAttempts: lead.contact_attempts || 0,
      responsesReceived: lead.responses_received || 0,
      meetingsScheduled: lead.meetings_scheduled || 0,
      socialProfiles: lead.social_profiles,
      companyDescription: lead.company_description,
      recentJobPostings: lead.recent_job_postings,
      techStack: lead.tech_stack,
      fundingInfo: lead.funding_info,
      employeeCount: lead.employee_count,
      growthIndicators: lead.growth_indicators,
      tags: lead.tags,
      notes: lead.notes,
      assignedTo: lead.assigned_to,
      assignedUserName: lead.assigned_user_name,
      sourceName: lead.source_name,
      sourceType: lead.source_type,
      recentActivities: parseInt(lead.recent_activities) || 0,
      engagementScore: parseFloat(lead.engagement_score) || 0,
      searchRelevance: parseInt(lead.search_relevance) || 0,
      createdAt: lead.created_at,
      updatedAt: lead.updated_at,
      createdBy: lead.created_by,
      // Enhanced fields
      platform: lead.platform,
      postCount: lead.post_count || 0,
      hiringUrgency: lead.hiring_urgency,
      sourcePlatforms: lead.source_platforms,
      hiringKeywords: lead.hiring_keywords,
      leadScore: lead.lead_score || 0,
      confidence: lead.confidence_score || 0
    }))

    // Save search if requested
    if (searchRequest.saveSearch) {
      const searchId = `search_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      await executeQuery(`
        INSERT INTO saved_searches (
          id, tenant_id, name, query, filters, search_type,
          created_by, created_at, is_public, use_count
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, 0)
        ON CONFLICT (tenant_id, name, created_by)
        DO UPDATE SET
          query = EXCLUDED.query,
          filters = EXCLUDED.filters,
          search_type = EXCLUDED.search_type,
          updated_at = CURRENT_TIMESTAMP
      `, [
        searchId,
        context.tenantId,
        searchRequest.saveSearch.name,
        searchRequest.query || '',
        JSON.stringify(searchRequest.filters || {}),
        searchRequest.searchType || 'fuzzy',
        context.userId,
        searchRequest.saveSearch.isPublic
      ])
    }

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'advanced_search',
      'leads_search',
      undefined,
      {
        query: searchRequest.query,
        search_type: searchRequest.searchType,
        filters_applied: Object.keys(searchRequest.filters || {}).length,
        results_count: leads.length
      }
    )

    return NextResponse.json({
      success: true,
      leads: transformedLeads,
      searchMetadata: {
        query: searchRequest.query,
        searchType: searchRequest.searchType,
        filtersApplied: Object.keys(searchRequest.filters || {}).length,
        resultsCount: leads.length,
        hasMore: leads.length === limit,
        relevanceScored: searchRequest.query ? true : false
      },
      pagination: {
        limit,
        offset,
        total: leads.length,
        hasMore: leads.length === limit
      }
    })

  } catch (error) {
    console.error('Error performing advanced search:', error)
    return NextResponse.json({
      error: "Failed to perform search"
    }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get saved searches
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'my_searches'

    let query: string
    let params: any[]

    if (type === 'public') {
      query = `
        SELECT
          ss.*,
          u.name as created_by_name,
          COUNT(su.id) as usage_count
        FROM saved_searches ss
        LEFT JOIN users u ON ss.created_by = u.id
        LEFT JOIN search_usage su ON ss.id = su.search_id
        WHERE ss.tenant_id = $1 AND ss.is_public = true
        GROUP BY ss.id, u.name
        ORDER BY usage_count DESC, ss.created_at DESC
      `
      params = [context.tenantId]
    } else {
      query = `
        SELECT
          ss.*,
          u.name as created_by_name,
          COUNT(su.id) as usage_count
        FROM saved_searches ss
        LEFT JOIN users u ON ss.created_by = u.id
        LEFT JOIN search_usage su ON ss.id = su.search_id
        WHERE ss.tenant_id = $1 AND ss.created_by = $2
        GROUP BY ss.id, u.name
        ORDER BY ss.created_at DESC
      `
      params = [context.tenantId, context.userId]
    }

    const result = await executeQuery(query, params)
    const savedSearches: SavedSearch[] = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      query: row.query,
      filters: row.filters,
      createdBy: row.created_by,
      createdAt: row.created_at,
      isPublic: row.is_public,
      useCount: parseInt(row.usage_count) || 0
    }))

    return NextResponse.json({
      success: true,
      savedSearches
    })

  } catch (error) {
    console.error('Error fetching saved searches:', error)
    return NextResponse.json({
      error: "Failed to fetch saved searches"
    }, { status: 500 })
  }
}