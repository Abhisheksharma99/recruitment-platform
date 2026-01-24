import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// GET /api/super-admin/reports - Get available report types
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const reportTypes = [
      {
        id: 'tenants-overview',
        name: 'Tenants Overview Report',
        description: 'Comprehensive overview of all tenants, subscriptions, and activity',
        category: 'tenants',
        exportFormats: ['csv', 'xlsx', 'pdf']
      },
      {
        id: 'revenue-analysis',
        name: 'Revenue Analysis Report',
        description: 'Detailed revenue breakdown by plan, billing cycle, and time period',
        category: 'revenue',
        exportFormats: ['csv', 'xlsx', 'pdf']
      },
      {
        id: 'user-activity',
        name: 'User Activity Report',
        description: 'User engagement metrics, login patterns, and activity levels',
        category: 'users',
        exportFormats: ['csv', 'xlsx']
      },
      {
        id: 'subscription-health',
        name: 'Subscription Health Report',
        description: 'Subscription status, upcoming renewals, cancellations, and churn risk',
        category: 'subscriptions',
        exportFormats: ['csv', 'xlsx', 'pdf']
      },
      {
        id: 'feature-adoption',
        name: 'Feature Adoption Report',
        description: 'Feature usage across tenants, adoption rates, and trends',
        category: 'features',
        exportFormats: ['csv', 'xlsx']
      },
      {
        id: 'system-audit',
        name: 'System Audit Report',
        description: 'Security events, critical actions, and audit trail',
        category: 'security',
        exportFormats: ['csv', 'xlsx', 'pdf']
      },
      {
        id: 'job-analytics',
        name: 'Job Analytics Report',
        description: 'Job postings, applications, hiring metrics across all tenants',
        category: 'jobs',
        exportFormats: ['csv', 'xlsx']
      },
      {
        id: 'growth-metrics',
        name: 'Growth Metrics Report',
        description: 'Platform growth trends, retention, churn, and expansion',
        category: 'growth',
        exportFormats: ['csv', 'xlsx', 'pdf']
      }
    ]

    return NextResponse.json({ reportTypes })
  } catch (error) {
    console.error('Error fetching report types:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/super-admin/reports - Generate a report
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { reportType, dateFrom, dateTo, filters } = body

    if (!reportType) {
      return NextResponse.json({
        error: 'Missing required field: reportType'
      }, { status: 400 })
    }

    let reportData: any = {}

    switch (reportType) {
      case 'tenants-overview':
        reportData = await generateTenantsOverviewReport(dateFrom, dateTo, filters)
        break

      case 'revenue-analysis':
        reportData = await generateRevenueAnalysisReport(dateFrom, dateTo, filters)
        break

      case 'user-activity':
        reportData = await generateUserActivityReport(dateFrom, dateTo, filters)
        break

      case 'subscription-health':
        reportData = await generateSubscriptionHealthReport(dateFrom, dateTo, filters)
        break

      case 'feature-adoption':
        reportData = await generateFeatureAdoptionReport(dateFrom, dateTo, filters)
        break

      case 'system-audit':
        reportData = await generateSystemAuditReport(dateFrom, dateTo, filters)
        break

      case 'job-analytics':
        reportData = await generateJobAnalyticsReport(dateFrom, dateTo, filters)
        break

      case 'growth-metrics':
        reportData = await generateGrowthMetricsReport(dateFrom, dateTo, filters)
        break

      default:
        return NextResponse.json({
          error: `Unsupported report type: ${reportType}`
        }, { status: 400 })
    }

    // Log report generation
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      'REPORT_GENERATED',
      `Generated ${reportType} report`,
      authResult.user?.email,
      'low',
      req.headers.get('x-forwarded-for') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ reportType, dateFrom, dateTo, filters })
    ])

    return NextResponse.json({
      success: true,
      reportType,
      generatedAt: new Date().toISOString(),
      dateRange: { from: dateFrom, to: dateTo },
      data: reportData
    })
  } catch (error) {
    console.error('Error generating report:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function generateTenantsOverviewReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const whereConditions = ['1=1']
  const params: any[] = []

  if (dateFrom) {
    whereConditions.push(`t.created_at >= $${params.length + 1}`)
    params.push(dateFrom)
  }

  if (dateTo) {
    whereConditions.push(`t.created_at <= $${params.length + 1}`)
    params.push(dateTo)
  }

  if (filters?.status) {
    whereConditions.push(`t.is_active = $${params.length + 1}`)
    params.push(filters.status === 'active')
  }

  const result = await executeQuery(`
    SELECT
      t.id,
      t.company_name as "companyName",
      t.website,
      t.is_active as "isActive",
      t.created_at as "createdAt",
      COALESCE(s.plan, 'free') as plan,
      s.billing_cycle as "billingCycle",
      s.status as "subscriptionStatus",
      s.next_billing_date as "nextBillingDate",
      s.price,
      (SELECT COUNT(*) FROM users WHERE tenant_id = t.id) as "userCount",
      (SELECT COUNT(*) FROM jobs WHERE tenant_id = t.id) as "jobCount",
      (SELECT COUNT(*) FROM job_applications WHERE job_id IN (SELECT id FROM jobs WHERE tenant_id = t.id)) as "applicationCount"
    FROM tenants t
    LEFT JOIN subscriptions s ON s.tenant_id = t.id
    WHERE ${whereConditions.join(' AND ')}
    ORDER BY t.created_at DESC
  `, params)

  return {
    tenants: result.rows,
    summary: {
      totalTenants: result.rows.length,
      activeTenants: result.rows.filter((t: any) => t.isActive).length,
      inactiveTenants: result.rows.filter((t: any) => !t.isActive).length,
      totalUsers: result.rows.reduce((sum: number, t: any) => sum + parseInt(t.userCount), 0),
      totalJobs: result.rows.reduce((sum: number, t: any) => sum + parseInt(t.jobCount), 0),
      totalApplications: result.rows.reduce((sum: number, t: any) => sum + parseInt(t.applicationCount), 0)
    }
  }
}

async function generateRevenueAnalysisReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const result = await executeQuery(`
    SELECT
      s.plan,
      s.billing_cycle as "billingCycle",
      s.status,
      COUNT(*) as count,
      SUM(s.price) as "totalRevenue",
      AVG(s.price) as "averagePrice",
      MIN(s.price) as "minPrice",
      MAX(s.price) as "maxPrice"
    FROM subscriptions s
    WHERE 1=1
      ${dateFrom ? `AND s.created_at >= '${dateFrom}'` : ''}
      ${dateTo ? `AND s.created_at <= '${dateTo}'` : ''}
    GROUP BY s.plan, s.billing_cycle, s.status
    ORDER BY s.plan, s.billing_cycle
  `)

  const monthlyRevenue = await executeQuery(`
    SELECT
      COALESCE(SUM(CASE
        WHEN billing_cycle = 'monthly' THEN price
        WHEN billing_cycle = 'annual' THEN price / 12
      END), 0) as "monthlyRecurringRevenue"
    FROM subscriptions
    WHERE status = 'active'
  `)

  const annualRevenue = await executeQuery(`
    SELECT
      COALESCE(SUM(CASE
        WHEN billing_cycle = 'annual' THEN price
        WHEN billing_cycle = 'monthly' THEN price * 12
      END), 0) as "annualRecurringRevenue"
    FROM subscriptions
    WHERE status = 'active'
  `)

  return {
    breakdown: result.rows,
    summary: {
      monthlyRecurringRevenue: parseFloat(monthlyRevenue.rows[0].monthlyRecurringRevenue).toFixed(2),
      annualRecurringRevenue: parseFloat(annualRevenue.rows[0].annualRecurringRevenue).toFixed(2),
      totalSubscriptions: result.rows.reduce((sum: number, r: any) => sum + parseInt(r.count), 0)
    }
  }
}

