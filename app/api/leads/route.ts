import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface Lead {
  id: string
  tenantId: string
  sourceId?: string
  companyName: string
  website?: string
  companyWebsite?: string
  companyDomain?: string
  companySize?: string
  industry?: string
  location?: string
  description?: string
  country?: string
  contactName?: string
  contactTitle?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedin?: string
  status: string
  qualityScore?: number
  priority: string
  aiAnalysis?: any
  matchScore?: number
  hiringLikelihood?: number
  budgetEstimate?: string
  decisionMakerConfidence?: number
  lastContactedAt?: string
  lastActivityAt?: string
  contactAttempts: number
  responsesReceived: number
  meetingsScheduled: number
  socialProfiles?: any
  companyDescription?: string
  recentJobPostings?: number
  techStack?: any
  fundingInfo?: any
  employeeCount?: number
  growthIndicators?: any
  tags?: any
  notes?: string
  assignedTo?: string
  createdAt: string
  updatedAt: string
  createdBy: string
  // New fields for enhanced lead tracking
  platform?: string
  postCount?: number
  hiringUrgency?: string
  sourcePlatforms?: any
  hiringKeywords?: any
  engagementScore?: number
  leadScore?: number
  confidence?: number
}

interface HiringPost {
  id: string
  tenantId: string
  platform: string
  postId: string
  postUrl?: string
  postTitle?: string
  postContent?: string
  postedDate?: string
  companyName: string
  companyDomain?: string
  location?: string
  techStack?: any
  hiringKeywords?: any
  contactInfo?: any
  posterInfo?: any
  jobDetails?: any
  engagementMetrics?: any
  verificationStatus?: string
  confidenceScore?: number
  sourceMethod?: string
  extractedAt?: string
  createdAt: string
  updatedAt?: string
}

interface CreateLeadData {
  companyName: string
  companyWebsite?: string
  companyDomain?: string
  companySize?: string
  industry?: string
  location?: string
  country?: string
  contactName?: string
  contactTitle?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedin?: string
  priority?: string
  notes?: string
  tags?: string[]
  assignedTo?: string
}

