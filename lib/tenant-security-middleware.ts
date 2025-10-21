import { NextRequest } from 'next/server'
import { getCurrentUser } from './auth'
import { executeQuery } from './db'

export interface TenantSecurityContext {
  tenantId: string
  userId: string
  userRole: string
  permissions: string[]
  tenantSettings: any
  resourceAccess: {
    canRead: boolean
    canWrite: boolean
    canDelete: boolean
    canShare: boolean
    canExport: boolean
  }
}

export interface TenantResourceFilter {
  baseWhereClause: string
  params: any[]
  paramIndex: number
}

export class TenantSecurityMiddleware {

  static async validateTenantAccess(request: NextRequest): Promise<{
    success: boolean
    context?: TenantSecurityContext
    errorResponse?: Response
  }> {
    try {
      const user = await getCurrentUser()

      if (!user) {
        return {
          success: false,
          errorResponse: new Response(JSON.stringify({ error: "Authentication required" }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
          })
        }
      }

      // Super admin can access any tenant
      if (user.role === "super_admin") {
        const requestedTenantId = this.extractTenantIdFromRequest(request)
        const tenantId = requestedTenantId || user.tenantId

        if (tenantId) {
          const context = await this.buildSecurityContext(tenantId, user.id, user.role, user.permissions)
          return { success: true, context }
        }
      }

      // Regular users must have tenantId
      if (!user.tenantId) {
        return {
          success: false,
          errorResponse: new Response(JSON.stringify({ error: "Tenant access required" }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
          })
        }
      }

      // Build security context for tenant user
      const context = await this.buildSecurityContext(user.tenantId, user.id, user.role, user.permissions)

      // Validate tenant is active
      if (!context.tenantSettings?.active) {
        return {
          success: false,
          errorResponse: new Response(JSON.stringify({ error: "Tenant account suspended" }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
          })
        }
      }

      return { success: true, context }

    } catch (error) {
      console.error('Tenant security validation error:', error)
      return {
        success: false,
        errorResponse: new Response(JSON.stringify({ error: "Security validation failed" }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' }
        })
      }
    }
  }

  static async validateLeadAccess(
    leadId: string,
    context: TenantSecurityContext,
    action: 'read' | 'write' | 'delete' | 'share'
  ): Promise<boolean> {
    try {
      // Check resource permissions
      const hasResourcePermission = this.checkResourcePermission(context, action)
      if (!hasResourcePermission) {
        return false
      }

      // Verify lead belongs to tenant
      const leadQuery = `
        SELECT id, tenant_id, assigned_to, status, created_by
        FROM leads
        WHERE id = $1
      `

      const leadResult = await executeQuery(leadQuery, [leadId])
      const lead = leadResult.rows[0]

      if (!lead) {
        return false
      }

      // Tenant isolation check
      if (lead.tenant_id !== context.tenantId) {
        console.warn(`Tenant isolation violation: User ${context.userId} in tenant ${context.tenantId} tried to access lead ${leadId} from tenant ${lead.tenant_id}`)
        return false
      }

      // Role-based access control
      if (context.userRole === 'recruiter') {
        // Recruiters can only access their assigned leads or unassigned leads
        if (lead.assigned_to && lead.assigned_to !== context.userId) {
          return false
        }
      }

      // Additional action-specific checks
      if (action === 'delete') {
        // Only lead creator, admins, or assigned user can delete
        if (context.userRole === 'recruiter' &&
            lead.created_by !== context.userId &&
            lead.assigned_to !== context.userId) {
          return false
        }
      }

      return true

    } catch (error) {
      console.error('Lead access validation error:', error)
      return false
    }
  }

  static buildTenantResourceFilter(
    context: TenantSecurityContext,
    baseTable: string = 'l'
  ): TenantResourceFilter {
    let whereClause = `${baseTable}.tenant_id = $1`
    let params = [context.tenantId]
    let paramIndex = 2

    // Add role-based filtering
    if (context.userRole === 'recruiter') {
      whereClause += ` AND (${baseTable}.assigned_to = $${paramIndex} OR ${baseTable}.assigned_to IS NULL)`
      params.push(context.userId)
      paramIndex++
    }

    return {
      baseWhereClause: whereClause,
      params,
      paramIndex
    }
  }

