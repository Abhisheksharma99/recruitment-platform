// app/api/candidates/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { createRequestLogger } from "@/lib/logger"
import { randomUUID } from 'crypto'
import { z } from 'zod'

// Validation schemas
const candidateQuerySchema = z.object({
  search: z.string().max(500).optional(),
  skill: z.string().max(100).optional(),
  location: z.string().max(255).optional(),
  status: z.string().max(50).optional(),
  starred: z.enum(['true', 'false']).optional(),
})

const candidateStarSchema = z.object({
  candidateId: z.string().uuid('Invalid candidate ID'),
  action: z.enum(['star', 'unstar']),
})

export async function GET(request: NextRequest) {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  try {
    log.info('Candidates API GET started')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      log.warn('Unauthorized candidates access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    log.info('Fetching candidates', {
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId
    })

    // Get and validate query parameters
    const { searchParams } = new URL(request.url)
    const requestQueryParams = {
      search: searchParams.get('search') ?? undefined,
      skill: searchParams.get('skill') ?? undefined,
      location: searchParams.get('location') ?? undefined,
      status: searchParams.get('status') ?? undefined,
      starred: searchParams.get('starred') ?? undefined,
    }

    const validation = candidateQuerySchema.safeParse(requestQueryParams)
    if (!validation.success) {
      const errors = validation.error.errors.map(e => e.message).join(', ')
      log.warn('Invalid query parameters', { errors })
      return NextResponse.json({ error: errors }, { status: 400 })
    }

    const { search = '', skill: skillFilter = 'all', location: locationFilter = 'all', status: statusFilter = 'all', starred } = validation.data
    const isStarred = starred === 'true'

    // Build base query for candidates using the candidates table
    let baseQuery = `
      SELECT DISTINCT
        c.id,
        c.user_id as "userId",
        c.email,
        c.name,
        c.phone,
        c.location,
        c.experience,
        c.skills,
        c.resume_url as "resumeUrl",
        c.linkedin_url as "linkedinUrl",
        c.github_url as "githubUrl",
        c.portfolio_url as "portfolioUrl",
        c.created_at as "createdAt",
        c.updated_at as "updatedAt",
        -- Comprehensive candidate fields
        c.summary,
        c.education,
        c.headline,
        c.notes,
        -- Current Employment
        c.current_company as "currentCompany",
        c.current_designation as "currentDesignation",
        c.total_experience_years as "totalExperienceYears",
        c.relevant_experience_years as "relevantExperienceYears",
        -- Compensation
        c.current_ctc as "currentCtc",
        c.current_ctc_currency as "currentCtcCurrency",
        c.expected_ctc as "expectedCtc",
        c.expected_ctc_currency as "expectedCtcCurrency",
        c.salary_negotiable as "salaryNegotiable",
        -- Availability
        c.notice_period as "noticePeriod",
        c.notice_period_negotiable as "noticePeriodNegotiable",
        c.earliest_joining_date as "earliestJoiningDate",
        c.availability_for_interview as "availabilityForInterview",
        -- Location & Work Preferences
        c.current_location as "currentLocation",
        c.preferred_locations as "preferredLocations",
        c.willing_to_relocate as "willingToRelocate",
        c.work_mode_preference as "workModePreference",
        -- Work Authorization
        c.work_authorization as "workAuthorization",
        c.visa_status as "visaStatus",
        c.requires_sponsorship as "requiresSponsorship",
        -- Education
        c.highest_education as "highestEducation",
        c.specialization,
        -- Source
        c.source,
        c.referral_name as "referralName",
        -- Get user status and last login from users table
        u.status as "userStatus",
        u.last_login as "lastActive",
        -- Get latest application status for this candidate
        (
          SELECT a.status 
          FROM applications a 
          WHERE a.candidate_id = c.id 
          ORDER BY a.updated_at DESC 
          LIMIT 1
        ) as "applicationStatus",
        -- Get applied jobs count
        (
          SELECT COUNT(*) 
          FROM applications a 
          WHERE a.candidate_id = c.id
        ) as "appliedJobsCount",
        -- Get applied job titles
        (
          SELECT COALESCE(
            array_agg(j.title ORDER BY a.applied_at DESC), 
            ARRAY[]::text[]
          )
          FROM applications a 
          LEFT JOIN jobs j ON a.job_id = j.id 
          WHERE a.candidate_id = c.id
        ) as "appliedJobs",
        -- Check if candidate is starred by current user
        (
          SELECT EXISTS(
            SELECT 1 FROM candidate_stars cs 
            WHERE cs.candidate_id = c.id AND cs.recruiter_id = $1
          )
        ) as "starred",
        -- Simple status indicator instead of rating
        'active' as "status_indicator"
      FROM candidates c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE 1=1
    `

    const queryParams: any[] = [user.id]
    let paramIndex = 2

    // Role-based access control
    if (user.role === "recruiter") {
      // Recruiters can see candidates who have applied to their jobs or are in their tenant
      baseQuery += ` AND (
        c.tenant_id = $${paramIndex} OR 
        EXISTS (
          SELECT 1 FROM applications a 
          LEFT JOIN jobs j ON a.job_id = j.id 
          WHERE a.candidate_id = c.id 
          AND (j.posted_by = $1 OR j.recruiter_id = $1)
        )
      )`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role === "admin") {
      // Admins can see all candidates in their tenant
      baseQuery += ` AND c.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role !== "super_admin") {
      // Other roles can't access candidates list
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    // Apply search filter (sanitized)
    if (search) {
      baseQuery += ` AND (
        LOWER(c.name) LIKE LOWER($${paramIndex}) OR
        LOWER(c.email) LIKE LOWER($${paramIndex}) OR
        LOWER(c.location) LIKE LOWER($${paramIndex})
      )`
      queryParams.push(`%${search}%`)
      paramIndex++
    }

    // Apply skill filter
    if (skillFilter !== 'all') {
      baseQuery += ` AND c.skills @> $${paramIndex}::jsonb`
      queryParams.push(JSON.stringify([skillFilter]))
      paramIndex++
    }

    // Apply location filter
    if (locationFilter !== 'all') {
      baseQuery += ` AND LOWER(c.location) LIKE LOWER($${paramIndex})`
      queryParams.push(`%${locationFilter}%`)
      paramIndex++
    }

    // Apply status filter (based on latest application status)
    if (statusFilter !== 'all') {
      if (statusFilter === 'new') {
        baseQuery += ` AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.candidate_id = c.id)`
      } else {
        baseQuery += ` AND EXISTS (
          SELECT 1 FROM applications a 
          WHERE a.candidate_id = c.id AND a.status = $${paramIndex}
        )`
        queryParams.push(statusFilter)
        paramIndex++
      }
    }

    // Apply starred filter
    if (starred) {
      baseQuery += ` AND EXISTS (
        SELECT 1 FROM candidate_stars cs 
        WHERE cs.candidate_id = c.id AND cs.recruiter_id = $1
      )`
    }

    baseQuery += ` ORDER BY c.created_at DESC`

    console.log('Executing query with params:', queryParams)
    const result = await executeQuery(baseQuery, queryParams)

    // Helper function to safely parse JSON
    const safeJsonParse = (value: any) => {
      if (!value) return []
      if (Array.isArray(value)) return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          log.error('JSON parse error', e as Error, { value })
          return []
        }
      }
      return []
    }

    // Transform the data to match the component's expected format
    const candidates = result.rows.map(candidate => ({
      id: candidate.id,
      userId: candidate.userId,
      name: candidate.name || 'Unknown',
      email: candidate.email,
      phone: candidate.phone || '',
      location: candidate.location || 'Not specified',
      title: candidate.headline || `${candidate.experience || 0} years experience`,
      experience: `${candidate.experience || 0} years`,
      skills: safeJsonParse(candidate.skills),
      education: candidate.highestEducation
        ? (candidate.specialization
          ? `${candidate.highestEducation} in ${candidate.specialization}`
          : candidate.highestEducation)
        : (candidate.education || 'Not specified'),
      appliedJobs: candidate.appliedJobs || [],
      status: candidate.applicationStatus || 'new',
      // Removed rating field completely
      lastActive: candidate.lastActive || candidate.createdAt,
      starred: candidate.starred || false,
      summary: candidate.summary || `Professional with ${candidate.experience || 0} years of experience${candidate.location ? ` based in ${candidate.location}` : ''}.`,
      availability: candidate.availabilityForInterview || 'Available',
      salaryExpectation: candidate.expectedCtc ? `${candidate.expectedCtcCurrency || 'USD'} ${candidate.expectedCtc}` : 'Negotiable',
      resumeUrl: candidate.resumeUrl,
      linkedinUrl: candidate.linkedinUrl,
      githubUrl: candidate.githubUrl,
      portfolioUrl: candidate.portfolioUrl,
      profilePicture: `/api/candidates/${candidate.id}/avatar`,
      notes: candidate.notes,
      // Comprehensive fields
      currentCompany: candidate.currentCompany,
      currentDesignation: candidate.currentDesignation,
      totalExperienceYears: candidate.totalExperienceYears,
      relevantExperienceYears: candidate.relevantExperienceYears,
      currentCtc: candidate.currentCtc,
      currentCtcCurrency: candidate.currentCtcCurrency,
      expectedCtc: candidate.expectedCtc,
      expectedCtcCurrency: candidate.expectedCtcCurrency,
      salaryNegotiable: candidate.salaryNegotiable,
      noticePeriod: candidate.noticePeriod,
      noticePeriodNegotiable: candidate.noticePeriodNegotiable,
      earliestJoiningDate: candidate.earliestJoiningDate,
      currentLocation: candidate.currentLocation,
      preferredLocations: safeJsonParse(candidate.preferredLocations),
      willingToRelocate: candidate.willingToRelocate,
      workModePreference: candidate.workModePreference,
      workAuthorization: candidate.workAuthorization,
      visaStatus: candidate.visaStatus,
      requiresSponsorship: candidate.requiresSponsorship,
      highestEducation: candidate.highestEducation,
      specialization: candidate.specialization,
      source: candidate.source,
      referralName: candidate.referralName,
      availabilityForInterview: candidate.availabilityForInterview
    }))

    // Get summary statistics
    const totalCandidates = candidates.length
    const starredCount = candidates.filter(c => c.starred).length
    const interviewingCount = candidates.filter(c => c.status === 'interviewing' || c.status === 'interview_scheduled').length
    const offeredCount = candidates.filter(c => c.status === 'offered').length

    // Get unique skills and locations for filters
    const allSkills = [...new Set(candidates.flatMap(c => c.skills))].filter(Boolean)
    const allLocations = [...new Set(candidates.map(c => c.location))].filter(Boolean)

    log.info('Successfully fetched candidates', {
      count: candidates.length,
      starred: starredCount,
      interviewing: interviewingCount
    })

    return NextResponse.json({
      candidates,
      stats: {
        total: totalCandidates,
        starred: starredCount,
        interviewing: interviewingCount,
        offered: offeredCount
      },
      filters: {
        skills: allSkills,
        locations: allLocations
      }
    })

  } catch (error) {
    log.error('Candidates API GET error', error as Error)
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    return NextResponse.json({ 
      error: "Failed to fetch candidates",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST endpoint to star/unstar candidates
export async function POST(request: NextRequest) {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'candidates',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    const currentUser = await getCurrentUser()
    if (!currentUser || !currentUser.tenantId) {
      log.warn('Unauthorized candidate star attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Validate request body
    const body = await request.json()
    const validation = candidateStarSchema.safeParse(body)
    if (!validation.success) {
      const errors = validation.error.errors.map(e => e.message).join(', ')
      log.warn('Invalid candidate star request', { errors })
      return NextResponse.json({ error: errors }, { status: 400 })
    }

    const { candidateId, action } = validation.data
    log.info('Candidate star action', {
      candidateId,
      action,
      userId: currentUser.id
    })

    // Verify candidate exists and user has access
    let checkQuery = `
      SELECT c.id FROM candidates c 
      WHERE c.id = $1
    `
    const checkParams = [candidateId]

    if (currentUser.role === "recruiter") {
      checkQuery += ` AND (
        c.tenant_id = $2 OR
        EXISTS (
          SELECT 1 FROM applications a
          LEFT JOIN jobs j ON a.job_id = j.id
          WHERE a.candidate_id = c.id
          AND (j.posted_by = $3 OR j.recruiter_id = $3)
        )
      )`
      checkParams.push(currentUser.tenantId, currentUser.id)
    } else if (currentUser.role === "admin") {
      checkQuery += ` AND c.tenant_id = $2`
      checkParams.push(currentUser.tenantId)
    }

    const checkResult = await executeQuery(checkQuery, checkParams)

    if (checkResult.rows.length === 0) {
      log.warn('Candidate access denied', { candidateId, userId: currentUser.id })
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    if (action === 'star') {
      // Insert or ignore if already exists
      await executeQuery(`
        INSERT INTO candidate_stars (candidate_id, recruiter_id, created_at)
        VALUES ($1, $2, CURRENT_TIMESTAMP)
        ON CONFLICT (candidate_id, recruiter_id) DO NOTHING
      `, [candidateId, currentUser.id])
      log.info('Candidate starred', { candidateId, userId: currentUser.id })
    } else {
      // Remove star
      await executeQuery(`
        DELETE FROM candidate_stars
        WHERE candidate_id = $1 AND recruiter_id = $2
      `, [candidateId, currentUser.id])
      log.info('Candidate unstarred', { candidateId, userId: currentUser.id })
    }

    return NextResponse.json({ 
      success: true,
      message: `Candidate ${action}red successfully`
    })

  } catch (error) {
    console.error('Candidate star/unstar error:', error)
        // Consume tokens for successful operation
    await consumeTokens(tokenUsage || 0, {
      operationType: 'candidates',
      success: true
    })

    return NextResponse.json({ 
      error: "Failed to update candidate status",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}