// GET - Fetch leads with filtering and pagination
async function getLeadsHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Leads API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || 'all'
    const priority = searchParams.get('priority') || 'all'
    const industry = searchParams.get('industry') || 'all'
    const companySize = searchParams.get('companySize') || 'all'
    const assignedTo = searchParams.get('assignedTo') || 'all'
    const sourceId = searchParams.get('sourceId') || 'all'
    const sortBy = searchParams.get('sortBy') || 'created_at'
    const sortOrder = searchParams.get('sortOrder') || 'desc'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')
    const includeStats = searchParams.get('includeStats') === 'true'

    console.log(`Fetching leads for user: ${user.email} with role: ${user.role}`)

    // Build base query with shared leads support
    const includeShared = searchParams.get('includeShared') !== 'false'

    let whereClause = 'WHERE l.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    // Add role-based filtering with shared leads access
    if (user.role === "recruiter") {
      if (includeShared) {
        whereClause += ` AND (
          l.assigned_to = $${paramIndex} OR
          l.assigned_to IS NULL OR
          EXISTS (
            SELECT 1 FROM lead_sharing ls
            WHERE ls.lead_id = l.id
            AND ls.shared_with = $${paramIndex}
            AND ls.status = 'accepted'
            AND (ls.expires_at IS NULL OR ls.expires_at > CURRENT_TIMESTAMP)
          )
        )`
      } else {
        whereClause += ` AND (l.assigned_to = $${paramIndex} OR l.assigned_to IS NULL)`
      }
      queryParams.push(user.id)
      paramIndex++
    }

    // Add search filter
    if (search) {
      whereClause += ` AND (
        LOWER(l.company_name) LIKE LOWER($${paramIndex}) OR
        LOWER(l.contact_name) LIKE LOWER($${paramIndex}) OR
        LOWER(l.contact_email) LIKE LOWER($${paramIndex}) OR
        LOWER(l.industry) LIKE LOWER($${paramIndex}) OR
        LOWER(l.location) LIKE LOWER($${paramIndex})
      )`
      queryParams.push(`%${search}%`)
      paramIndex++
    }

    // Add filters
    if (status !== 'all') {
      whereClause += ` AND l.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    if (priority !== 'all') {
      whereClause += ` AND l.priority = $${paramIndex}`
      queryParams.push(priority)
      paramIndex++
    }

    if (industry !== 'all') {
      whereClause += ` AND l.industry = $${paramIndex}`
      queryParams.push(industry)
      paramIndex++
    }

    if (companySize !== 'all') {
      whereClause += ` AND l.company_size = $${paramIndex}`
      queryParams.push(companySize)
      paramIndex++
    }

    if (assignedTo !== 'all') {
      whereClause += ` AND l.assigned_to = $${paramIndex}`
      queryParams.push(assignedTo)
      paramIndex++
    }

    if (sourceId !== 'all') {
      whereClause += ` AND l.source_id = $${paramIndex}`
      queryParams.push(sourceId)
      paramIndex++
    }

    // Map frontend column names to database column names
    const columnMap: { [key: string]: string } = {
      'qualityScore': 'quality_score',
      'matchScore': 'match_score',
      'companyName': 'company_name',
      'contactName': 'contact_name',
      'contactEmail': 'contact_email',
      'lastContactedAt': 'last_contacted_at',
      'lastActivityAt': 'last_activity_at',
      'createdAt': 'created_at',
      'updatedAt': 'updated_at'
    }

    const dbSortColumn = columnMap[sortBy] || 'created_at' // Default to created_at for safety

    // Build the main query with sharing information
    const leadsQuery = `
      SELECT
        l.*,
        ls.name as source_name,
        ls.type as source_type,
        u.name as assigned_user_name,
        sharing.shared_with_me,
        sharing.sharing_permissions,
        sharing.shared_by_name,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          WHERE la.lead_id = l.id
          AND la.activity_type IN ('email_sent', 'linkedin_connection', 'phone_call')
        ) as total_activities,
        (
          SELECT MAX(la.created_at)
          FROM lead_activities la
          WHERE la.lead_id = l.id
        ) as last_activity_date
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      LEFT JOIN users u ON l.assigned_to = u.id
      LEFT JOIN LATERAL (
        SELECT
          lsh.lead_id,
          CASE WHEN lsh.shared_with = l.assigned_to THEN true ELSE false END as shared_with_me,
          lsh.permissions as sharing_permissions,
          ush.name as shared_by_name
        FROM lead_sharing lsh
        JOIN users ush ON ush.id = lsh.shared_by
        WHERE lsh.lead_id = l.id
        AND lsh.tenant_id = $1
        AND lsh.status = 'accepted'
        AND (lsh.expires_at IS NULL OR lsh.expires_at > CURRENT_TIMESTAMP)
        ORDER BY lsh.created_at DESC
        LIMIT 1
      ) sharing ON true
      ${whereClause}
      ORDER BY l.${dbSortColumn} ${sortOrder.toUpperCase()}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `

    queryParams.push(limit, offset)

    const result = await executeQuery(leadsQuery, queryParams)
    const rawLeads = result.rows

    // Transform database fields to match frontend expectations
    const leads = rawLeads.map(lead => ({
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
      decisionMakerConfidence: lead.decision_maker_confidence,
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
      totalActivities: lead.total_activities || 0,
      lastActivityDate: lead.last_activity_date,
      createdAt: lead.created_at,
      updatedAt: lead.updated_at,
      createdBy: lead.created_by,
      // Sharing information
      isSharedWithMe: lead.shared_with_me || false,
      sharingPermissions: lead.sharing_permissions,
      sharedByName: lead.shared_by_name,
      // New enhanced fields
      platform: lead.platform,
      postCount: lead.post_count || 0,
      hiringUrgency: lead.hiring_urgency,
      sourcePlatforms: lead.source_platforms,
      hiringKeywords: lead.hiring_keywords,
      engagementScore: lead.engagement_score || 0,
      leadScore: lead.lead_score || 0,
      confidence: lead.confidence || 0,
      aiAnalysis: lead.ai_analysis
    }))

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total_count
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      ${whereClause}
    `
    const countResult = await executeQuery(countQuery, queryParams.slice(0, -2))
    const totalCount = parseInt(countResult.rows[0]?.total_count || '0')

    // Get stats if requested
    let stats = null
    if (includeStats) {
      const statsQuery = `
        SELECT
          COUNT(*) as total_leads,
          COUNT(*) FILTER (WHERE status = 'new') as new_leads,
          COUNT(*) FILTER (WHERE status = 'qualified') as qualified_leads,
          COUNT(*) FILTER (WHERE status = 'contacted') as contacted_leads,
          COUNT(*) FILTER (WHERE status = 'interested') as interested_leads,
          COUNT(*) FILTER (WHERE status = 'proposal_sent') as proposal_sent_leads,
          COUNT(*) FILTER (WHERE status = 'closed_won') as won_leads,
          COUNT(*) FILTER (WHERE status = 'closed_lost') as lost_leads,
          AVG(quality_score) as avg_quality_score,
          COUNT(*) FILTER (WHERE priority = 'high') as high_priority_leads,
          COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE - INTERVAL '30 days') as leads_this_month,
          COUNT(*) FILTER (WHERE last_contacted_at >= CURRENT_DATE - INTERVAL '7 days') as recently_contacted
        FROM leads l
        WHERE l.tenant_id = $1
        ${user.role === "recruiter" ? "AND (l.assigned_to = $2 OR l.assigned_to IS NULL)" : ""}
      `

      const statsParams = user.role === "recruiter" ? [user.tenantId, user.id] : [user.tenantId]
      const statsResult = await executeQuery(statsQuery, statsParams)
      stats = statsResult.rows[0]
    }

    console.log(`Successfully fetched ${leads.length} leads`)

    return NextResponse.json({
      success: true,
      leads,
      stats,
      pagination: {
        limit,
        offset,
        total: totalCount,
        hasMore: offset + leads.length < totalCount
      }
    })

  } catch (error) {
    console.error('Error fetching leads:', error)
    return NextResponse.json({
      error: "Failed to fetch leads"
    }, { status: 500 })
  }
}

