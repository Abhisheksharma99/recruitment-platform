import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// GET /api/super-admin/notifications - Get all notifications
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')
    const category = searchParams.get('category') || ''
    const type = searchParams.get('type') || ''
    const priority = searchParams.get('priority') || ''
    const unreadOnly = searchParams.get('unreadOnly') === 'true'
    const includeArchived = searchParams.get('includeArchived') === 'true'

    // Build query with filters
    let whereConditions = ['1=1']
    const queryParams: any[] = []
    let paramCounter = 1

    if (category) {
      whereConditions.push(`category = $${paramCounter}`)
      queryParams.push(category)
      paramCounter++
    }

    if (type) {
      whereConditions.push(`type = $${paramCounter}`)
      queryParams.push(type)
      paramCounter++
    }

    if (priority) {
      whereConditions.push(`priority = $${paramCounter}`)
      queryParams.push(priority)
      paramCounter++
    }

    if (unreadOnly) {
      whereConditions.push('is_read = false')
    }

    if (!includeArchived) {
      whereConditions.push('is_archived = false')
    }

    const whereClause = whereConditions.join(' AND ')

    // Get total count
    const countResult = await executeQuery(`
      SELECT COUNT(*) as total
      FROM super_admin_notifications
      WHERE ${whereClause}
    `, queryParams)

    const total = parseInt(countResult.rows[0].total)

    // Get notifications with pagination
    queryParams.push(limit, offset)
    const notificationsResult = await executeQuery(`
      SELECT
        n.id,
        n.title,
        n.message,
        n.type,
        n.category,
        n.priority,
        n.tenant_id as "tenantId",
        n.user_id as "userId",
        n.subscription_id as "subscriptionId",
        n.metadata,
        n.action_url as "actionUrl",
        n.action_label as "actionLabel",
        n.is_read as "isRead",
        n.read_at as "readAt",
        n.is_archived as "isArchived",
        n.archived_at as "archivedAt",
        n.created_at as "createdAt",
        n.expires_at as "expiresAt",
        t.company_name as "tenantName",
        u.email as "userEmail",
        u.name as "userName"
      FROM super_admin_notifications n
      LEFT JOIN tenants t ON t.id = n.tenant_id
      LEFT JOIN users u ON u.id = n.user_id
      WHERE ${whereClause}
      ORDER BY
        CASE n.priority
          WHEN 'critical' THEN 1
          WHEN 'high' THEN 2
          WHEN 'medium' THEN 3
          WHEN 'low' THEN 4
        END,
        n.created_at DESC
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `, queryParams)

    // Get unread count
    const unreadCountResult = await executeQuery(`
      SELECT COUNT(*) as count
      FROM super_admin_notifications
      WHERE is_read = false AND is_archived = false
    `)

    return NextResponse.json({
      notifications: notificationsResult.rows,
      total,
      limit,
      offset,
      hasMore: offset + limit < total,
      unreadCount: parseInt(unreadCountResult.rows[0].count)
    })
  } catch (error) {
    console.error('Error fetching notifications:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/super-admin/notifications - Create a new notification
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const {
      title,
      message,
      type,
      category,
      priority,
      tenantId,
      userId,
      subscriptionId,
      metadata,
      actionUrl,
      actionLabel,
      expiresAt
    } = body

    if (!title || !message || !type || !category) {
      return NextResponse.json({
        error: 'Missing required fields: title, message, type, category'
      }, { status: 400 })
    }

    const result = await executeQuery(`
      INSERT INTO super_admin_notifications (
        title, message, type, category, priority,
        tenant_id, user_id, subscription_id,
        metadata, action_url, action_label, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      title,
      message,
      type,
      category,
      priority || 'medium',
      tenantId || null,
      userId || null,
      subscriptionId || null,
      metadata ? JSON.stringify(metadata) : '{}',
      actionUrl || null,
      actionLabel || null,
      expiresAt || null
    ])

    return NextResponse.json({
      success: true,
      notification: result.rows[0]
    })
  } catch (error) {
    console.error('Error creating notification:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/super-admin/notifications - Bulk operations (mark read, archive)
export async function PUT(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { operation, notificationIds } = body

    if (!operation || !notificationIds || !Array.isArray(notificationIds)) {
      return NextResponse.json({
        error: 'Missing required fields: operation, notificationIds'
      }, { status: 400 })
    }

    let query = ''
    const params = [notificationIds]

    switch (operation) {
      case 'markRead':
        query = `
          UPDATE super_admin_notifications
          SET is_read = true, read_at = CURRENT_TIMESTAMP
          WHERE id = ANY($1::varchar[]) AND is_read = false
        `
        break

      case 'markUnread':
        query = `
          UPDATE super_admin_notifications
          SET is_read = false, read_at = NULL
          WHERE id = ANY($1::varchar[])
        `
        break

      case 'archive':
        query = `
          UPDATE super_admin_notifications
          SET is_archived = true, archived_at = CURRENT_TIMESTAMP
          WHERE id = ANY($1::varchar[]) AND is_archived = false
        `
        break

      case 'unarchive':
        query = `
          UPDATE super_admin_notifications
          SET is_archived = false, archived_at = NULL
          WHERE id = ANY($1::varchar[])
        `
        break

      case 'delete':
        query = `
          DELETE FROM super_admin_notifications
          WHERE id = ANY($1::varchar[])
        `
        break

      default:
        return NextResponse.json({
          error: `Unsupported operation: ${operation}`
        }, { status: 400 })
    }

    const result = await executeQuery(query, params)

    return NextResponse.json({
      success: true,
      affected: result.rowCount
    })
  } catch (error) {
    console.error('Error performing notification operation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
