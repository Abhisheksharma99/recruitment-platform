import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// GET /api/super-admin/analytics/realtime - Get real-time analytics
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const timeRange = searchParams.get('timeRange') || '30' // days

    // Calculate date ranges
    const now = new Date()
    const rangeStart = new Date(now.getTime() - parseInt(timeRange) * 24 * 60 * 60 * 1000)
    const previousRangeStart = new Date(rangeStart.getTime() - parseInt(timeRange) * 24 * 60 * 60 * 1000)

    // Run all analytics queries in parallel
    const [
      tenantStats,
      userStats,
      revenueStats,
      jobStats,
      applicationStats,
      testStats,
      interviewStats,
      growthMetrics,
      featureAdoption,
      systemHealth
    ] = await Promise.all([
      getTenantStats(rangeStart, previousRangeStart),
      getUserStats(rangeStart, previousRangeStart),
      getRevenueStats(rangeStart, previousRangeStart),
      getJobStats(rangeStart, previousRangeStart),
      getApplicationStats(rangeStart, previousRangeStart),
      getTestStats(rangeStart, previousRangeStart),
      getInterviewStats(rangeStart, previousRangeStart),
      getGrowthMetrics(rangeStart, previousRangeStart),
      getFeatureAdoption(),
      getSystemHealth()
    ])

    return NextResponse.json({
      timeRange: parseInt(timeRange),
      generatedAt: now.toISOString(),
      tenantStats,
      userStats,
      revenueStats,
      jobStats,
      applicationStats,
      testStats,
      interviewStats,
      growthMetrics,
      featureAdoption,
      systemHealth
    })
  } catch (error) {
    console.error('Error fetching real-time analytics:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function getTenantStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COUNT(*) FILTER (WHERE created_at >= $1) as new_tenants,
      COUNT(*) FILTER (WHERE created_at >= $2 AND created_at < $1) as previous_new_tenants,
      COUNT(*) as total_tenants,
      COUNT(*) FILTER (WHERE is_active = true) as active_tenants,
      COUNT(*) FILTER (WHERE is_active = false) as suspended_tenants,
      COUNT(*) FILTER (WHERE created_at >= $1 AND created_at < NOW() - INTERVAL '7 days') as trial_tenants
    FROM tenants
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.previous_new_tenants > 0
    ? ((row.new_tenants - row.previous_new_tenants) / row.previous_new_tenants * 100).toFixed(1)
    : '0'

  return {
    total: parseInt(row.total_tenants),
    active: parseInt(row.active_tenants),
    suspended: parseInt(row.suspended_tenants),
    trial: parseInt(row.trial_tenants),
    newThisPeriod: parseInt(row.new_tenants),
    growth: parseFloat(growth)
  }
}

async function getUserStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COUNT(*) as total_users,
      COUNT(*) FILTER (WHERE created_at >= $1) as new_users,
      COUNT(*) FILTER (WHERE created_at >= $2 AND created_at < $1) as previous_new_users,
      COUNT(*) FILTER (WHERE role = 'admin') as admins,
      COUNT(*) FILTER (WHERE role = 'recruiter') as recruiters,
      COUNT(*) FILTER (WHERE role = 'candidate') as candidates,
      COUNT(*) FILTER (WHERE is_active = true) as active_users,
      COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '7 days') as active_last_7_days,
      COUNT(*) FILTER (WHERE last_login_at >= NOW() - INTERVAL '30 days') as active_last_30_days
    FROM users
    WHERE role != 'super_admin'
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.previous_new_users > 0
    ? ((row.new_users - row.previous_new_users) / row.previous_new_users * 100).toFixed(1)
    : '0'

  return {
    total: parseInt(row.total_users),
    newThisPeriod: parseInt(row.new_users),
    growth: parseFloat(growth),
    byRole: {
      admins: parseInt(row.admins),
      recruiters: parseInt(row.recruiters),
      candidates: parseInt(row.candidates)
    },
    active: parseInt(row.active_users),
    activeLast7Days: parseInt(row.active_last_7_days),
    activeLast30Days: parseInt(row.active_last_30_days)
  }
}

