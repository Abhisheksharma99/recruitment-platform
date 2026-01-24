import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'
import { ALL_FEATURES, getFeaturesByPlan, canEnableFeature, SubscriptionPlan } from '@/lib/features/feature-definitions'

// GET /api/super-admin/features - Get all features or features for a specific tenant
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId')

    if (tenantId) {
      // Get features for specific tenant
      const tenantResult = await executeQuery(`
        SELECT
          t.id,
          t.company_name as "companyName",
          COALESCE(s.plan, 'free') as plan
        FROM tenants t
        LEFT JOIN subscriptions s ON s.tenant_id = t.id
        WHERE t.id = $1
      `, [tenantId])

      if (tenantResult.rows.length === 0) {
        return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
      }

      const tenant = tenantResult.rows[0]

      // Get enabled features for this tenant
      const featuresResult = await executeQuery(`
        SELECT feature_id as "featureId", enabled
        FROM tenant_features
        WHERE tenant_id = $1 AND enabled = true
      `, [tenantId])

      const plan = tenant.plan || 'free'
      const availableFeatures = getFeaturesByPlan(plan as SubscriptionPlan)
      const enabledFeatureIds = featuresResult.rows.map(f => f.featureId)

      return NextResponse.json({
        tenant: {
          id: tenant.id,
          companyName: tenant.companyName,
          plan
        },
        availableFeatures,
        enabledFeatureIds,
        allFeatures: ALL_FEATURES
      })
    }

    // Return all features
    return NextResponse.json({
      features: ALL_FEATURES
    })
  } catch (error) {
    console.error('Error fetching features:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/super-admin/features - Enable/disable features for a tenant
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { tenantId, featureId, enabled } = body

    if (!tenantId || !featureId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Get tenant and subscription
    const tenantResult = await executeQuery(`
      SELECT
        t.id,
        t.company_name as "companyName",
        COALESCE(s.plan, 'free') as plan
      FROM tenants t
      LEFT JOIN subscriptions s ON s.tenant_id = t.id
      WHERE t.id = $1
    `, [tenantId])

    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]
    const plan = tenant.plan || 'free'

    // Get enabled features
    const featuresResult = await executeQuery(`
      SELECT feature_id as "featureId"
      FROM tenant_features
      WHERE tenant_id = $1 AND enabled = true
    `, [tenantId])

    const enabledFeatureIds = featuresResult.rows.map(f => f.featureId)

    // Check if feature can be enabled
    const validation = canEnableFeature(featureId, plan as SubscriptionPlan, enabledFeatureIds)
    if (!validation.allowed && enabled) {
      return NextResponse.json({ error: validation.reason }, { status: 400 })
    }

    if (enabled) {
      // Enable feature - Upsert logic
      await executeQuery(`
        INSERT INTO tenant_features (tenant_id, feature_id, enabled, enabled_at, enabled_by)
        VALUES ($1, $2, true, CURRENT_TIMESTAMP, $3)
        ON CONFLICT (tenant_id, feature_id)
        DO UPDATE SET
          enabled = true,
          enabled_at = CURRENT_TIMESTAMP,
          enabled_by = $3,
          disabled_at = NULL,
          disabled_by = NULL
      `, [tenantId, featureId, authResult.user?.email || 'super-admin'])

      // Log audit
      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, tenant_id, severity,
          ip_address, user_agent, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        'FEATURE_ENABLED',
        `Enabled feature ${featureId} for tenant ${tenant.companyName}`,
        authResult.user?.email || 'super-admin',
        tenantId,
        'medium',
        req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        req.headers.get('user-agent') || 'unknown',
        JSON.stringify({ featureId, tenantId })
      ])
    } else {
      // Disable feature
      await executeQuery(`
        UPDATE tenant_features
        SET
          enabled = false,
          disabled_at = CURRENT_TIMESTAMP,
          disabled_by = $3
        WHERE tenant_id = $1 AND feature_id = $2
      `, [tenantId, featureId, authResult.user?.email || 'super-admin'])

      // Log audit
      await executeQuery(`
        INSERT INTO audit_logs (
          action, description, user_email, tenant_id, severity,
          ip_address, user_agent, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        'FEATURE_DISABLED',
        `Disabled feature ${featureId} for tenant ${tenant.companyName}`,
        authResult.user?.email || 'super-admin',
        tenantId,
        'medium',
        req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        req.headers.get('user-agent') || 'unknown',
        JSON.stringify({ featureId, tenantId })
      ])
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating feature:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/super-admin/features/bulk - Bulk enable/disable features
export async function PUT(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { tenantId, featureIds, enabled } = body

    if (!tenantId || !featureIds || !Array.isArray(featureIds)) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Get tenant
    const tenantResult = await executeQuery(`
      SELECT
        t.id,
        t.company_name as "companyName",
        COALESCE(s.plan, 'free') as plan
      FROM tenants t
      LEFT JOIN subscriptions s ON s.tenant_id = t.id
      WHERE t.id = $1
    `, [tenantId])

    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]
    const results = []

    for (const featureId of featureIds) {
      try {
        if (enabled) {
          await executeQuery(`
            INSERT INTO tenant_features (tenant_id, feature_id, enabled, enabled_at, enabled_by)
            VALUES ($1, $2, true, CURRENT_TIMESTAMP, $3)
            ON CONFLICT (tenant_id, feature_id)
            DO UPDATE SET
              enabled = true,
              enabled_at = CURRENT_TIMESTAMP,
              enabled_by = $3
          `, [tenantId, featureId, authResult.user?.email || 'super-admin'])
        } else {
          await executeQuery(`
            UPDATE tenant_features
            SET
              enabled = false,
              disabled_at = CURRENT_TIMESTAMP,
              disabled_by = $3
            WHERE tenant_id = $1 AND feature_id = $2
          `, [tenantId, featureId, authResult.user?.email || 'super-admin'])
        }
        results.push({ featureId, success: true })
      } catch (error) {
        results.push({ featureId, success: false, error: String(error) })
      }
    }

    // Log audit
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, tenant_id, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [
      enabled ? 'BULK_FEATURES_ENABLED' : 'BULK_FEATURES_DISABLED',
      `${enabled ? 'Enabled' : 'Disabled'} ${featureIds.length} features for tenant ${tenant.companyName}`,
      authResult.user?.email || 'super-admin',
      tenantId,
      'high',
      req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ featureIds, enabled, results })
    ])

    return NextResponse.json({ success: true, results })
  } catch (error) {
    console.error('Error bulk updating features:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
