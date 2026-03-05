import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// GET /api/super-admin/users/[userId]/activity - Get user activity timeline
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId } = await params
    const { searchParams } = new URL(req.url)
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')
    const actionFilter = searchParams.get('action') || ''
    const severityFilter = searchParams.get('severity') || ''
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')

    // Get user information
    const userResult = await executeQuery(`
      SELECT
        id,
        email,
        name,
        role,
        created_at as "createdAt",
        last_login as "lastLoginAt",
        is_active as "isActive",
        tenant_id as "tenantId"
      FROM users
      WHERE id = $1
    `, [userId])

    if (userResult.rows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const user = userResult.rows[0]

    // Build activity query with filters
    let whereConditions = ['user_id = $1']
    const queryParams: any[] = [userId]
    let paramCounter = 2

    if (actionFilter) {
      whereConditions.push(`action ILIKE $${paramCounter}`)
      queryParams.push(`%${actionFilter}%`)
      paramCounter++
    }

    if (severityFilter) {
      whereConditions.push(`severity = $${paramCounter}`)
      queryParams.push(severityFilter)
      paramCounter++
    }

    if (dateFrom) {
      whereConditions.push(`created_at >= $${paramCounter}`)
      queryParams.push(dateFrom)
      paramCounter++
    }

    if (dateTo) {
      whereConditions.push(`created_at <= $${paramCounter}`)
      queryParams.push(dateTo)
      paramCounter++
    }

    const whereClause = whereConditions.join(' AND ')

    // Get total count
    const countResult = await executeQuery(`
      SELECT COUNT(*) as total
      FROM audit_logs
      WHERE ${whereClause}
    `, queryParams)

    const totalActivities = parseInt(countResult.rows[0].total)

    // Get activities
    queryParams.push(limit, offset)
    const activitiesResult = await executeQuery(`
      SELECT
        id,
        action,
        description,
        severity,
        ip_address as "ipAddress",
        user_agent as "userAgent",
        metadata,
        created_at as "createdAt",
        tenant_id as "tenantId"
      FROM audit_logs
      WHERE ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `, queryParams)

    // Get activity summary
    const summaryResult = await executeQuery(`
      SELECT
        action,
        COUNT(*) as count,
        MAX(created_at) as "lastOccurrence"
      FROM audit_logs
      WHERE user_id = $1
        ${dateFrom ? 'AND created_at >= $2' : ''}
        ${dateTo ? `AND created_at <= $${dateFrom ? 3 : 2}` : ''}
      GROUP BY action
      ORDER BY count DESC
      LIMIT 10
    `, dateFrom && dateTo ? [userId, dateFrom, dateTo] : dateFrom ? [userId, dateFrom] : dateTo ? [userId, dateTo] : [userId])

    // Get login history
    const loginHistory = await executeQuery(`
      SELECT
        created_at as "timestamp",
        ip_address as "ipAddress",
        user_agent as "userAgent",
        success,
        failure_reason as "failureReason"
      FROM login_attempts
      WHERE email = $1
      ORDER BY created_at DESC
      LIMIT 20
    `, [user.email])

    return NextResponse.json({
      user,
      activities: activitiesResult.rows,
      totalActivities,
      limit,
      offset,
      hasMore: offset + limit < totalActivities,
      summary: summaryResult.rows,
      loginHistory: loginHistory.rows
    })
  } catch (error) {
    console.error('Error fetching user activity:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
