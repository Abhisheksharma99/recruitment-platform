import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'

interface UsageMetrics {
  leads: {
    total: number
    created_this_month: number
    active: number
    qualified: number
    converted: number
  }
  campaigns: {
    total: number
    active: number
    completed: number
    success_rate: number
  }
  exports: {
    total_this_month: number
    remaining: number
  }
  ai_operations: {
    total_this_month: number
    remaining: number
    cost_estimate: number
  }
  storage: {
    total_records: number
    estimated_size_mb: number
  }
  activities: {
    total_this_month: number
    emails_sent: number
    calls_made: number
    meetings_scheduled: number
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
    const period = searchParams.get('period') || 'month' // month, quarter, year
    const detailed = searchParams.get('detailed') === 'true'

    // Get current month date range
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0)

    // Get tenant settings and limits
    const tenantQuery = `
      SELECT
        plan,
        settings->'limits' as limits,
        usage->'current' as current_usage,
        usage->'monthly' as monthly_usage,
        created_at
      FROM tenants
      WHERE id = $1
    `

    const tenantResult = await executeQuery(tenantQuery, [context.tenantId])
    const tenant = tenantResult.rows[0]

    const limits = tenant?.limits || {
      leads: 1000,
      campaigns: 10,
      exports: 50,
      ai_operations: 500
    }

    const currentUsage = tenant?.current_usage || {}
    const monthlyUsage = tenant?.monthly_usage || {}

    // Get detailed lead metrics
    const leadMetricsQuery = `
      SELECT
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE created_at >= $2) as created_this_month,
        COUNT(*) FILTER (WHERE created_at >= $3) as created_last_month,
        COUNT(*) FILTER (WHERE status IN ('new', 'contacted', 'qualified')) as active_leads,
        COUNT(*) FILTER (WHERE status = 'qualified') as qualified_leads,
        COUNT(*) FILTER (WHERE status = 'closed_won') as converted_leads,
        COUNT(*) FILTER (WHERE priority = 'high') as high_priority,
        AVG(quality_score) as avg_quality_score,
        COUNT(*) FILTER (WHERE assigned_to IS NOT NULL) as assigned_leads
      FROM leads
      WHERE tenant_id = $1
    `

    const leadMetrics = await executeQuery(leadMetricsQuery, [
      context.tenantId,
      startOfMonth.toISOString(),
      startOfLastMonth.toISOString()
    ])
    const leadStats = leadMetrics.rows[0]

    // Get campaign metrics
    const campaignMetricsQuery = `
      SELECT
        COUNT(*) as total_campaigns,
        COUNT(*) FILTER (WHERE status = 'active') as active_campaigns,
        COUNT(*) FILTER (WHERE status = 'completed') as completed_campaigns,
        COUNT(*) FILTER (WHERE status = 'paused') as paused_campaigns,
        AVG(CASE WHEN target_leads > 0 THEN (converted_leads::float / target_leads) * 100 ELSE 0 END) as avg_success_rate
      FROM campaigns
      WHERE tenant_id = $1
    `

    const campaignMetrics = await executeQuery(campaignMetricsQuery, [context.tenantId])
    const campaignStats = campaignMetrics.rows[0]

    // Get activity metrics
    const activityMetricsQuery = `
      SELECT
        COUNT(*) as total_activities,
        COUNT(*) FILTER (WHERE activity_type = 'email_sent') as emails_sent,
        COUNT(*) FILTER (WHERE activity_type = 'phone_call') as calls_made,
        COUNT(*) FILTER (WHERE activity_type = 'meeting_scheduled') as meetings_scheduled,
        COUNT(*) FILTER (WHERE created_at >= $2) as activities_this_month
      FROM lead_activities
      WHERE tenant_id = $1
    `

    const activityMetrics = await executeQuery(activityMetricsQuery, [
      context.tenantId,
      startOfMonth.toISOString()
    ])
    const activityStats = activityMetrics.rows[0]

    // Get storage estimates
    const storageQuery = `
      SELECT
        (SELECT COUNT(*) FROM leads WHERE tenant_id = $1) +
        (SELECT COUNT(*) FROM lead_activities WHERE tenant_id = $1) +
        (SELECT COUNT(*) FROM campaigns WHERE tenant_id = $1) +
        (SELECT COUNT(*) FROM lead_sharing WHERE tenant_id = $1) as total_records
    `

    const storageResult = await executeQuery(storageQuery, [context.tenantId])
    const totalRecords = parseInt(storageResult.rows[0]?.total_records) || 0
    const estimatedSizeMB = Math.round((totalRecords * 2) / 1024) // Rough estimate

    // Get AI usage and cost estimates
    const aiUsageQuery = `
      SELECT
        COUNT(*) as total_operations,
        SUM(CASE WHEN operation_type = 'lead_scoring' THEN 1 ELSE 0 END) as scoring_operations,
        SUM(CASE WHEN operation_type = 'lead_analysis' THEN 1 ELSE 0 END) as analysis_operations,
        SUM(CASE WHEN operation_type = 'deduplication' THEN 1 ELSE 0 END) as dedup_operations,
        SUM(tokens_used) as total_tokens,
        AVG(processing_time_ms) as avg_processing_time
      FROM ai_usage_logs
      WHERE tenant_id = $1 AND created_at >= $2
    `

    const aiUsageResult = await executeQuery(aiUsageQuery, [
      context.tenantId,
      startOfMonth.toISOString()
    ])
    const aiStats = aiUsageResult.rows[0]

    // Calculate cost estimate (rough estimate: $0.002 per 1000 tokens)
    const totalTokens = parseInt(aiStats?.total_tokens) || 0
    const costEstimate = (totalTokens / 1000) * 0.002

