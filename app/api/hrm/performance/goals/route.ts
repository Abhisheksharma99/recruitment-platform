// app/api/hrm/performance/goals/route.ts - Performance Goals API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging } from "@/lib/audit-middleware"
import type { PerformanceGoal, CreateGoalData, PerformanceFilters } from "@/types/performance"

// GET - Fetch performance goals with filtering
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Performance Goals API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching performance goals for user: ${user.email} with role: ${user.role}`)

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('employeeId')
    const goalStatus = searchParams.get('status') || 'all'
    const goalType = searchParams.get('type') || 'all'
    const includeStats = searchParams.get('includeStats') === 'true'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        pg.id, pg.employee_id as "employeeId", pg.parent_goal_id as "parentGoalId",
        pg.title, pg.description, pg.goal_category as "goalCategory", pg.goal_type as "goalType",
        pg.specific_description as "specificDescription", pg.measurable_criteria as "measurableCriteria",
        pg.achievable_notes as "achievableNotes", pg.relevant_justification as "relevantJustification",
        pg.time_bound_deadline as "timeBoundDeadline",
        pg.target_value as "targetValue", pg.current_value as "currentValue", 
        pg.unit_of_measure as "unitOfMeasure", pg.progress_percentage as "progressPercentage",
        pg.status, pg.priority, pg.completion_status as "completionStatus",
        pg.start_date as "startDate", pg.end_date as "endDate", 
        pg.last_updated_date as "lastUpdatedDate", pg.completed_date as "completedDate",
        pg.created_by as "createdBy", pg.approved_by as "approvedBy", 
        pg.approval_date as "approvalDate", pg.approval_status as "approvalStatus",
        pg.weight_percentage as "weightPercentage", pg.final_score as "finalScore",
        pg.manager_assessment as "managerAssessment", pg.self_assessment as "selfAssessment",
        pg.employee_comments as "employeeComments", pg.manager_comments as "managerComments",
        pg.final_comments as "finalComments", pg.tenant_id as "tenantId",
        pg.created_at as "createdAt", pg.updated_at as "updatedAt",
        
        -- Employee information
        u.name as "employeeName", ep.employee_id as "employeeNumber",
        d.name as "departmentName",
        
        -- Creator and approver information
        cu.name as "creatorName", au.name as "approverName"
        
      FROM performance_goals pg
      LEFT JOIN employee_profiles ep ON pg.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN users cu ON pg.created_by = cu.id
      LEFT JOIN users au ON pg.approved_by = au.id
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all goals
      console.log('Super admin accessing all performance goals')
    } else if (user.role === "admin" || user.role === "recruiter") {
      // Admin/Recruiter can see goals in their tenant
      baseQuery += ` AND pg.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin/Recruiter accessing goals from tenant: ${user.tenantId}`)
    } else {
      // Employees can only see their own goals
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
      console.log(`Employee accessing own goals: ${user.id}`)
    }

    // Apply filters
    if (employeeId && employeeId !== 'all') {
      if (user.role === 'candidate' && employeeId !== user.id) {
        return NextResponse.json({ error: "Access denied" }, { status: 403 })
      }
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(employeeId)
      paramIndex++
    }

    if (goalStatus !== 'all') {
      baseQuery += ` AND pg.status = $${paramIndex}`
      queryParams.push(goalStatus)
      paramIndex++
    }

    if (goalType !== 'all') {
      baseQuery += ` AND pg.goal_type = $${paramIndex}`
      queryParams.push(goalType)
      paramIndex++
    }

    // Add ordering and pagination
    baseQuery += ` ORDER BY pg.end_date ASC, pg.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    queryParams.push(limit, offset)

    console.log('Executing performance goals query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const goals: PerformanceGoal[] = result.rows.map(row => ({
      id: row.id,
      employeeId: row.employeeId,
      parentGoalId: row.parentGoalId,
      title: row.title,
      description: row.description,
      goalCategory: row.goalCategory,
      goalType: row.goalType as any,
      specificDescription: row.specificDescription,
      measurableCriteria: row.measurableCriteria,
      achievableNotes: row.achievableNotes,
      relevantJustification: row.relevantJustification,
      timeBoundDeadline: row.timeBoundDeadline,
      targetValue: parseFloat(row.targetValue) || undefined,
      currentValue: parseFloat(row.currentValue) || 0,
      unitOfMeasure: row.unitOfMeasure,
      progressPercentage: parseFloat(row.progressPercentage) || 0,
      status: row.status as any,
      priority: row.priority as any,
      completionStatus: row.completionStatus as any,
      startDate: row.startDate,
      endDate: row.endDate,
      lastUpdatedDate: row.lastUpdatedDate,
      completedDate: row.completedDate,
      createdBy: row.createdBy,
      approvedBy: row.approvedBy,
      approvalDate: row.approvalDate,
      approvalStatus: row.approvalStatus as any,
      weightPercentage: parseFloat(row.weightPercentage) || 25,
      finalScore: parseFloat(row.finalScore) || undefined,
      managerAssessment: parseFloat(row.managerAssessment) || undefined,
      selfAssessment: parseFloat(row.selfAssessment) || undefined,
      employeeComments: row.employeeComments,
      managerComments: row.managerComments,
      finalComments: row.finalComments,
      tenantId: row.tenantId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      
      // Related data
      employee: {
        name: row.employeeName,
        employeeId: row.employeeNumber,
        departmentName: row.departmentName
      },
      creator: row.creatorName ? { name: row.creatorName } : undefined,
      approver: row.approverName ? { name: row.approverName } : undefined
    }))

    // Get basic stats if requested
    let stats = null
    if (includeStats && (user.role === 'admin' || user.role === 'super_admin')) {
      try {
        const statsQuery = `
          SELECT 
            COUNT(*) as total_goals,
            COUNT(*) FILTER (WHERE status = 'active') as active_goals,
            COUNT(*) FILTER (WHERE status = 'completed') as completed_goals,
            COUNT(*) FILTER (WHERE completion_status = 'completed') as goals_achieved,
            ROUND(AVG(progress_percentage), 1) as avg_progress,
            COUNT(*) FILTER (WHERE end_date < CURRENT_DATE AND status = 'active') as overdue_goals
          FROM performance_goals pg
          LEFT JOIN employee_profiles ep ON pg.employee_id = ep.id
          WHERE ${user.role === 'admin' ? 'pg.tenant_id = $1' : '1=1'}
        `
        
        const statsParams = user.role === 'admin' ? [user.tenantId] : []
        const statsResult = await executeQuery(statsQuery, statsParams)
        
        if (statsResult.rows.length > 0) {
          const row = statsResult.rows[0]
          stats = {
            totalGoals: parseInt(row.total_goals) || 0,
            activeGoals: parseInt(row.active_goals) || 0,
            completedGoals: parseInt(row.completed_goals) || 0,
            goalsAchieved: parseInt(row.goals_achieved) || 0,
            averageProgress: parseFloat(row.avg_progress) || 0,
            overdueGoals: parseInt(row.overdue_goals) || 0
          }
        }
      } catch (statsError) {
        console.warn('Error fetching goal stats:', statsError)
      }
    }

    console.log(`Successfully fetched ${goals.length} performance goals`)

    return NextResponse.json({
      goals,
      stats,
      pagination: {
        limit,
        offset,
        total: goals.length,
        hasMore: goals.length === limit
      },
      filters: {
        employeeId,
        goalStatus,
        goalType
      }
    })

  } catch (error) {
    console.error('=== Performance Goals API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch performance goals. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new performance goal
async function createGoalHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Create Goal API Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const goalData: CreateGoalData = await request.json()
    console.log('Creating performance goal:', goalData.title)

    // Validate required fields
    if (!goalData.title || !goalData.goalType) {
      return NextResponse.json({ 
        error: "Title and goal type are required" 
      }, { status: 400 })
    }

    // Determine employee ID - employees can only create goals for themselves
    let employeeId: string
    if (user.role === 'candidate') {
      // Get employee profile for current user
      const empResult = await executeQuery(`
        SELECT id FROM employee_profiles WHERE user_id = $1
      `, [user.id])
      
      if (empResult.rows.length === 0) {
        return NextResponse.json({ 
          error: "Employee profile not found" 
        }, { status: 404 })
      }
      employeeId = empResult.rows[0].id
    } else {
      // Admin/Manager can create goals for others (will be implemented with employee selection)
      const empResult = await executeQuery(`
        SELECT id FROM employee_profiles WHERE user_id = $1
      `, [user.id])
      
      if (empResult.rows.length === 0) {
        return NextResponse.json({ 
          error: "Employee profile not found" 
        }, { status: 404 })
      }
      employeeId = empResult.rows[0].id
    }

    // Generate goal ID
    const goalId = `goal_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Insert performance goal
    const insertResult = await executeQuery(`
      INSERT INTO performance_goals (
        id, employee_id, title, description, goal_category, goal_type,
        specific_description, measurable_criteria, achievable_notes, 
        relevant_justification, time_bound_deadline,
        target_value, unit_of_measure, priority, weight_percentage,
        start_date, end_date, status, approval_status, created_by,
        tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
      RETURNING *
    `, [
      goalId,
      employeeId,
      goalData.title,
      goalData.description || null,
      goalData.goalCategory || 'individual',
      goalData.goalType,
      goalData.specificDescription || null,
      goalData.measurableCriteria || null,
      goalData.achievableNotes || null,
      goalData.relevantJustification || null,
      goalData.timeBoundDeadline || null,
      goalData.targetValue || null,
      goalData.unitOfMeasure || null,
      goalData.priority || 'medium',
      goalData.weightPercentage || 25.00,
      goalData.startDate || null,
      goalData.endDate || null,
      'draft', // Initial status
      'pending', // Initial approval status
      user.id,
      user.tenantId,
      new Date().toISOString(),
      new Date().toISOString()
    ])

    const newGoal = insertResult.rows[0]

    console.log(`Successfully created goal: ${goalId}`)
    
    return NextResponse.json({
      success: true,
      message: "Performance goal created successfully",
      goal: {
        id: newGoal.id,
        title: newGoal.title,
        goalType: newGoal.goal_type,
        status: newGoal.status,
        createdAt: newGoal.created_at
      }
    }, { status: 201 })

  } catch (error) {
    console.error('=== Create Goal API Error ===')
    const dbError = error as any
    
    return NextResponse.json({ 
      error: "Failed to create performance goal. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// Export handler with audit logging
export const POST = withUserActionLogging(
  createGoalHandler,
  "performance_goal_create",
  (request) => (({
    resourceType: "performance_goal",
    action: "goal_creation"
  }))
)