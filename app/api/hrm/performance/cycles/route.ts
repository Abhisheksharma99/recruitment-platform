// app/api/hrm/performance/cycles/route.ts - Performance Review Cycles API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging } from "@/lib/audit-middleware"
import type { PerformanceReviewCycle, CreateReviewCycleData } from "@/types/performance"

// GET - Fetch performance review cycles
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Performance Review Cycles API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching review cycles for user: ${user.email} with role: ${user.role}`)

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const cycleType = searchParams.get('type') || 'all'
    const includeStats = searchParams.get('includeStats') === 'true'

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        prc.id, prc.cycle_name as "cycleName", prc.cycle_type as "cycleType",
        prc.start_date as "startDate", prc.end_date as "endDate",
        prc.review_deadline as "reviewDeadline", prc.calibration_deadline as "calibrationDeadline",
        prc.review_template_id as "reviewTemplateId",
        prc.self_assessment_enabled as "selfAssessmentEnabled",
        prc.peer_review_enabled as "peerReviewEnabled",
        prc.upward_review_enabled as "upwardReviewEnabled",
        prc.goal_setting_enabled as "goalSettingEnabled",
        prc.development_planning_enabled as "developmentPlanningEnabled",
        prc.status, prc.participation_mandatory as "participationMandatory",
        prc.reminder_frequency as "reminderFrequency",
        prc.auto_reminder_enabled as "autoReminderEnabled",
        prc.tenant_id as "tenantId", prc.created_by as "createdBy",
        prc.created_at as "createdAt", prc.updated_at as "updatedAt",
        
        -- Creator information
        u.name as "creatorName"
        
      FROM performance_review_cycles prc
      LEFT JOIN users u ON prc.created_by = u.id
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all cycles
      console.log('Super admin accessing all review cycles')
    } else if (user.role === "admin" || user.role === "recruiter") {
      // Admin/Recruiter can see cycles in their tenant
      baseQuery += ` AND prc.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin/Recruiter accessing cycles from tenant: ${user.tenantId}`)
    } else {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    // Apply filters
    if (status !== 'all') {
      baseQuery += ` AND prc.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    if (cycleType !== 'all') {
      baseQuery += ` AND prc.cycle_type = $${paramIndex}`
      queryParams.push(cycleType)
      paramIndex++
    }

    // Add ordering
    baseQuery += ` ORDER BY prc.start_date DESC, prc.created_at DESC`

    console.log('Executing review cycles query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const cycles: PerformanceReviewCycle[] = result.rows.map(row => ({
      id: row.id,
      cycleName: row.cycleName,
      cycleType: row.cycleType as any,
      startDate: row.startDate,
      endDate: row.endDate,
      reviewDeadline: row.reviewDeadline,
      calibrationDeadline: row.calibrationDeadline,
      reviewTemplateId: row.reviewTemplateId,
      selfAssessmentEnabled: row.selfAssessmentEnabled || false,
      peerReviewEnabled: row.peerReviewEnabled || false,
      upwardReviewEnabled: row.upwardReviewEnabled || false,
      goalSettingEnabled: row.goalSettingEnabled || false,
      developmentPlanningEnabled: row.developmentPlanningEnabled || false,
      status: row.status as any,
      participationMandatory: row.participationMandatory || false,
      reminderFrequency: row.reminderFrequency || 7,
      autoReminderEnabled: row.autoReminderEnabled || false,
      tenantId: row.tenantId,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    }))

    // Get cycle statistics if requested
    if (includeStats) {
      for (const cycle of cycles) {
        try {
          const cycleStatsResult = await executeQuery(`
            SELECT 
              COUNT(DISTINCT ep.id) as total_employees,
              COUNT(pr.id) FILTER (WHERE pr.status = 'completed') as completed_reviews,
              COUNT(pr.id) FILTER (WHERE pr.status IN ('not_started', 'self_assessment', 'manager_review', 'discussion_scheduled')) as pending_reviews,
              ROUND(AVG(pr.overall_rating) FILTER (WHERE pr.overall_rating IS NOT NULL), 2) as average_rating
            FROM employee_profiles ep
            LEFT JOIN performance_reviews pr ON ep.id = pr.employee_id AND pr.cycle_id = $1
            WHERE ep.employment_status = 'active' AND ep.tenant_id = $2
          `, [cycle.id, user.tenantId])

          if (cycleStatsResult.rows.length > 0) {
            const stats = cycleStatsResult.rows[0]
            cycle.totalEmployees = parseInt(stats.total_employees) || 0
            cycle.completedReviews = parseInt(stats.completed_reviews) || 0
            cycle.pendingReviews = parseInt(stats.pending_reviews) || 0
            cycle.averageRating = parseFloat(stats.average_rating) || 0
          }
        } catch (statsError) {
          console.warn(`Error fetching stats for cycle ${cycle.id}:`, statsError)
        }
      }
    }

    console.log(`Successfully fetched ${cycles.length} review cycles`)

    return NextResponse.json({
      cycles,
      count: cycles.length,
      filters: {
        status,
        cycleType
      }
    })

  } catch (error) {
    console.error('=== Performance Review Cycles API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch review cycles. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new performance review cycle
async function createCycleHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Create Review Cycle API Started ===')
    
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const cycleData: CreateReviewCycleData = await request.json()
    console.log('Creating review cycle:', cycleData.cycleName)

    // Validate required fields
    if (!cycleData.cycleName || !cycleData.cycleType || !cycleData.startDate || !cycleData.endDate) {
      return NextResponse.json({ 
        error: "Cycle name, type, start date, and end date are required" 
      }, { status: 400 })
    }

    // Validate date range
    const startDate = new Date(cycleData.startDate)
    const endDate = new Date(cycleData.endDate)
    
    if (endDate <= startDate) {
      return NextResponse.json({ 
        error: "End date must be after start date" 
      }, { status: 400 })
    }

    // Generate cycle ID
    const cycleId = `cycle_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Insert review cycle
    const insertResult = await executeQuery(`
      INSERT INTO performance_review_cycles (
        id, cycle_name, cycle_type, start_date, end_date, review_deadline,
        self_assessment_enabled, peer_review_enabled, goal_setting_enabled,
        participation_mandatory, status, tenant_id, created_by, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `, [
      cycleId,
      cycleData.cycleName,
      cycleData.cycleType,
      cycleData.startDate,
      cycleData.endDate,
      cycleData.reviewDeadline || null,
      cycleData.selfAssessmentEnabled ?? true,
      cycleData.peerReviewEnabled ?? false,
      cycleData.goalSettingEnabled ?? true,
      cycleData.participationMandatory ?? true,
      'planning', // Initial status
      user.tenantId,
      user.id,
      new Date().toISOString(),
      new Date().toISOString()
    ])

    const newCycle = insertResult.rows[0]

    console.log(`Successfully created review cycle: ${cycleId}`)
    
    return NextResponse.json({
      success: true,
      message: "Performance review cycle created successfully",
      cycle: {
        id: newCycle.id,
        cycleName: newCycle.cycle_name,
        cycleType: newCycle.cycle_type,
        status: newCycle.status,
        createdAt: newCycle.created_at
      }
    }, { status: 201 })

  } catch (error) {
    console.error('Create review cycle error:', error)
    return NextResponse.json({ 
      error: "Failed to create review cycle",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Export handler with audit logging
export const POST = withUserActionLogging(
  createCycleHandler,
  "performance_cycle_create",
  (request) => ({
    resourceType: "performance_review_cycle",
    action: "cycle_creation"
  })
)