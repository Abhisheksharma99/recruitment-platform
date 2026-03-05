import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// GET /api/super-admin/notifications/[notificationId] - Get single notification
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { notificationId } = await params

    const result = await executeQuery(`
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
      WHERE n.id = $1
    `, [notificationId])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Notification not found' }, { status: 404 })
    }

    return NextResponse.json({ notification: result.rows[0] })
  } catch (error) {
    console.error('Error fetching notification:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PATCH /api/super-admin/notifications/[notificationId] - Update notification
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { notificationId } = await params
    const body = await req.json()
    const { isRead, isArchived } = body

    const updates: string[] = []
    const values: any[] = []
    let paramCounter = 1

    if (typeof isRead === 'boolean') {
      updates.push(`is_read = $${paramCounter}`)
      values.push(isRead)
      paramCounter++

      if (isRead) {
        updates.push(`read_at = CURRENT_TIMESTAMP`)
      } else {
        updates.push(`read_at = NULL`)
      }
    }

    if (typeof isArchived === 'boolean') {
      updates.push(`is_archived = $${paramCounter}`)
      values.push(isArchived)
      paramCounter++

      if (isArchived) {
        updates.push(`archived_at = CURRENT_TIMESTAMP`)
      } else {
        updates.push(`archived_at = NULL`)
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({
        error: 'No valid updates provided'
      }, { status: 400 })
    }

    values.push(notificationId)
    const result = await executeQuery(`
      UPDATE super_admin_notifications
      SET ${updates.join(', ')}
      WHERE id = $${paramCounter}
      RETURNING *
    `, values)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Notification not found' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      notification: result.rows[0]
    })
  } catch (error) {
    console.error('Error updating notification:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/super-admin/notifications/[notificationId] - Delete notification
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { notificationId } = await params

    const result = await executeQuery(`
      DELETE FROM super_admin_notifications
      WHERE id = $1
      RETURNING id
    `, [notificationId])

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Notification not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting notification:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
