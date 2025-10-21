import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface AutomationRule {
  id: string
  tenantId: string
  name: string
  description: string
  triggerConditions: {
    type: 'lead_created' | 'status_changed' | 'score_threshold' | 'time_based' | 'activity_trigger'
    conditions: any
  }
  actions: {
    type: 'send_email' | 'assign_user' | 'update_status' | 'create_task' | 'send_slack' | 'score_lead'
    parameters: any
  }[]
  filters: {
    industries?: string[]
    companySizes?: string[]
    qualityScoreMin?: number
    priorities?: string[]
  }
  status: 'active' | 'inactive' | 'draft'
  priority: number
  totalExecutions: number
  successfulExecutions: number
  lastExecutedAt?: string
  createdAt: string
  updatedAt: string
  createdBy: string
}

// GET - Fetch automation rules
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    let whereClause = 'WHERE ar.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (status !== 'all') {
      whereClause += ` AND ar.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    const rulesQuery = `
      SELECT
        ar.*,
        u.name as created_by_name,
        COALESCE(ae.total_executions, 0) as total_executions,
        COALESCE(ae.successful_executions, 0) as successful_executions,
        ae.last_executed_at
      FROM automation_rules ar
      LEFT JOIN users u ON ar.created_by = u.id
      LEFT JOIN (
        SELECT
          rule_id,
          COUNT(*) as total_executions,
          COUNT(*) FILTER (WHERE status = 'success') as successful_executions,
          MAX(executed_at) as last_executed_at
        FROM automation_executions
        GROUP BY rule_id
      ) ae ON ar.id = ae.rule_id
      ${whereClause}
      ORDER BY ar.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `

    queryParams.push(limit, offset)

    const result = await executeQuery(rulesQuery, queryParams)
    const rules = result.rows

    return NextResponse.json({
      success: true,
      rules,
      pagination: {
        limit,
        offset,
        total: rules.length,
        hasMore: rules.length === limit
      }
    })

  } catch (error) {
    console.error('Error fetching automation rules:', error)
    return NextResponse.json({
      error: "Failed to fetch automation rules"
    }, { status: 500 })
  }
}

// POST - Create new automation rule
export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'automation_rule_creation',
    estimatedTokens: 50,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    const ruleData = await request.json()

    // Validation
    if (!ruleData.name || !ruleData.description || !ruleData.triggerConditions) {
      return NextResponse.json({
        error: "Name, description, and trigger conditions are required"
      }, { status: 400 })
    }

    const ruleId = `rule_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Create automation rule
    const insertResult = await executeQuery(`
      INSERT INTO automation_rules (
        id, tenant_id, name, description, trigger_conditions, actions,
        filters, status, priority, created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      ruleId,
      user.tenantId,
      ruleData.name,
      ruleData.description,
      JSON.stringify(ruleData.triggerConditions),
      JSON.stringify(ruleData.actions || []),
      JSON.stringify(ruleData.filters || {}),
      ruleData.status || 'draft',
      ruleData.priority || 100,
      currentTimestamp,
      currentTimestamp,
      user.id
    ])

    const newRule = insertResult.rows[0]

    // Consume minimal tokens
    await consumeTokens(25, {
      operation: 'automation_rule_creation',
      ruleName: ruleData.name
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'automation_rule_creation',
      requestData: {
        ruleName: ruleData.name,
        triggerType: ruleData.triggerConditions.type
      },
      responseData: { ruleId: newRule.id },
      tokensUsed: 25,
      success: true,
      processingTimeMs: 100
    })

    return NextResponse.json({
      success: true,
      rule: newRule
    })

  } catch (error) {
    console.error('Error creating automation rule:', error)
    return NextResponse.json({
      error: "Failed to create automation rule"
    }, { status: 500 })
  }
}

// PUT - Update automation rule
export async function PUT(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'automation_rule_update',
    estimatedTokens: 25,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    const updateData = await request.json()
    const { ruleId, ...updates } = updateData

    if (!ruleId) {
      return NextResponse.json({
        error: "Rule ID is required"
      }, { status: 400 })
    }

    // Build update query dynamically
    const updateFields = []
    const updateValues = []
    let paramIndex = 1

    const allowedFields = ['name', 'description', 'status', 'priority', 'trigger_conditions', 'actions', 'filters']

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        updateFields.push(`${key} = $${paramIndex}`)
        updateValues.push(typeof value === 'object' ? JSON.stringify(value) : value)
        paramIndex++
      }
    }

    if (updateFields.length === 0) {
      return NextResponse.json({
        error: "No valid fields to update"
      }, { status: 400 })
    }

    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    paramIndex++

    updateValues.push(ruleId, user.tenantId)

    const updateQuery = `
      UPDATE automation_rules
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex - 1} AND tenant_id = $${paramIndex}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Rule not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      rule: result.rows[0]
    })

  } catch (error) {
    console.error('Error updating automation rule:', error)
    return NextResponse.json({
      error: "Failed to update automation rule"
    }, { status: 500 })
  }
}

// DELETE - Delete automation rule
export async function DELETE(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'automation_rule_deletion',
    estimatedTokens: 10,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    const { searchParams } = new URL(request.url)
    const ruleId = searchParams.get('ruleId')

    if (!ruleId) {
      return NextResponse.json({
        error: "Rule ID is required"
      }, { status: 400 })
    }

    // Delete the rule
    const result = await executeQuery(`
      DELETE FROM automation_rules
      WHERE id = $1 AND tenant_id = $2
      RETURNING id
    `, [ruleId, user.tenantId])

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Rule not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      message: "Rule deleted successfully"
    })

  } catch (error) {
    console.error('Error deleting automation rule:', error)
    return NextResponse.json({
      error: "Failed to delete automation rule"
    }, { status: 500 })
  }
}