async function generateUserActivityReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const result = await executeQuery(`
    SELECT
      u.id,
      u.email,
      u.name,
      u.role,
      u.is_active as "isActive",
      u.created_at as "createdAt",
      u.last_login_at as "lastLoginAt",
      t.company_name as "tenantName",
      (SELECT COUNT(*) FROM audit_logs WHERE user_id = u.id) as "activityCount",
      (SELECT COUNT(*) FROM login_attempts WHERE email = u.email AND success = true) as "successfulLogins",
      (SELECT COUNT(*) FROM login_attempts WHERE email = u.email AND success = false) as "failedLogins"
    FROM users u
    LEFT JOIN tenants t ON t.id = u.tenant_id
    WHERE u.role != 'super_admin'
      ${dateFrom ? `AND u.created_at >= '${dateFrom}'` : ''}
      ${dateTo ? `AND u.created_at <= '${dateTo}'` : ''}
    ORDER BY u.last_login_at DESC NULLS LAST
  `)

  return {
    users: result.rows,
    summary: {
      totalUsers: result.rows.length,
      activeUsers: result.rows.filter((u: any) => u.isActive).length,
      usersWithActivity: result.rows.filter((u: any) => parseInt(u.activityCount) > 0).length,
      totalLogins: result.rows.reduce((sum: number, u: any) => sum + parseInt(u.successfulLogins), 0),
      totalActivities: result.rows.reduce((sum: number, u: any) => sum + parseInt(u.activityCount), 0)
    }
  }
}

