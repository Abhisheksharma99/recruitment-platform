import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({
        error: "Unauthorized",
        code: "UNAUTHORIZED"
      }, { status: 401 })
    }

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')
    const priority = searchParams.get('priority')
    const completed = searchParams.get('completed')

    // Build query with filters
    let query = `
      SELECT 
        nba.id,
        nba.user_id as "userId",
        nba.type,
        nba.priority,
        nba.title,
        nba.description,
        nba.suggested_action as "suggestedAction",
        nba.reasoning,
        nba.candidate_id as "candidateId",
        nba.employee_id as "employeeId",
        nba.completed,
        nba.completed_at as "completedAt",
        nba.created_at as "createdAt",
        -- Get candidate name if exists
        c.name as "candidateName",
        -- Get employee name if exists  
        e.name as "employeeName"
      FROM ai_next_best_actions nba
      LEFT JOIN candidates c ON nba.candidate_id = c.id
      LEFT JOIN users e ON nba.employee_id = e.id
      WHERE nba.user_id = $1
    `
    
    const params: any[] = [user.id]
    let paramIndex = 2

    // Add filters
    if (type) {
      query += ` AND nba.type = $${paramIndex}`
      params.push(type)
      paramIndex++
    }

    if (priority) {
      query += ` AND nba.priority = $${paramIndex}`
      params.push(priority)
      paramIndex++
    }

    if (completed !== null) {
      query += ` AND nba.completed = $${paramIndex}`
      params.push(completed === 'true')
      paramIndex++
    }

    // Add tenant filtering for multi-tenant support
    if (user.tenantId) {
      query += ` AND (nba.tenant_id = $${paramIndex} OR nba.tenant_id IS NULL)`
      params.push(user.tenantId)
    }

    query += ` ORDER BY 
      CASE nba.priority 
        WHEN 'high' THEN 1
        WHEN 'medium' THEN 2
        WHEN 'low' THEN 3
        ELSE 4
      END,
      nba.created_at DESC
    `

    const result = await executeQuery(query, params)
    return NextResponse.json(result.rows)
  } catch (error) {
    console.error("Next best actions fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch next best actions" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'next-best-actions',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {

    const body = await request.json()
    const {
      type,
      priority,
      title,
      description,
      suggestedAction,
      reasoning,
      candidateId,
      employeeId,
      jobId
    } = body

    // Validate required fields
    if (!type || !priority || !title || !description || !suggestedAction || !reasoning) {
      return NextResponse.json({
        error: "Missing required fields",
        code: "INVALID_REQUEST",
        details: "All fields (type, priority, title, description, suggestedAction, reasoning) are required"
      }, { status: 400 })
    }

    // Validate enum values
    const validTypes = ['candidate_follow_up', 'skill_development', 'retention_risk', 'interview_scheduling', 'performance_review']
    const validPriorities = ['high', 'medium', 'low']

    if (!validTypes.includes(type)) {
      return NextResponse.json({
        error: "Invalid action type",
        code: "INVALID_TYPE",
        details: `Type must be one of: ${validTypes.join(', ')}`
      }, { status: 400 })
    }

    if (!validPriorities.includes(priority)) {
      return NextResponse.json({
        error: "Invalid priority",
        code: "INVALID_PRIORITY",
        details: `Priority must be one of: ${validPriorities.join(', ')}`
      }, { status: 400 })
    }

    const query = `
      INSERT INTO ai_next_best_actions (
        user_id, tenant_id, type, priority, title, description, 
        suggested_action, reasoning, candidate_id, employee_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING 
        id,
        user_id as "userId",
        type,
        priority,
        title,
        description,
        suggested_action as "suggestedAction",
        reasoning,
        candidate_id as "candidateId",
        employee_id as "employeeId",
        completed,
        created_at as "createdAt"
    `

    const params = [
      user.id,
      user.tenantId || null,
      type,
      priority,
      title,
      description,
      suggestedAction,
      reasoning,
      candidateId || null,
      employeeId || null
    ]

    const result = await executeQuery(query, params)
    
    // Consume tokens after successful creation
    await consumeTokens(500, {
      operationType: 'next-best-actions',
      description: `Created next best action: ${title}`,
      metadata: { actionType: type, priority }
    })

    return NextResponse.json({
      success: true,
      action: result.rows[0],
      tokenUsage
    })

  } catch (error) {
    console.error("Next best actions create error:", error)
    return NextResponse.json({
      error: "Failed to create next best action",
      code: "CREATION_ERROR",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}
