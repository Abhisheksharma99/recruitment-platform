import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

interface AutomationLog {
  id: string
  tenantId: string
  ruleId: string
  ruleName: string
  leadId: string
  leadName: string
  triggerType: string
  actionsTaken: string[]
  status: 'success' | 'failed' | 'partial' | 'pending'
  errorMessage?: string
  executedAt: string
  processingTime: number
}

// GET - Fetch automation execution logs
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const ruleId = searchParams.get('ruleId') || 'all'
    const status = searchParams.get('status') || 'all'
    const limit = parseInt(searchParams.get('limit') || '100')
    const offset = parseInt(searchParams.get('offset') || '0')

    let whereClause = 'WHERE ae.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (ruleId !== 'all') {
      whereClause += ` AND ae.rule_id = $${paramIndex}`
      queryParams.push(ruleId)
      paramIndex++
    }

    if (status !== 'all') {
      whereClause += ` AND ae.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    const logsQuery = `
      SELECT
        ae.id,
        ae.tenant_id,
        ae.rule_id,
        ae.lead_id,
        ae.trigger_type,
        ae.actions_taken,
        ae.status,
        ae.error_message,
        ae.executed_at,
        ae.processing_time_ms,
        ar.name as rule_name,
        l.company_name as lead_name
      FROM automation_executions ae
      LEFT JOIN automation_rules ar ON ae.rule_id = ar.id
      LEFT JOIN leads l ON ae.lead_id = l.id
      ${whereClause}
      ORDER BY ae.executed_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `

    queryParams.push(limit, offset)

    const result = await executeQuery(logsQuery, queryParams)

    // Transform the data to match expected format
    const logs = result.rows.map(row => ({
      id: row.id,
      tenantId: row.tenant_id,
      ruleId: row.rule_id,
      ruleName: row.rule_name || 'Unknown Rule',
      leadId: row.lead_id || '',
      leadName: row.lead_name || 'Unknown Lead',
      triggerType: row.trigger_type,
      actionsTaken: Array.isArray(row.actions_taken) ? row.actions_taken : [],
      status: row.status,
      errorMessage: row.error_message,
      executedAt: row.executed_at,
      processingTime: row.processing_time_ms || 0
    }))

    // Get summary statistics
    const statsQuery = `
      SELECT
        COUNT(*) as total_executions,
        COUNT(*) FILTER (WHERE status = 'success') as successful_executions,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_executions,
        COUNT(*) FILTER (WHERE executed_at >= CURRENT_DATE) as executions_today,
        AVG(processing_time_ms) as avg_processing_time
      FROM automation_executions
      WHERE tenant_id = $1
    `

    const statsResult = await executeQuery(statsQuery, [user.tenantId])
    const stats = statsResult.rows[0]

    return NextResponse.json({
      success: true,
      logs,
      stats: {
        total: parseInt(stats.total_executions) || 0,
        successful: parseInt(stats.successful_executions) || 0,
        failed: parseInt(stats.failed_executions) || 0,
        today: parseInt(stats.executions_today) || 0,
        avgProcessingTime: parseFloat(stats.avg_processing_time) || 0
      },
      pagination: {
        limit,
        offset,
        total: logs.length,
        hasMore: logs.length === limit
      }
    })

  } catch (error) {
    console.error('Error fetching automation logs:', error)
    return NextResponse.json({
      error: "Failed to fetch automation logs"
    }, { status: 500 })
  }
}

// POST - Create automation execution log (for manual tracking)
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const logData = await request.json()

    // Validation
    if (!logData.ruleId || !logData.triggerType) {
      return NextResponse.json({
        error: "Rule ID and trigger type are required"
      }, { status: 400 })
    }

    const logId = `exec_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Create execution log
    const insertResult = await executeQuery(`
      INSERT INTO automation_executions (
        id, tenant_id, rule_id, lead_id, trigger_type, actions_taken,
        status, error_message, executed_at, processing_time_ms
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
      logId,
      user.tenantId,
      logData.ruleId,
      logData.leadId || null,
      logData.triggerType,
      JSON.stringify(logData.actionsTaken || []),
      logData.status || 'pending',
      logData.errorMessage || null,
      currentTimestamp,
      logData.processingTime || 0
    ])

    const newLog = insertResult.rows[0]

    return NextResponse.json({
      success: true,
      log: newLog
    })

  } catch (error) {
    console.error('Error creating automation log:', error)
    return NextResponse.json({
      error: "Failed to create automation log"
    }, { status: 500 })
  }
}