// POST - Create new lead
async function createLeadHandler(request: NextRequest): Promise<NextResponse> {
  // Apply security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_creation',
    estimatedTokens: 50,
    maxRequestsPerMinute: 30
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    console.log('=== Create Lead API Started ===')

    const leadData: CreateLeadData = await request.json()
    console.log('Creating lead with data:', leadData)

    // Validation
    if (!leadData.companyName) {
      return NextResponse.json({
        error: "Company name is required"
      }, { status: 400 })
    }

    // Generate lead ID
    const leadId = `lead_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Extract domain from website if provided
    let companyDomain = leadData.companyDomain
    if (!companyDomain && leadData.companyWebsite) {
      try {
        const url = new URL(leadData.companyWebsite.startsWith('http') ? leadData.companyWebsite : `https://${leadData.companyWebsite}`)
        companyDomain = url.hostname.replace('www.', '')
      } catch (e) {
        // Invalid URL, continue without domain
      }
    }

    // Create lead
    const insertResult = await executeQuery(`
      INSERT INTO leads (
        id, tenant_id, company_name, company_website, company_domain,
        company_size, industry, location, country, contact_name, contact_title,
        contact_email, contact_phone, contact_linkedin, status, priority,
        notes, tags, assigned_to, created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
      RETURNING *
    `, [
      leadId,
      user.tenantId,
      leadData.companyName,
      leadData.companyWebsite || null,
      companyDomain || null,
      leadData.companySize || null,
      leadData.industry || null,
      leadData.location || null,
      leadData.country || null,
      leadData.contactName || null,
      leadData.contactTitle || null,
      leadData.contactEmail || null,
      leadData.contactPhone || null,
      leadData.contactLinkedin || null,
      'new',
      leadData.priority || 'medium',
      leadData.notes || null,
      leadData.tags ? JSON.stringify(leadData.tags) : null,
      leadData.assignedTo || user.id,
      currentTimestamp,
      currentTimestamp,
      user.id
    ])

    const newLead = insertResult.rows[0]

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_creation',
      requestData: { companyName: leadData.companyName },
      responseData: { leadId: newLead.id },
      tokensUsed: 0,
      success: true,
      processingTimeMs: Date.now() - Date.parse(currentTimestamp)
    })

    console.log(`Successfully created lead: ${newLead.id}`)

    return NextResponse.json({
      success: true,
      lead: newLead
    })

  } catch (error) {
    console.error('Error creating lead:', error)

    // Log the error
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_creation',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to create lead"
    }, { status: 500 })
  }
}

export const GET = getLeadsHandler
export const POST = createLeadHandler