    // Build usage metrics
    const usage: UsageMetrics = {
      leads: {
        total: parseInt(leadStats.total_leads) || 0,
        created_this_month: parseInt(leadStats.created_this_month) || 0,
        active: parseInt(leadStats.active_leads) || 0,
        qualified: parseInt(leadStats.qualified_leads) || 0,
        converted: parseInt(leadStats.converted_leads) || 0
      },
      campaigns: {
        total: parseInt(campaignStats.total_campaigns) || 0,
        active: parseInt(campaignStats.active_campaigns) || 0,
        completed: parseInt(campaignStats.completed_campaigns) || 0,
        success_rate: parseFloat(campaignStats.avg_success_rate) || 0
      },
      exports: {
        total_this_month: parseInt(monthlyUsage.exports) || 0,
        remaining: Math.max(0, (limits.exports || 50) - (parseInt(monthlyUsage.exports) || 0))
      },
      ai_operations: {
        total_this_month: parseInt(aiStats?.total_operations) || 0,
        remaining: Math.max(0, (limits.ai_operations || 500) - (parseInt(aiStats?.total_operations) || 0)),
        cost_estimate: costEstimate
      },
      storage: {
        total_records: totalRecords,
        estimated_size_mb: estimatedSizeMB
      },
      activities: {
        total_this_month: parseInt(activityStats.activities_this_month) || 0,
        emails_sent: parseInt(activityStats.emails_sent) || 0,
        calls_made: parseInt(activityStats.calls_made) || 0,
        meetings_scheduled: parseInt(activityStats.meetings_scheduled) || 0
      }
    }

    // Get historical trends if detailed view requested
    let trends = null
    if (detailed) {
      const trendsQuery = `
        SELECT
          DATE_TRUNC('day', created_at) as date,
          COUNT(*) as leads_created
        FROM leads
        WHERE tenant_id = $1
        AND created_at >= $2
        GROUP BY DATE_TRUNC('day', created_at)
        ORDER BY date DESC
        LIMIT 30
      `

      const trendsResult = await executeQuery(trendsQuery, [
        context.tenantId,
        new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() // Last 30 days
      ])

      trends = {
        lead_creation: trendsResult.rows.map(row => ({
          date: row.date,
          count: parseInt(row.leads_created)
        }))
      }
    }

    // Calculate usage percentages
    const usagePercentages = {
      leads: Math.round((usage.leads.total / (limits.leads || 1000)) * 100),
      exports: Math.round((usage.exports.total_this_month / (limits.exports || 50)) * 100),
      ai_operations: Math.round((usage.ai_operations.total_this_month / (limits.ai_operations || 500)) * 100)
    }

    // Generate recommendations
    const recommendations = []

    if (usagePercentages.leads > 80) {
      recommendations.push({
        type: 'warning',
        category: 'leads',
        message: 'You are approaching your lead limit. Consider upgrading your plan.',
        action: 'upgrade_plan'
      })
    }

    if (usage.leads.qualified / usage.leads.total < 0.2) {
      recommendations.push({
        type: 'suggestion',
        category: 'quality',
        message: 'Your lead qualification rate is low. Consider refining your lead sources.',
        action: 'improve_sources'
      })
    }

    if (usage.campaigns.success_rate < 10) {
      recommendations.push({
        type: 'suggestion',
        category: 'campaigns',
        message: 'Campaign success rate is below average. Review your targeting and messaging.',
        action: 'optimize_campaigns'
      })
    }

    return NextResponse.json({
      success: true,
      usage,
      limits,
      usagePercentages,
      trends,
      recommendations,
      plan: tenant?.plan || 'free',
      billingCycle: {
        current: {
          start: startOfMonth.toISOString(),
          end: new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString()
        },
        previous: {
          start: startOfLastMonth.toISOString(),
          end: endOfLastMonth.toISOString()
        }
      }
    })

  } catch (error) {
    console.error('Usage monitoring error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch usage metrics' },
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
    const { action, category, value } = body

    // Handle usage updates
    switch (action) {
      case 'increment_usage':
        await TenantSecurityMiddleware.incrementTenantUsage(
          context.tenantId,
          category,
          value || 1
        )
        break

      case 'reset_monthly':
        if (context.userRole !== 'admin' && context.userRole !== 'super_admin') {
          return NextResponse.json(
            { error: 'Insufficient permissions' },
            { status: 403 }
          )
        }

        await executeQuery(`
          UPDATE tenants
          SET usage = jsonb_set(
            COALESCE(usage, '{}'),
            '{monthly}',
            '{}'::jsonb
          )
          WHERE id = $1
        `, [context.tenantId])
        break

      case 'set_limits':
        if (context.userRole !== 'admin' && context.userRole !== 'super_admin') {
          return NextResponse.json(
            { error: 'Insufficient permissions' },
            { status: 403 }
          )
        }

        const { limits } = body
        await executeQuery(`
          UPDATE tenants
          SET settings = jsonb_set(
            COALESCE(settings, '{}'),
            '{limits}',
            $2::jsonb
          )
          WHERE id = $1
        `, [context.tenantId, JSON.stringify(limits)])
        break

      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        )
    }

    // Log the usage update
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      `usage_${action}`,
      'usage',
      undefined,
      { category, value, action }
    )

    return NextResponse.json({
      success: true,
      message: 'Usage updated successfully'
    })

  } catch (error) {
    console.error('Usage update error:', error)
    return NextResponse.json(
      { error: 'Failed to update usage' },
      { status: 500 }
    )
  }
}