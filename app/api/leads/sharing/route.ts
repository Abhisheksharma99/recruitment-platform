import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'

interface ShareLeadRequest {
  leadId: string
  sharedWithUserId: string
  permissions: 'read' | 'write' | 'full'
  message?: string
  expiresAt?: string
}

interface UpdateShareRequest {
  shareId: string
  status: 'accepted' | 'declined'
}

export async function POST(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const body: ShareLeadRequest = await request.json()
    const { leadId, sharedWithUserId, permissions, message, expiresAt } = body

    // Validate request
    if (!leadId || !sharedWithUserId || !permissions) {
      return NextResponse.json(
        { error: 'Lead ID, user ID, and permissions are required' },
        { status: 400 }
      )
    }

    // Verify user has share permission
    if (!context.resourceAccess.canShare) {
      return NextResponse.json(
        { error: 'Insufficient permissions to share leads' },
        { status: 403 }
      )
    }

    // Validate lead access
    const hasAccess = await TenantSecurityMiddleware.validateLeadAccess(
      leadId,
      context,
      'share'
    )

    if (!hasAccess) {
      return NextResponse.json(
        { error: 'Cannot share this lead - access denied' },
        { status: 403 }
      )
    }

    // Verify target user exists in same tenant
    const targetUserQuery = `
      SELECT tu.user_id, u.name, u.email
      FROM tenant_users tu
      JOIN users u ON u.id = tu.user_id
      WHERE tu.tenant_id = $1 AND tu.user_id = $2 AND tu.status = 'active'
    `

    const targetUserResult = await executeQuery(targetUserQuery, [
      context.tenantId,
      sharedWithUserId
    ])

    if (targetUserResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Target user not found in your organization' },
        { status: 404 }
      )
    }

    const targetUser = targetUserResult.rows[0]

    // Check for existing share
    const existingShareQuery = `
      SELECT id FROM lead_sharing
      WHERE lead_id = $1 AND tenant_id = $2 AND shared_with = $3
      AND status IN ('pending', 'accepted')
    `

    const existingShare = await executeQuery(existingShareQuery, [
      leadId,
      context.tenantId,
      sharedWithUserId
    ])

    if (existingShare.rows.length > 0) {
      return NextResponse.json(
        { error: 'Lead is already shared with this user' },
        { status: 409 }
      )
    }

    // Create share record
    const shareId = `share_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const expirationDate = expiresAt ? new Date(expiresAt) : null

    const insertShareQuery = `
      INSERT INTO lead_sharing (
        id, lead_id, tenant_id, shared_by, shared_with,
        permissions, message, expires_at, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', CURRENT_TIMESTAMP)
      RETURNING *
    `

    const shareResult = await executeQuery(insertShareQuery, [
      shareId,
      leadId,
      context.tenantId,
      context.userId,
      sharedWithUserId,
      permissions,
      message || null,
      expirationDate
    ])

    const share = shareResult.rows[0]

    // Get lead details for notification
    const leadQuery = `
      SELECT company_name, contact_name, contact_email
      FROM leads
      WHERE id = $1
    `

    const leadResult = await executeQuery(leadQuery, [leadId])
    const lead = leadResult.rows[0]

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'share_lead',
      'lead',
      leadId,
      {
        shared_with: sharedWithUserId,
        permissions,
        target_user_email: targetUser.email
      }
    )

    return NextResponse.json({
      success: true,
      share: {
        id: share.id,
        leadId: share.lead_id,
        sharedWith: {
          id: targetUser.user_id,
          name: targetUser.name,
          email: targetUser.email
        },
        permissions: share.permissions,
        message: share.message,
        expiresAt: share.expires_at,
        status: share.status,
        createdAt: share.created_at
      },
      lead: {
        companyName: lead?.company_name,
        contactName: lead?.contact_name
      }
    })

  } catch (error) {
    console.error('Lead sharing error:', error)
    return NextResponse.json(
      { error: 'Failed to share lead' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'all' // 'shared_by_me', 'shared_with_me', 'all'
    const status = searchParams.get('status') // 'pending', 'accepted', 'declined', 'expired'

    let whereClause = 'WHERE ls.tenant_id = $1'
    let params = [context.tenantId]
    let paramIndex = 2

    // Filter by sharing direction
    if (type === 'shared_by_me') {
      whereClause += ` AND ls.shared_by = $${paramIndex}`
      params.push(context.userId)
      paramIndex++
    } else if (type === 'shared_with_me') {
      whereClause += ` AND ls.shared_with = $${paramIndex}`
      params.push(context.userId)
      paramIndex++
    }

    // Filter by status
    if (status) {
      whereClause += ` AND ls.status = $${paramIndex}`
      params.push(status)
      paramIndex++
    }

    const sharesQuery = `
      SELECT
        ls.*,
        l.company_name,
        l.contact_name,
        l.contact_email,
        l.status as lead_status,
        l.priority,
        shared_by_user.name as shared_by_name,
        shared_by_user.email as shared_by_email,
        shared_with_user.name as shared_with_name,
        shared_with_user.email as shared_with_email
      FROM lead_sharing ls
      JOIN leads l ON l.id = ls.lead_id
      JOIN users shared_by_user ON shared_by_user.id = ls.shared_by
      JOIN users shared_with_user ON shared_with_user.id = ls.shared_with
      ${whereClause}
      ORDER BY ls.created_at DESC
    `

    const result = await executeQuery(sharesQuery, params)

    const shares = result.rows.map(row => ({
      id: row.id,
      leadId: row.lead_id,
      permissions: row.permissions,
      message: row.message,
      status: row.status,
      expiresAt: row.expires_at,
      acceptedAt: row.accepted_at,
      createdAt: row.created_at,
      lead: {
        companyName: row.company_name,
        contactName: row.contact_name,
        contactEmail: row.contact_email,
        status: row.lead_status,
        priority: row.priority
      },
      sharedBy: {
        id: row.shared_by,
        name: row.shared_by_name,
        email: row.shared_by_email
      },
      sharedWith: {
        id: row.shared_with,
        name: row.shared_with_name,
        email: row.shared_with_email
      }
    }))

    // Get summary stats
    const statsQuery = `
      SELECT
        COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
        COUNT(*) FILTER (WHERE status = 'accepted') as accepted_count,
        COUNT(*) FILTER (WHERE status = 'declined') as declined_count,
        COUNT(*) FILTER (WHERE status = 'expired') as expired_count,
        COUNT(*) FILTER (WHERE shared_by = $2) as shared_by_me_count,
        COUNT(*) FILTER (WHERE shared_with = $2) as shared_with_me_count
      FROM lead_sharing
      WHERE tenant_id = $1
    `

    const statsResult = await executeQuery(statsQuery, [context.tenantId, context.userId])
    const stats = statsResult.rows[0]

    return NextResponse.json({
      success: true,
      shares,
      stats: {
        pending: parseInt(stats.pending_count) || 0,
        accepted: parseInt(stats.accepted_count) || 0,
        declined: parseInt(stats.declined_count) || 0,
        expired: parseInt(stats.expired_count) || 0,
        sharedByMe: parseInt(stats.shared_by_me_count) || 0,
        sharedWithMe: parseInt(stats.shared_with_me_count) || 0
      }
    })

  } catch (error) {
    console.error('Get lead shares error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch lead shares' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const body: UpdateShareRequest = await request.json()
    const { shareId, status } = body

    if (!shareId || !status || !['accepted', 'declined'].includes(status)) {
      return NextResponse.json(
        { error: 'Valid share ID and status (accepted/declined) are required' },
        { status: 400 }
      )
    }

    // Get share details and validate access
    const shareQuery = `
      SELECT ls.*, l.company_name, l.contact_name
      FROM lead_sharing ls
      JOIN leads l ON l.id = ls.lead_id
      WHERE ls.id = $1 AND ls.tenant_id = $2 AND ls.shared_with = $3
    `

    const shareResult = await executeQuery(shareQuery, [
      shareId,
      context.tenantId,
      context.userId
    ])

    if (shareResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Share not found or access denied' },
        { status: 404 }
      )
    }

    const share = shareResult.rows[0]

    if (share.status !== 'pending') {
      return NextResponse.json(
        { error: 'Share has already been processed' },
        { status: 409 }
      )
    }

    // Check expiration
    if (share.expires_at && new Date(share.expires_at) < new Date()) {
      await executeQuery(
        'UPDATE lead_sharing SET status = $1 WHERE id = $2',
        ['expired', shareId]
      )

      return NextResponse.json(
        { error: 'Share has expired' },
        { status: 410 }
      )
    }

    // Update share status
    const updateQuery = `
      UPDATE lead_sharing
      SET
        status = $1,
        accepted_at = CASE WHEN $1 = 'accepted' THEN CURRENT_TIMESTAMP ELSE NULL END,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `

    const updateResult = await executeQuery(updateQuery, [status, shareId])
    const updatedShare = updateResult.rows[0]

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      `${status}_lead_share`,
      'lead_sharing',
      shareId,
      {
        lead_id: share.lead_id,
        shared_by: share.shared_by,
        permissions: share.permissions
      }
    )

    return NextResponse.json({
      success: true,
      share: {
        id: updatedShare.id,
        status: updatedShare.status,
        acceptedAt: updatedShare.accepted_at,
        updatedAt: updatedShare.updated_at
      },
      lead: {
        companyName: share.company_name,
        contactName: share.contact_name
      }
    })

  } catch (error) {
    console.error('Update lead share error:', error)
    return NextResponse.json(
      { error: 'Failed to update share status' },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const shareId = searchParams.get('shareId')

    if (!shareId) {
      return NextResponse.json(
        { error: 'Share ID is required' },
        { status: 400 }
      )
    }

    // Get share details and validate access (only creator can revoke)
    const shareQuery = `
      SELECT * FROM lead_sharing
      WHERE id = $1 AND tenant_id = $2 AND shared_by = $3
    `

    const shareResult = await executeQuery(shareQuery, [
      shareId,
      context.tenantId,
      context.userId
    ])

    if (shareResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Share not found or access denied' },
        { status: 404 }
      )
    }

    const share = shareResult.rows[0]

    // Delete the share
    await executeQuery('DELETE FROM lead_sharing WHERE id = $1', [shareId])

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'revoke_lead_share',
      'lead_sharing',
      shareId,
      {
        lead_id: share.lead_id,
        shared_with: share.shared_with,
        permissions: share.permissions
      }
    )

    return NextResponse.json({
      success: true,
      message: 'Lead share revoked successfully'
    })

  } catch (error) {
    console.error('Revoke lead share error:', error)
    return NextResponse.json(
      { error: 'Failed to revoke share' },
      { status: 500 }
    )
  }
}