  static async logTenantActivity(
    context: TenantSecurityContext,
    action: string,
    resourceType: string,
    resourceId?: string,
    details?: any
  ): Promise<void> {
    try {
      await executeQuery(`
        INSERT INTO tenant_activity_logs (
          tenant_id, user_id, action, resource_type, resource_id,
          details, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      `, [
        context.tenantId,
        context.userId,
        action,
        resourceType,
        resourceId,
        JSON.stringify(details || {})
      ])
    } catch (error) {
      console.error('Failed to log tenant activity:', error)
      // Don't throw - logging failures shouldn't break the main operation
    }
  }

  static async validateTenantQuota(
    tenantId: string,
    quotaType: 'leads' | 'campaigns' | 'exports' | 'ai_operations',
    increment: number = 1
  ): Promise<{ allowed: boolean, remaining: number, limit: number }> {
    try {
      // Get tenant quotas
      const quotaQuery = `
        SELECT
          settings->'quotas'->$2 as quota_limit,
          usage->'current'->$2 as current_usage
        FROM tenants
        WHERE id = $1
      `

      const quotaResult = await executeQuery(quotaQuery, [tenantId, quotaType])
      const quota = quotaResult.rows[0]

      const limit = parseInt(quota?.quota_limit) || 1000
      const currentUsage = parseInt(quota?.current_usage) || 0
      const remaining = Math.max(0, limit - currentUsage)

      const allowed = (currentUsage + increment) <= limit

      return { allowed, remaining, limit }

    } catch (error) {
      console.error('Quota validation error:', error)
      // Fail open for quota validation errors
      return { allowed: true, remaining: 1000, limit: 1000 }
    }
  }

