// app/api/hrm/performance/reviews/route.ts - Performance Reviews API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging } from "@/lib/audit-middleware"
import type { PerformanceReview, PerformanceStats } from "@/types/performance"

// GET - Fetch performance reviews with comprehensive filtering
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Performance Reviews API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching performance reviews for user: ${user.email} with role: ${user.role}`)

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('employeeId')
    const cycleId = searchParams.get('cycleId')
    const reviewStatus = searchParams.get('status') || 'all'
    const reviewType = searchParams.get('type') || 'all'
    const includeStats = searchParams.get('includeStats') === 'true'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        pr.id, pr.employee_id as "employeeId", pr.reviewer_id as "reviewerId", 
        pr.cycle_id as "cycleId", pr.review_period_start as "reviewPeriodStart",
        pr.review_period_end as "reviewPeriodEnd", pr.review_type as "reviewType",
        pr.overall_rating as "overallRating", pr.goal_achievement_score as "goalAchievementScore",
        pr.competency_score as "competencyScore", pr.behavioral_score as "behavioralScore",
        pr.self_assessment as "selfAssessment", pr.manager_assessment as "managerAssessment",
        pr.peer_feedback as "peerFeedback", pr.upward_feedback as "upwardFeedback",
        pr.strengths, pr.development_areas as "developmentAreas", 
        pr.development_plan as "developmentPlan", pr.career_aspirations as "careerAspirations",
        pr.status, pr.self_assessment_completed_date as "selfAssessmentCompletedDate",
        pr.manager_review_completed_date as "managerReviewCompletedDate",
        pr.review_discussion_date as "reviewDiscussionDate",
        pr.employee_acknowledgment_date as "employeeAcknowledgmentDate",
        pr.review_meeting_scheduled as "reviewMeetingScheduled",
        pr.review_meeting_date as "reviewMeetingDate", pr.review_meeting_notes as "reviewMeetingNotes",
        pr.employee_acknowledged as "employeeAcknowledged",
        pr.employee_acknowledgment_comments as "employeeAcknowledgmentComments",
        pr.calibration_session_id as "calibrationSessionId",
        pr.pre_calibration_rating as "preCalibrationRating",
        pr.post_calibration_rating as "postCalibrationRating",
        pr.calibration_notes as "calibrationNotes",
        pr.tenant_id as "tenantId", pr.created_at as "createdAt", pr.updated_at as "updatedAt",
        
        -- Employee information
        u.name as "employeeName", ep.employee_id as "employeeNumber",
        d.name as "departmentName", mu.name as "managerName",
        
        -- Reviewer information
        ru.name as "reviewerName",
        
        -- Cycle information
        prc.cycle_name as "cycleName", prc.cycle_type as "cycleType"
        
      FROM performance_reviews pr
      LEFT JOIN employee_profiles ep ON pr.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN users mu ON ep.manager_id = mu.id
      LEFT JOIN users ru ON pr.reviewer_id = ru.id
      LEFT JOIN performance_review_cycles prc ON pr.cycle_id = prc.id
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all reviews
      console.log('Super admin accessing all performance reviews')
    } else if (user.role === "admin" || user.role === "recruiter") {
      // Admin/Recruiter can see reviews in their tenant
      baseQuery += ` AND pr.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin/Recruiter accessing reviews from tenant: ${user.tenantId}`)
    } else {
      // Employees can only see their own reviews or reviews they conduct
      baseQuery += ` AND (ep.user_id = $${paramIndex} OR pr.reviewer_id = $${paramIndex})`
      queryParams.push(user.id, user.id)
      paramIndex += 2
      console.log(`Employee accessing own reviews: ${user.id}`)
    }

    // Apply filters
    if (employeeId && employeeId !== 'all') {
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(employeeId)
      paramIndex++
    }

    if (cycleId && cycleId !== 'all') {
      baseQuery += ` AND pr.cycle_id = $${paramIndex}`
      queryParams.push(cycleId)
      paramIndex++
    }

    if (reviewStatus !== 'all') {
      baseQuery += ` AND pr.status = $${paramIndex}`
      queryParams.push(reviewStatus)
      paramIndex++
    }

    if (reviewType !== 'all') {
      baseQuery += ` AND pr.review_type = $${paramIndex}`
      queryParams.push(reviewType)
      paramIndex++
    }

    // Add ordering and pagination
    baseQuery += ` ORDER BY pr.review_period_end DESC, pr.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    queryParams.push(limit, offset)

    console.log('Executing performance reviews query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const reviews: PerformanceReview[] = result.rows.map(row => ({
      id: row.id,
      employeeId: row.employeeId,
      reviewerId: row.reviewerId,
      cycleId: row.cycleId,
      reviewPeriodStart: row.reviewPeriodStart,
      reviewPeriodEnd: row.reviewPeriodEnd,
      reviewType: row.reviewType as any,
      overallRating: parseFloat(row.overallRating) || undefined,
      goalAchievementScore: parseFloat(row.goalAchievementScore) || undefined,
      competencyScore: parseFloat(row.competencyScore) || undefined,
      behavioralScore: parseFloat(row.behavioralScore) || undefined,
      selfAssessment: row.selfAssessment,
      managerAssessment: row.managerAssessment,
      peerFeedback: row.peerFeedback,
      upwardFeedback: row.upwardFeedback,
      strengths: row.strengths,
      developmentAreas: row.developmentAreas,
      developmentPlan: row.developmentPlan,
      careerAspirations: row.careerAspirations,
      status: row.status as any,
      selfAssessmentCompletedDate: row.selfAssessmentCompletedDate,
      managerReviewCompletedDate: row.managerReviewCompletedDate,
      reviewDiscussionDate: row.reviewDiscussionDate,
      employeeAcknowledgmentDate: row.employeeAcknowledgmentDate,
      reviewMeetingScheduled: row.reviewMeetingScheduled || false,
      reviewMeetingDate: row.reviewMeetingDate,
      reviewMeetingNotes: row.reviewMeetingNotes,
      employeeAcknowledged: row.employeeAcknowledged || false,
      employeeAcknowledgmentComments: row.employeeAcknowledgmentComments,
      calibrationSessionId: row.calibrationSessionId,
      preCalibrationRating: parseFloat(row.preCalibrationRating) || undefined,
      postCalibrationRating: parseFloat(row.postCalibrationRating) || undefined,
      calibrationNotes: row.calibrationNotes,
      tenantId: row.tenantId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      
      // Related data
      employee: {
        name: row.employeeName,
        employeeId: row.employeeNumber,
        departmentName: row.departmentName,
        managerName: row.managerName
      },
      reviewer: row.reviewerName ? { name: row.reviewerName } : undefined,
      cycle: row.cycleName ? {
        id: row.cycleId,
        cycleName: row.cycleName,
        cycleType: row.cycleType
      } as any : undefined
    }))

    // Get comprehensive stats if requested
    let stats: PerformanceStats | null = null
    if (includeStats && (user.role === 'admin' || user.role === 'super_admin')) {
      try {
        const statsQuery = `
          SELECT 
            COUNT(DISTINCT ep.id) as total_employees,
            COUNT(pr.id) FILTER (WHERE pr.status = 'completed') as reviews_completed,
            COUNT(pr.id) FILTER (WHERE pr.status IN ('not_started', 'self_assessment', 'manager_review', 'discussion_scheduled')) as reviews_pending,
            ROUND(AVG(pr.overall_rating) FILTER (WHERE pr.overall_rating IS NOT NULL), 2) as average_rating,
            COUNT(pr.id) FILTER (WHERE pr.overall_rating >= 4.0) as high_performers,
            COUNT(pr.id) FILTER (WHERE pr.overall_rating <= 2.0) as low_performers,
            COUNT(DISTINCT pr.calibration_session_id) FILTER (WHERE pr.calibration_session_id IS NOT NULL) as calibration_sessions
          FROM employee_profiles ep
          LEFT JOIN performance_reviews pr ON ep.id = pr.employee_id 
            AND pr.review_period_end >= DATE_TRUNC('year', CURRENT_DATE)
          WHERE ep.employment_status = 'active'
          ${user.role === 'admin' ? 'AND ep.tenant_id = $1' : ''}
        `
        
        const statsParams = user.role === 'admin' ? [user.tenantId] : []
        const statsResult = await executeQuery(statsQuery, statsParams)
        
        if (statsResult.rows.length > 0) {
          const row = statsResult.rows[0]

          // Calculate goal completion rate from the goals table
          let goalCompletionRate = 0
          try {
            const goalQuery = `
              SELECT
                COUNT(*) FILTER (WHERE status = 'completed') as completed,
                COUNT(*) as total
              FROM performance_goals
              WHERE created_at >= DATE_TRUNC('year', CURRENT_DATE)
              ${user.role === 'admin' ? 'AND tenant_id = $1' : ''}
            `
            const goalParams = user.role === 'admin' ? [user.tenantId] : []
            const goalResult = await executeQuery(goalQuery, goalParams)
            if (goalResult.rows.length > 0) {
              const g = goalResult.rows[0]
              const total = parseInt(g.total) || 0
              const completed = parseInt(g.completed) || 0
              goalCompletionRate = total > 0 ? Math.round((completed / total) * 100) : 0
            }
          } catch { /* goals table may not exist */ }

          stats = {
            totalEmployees: parseInt(row.total_employees) || 0,
            reviewsCompleted: parseInt(row.reviews_completed) || 0,
            reviewsPending: parseInt(row.reviews_pending) || 0,
            averageRating: parseFloat(row.average_rating) || 0,
            goalCompletionRate,
            highPerformers: parseInt(row.high_performers) || 0,
            lowPerformers: parseInt(row.low_performers) || 0,
            calibrationSessions: parseInt(row.calibration_sessions) || 0,
            ratingDistribution: [],
            departmentStats: [],
            goalStats: [],
            trendsData: []
          }
        }
      } catch (statsError) {
        console.warn('Error fetching performance stats:', statsError)
      }
    }

    console.log(`Successfully fetched ${reviews.length} performance reviews`)

    return NextResponse.json({
      reviews,
      stats,
      pagination: {
        limit,
        offset,
        total: reviews.length,
        hasMore: reviews.length === limit
      },
      filters: {
        employeeId,
        cycleId,
        reviewStatus,
        reviewType
      }
    })

  } catch (error) {
    console.error('=== Performance Reviews API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch performance reviews. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new performance review
async function createReviewHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Create Performance Review API Started ===')
    
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const reviewData = await request.json()
    console.log('Creating performance review for employee:', reviewData.employeeId)

    // Validate required fields
    if (!reviewData.employeeId || !reviewData.reviewPeriodStart || !reviewData.reviewPeriodEnd) {
      return NextResponse.json({ 
        error: "Employee ID, review period start and end dates are required" 
      }, { status: 400 })
    }

    // Get employee profile
    const employeeResult = await executeQuery(`
      SELECT ep.id, u.name, ep.manager_id
      FROM employee_profiles ep
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE ep.user_id = $1 AND ep.tenant_id = $2
    `, [reviewData.employeeId, user.tenantId])

    if (employeeResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Employee not found" 
      }, { status: 404 })
    }

    const employee = employeeResult.rows[0]
    const reviewId = `review_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Insert performance review
    const insertResult = await executeQuery(`
      INSERT INTO performance_reviews (
        id, employee_id, reviewer_id, review_period_start, review_period_end,
        review_type, status, tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
      reviewId,
      employee.id,
      employee.manager_id || user.id, // Default to current user if no manager
      reviewData.reviewPeriodStart,
      reviewData.reviewPeriodEnd,
      reviewData.reviewType || 'annual',
      'not_started',
      user.tenantId,
      new Date().toISOString(),
      new Date().toISOString()
    ])

    console.log(`Successfully created performance review: ${reviewId}`)
    
    return NextResponse.json({
      success: true,
      message: "Performance review created successfully",
      review: insertResult.rows[0]
    }, { status: 201 })

  } catch (error) {
    console.error('Create performance review error:', error)
    return NextResponse.json({ 
      error: "Failed to create performance review",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Export handler with audit logging
export const POST = withUserActionLogging(
  createReviewHandler,
  "performance_review_create",
  (request) => ({
    resourceType: "performance_review",
    action: "review_creation"
  })
)