async function getRevenueStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COALESCE(SUM(CASE
        WHEN s.billing_cycle = 'monthly' THEN s.price
        WHEN s.billing_cycle = 'annual' THEN s.price / 12
        ELSE 0
      END), 0) as monthly_revenue,
      COALESCE(SUM(CASE
        WHEN s.billing_cycle = 'annual' THEN s.price
        WHEN s.billing_cycle = 'monthly' THEN s.price * 12
        ELSE 0
      END), 0) as annual_revenue,
      COUNT(*) FILTER (WHERE s.status = 'active') as active_subscriptions,
      COUNT(*) FILTER (WHERE s.status = 'trial') as trial_subscriptions,
      COUNT(*) FILTER (WHERE s.status = 'cancelled') as cancelled_subscriptions,
      COUNT(*) FILTER (WHERE s.next_billing_date < NOW()) as overdue_subscriptions,
      COALESCE(SUM(CASE
        WHEN s.created_at >= $1 AND s.billing_cycle = 'monthly' THEN s.price
        WHEN s.created_at >= $1 AND s.billing_cycle = 'annual' THEN s.price / 12
        ELSE 0
      END), 0) as new_revenue_this_period,
      COALESCE(SUM(CASE
        WHEN s.created_at >= $2 AND s.created_at < $1 AND s.billing_cycle = 'monthly' THEN s.price
        WHEN s.created_at >= $2 AND s.created_at < $1 AND s.billing_cycle = 'annual' THEN s.price / 12
        ELSE 0
      END), 0) as new_revenue_previous_period
    FROM subscriptions s
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.new_revenue_previous_period > 0
    ? ((row.new_revenue_this_period - row.new_revenue_previous_period) / row.new_revenue_previous_period * 100).toFixed(1)
    : '0'

  return {
    monthlyRevenue: parseFloat(row.monthly_revenue).toFixed(2),
    annualRevenue: parseFloat(row.annual_revenue).toFixed(2),
    growth: parseFloat(growth),
    activeSubscriptions: parseInt(row.active_subscriptions),
    trialSubscriptions: parseInt(row.trial_subscriptions),
    cancelledSubscriptions: parseInt(row.cancelled_subscriptions),
    overduePayments: parseInt(row.overdue_subscriptions)
  }
}

async function getJobStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COUNT(*) as total_jobs,
      COUNT(*) FILTER (WHERE created_at >= $1) as new_jobs,
      COUNT(*) FILTER (WHERE created_at >= $2 AND created_at < $1) as previous_new_jobs,
      COUNT(*) FILTER (WHERE status = 'open') as open_jobs,
      COUNT(*) FILTER (WHERE status = 'closed') as closed_jobs,
      COUNT(*) FILTER (WHERE status = 'draft') as draft_jobs,
      AVG(CASE WHEN status = 'closed' THEN
        EXTRACT(EPOCH FROM (updated_at - created_at)) / 86400
      END) as avg_days_to_close
    FROM jobs
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.previous_new_jobs > 0
    ? ((row.new_jobs - row.previous_new_jobs) / row.previous_new_jobs * 100).toFixed(1)
    : '0'

  return {
    total: parseInt(row.total_jobs),
    newThisPeriod: parseInt(row.new_jobs),
    growth: parseFloat(growth),
    open: parseInt(row.open_jobs),
    closed: parseInt(row.closed_jobs),
    draft: parseInt(row.draft_jobs),
    avgDaysToClose: row.avg_days_to_close ? parseFloat(row.avg_days_to_close).toFixed(1) : '0'
  }
}

async function getApplicationStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COUNT(*) as total_applications,
      COUNT(*) FILTER (WHERE created_at >= $1) as new_applications,
      COUNT(*) FILTER (WHERE created_at >= $2 AND created_at < $1) as previous_new_applications,
      COUNT(*) FILTER (WHERE status = 'pending') as pending,
      COUNT(*) FILTER (WHERE status = 'reviewing') as reviewing,
      COUNT(*) FILTER (WHERE status = 'interviewed') as interviewed,
      COUNT(*) FILTER (WHERE status = 'accepted') as accepted,
      COUNT(*) FILTER (WHERE status = 'rejected') as rejected
    FROM job_applications
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.previous_new_applications > 0
    ? ((row.new_applications - row.previous_new_applications) / row.previous_new_applications * 100).toFixed(1)
    : '0'

  return {
    total: parseInt(row.total_applications),
    newThisPeriod: parseInt(row.new_applications),
    growth: parseFloat(growth),
    byStatus: {
      pending: parseInt(row.pending),
      reviewing: parseInt(row.reviewing),
      interviewed: parseInt(row.interviewed),
      accepted: parseInt(row.accepted),
      rejected: parseInt(row.rejected)
    }
  }
}

async function getTestStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COUNT(*) as total_tests,
      COUNT(*) FILTER (WHERE created_at >= $1) as new_tests,
      COUNT(*) FILTER (WHERE created_at >= $2 AND created_at < $1) as previous_new_tests,
      COUNT(*) FILTER (WHERE status = 'assigned') as assigned,
      COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
      COUNT(*) FILTER (WHERE status = 'completed') as completed,
      AVG(CASE WHEN status = 'completed' AND score IS NOT NULL THEN score END) as avg_score
    FROM candidate_tests
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.previous_new_tests > 0
    ? ((row.new_tests - row.previous_new_tests) / row.previous_new_tests * 100).toFixed(1)
    : '0'

  return {
    total: parseInt(row.total_tests),
    newThisPeriod: parseInt(row.new_tests),
    growth: parseFloat(growth),
    assigned: parseInt(row.assigned),
    inProgress: parseInt(row.in_progress),
    completed: parseInt(row.completed),
    avgScore: row.avg_score ? parseFloat(row.avg_score).toFixed(1) : '0'
  }
}