  static async incrementTenantUsage(
    tenantId: string,
    usageType: 'leads' | 'campaigns' | 'exports' | 'ai_operations',
    increment: number = 1
  ): Promise<void> {
    try {
      await executeQuery(`
        UPDATE tenants
        SET
          usage = jsonb_set(
            COALESCE(usage, '{"current": {}}'),
            '{current, ${usageType}}',
            (COALESCE(usage->'current'->$2, '0')::int + $3)::text::jsonb
          ),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [tenantId, usageType, increment])
    } catch (error) {
      console.error('Failed to increment tenant usage:', error)
    }
  }

  private static extractTenantIdFromRequest(request: NextRequest): string | null {
    // Check for tenant ID in headers
    const headerTenantId = request.headers.get('x-tenant-id')
    if (headerTenantId) return headerTenantId

    // Check for tenant ID in query params
    const { searchParams } = new URL(request.url)
    const paramTenantId = searchParams.get('tenantId')
    if (paramTenantId) return paramTenantId

    return null
  }

  private static async buildSecurityContext(
    tenantId: string,
    userId: string,
    userRole: string,
    permissions: string[] = []
  ): Promise<TenantSecurityContext> {
    // Get tenant settings
    let tenantSettings = {}
    try {
      const tenantQuery = `
        SELECT settings, plan, status
        FROM tenants
        WHERE id = $1
      `
      const tenantResult = await executeQuery(tenantQuery, [tenantId])
      const tenant = tenantResult.rows[0]

      if (tenant) {
        tenantSettings = {
          ...tenant.settings,
          plan: tenant.plan,
          active: tenant.status === 'active'
        }
      }
    } catch (error) {
      console.error('Failed to load tenant settings:', error)
    }

    // Determine resource access based on role and permissions
    const resourceAccess = this.calculateResourceAccess(userRole, permissions, tenantSettings)

    return {
      tenantId,
      userId,
      userRole,
      permissions,
      tenantSettings,
      resourceAccess
    }
  }

  private static calculateResourceAccess(
    userRole: string,
    permissions: string[],
    tenantSettings: any
  ): TenantSecurityContext['resourceAccess'] {
    // Default permissions based on role
    const rolePermissions = {
      'super_admin': {
        canRead: true,
        canWrite: true,
        canDelete: true,
        canShare: true,
        canExport: true
      },
      'admin': {
        canRead: true,
        canWrite: true,
        canDelete: true,
        canShare: true,
        canExport: true
      },
      'recruiter': {
        canRead: true,
        canWrite: true,
        canDelete: false,
        canShare: false,
        canExport: false
      },
      'viewer': {
        canRead: true,
        canWrite: false,
        canDelete: false,
        canShare: false,
        canExport: false
      }
    }

    let access = rolePermissions[userRole as keyof typeof rolePermissions] || rolePermissions['viewer']

    // Override with specific permissions
    if (permissions.includes('leads.delete')) access.canDelete = true
    if (permissions.includes('leads.share')) access.canShare = true
    if (permissions.includes('leads.export')) access.canExport = true

    // Apply tenant-level restrictions
    if (tenantSettings.restrictions) {
      if (tenantSettings.restrictions.disableExport) access.canExport = false
      if (tenantSettings.restrictions.disableSharing) access.canShare = false
      if (tenantSettings.restrictions.disableDelete) access.canDelete = false
    }

    return access
  }

  private static checkResourcePermission(
    context: TenantSecurityContext,
    action: 'read' | 'write' | 'delete' | 'share'
  ): boolean {
    switch (action) {
      case 'read':
        return context.resourceAccess.canRead
      case 'write':
        return context.resourceAccess.canWrite
      case 'delete':
        return context.resourceAccess.canDelete
      case 'share':
        return context.resourceAccess.canShare
      default:
        return false
    }
  }
}

// Helper middleware for common tenant operations
export class TenantResourceManager {

  static async ensureLeadOwnership(
    leadId: string,
    tenantId: string,
    throwOnMismatch: boolean = true
  ): Promise<boolean> {
    try {
      const result = await executeQuery(
        'SELECT tenant_id FROM leads WHERE id = $1',
        [leadId]
      )

      const lead = result.rows[0]
      if (!lead) {
        if (throwOnMismatch) throw new Error('Lead not found')
        return false
      }

      if (lead.tenant_id !== tenantId) {
        if (throwOnMismatch) throw new Error('Lead does not belong to tenant')
        return false
      }

      return true
    } catch (error) {
      if (throwOnMismatch) throw error
      return false
    }
  }

  static async getTenantLeadStats(tenantId: string, userId?: string): Promise<any> {
    let whereClause = 'WHERE tenant_id = $1'
    let params = [tenantId]

    if (userId) {
      whereClause += ' AND (assigned_to = $2 OR assigned_to IS NULL)'
      params.push(userId)
    }

    const statsQuery = `
      SELECT
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE status = 'new') as new_leads,
        COUNT(*) FILTER (WHERE status = 'qualified') as qualified_leads,
        COUNT(*) FILTER (WHERE status = 'contacted') as contacted_leads,
        COUNT(*) FILTER (WHERE status = 'closed_won') as won_leads,
        COUNT(*) FILTER (WHERE status = 'closed_lost') as lost_leads,
        COUNT(*) FILTER (WHERE priority = 'high') as high_priority,
        COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE - INTERVAL '30 days') as recent_leads,
        AVG(quality_score) as avg_quality_score
      FROM leads
      ${whereClause}
    `

    const result = await executeQuery(statsQuery, params)
    return result.rows[0]
  }

  static async validateTenantLeadLimit(tenantId: string): Promise<{
    canCreate: boolean
    currentCount: number
    limit: number
  }> {
    // Get tenant plan limits
    const tenantQuery = `
      SELECT
        plan,
        settings->'limits'->'leads' as lead_limit
      FROM tenants
      WHERE id = $1
    `

    const tenantResult = await executeQuery(tenantQuery, [tenantId])
    const tenant = tenantResult.rows[0]

    // Default limits based on plan
    const planLimits = {
      'free': 100,
      'starter': 1000,
      'professional': 5000,
      'enterprise': 25000
    }

    const limit = parseInt(tenant?.lead_limit) || planLimits[tenant?.plan as keyof typeof planLimits] || 100

    // Get current lead count
    const countResult = await executeQuery(
      'SELECT COUNT(*) as count FROM leads WHERE tenant_id = $1',
      [tenantId]
    )

    const currentCount = parseInt(countResult.rows[0].count) || 0
    const canCreate = currentCount < limit

    return { canCreate, currentCount, limit }
  }
}