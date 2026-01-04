import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    // Allow super_admin without tenantId, but require tenantId for regular admins
    if (!user || (!user.tenantId && user.role !== 'super_admin')) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const timeRange = searchParams.get('timeRange') || '7d'
    const limit = parseInt(searchParams.get('limit') || '100')
    const offset = parseInt(searchParams.get('offset') || '0')
    const userId = searchParams.get('userId') // For user drill-down
    const showDetails = searchParams.get('details') === 'true' // For detailed logs

    // Determine date filter based on time range
    let dateFilter = ''
    switch (timeRange) {
      case '1d':
        dateFilter = "AND a.request_timestamp >= NOW() - INTERVAL '1 day'"
        break
      case '7d':
        dateFilter = "AND a.request_timestamp >= NOW() - INTERVAL '7 days'"
        break
      case '30d':
        dateFilter = "AND a.request_timestamp >= NOW() - INTERVAL '30 days'"
        break
      case '90d':
        dateFilter = "AND a.request_timestamp >= NOW() - INTERVAL '90 days'"
        break
      default:
        dateFilter = "AND a.request_timestamp >= NOW() - INTERVAL '7 days'"
    }

    // Build filters and parameters dynamically
    let params: any[] = []
    let paramIndex = 1

    // For super admin, show all tenants. For admin, show only their tenant
    const tenantFilter = user.role === 'super_admin' ? '' : `AND a.tenant_id = $${paramIndex}`
    if (user.role !== 'super_admin') {
      params.push(user.tenantId)
      paramIndex++
    }

    // Add user filter if specified
    const userFilter = userId ? `AND a.user_id = $${paramIndex}` : ''
    if (userId) {
      console.log(`🔍 Filtering for user ID: ${userId}`)
      params.push(userId)
      paramIndex++
    }

    // Get AI usage statistics
    const usageStatsQuery = `
      SELECT
        a.operation_type,
        COUNT(*) as request_count,
        SUM(a.tokens_used) as total_tokens,
        AVG(a.tokens_used) as avg_tokens_per_request,
        SUM(CASE WHEN a.success = true THEN 1 ELSE 0 END) as successful_requests,
        DATE_TRUNC('day', a.request_timestamp) as usage_date
      FROM ai_usage_logs a
      WHERE 1=1 ${dateFilter} ${tenantFilter} ${userFilter}
      GROUP BY a.operation_type, DATE_TRUNC('day', a.request_timestamp)
      ORDER BY usage_date DESC, total_tokens DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `

    // Get top users by AI usage
    const topUsersQuery = `
      SELECT
        u.id,
        u.email,
        u.name,
        COUNT(a.id) as request_count,
        SUM(a.tokens_used) as total_tokens,
        AVG(a.tokens_used) as avg_tokens_per_request
      FROM ai_usage_logs a
      JOIN users u ON a.user_id = u.id
      WHERE 1=1 ${dateFilter} ${tenantFilter}
      GROUP BY u.id, u.email, u.name
      ORDER BY total_tokens DESC
      LIMIT 10
    `

    // Get detailed request logs if requested
    const detailedLogsQuery = showDetails || userId ? `
      SELECT
        a.id,
        a.operation_type,
        a.tokens_used,
        a.success,
        a.request_timestamp,
        a.processing_time_ms,
        a.error_message,
        u.email as user_email,
        u.name as user_name,
        u.id as user_id,
        t.company_name as tenant_name
      FROM ai_usage_logs a
      JOIN users u ON a.user_id = u.id
      JOIN tenants t ON a.tenant_id = t.id
      WHERE 1=1 ${dateFilter} ${tenantFilter} ${userFilter}
      ORDER BY a.request_timestamp DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    ` : null

    // Get tenant overview (for super admin) or current tenant stats
    const tenantOverviewQuery = user.role === 'super_admin' ? `
      SELECT
        t.company_name as tenant_name,
        t.id as tenant_id,
        t.plan,
        t.ai_tokens,
        COUNT(a.id) as total_requests,
        SUM(a.tokens_used) as tokens_consumed,
        AVG(a.tokens_used) as avg_tokens_per_request
      FROM tenants t
      LEFT JOIN ai_usage_logs a ON t.id = a.tenant_id AND a.request_timestamp >= NOW() - INTERVAL '${timeRange === '1d' ? '1 day' : timeRange === '30d' ? '30 days' : timeRange === '90d' ? '90 days' : '7 days'}'
      GROUP BY t.id, t.company_name, t.plan, t.ai_tokens
      ORDER BY tokens_consumed DESC NULLS LAST
      LIMIT 20
    ` : `
      SELECT
        t.company_name as tenant_name,
        t.id as tenant_id,
        t.plan,
        t.ai_tokens,
        COUNT(a.id) as total_requests,
        SUM(a.tokens_used) as tokens_consumed,
        AVG(a.tokens_used) as avg_tokens_per_request
      FROM tenants t
      LEFT JOIN ai_usage_logs a ON t.id = a.tenant_id AND a.request_timestamp >= NOW() - INTERVAL '${timeRange === '1d' ? '1 day' : timeRange === '30d' ? '30 days' : timeRange === '90d' ? '90 days' : '7 days'}'
      WHERE t.id = $1
      GROUP BY t.id, t.company_name, t.plan, t.ai_tokens
    `

    // Execute all queries conditionally
    const queryPromises = [
      executeQuery(usageStatsQuery, [...params, limit, offset]),
      executeQuery(topUsersQuery, user.role === 'super_admin' ? [] : [user.tenantId]),
      executeQuery(tenantOverviewQuery, user.role === 'super_admin' ? [] : [user.tenantId])
    ]

    // Add detailed logs query if requested
    if (detailedLogsQuery) {
      queryPromises.push(executeQuery(detailedLogsQuery, [...params, limit, offset]))
    }

    const results = await Promise.all(queryPromises)
    const [usageStats, topUsers, tenantOverview, detailedLogs] = results

    // Calculate summary statistics
    const totalRequests = usageStats.rows.reduce((sum, row) => sum + parseInt(row.request_count), 0)
    const totalTokens = usageStats.rows.reduce((sum, row) => sum + parseInt(row.total_tokens || 0), 0)
    const avgSuccessRate = usageStats.rows.length > 0
      ? usageStats.rows.reduce((sum, row) => sum + (row.successful_requests / row.request_count), 0) / usageStats.rows.length
      : 0

    // Group usage stats by operation type for easier frontend consumption
    const operationStats = usageStats.rows.reduce((acc, row) => {
      if (!acc[row.operation_type]) {
        acc[row.operation_type] = {
          operation_type: row.operation_type,
          request_count: 0,
          total_tokens: 0,
          avg_tokens_per_request: 0,
          successful_requests: 0,
          daily_data: []
        }
      }

      acc[row.operation_type].request_count += parseInt(row.request_count)
      acc[row.operation_type].total_tokens += parseInt(row.total_tokens || 0)
      acc[row.operation_type].successful_requests += parseInt(row.successful_requests)
      acc[row.operation_type].daily_data.push({
        date: row.usage_date,
        requests: parseInt(row.request_count),
        tokens: parseInt(row.total_tokens || 0)
      })

      return acc
    }, {} as any)

    // Calculate average tokens per request for each operation
    Object.values(operationStats).forEach((stat: any) => {
      stat.avg_tokens_per_request = stat.request_count > 0 ? stat.total_tokens / stat.request_count : 0
      stat.success_rate = stat.request_count > 0 ? stat.successful_requests / stat.request_count : 0
    })

    // Prepare response data
    const response: any = {
      summary: {
        timeRange,
        totalRequests,
        totalTokens,
        avgSuccessRate: Math.round(avgSuccessRate * 100),
        uniqueOperations: Object.keys(operationStats).length
      },
      operationStats: Object.values(operationStats),
      topUsers: topUsers.rows.map(user => ({
        ...user,
        total_tokens: parseInt(user.total_tokens || 0),
        request_count: parseInt(user.request_count),
        avg_tokens_per_request: Math.round(parseFloat(user.avg_tokens_per_request || 0))
      })),
      tenantOverview: tenantOverview.rows.map(tenant => ({
        ...tenant,
        ai_tokens: parseInt(tenant.ai_tokens || 0),
        total_requests: parseInt(tenant.total_requests || 0),
        tokens_consumed: parseInt(tenant.tokens_consumed || 0),
        avg_tokens_per_request: Math.round(parseFloat(tenant.avg_tokens_per_request || 0))
      })),
      pagination: {
        limit,
        offset,
        hasMore: usageStats.rows.length === limit
      }
    }

    // Add detailed logs if requested
    if (detailedLogs && detailedLogs.rows) {
      response.detailedLogs = detailedLogs.rows.map(log => ({
        ...log,
        tokens_used: parseInt(log.tokens_used || 0),
        processing_time_ms: parseInt(log.processing_time_ms || 0),
        request_timestamp: log.request_timestamp,
        success: Boolean(log.success)
      }))
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('AI usage stats error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch AI usage data', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}