async function generateSubscriptionHealthReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const result = await executeQuery(`
    SELECT
      s.id,
      t.company_name as "tenantName",
      s.plan,
      s.billing_cycle as "billingCycle",
      s.status,
      s.price,
      s.start_date as "startDate",
      s.next_billing_date as "nextBillingDate",
      s.trial_end_date as "trialEndDate",
      s.created_at as "createdAt",
      s.updated_at as "updatedAt",
      CASE
        WHEN s.next_billing_date < CURRENT_DATE THEN 'Overdue'
        WHEN s.next_billing_date < CURRENT_DATE + INTERVAL '7 days' THEN 'Due Soon'
        WHEN s.status = 'trial' AND s.trial_end_date < CURRENT_DATE + INTERVAL '3 days' THEN 'Trial Ending'
        ELSE 'Healthy'
      END as health
    FROM subscriptions s
    JOIN tenants t ON t.id = s.tenant_id
    WHERE 1=1
      ${dateFrom ? `AND s.created_at >= '${dateFrom}'` : ''}
      ${dateTo ? `AND s.created_at <= '${dateTo}'` : ''}
    ORDER BY
      CASE
        WHEN s.next_billing_date < CURRENT_DATE THEN 1
        WHEN s.next_billing_date < CURRENT_DATE + INTERVAL '7 days' THEN 2
        ELSE 3
      END,
      s.next_billing_date
  `)

  return {
    subscriptions: result.rows,
    summary: {
      total: result.rows.length,
      overdue: result.rows.filter((s: any) => s.health === 'Overdue').length,
      dueSoon: result.rows.filter((s: any) => s.health === 'Due Soon').length,
      trialEnding: result.rows.filter((s: any) => s.health === 'Trial Ending').length,
      healthy: result.rows.filter((s: any) => s.health === 'Healthy').length
    }
  }
}

async function generateFeatureAdoptionReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const result = await executeQuery(`
    SELECT
      tf.feature_id as "featureId",
      COUNT(DISTINCT tf.tenant_id) as "tenantsUsing",
      COUNT(DISTINCT tf.tenant_id)::float / NULLIF((SELECT COUNT(*) FROM tenants WHERE is_active = true), 0) * 100 as "adoptionRate",
      MIN(tf.enabled_at) as "firstEnabledAt",
      MAX(tf.enabled_at) as "lastEnabledAt"
    FROM tenant_features tf
    WHERE tf.enabled = true
      ${dateFrom ? `AND tf.enabled_at >= '${dateFrom}'` : ''}
      ${dateTo ? `AND tf.enabled_at <= '${dateTo}'` : ''}
    GROUP BY tf.feature_id
    ORDER BY "adoptionRate" DESC
  `)

  return {
    features: result.rows,
    summary: {
      totalFeatures: result.rows.length,
      averageAdoption: result.rows.length > 0
        ? (result.rows.reduce((sum: number, f: any) => sum + parseFloat(f.adoptionRate), 0) / result.rows.length).toFixed(1)
        : '0'
    }
  }
}