async function getInterviewStats(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      COUNT(*) as total_interviews,
      COUNT(*) FILTER (WHERE created_at >= $1) as new_interviews,
      COUNT(*) FILTER (WHERE created_at >= $2 AND created_at < $1) as previous_new_interviews,
      COUNT(*) FILTER (WHERE status = 'scheduled') as scheduled,
      COUNT(*) FILTER (WHERE status = 'completed') as completed,
      COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled
    FROM interviews
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]
  const growth = row.previous_new_interviews > 0
    ? ((row.new_interviews - row.previous_new_interviews) / row.previous_new_interviews * 100).toFixed(1)
    : '0'

  return {
    total: parseInt(row.total_interviews),
    newThisPeriod: parseInt(row.new_interviews),
    growth: parseFloat(growth),
    scheduled: parseInt(row.scheduled),
    completed: parseInt(row.completed),
    cancelled: parseInt(row.cancelled)
  }
}

async function getGrowthMetrics(rangeStart: Date, previousRangeStart: Date) {
  const result = await executeQuery(`
    SELECT
      -- User retention (users who logged in this period and previous period)
      COUNT(DISTINCT CASE
        WHEN last_login_at >= $1 AND last_login_at >= $2 THEN id
      END)::float / NULLIF(COUNT(DISTINCT CASE WHEN last_login_at >= $2 THEN id END), 0) * 100 as retention_rate,

      -- Churn rate (tenants who became inactive this period)
      COUNT(DISTINCT CASE
        WHEN is_active = false AND updated_at >= $1 THEN id
      END)::float / NULLIF(COUNT(*), 0) * 100 as churn_rate,

      -- Average users per tenant
      (SELECT COUNT(*) FROM users WHERE role != 'super_admin')::float / NULLIF((SELECT COUNT(*) FROM tenants WHERE is_active = true), 0) as avg_users_per_tenant,

      -- Average jobs per tenant
      (SELECT COUNT(*) FROM jobs)::float / NULLIF((SELECT COUNT(*) FROM tenants WHERE is_active = true), 0) as avg_jobs_per_tenant
    FROM tenants
  `, [rangeStart, previousRangeStart])

  const row = result.rows[0]

  return {
    retentionRate: row.retention_rate ? parseFloat(row.retention_rate).toFixed(1) : '0',
    churnRate: row.churn_rate ? parseFloat(row.churn_rate).toFixed(1) : '0',
    avgUsersPerTenant: row.avg_users_per_tenant ? parseFloat(row.avg_users_per_tenant).toFixed(1) : '0',
    avgJobsPerTenant: row.avg_jobs_per_tenant ? parseFloat(row.avg_jobs_per_tenant).toFixed(1) : '0'
  }
}

async function getFeatureAdoption() {
  const result = await executeQuery(`
    SELECT
      feature_id,
      COUNT(DISTINCT tenant_id) as tenant_count,
      (COUNT(DISTINCT tenant_id)::float / NULLIF((SELECT COUNT(*) FROM tenants WHERE is_active = true), 0) * 100) as adoption_rate
    FROM tenant_features
    WHERE enabled = true
    GROUP BY feature_id
    ORDER BY tenant_count DESC
    LIMIT 10
  `)

  return result.rows.map(row => ({
    featureId: row.feature_id,
    tenantCount: parseInt(row.tenant_count),
    adoptionRate: parseFloat(row.adoption_rate).toFixed(1)
  }))
}

async function getSystemHealth() {
  // Get database stats
  const dbStats = await executeQuery(`
    SELECT
      pg_database_size(current_database()) as db_size,
      (SELECT COUNT(*) FROM pg_stat_activity WHERE state = 'active') as active_connections,
      (SELECT COUNT(*) FROM pg_stat_activity) as total_connections
  `)

  // Get error rate from audit logs (last hour)
  const errorStats = await executeQuery(`
    SELECT
      COUNT(*) FILTER (WHERE severity = 'critical') as critical_errors,
      COUNT(*) FILTER (WHERE severity = 'high') as high_errors,
      COUNT(*) as total_events
    FROM audit_logs
    WHERE created_at >= NOW() - INTERVAL '1 hour'
  `)

  const dbRow = dbStats.rows[0]
  const errorRow = errorStats.rows[0]

  const dbSizeGB = (parseInt(dbRow.db_size) / 1024 / 1024 / 1024).toFixed(2)
  const errorRate = errorRow.total_events > 0
    ? ((errorRow.critical_errors + errorRow.high_errors) / errorRow.total_events * 100).toFixed(2)
    : '0'

  return {
    database: {
      size: `${dbSizeGB} GB`,
      activeConnections: parseInt(dbRow.active_connections),
      totalConnections: parseInt(dbRow.total_connections)
    },
    errors: {
      criticalLastHour: parseInt(errorRow.critical_errors),
      highLastHour: parseInt(errorRow.high_errors),
      errorRate: `${errorRate}%`
    },
    uptime: '99.9%', // This would come from monitoring service
    avgResponseTime: '245ms' // This would come from APM service
  }
}
