import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'

interface UsageAlert {
  id: string
  tenantId: string
  alertType: 'quota_warning' | 'quota_exceeded' | 'performance_issue' | 'security_alert'
  category: 'leads' | 'campaigns' | 'exports' | 'ai_operations' | 'storage' | 'general'
  severity: 'low' | 'medium' | 'high' | 'critical'
  title: string
  message: string
  threshold: number
  currentValue: number
  isActive: boolean
  acknowledged: boolean
  createdAt: string
  acknowledgedAt?: string
  acknowledgedBy?: string
}

export async function GET(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const severity = searchParams.get('severity')
    const category = searchParams.get('category')
    const includeAcknowledged = searchParams.get('includeAcknowledged') === 'true'

    // Get current usage statistics to check against thresholds
    const usageQuery = `
      SELECT
        plan,
        settings->'limits' as limits,
        usage->'current' as current_usage,
        usage->'monthly' as monthly_usage
      FROM tenants
      WHERE id = $1
    `

    const tenantResult = await executeQuery(usageQuery, [context.tenantId])
    const tenant = tenantResult.rows[0]

    const limits = tenant?.limits || {
      leads: 1000,
      campaigns: 10,
      exports: 50,
      ai_operations: 500
    }

    const currentUsage = tenant?.current_usage || {}
    const monthlyUsage = tenant?.monthly_usage || {}

    // Generate active alerts based on current usage
    const activeAlerts: UsageAlert[] = []

    // Check lead quota
    const leadCount = await executeQuery(
      'SELECT COUNT(*) as count FROM leads WHERE tenant_id = $1',
      [context.tenantId]
    )
    const currentLeads = parseInt(leadCount.rows[0]?.count) || 0
    const leadLimit = limits.leads || 1000
    const leadUsagePercent = (currentLeads / leadLimit) * 100

    if (leadUsagePercent >= 90) {
      activeAlerts.push({
        id: `lead_quota_${Date.now()}`,
        tenantId: context.tenantId,
        alertType: leadUsagePercent >= 100 ? 'quota_exceeded' : 'quota_warning',
        category: 'leads',
        severity: leadUsagePercent >= 100 ? 'critical' : 'high',
        title: leadUsagePercent >= 100 ? 'Lead Quota Exceeded' : 'Lead Quota Warning',
        message: `You have used ${currentLeads} of ${leadLimit} leads (${Math.round(leadUsagePercent)}%)`,
        threshold: 90,
        currentValue: leadUsagePercent,
        isActive: true,
        acknowledged: false,
        createdAt: new Date().toISOString()
      })
    }

    // Check monthly AI operations
    const aiUsageCount = parseInt(monthlyUsage.ai_operations) || 0
    const aiLimit = limits.ai_operations || 500
    const aiUsagePercent = (aiUsageCount / aiLimit) * 100

    if (aiUsagePercent >= 80) {
      activeAlerts.push({
        id: `ai_quota_${Date.now()}`,
        tenantId: context.tenantId,
        alertType: aiUsagePercent >= 100 ? 'quota_exceeded' : 'quota_warning',
        category: 'ai_operations',
        severity: aiUsagePercent >= 100 ? 'critical' : 'medium',
        title: aiUsagePercent >= 100 ? 'AI Operations Quota Exceeded' : 'AI Operations Quota Warning',
        message: `You have used ${aiUsageCount} of ${aiLimit} AI operations this month (${Math.round(aiUsagePercent)}%)`,
        threshold: 80,
        currentValue: aiUsagePercent,
        isActive: true,
        acknowledged: false,
        createdAt: new Date().toISOString()
      })
    }

    // Check monthly exports
    const exportCount = parseInt(monthlyUsage.exports) || 0
    const exportLimit = limits.exports || 50
    const exportUsagePercent = (exportCount / exportLimit) * 100

    if (exportUsagePercent >= 80) {
      activeAlerts.push({
        id: `export_quota_${Date.now()}`,
        tenantId: context.tenantId,
        alertType: exportUsagePercent >= 100 ? 'quota_exceeded' : 'quota_warning',
        category: 'exports',
        severity: exportUsagePercent >= 100 ? 'high' : 'medium',
        title: exportUsagePercent >= 100 ? 'Export Quota Exceeded' : 'Export Quota Warning',
        message: `You have used ${exportCount} of ${exportLimit} exports this month (${Math.round(exportUsagePercent)}%)`,
        threshold: 80,
        currentValue: exportUsagePercent,
        isActive: true,
        acknowledged: false,
        createdAt: new Date().toISOString()
      })
    }

    // Check for performance issues
    const lowQualityLeadsQuery = `
      SELECT COUNT(*) as count
      FROM leads
      WHERE tenant_id = $1
      AND quality_score < 50
      AND created_at >= CURRENT_DATE - INTERVAL '7 days'
    `

    const lowQualityResult = await executeQuery(lowQualityLeadsQuery, [context.tenantId])
    const lowQualityCount = parseInt(lowQualityResult.rows[0]?.count) || 0

    if (lowQualityCount > 10) {
      activeAlerts.push({
        id: `quality_issue_${Date.now()}`,
        tenantId: context.tenantId,
        alertType: 'performance_issue',
        category: 'leads',
        severity: 'medium',
        title: 'Lead Quality Issue Detected',
        message: `${lowQualityCount} low-quality leads detected in the last 7 days. Consider reviewing your lead sources.`,
        threshold: 10,
        currentValue: lowQualityCount,
        isActive: true,
        acknowledged: false,
        createdAt: new Date().toISOString()
      })
    }

    // Check for duplicate leads
    const duplicateLeadsQuery = `
      SELECT COUNT(*) as count
      FROM lead_duplicates
      WHERE tenant_id = $1
      AND status = 'detected'
      AND detected_at >= CURRENT_DATE - INTERVAL '7 days'
    `

    const duplicateResult = await executeQuery(duplicateLeadsQuery, [context.tenantId])
    const duplicateCount = parseInt(duplicateResult.rows[0]?.count) || 0

    if (duplicateCount > 5) {
      activeAlerts.push({
        id: `duplicate_issue_${Date.now()}`,
        tenantId: context.tenantId,
        alertType: 'performance_issue',
        category: 'leads',
        severity: 'low',
        title: 'Duplicate Leads Detected',
        message: `${duplicateCount} potential duplicate leads found. Review and merge to improve data quality.`,
        threshold: 5,
        currentValue: duplicateCount,
        isActive: true,
        acknowledged: false,
        createdAt: new Date().toISOString()
      })
    }

    // Get historical alerts from activity logs
    let whereClause = `WHERE tenant_id = $1 AND action LIKE 'alert_%'`
    let params = [context.tenantId]

    if (!includeAcknowledged) {
      whereClause += ` AND details->>'acknowledged' != 'true'`
    }

    if (severity) {
      whereClause += ` AND details->>'severity' = $${params.length + 1}`
      params.push(severity)
    }

    if (category) {
      whereClause += ` AND details->>'category' = $${params.length + 1}`
      params.push(category)
    }

    const historicalAlertsQuery = `
      SELECT *
      FROM tenant_activity_logs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT 50
    `

    const historicalResult = await executeQuery(historicalAlertsQuery, params)
    const historicalAlerts = historicalResult.rows.map(row => ({
      id: row.id,
      tenantId: row.tenant_id,
      alertType: row.details.alert_type,
      category: row.details.category,
      severity: row.details.severity,
      title: row.details.title,
      message: row.details.message,
      threshold: row.details.threshold,
      currentValue: row.details.current_value,
      isActive: row.details.is_active !== false,
      acknowledged: row.details.acknowledged === true,
      createdAt: row.created_at,
      acknowledgedAt: row.details.acknowledged_at,
      acknowledgedBy: row.details.acknowledged_by
    }))

    // Combine active and historical alerts
    const allAlerts = [...activeAlerts, ...historicalAlerts]

    // Filter by parameters
    let filteredAlerts = allAlerts
    if (severity) {
      filteredAlerts = filteredAlerts.filter(alert => alert.severity === severity)
    }
    if (category) {
      filteredAlerts = filteredAlerts.filter(alert => alert.category === category)
    }

    // Get alert summary
    const summary = {
      total: filteredAlerts.length,
      critical: filteredAlerts.filter(alert => alert.severity === 'critical' && alert.isActive).length,
      high: filteredAlerts.filter(alert => alert.severity === 'high' && alert.isActive).length,
      medium: filteredAlerts.filter(alert => alert.severity === 'medium' && alert.isActive).length,
      low: filteredAlerts.filter(alert => alert.severity === 'low' && alert.isActive).length,
      acknowledged: filteredAlerts.filter(alert => alert.acknowledged).length
    }

    return NextResponse.json({
      success: true,
      alerts: filteredAlerts.slice(0, 50), // Limit to 50 most recent
      summary,
      thresholds: {
        leads: { warning: 80, critical: 95 },
        ai_operations: { warning: 80, critical: 95 },
        exports: { warning: 80, critical: 95 },
        quality_score: { warning: 60, critical: 40 }
      }
    })

  } catch (error) {
    console.error('Alerts fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch alerts' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const body = await request.json()
    const { action, alertId, alertData } = body

    switch (action) {
      case 'acknowledge':
        if (!alertId) {
          return NextResponse.json(
            { error: 'Alert ID is required' },
            { status: 400 }
          )
        }

        // Update the alert in activity logs
        await executeQuery(`
          UPDATE tenant_activity_logs
          SET details = jsonb_set(
            jsonb_set(
              jsonb_set(
                details,
                '{acknowledged}',
                'true'::jsonb
              ),
              '{acknowledged_at}',
              $3::jsonb
            ),
            '{acknowledged_by}',
            $4::jsonb
          )
          WHERE id = $1 AND tenant_id = $2
        `, [
          alertId,
          context.tenantId,
          JSON.stringify(new Date().toISOString()),
          JSON.stringify(context.userId)
        ])

        await TenantSecurityMiddleware.logTenantActivity(
          context,
          'alert_acknowledged',
          'alert',
          alertId,
          { acknowledged_by: context.userId }
        )
        break

      case 'create_custom':
        if (!alertData) {
          return NextResponse.json(
            { error: 'Alert data is required' },
            { status: 400 }
          )
        }

        // Create custom alert
        await TenantSecurityMiddleware.logTenantActivity(
          context,
          'alert_created',
          'alert',
          undefined,
          {
            alert_type: alertData.alertType || 'custom',
            category: alertData.category,
            severity: alertData.severity,
            title: alertData.title,
            message: alertData.message,
            threshold: alertData.threshold,
            current_value: alertData.currentValue,
            is_active: true,
            acknowledged: false
          }
        )
        break

      case 'update_thresholds':
        if (context.userRole !== 'admin' && context.userRole !== 'super_admin') {
          return NextResponse.json(
            { error: 'Insufficient permissions' },
            { status: 403 }
          )
        }

        const { thresholds } = body
        await executeQuery(`
          UPDATE tenants
          SET settings = jsonb_set(
            COALESCE(settings, '{}'),
            '{alert_thresholds}',
            $2::jsonb
          )
          WHERE id = $1
        `, [context.tenantId, JSON.stringify(thresholds)])

        await TenantSecurityMiddleware.logTenantActivity(
          context,
          'alert_thresholds_updated',
          'settings',
          undefined,
          { new_thresholds: thresholds }
        )
        break

      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        )
    }

    return NextResponse.json({
      success: true,
      message: 'Alert action completed successfully'
    })

  } catch (error) {
    console.error('Alert action error:', error)
    return NextResponse.json(
      { error: 'Failed to process alert action' },
      { status: 500 }
    )
  }
}