import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'

export async function GET(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get('includeInactive') === 'true'

    let statusFilter = includeInactive ? '' : "AND tu.status = 'active'"

    const usersQuery = `
      SELECT
        u.id,
        u.name,
        u.email,
        u.avatar_url,
        tu.role,
        tu.permissions,
        tu.status,
        tu.last_active_at,
        tu.joined_at,
        tu.created_at
      FROM tenant_users tu
      JOIN users u ON u.id = tu.user_id
      WHERE tu.tenant_id = $1 ${statusFilter}
      AND u.id != $2
      ORDER BY u.name ASC
    `

    const result = await executeQuery(usersQuery, [context.tenantId, context.userId])

    const users = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      email: row.email,
      avatarUrl: row.avatar_url,
      role: row.role,
      permissions: row.permissions || [],
      status: row.status,
      lastActiveAt: row.last_active_at,
      joinedAt: row.joined_at,
      isOnline: row.last_active_at &&
                new Date(row.last_active_at) > new Date(Date.now() - 15 * 60 * 1000) // 15 minutes
    }))

    // Get user count stats
    const statsQuery = `
      SELECT
        COUNT(*) as total_users,
        COUNT(*) FILTER (WHERE tu.status = 'active') as active_users,
        COUNT(*) FILTER (WHERE tu.role = 'admin') as admin_count,
        COUNT(*) FILTER (WHERE tu.role = 'recruiter') as recruiter_count,
        COUNT(*) FILTER (WHERE tu.role = 'viewer') as viewer_count
      FROM tenant_users tu
      WHERE tu.tenant_id = $1
    `

    const statsResult = await executeQuery(statsQuery, [context.tenantId])
    const stats = statsResult.rows[0]

    return NextResponse.json({
      success: true,
      users,
      stats: {
        total: parseInt(stats.total_users) || 0,
        active: parseInt(stats.active_users) || 0,
        admins: parseInt(stats.admin_count) || 0,
        recruiters: parseInt(stats.recruiter_count) || 0,
        viewers: parseInt(stats.viewer_count) || 0
      }
    })

  } catch (error) {
    console.error('Get tenant users error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch tenant users' },
      { status: 500 }
    )
  }
}