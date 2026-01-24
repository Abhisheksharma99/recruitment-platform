import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// POST /api/super-admin/bulk - Perform bulk operations
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { operation, targetType, targetIds, data } = body

    if (!operation || !targetType || !targetIds || !Array.isArray(targetIds)) {
      return NextResponse.json({
        error: 'Missing required fields: operation, targetType, targetIds'
      }, { status: 400 })
    }

    const user = authResult.user!
    const results: any[] = []
    let successCount = 0
    let failureCount = 0

    switch (targetType) {
      case 'tenants':
        for (const tenantId of targetIds) {
          try {
            const result = await performTenantOperation(operation, tenantId, data, user.email, req)
            results.push({ tenantId, success: true, result })
            successCount++
          } catch (error: any) {
            results.push({ tenantId, success: false, error: error.message })
            failureCount++
          }
        }
        break

      case 'users':
        for (const userId of targetIds) {
          try {
            const result = await performUserOperation(operation, userId, data, user.email, req)
            results.push({ userId, success: true, result })
            successCount++
          } catch (error: any) {
            results.push({ userId, success: false, error: error.message })
            failureCount++
          }
        }
        break

      default:
        return NextResponse.json({
          error: `Unsupported target type: ${targetType}`
        }, { status: 400 })
    }

    // Log bulk operation
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      `BULK_${operation.toUpperCase()}`,
      `Bulk ${operation} on ${targetIds.length} ${targetType}: ${successCount} succeeded, ${failureCount} failed`,
      user.email,
      'high',
      req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ operation, targetType, targetIds, successCount, failureCount })
    ])

    return NextResponse.json({
      success: true,
      totalProcessed: targetIds.length,
      successCount,
      failureCount,
      results
    })
  } catch (error) {
    console.error('Error performing bulk operation:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function performTenantOperation(
  operation: string,
  tenantId: string,
  data: any,
  superAdminEmail: string,
  req: NextRequest
): Promise<any> {
  switch (operation) {
    case 'suspend':
      await executeQuery(`
        UPDATE tenants
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [tenantId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, tenant_id, severity,
          ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'TENANT_SUSPENDED',
        `Tenant ${tenantId} suspended via bulk operation`,
        superAdminEmail,
        tenantId,
        'high',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown'
      ])

      return { action: 'suspended' }

    case 'activate':
      await executeQuery(`
        UPDATE tenants
        SET is_active = true, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [tenantId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, tenant_id, severity,
          ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'TENANT_ACTIVATED',
        `Tenant ${tenantId} activated via bulk operation`,
        superAdminEmail,
        tenantId,
        'medium',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown'
      ])

      return { action: 'activated' }

    case 'changePlan':
      if (!data?.plan) {
        throw new Error('Plan is required for changePlan operation')
      }

      await executeQuery(`
        UPDATE subscriptions
        SET plan = $1, updated_at = CURRENT_TIMESTAMP
        WHERE tenant_id = $2
      `, [data.plan, tenantId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, tenant_id, severity,
          ip_address, user_agent, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        'SUBSCRIPTION_PLAN_CHANGED',
        `Tenant ${tenantId} plan changed to ${data.plan} via bulk operation`,
        superAdminEmail,
        tenantId,
        'high',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown',
        JSON.stringify({ newPlan: data.plan })
      ])

      return { action: 'planChanged', newPlan: data.plan }

    case 'delete':
      // Soft delete - just mark as inactive
      await executeQuery(`
        UPDATE tenants
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [tenantId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, tenant_id, severity,
          ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'TENANT_DELETED',
        `Tenant ${tenantId} deleted via bulk operation`,
        superAdminEmail,
        tenantId,
        'critical',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown'
      ])

      return { action: 'deleted' }

    default:
      throw new Error(`Unsupported tenant operation: ${operation}`)
  }
}

async function performUserOperation(
  operation: string,
  userId: string,
  data: any,
  superAdminEmail: string,
  req: NextRequest
): Promise<any> {
  switch (operation) {
    case 'activate':
      await executeQuery(`
        UPDATE users
        SET is_active = true, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [userId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, user_id, severity,
          ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'USER_ACTIVATED',
        `User ${userId} activated via bulk operation`,
        superAdminEmail,
        userId,
        'medium',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown'
      ])

      return { action: 'activated' }

    case 'deactivate':
      await executeQuery(`
        UPDATE users
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [userId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, user_id, severity,
          ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'USER_DEACTIVATED',
        `User ${userId} deactivated via bulk operation`,
        superAdminEmail,
        userId,
        'medium',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown'
      ])

      return { action: 'deactivated' }

    case 'changeRole':
      if (!data?.role) {
        throw new Error('Role is required for changeRole operation')
      }

      await executeQuery(`
        UPDATE users
        SET role = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [data.role, userId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, user_id, severity,
          ip_address, user_agent, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        'USER_ROLE_CHANGED',
        `User ${userId} role changed to ${data.role} via bulk operation`,
        superAdminEmail,
        userId,
        'high',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown',
        JSON.stringify({ newRole: data.role })
      ])

      return { action: 'roleChanged', newRole: data.role }

    case 'delete':
      // Soft delete
      await executeQuery(`
        UPDATE users
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [userId])

      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, user_id, severity,
          ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        'USER_DELETED',
        `User ${userId} deleted via bulk operation`,
        superAdminEmail,
        userId,
        'high',
        req.headers.get('x-forwarded-for') || 'unknown',
        req.headers.get('user-agent') || 'unknown'
      ])

      return { action: 'deleted' }

    default:
      throw new Error(`Unsupported user operation: ${operation}`)
  }
}