async function generateSystemAuditReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const whereConditions = ['1=1']
  const params: any[] = []

  if (dateFrom) {
    whereConditions.push(`created_at >= $${params.length + 1}`)
    params.push(dateFrom)
  }

  if (dateTo) {
    whereConditions.push(`created_at <= $${params.length + 1}`)
    params.push(dateTo)
  }

  if (filters?.severity) {
    whereConditions.push(`severity = $${params.length + 1}`)
    params.push(filters.severity)
  }

  const result = await executeQuery(`
    SELECT
      id,
      action,
      description,
      user_email as "userEmail",
      severity,
      ip_address as "ipAddress",
      user_agent as "userAgent",
      created_at as "createdAt"
    FROM audit_logs
    WHERE ${whereConditions.join(' AND ')}
    ORDER BY created_at DESC
    LIMIT 1000
  `, params)

  return {
    logs: result.rows,
    summary: {
      total: result.rows.length,
      bySeverity: {
        critical: result.rows.filter((l: any) => l.severity === 'critical').length,
        high: result.rows.filter((l: any) => l.severity === 'high').length,
        medium: result.rows.filter((l: any) => l.severity === 'medium').length,
        low: result.rows.filter((l: any) => l.severity === 'low').length
      }
    }
  }
}

async function generateJobAnalyticsReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const result = await executeQuery(`
    SELECT
      t.company_name as "tenantName",
      COUNT(DISTINCT j.id) as "totalJobs",
      COUNT(DISTINCT j.id) FILTER (WHERE j.status = 'open') as "openJobs",
      COUNT(DISTINCT j.id) FILTER (WHERE j.status = 'closed') as "closedJobs",
      COUNT(DISTINCT ja.id) as "totalApplications",
      COUNT(DISTINCT ja.id) FILTER (WHERE ja.status = 'accepted') as "acceptedApplications",
      COUNT(DISTINCT ja.id) FILTER (WHERE ja.status = 'rejected') as "rejectedApplications",
      AVG(CASE WHEN j.status = 'closed' THEN
        EXTRACT(EPOCH FROM (j.updated_at - j.created_at)) / 86400
      END) as "avgDaysToClose"
    FROM tenants t
    LEFT JOIN jobs j ON j.tenant_id = t.id
    LEFT JOIN job_applications ja ON ja.job_id = j.id
    WHERE 1=1
      ${dateFrom ? `AND j.created_at >= '${dateFrom}'` : ''}
      ${dateTo ? `AND j.created_at <= '${dateTo}'` : ''}
    GROUP BY t.id, t.company_name
    HAVING COUNT(DISTINCT j.id) > 0
    ORDER BY "totalJobs" DESC
  `)

  return {
    tenants: result.rows,
    summary: {
      totalJobs: result.rows.reduce((sum: number, t: any) => sum + parseInt(t.totalJobs), 0),
      totalApplications: result.rows.reduce((sum: number, t: any) => sum + parseInt(t.totalApplications), 0),
      averageDaysToClose: result.rows.length > 0
        ? (result.rows.reduce((sum: number, t: any) => sum + (parseFloat(t.avgDaysToClose) || 0), 0) / result.rows.length).toFixed(1)
        : '0'
    }
  }
}

async function generateGrowthMetricsReport(dateFrom?: string, dateTo?: string, filters?: any) {
  const result = await executeQuery(`
    SELECT
      DATE_TRUNC('month', created_at) as month,
      COUNT(*) as "newTenants",
      COUNT(*) FILTER (WHERE is_active = true) as "activeTenants"
    FROM tenants
    WHERE 1=1
      ${dateFrom ? `AND created_at >= '${dateFrom}'` : ''}
      ${dateTo ? `AND created_at <= '${dateTo}'` : ''}
    GROUP BY DATE_TRUNC('month', created_at)
    ORDER BY month DESC
  `)

  return {
    monthlyGrowth: result.rows,
    summary: {
      totalPeriods: result.rows.length,
      totalNewTenants: result.rows.reduce((sum: number, m: any) => sum + parseInt(m.newTenants), 0),
      averagePerMonth: result.rows.length > 0
        ? (result.rows.reduce((sum: number, m: any) => sum + parseInt(m.newTenants), 0) / result.rows.length).toFixed(1)
        : '0'
    }
  }
}
