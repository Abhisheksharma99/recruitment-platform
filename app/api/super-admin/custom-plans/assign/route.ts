import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// POST /api/super-admin/custom-plans/assign - Assign a custom plan to a tenant
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { planId, tenantId } = body

    if (!planId || !tenantId) {
      return NextResponse.json({
        error: 'Missing required fields: planId, tenantId'
      }, { status: 400 })
    }

    // Get custom plan details
    const planResult = await executeQuery(`
      SELECT
        id, name, price, billing_cycle, features, limits
      FROM custom_plans
      WHERE id = $1 AND is_active = true
    `, [planId])

    if (planResult.rows.length === 0) {
      return NextResponse.json({ error: 'Custom plan not found or inactive' }, { status: 404 })
    }

    const customPlan = planResult.rows[0]

    // Check if tenant exists
    const tenantResult = await executeQuery(`
      SELECT id, company_name FROM tenants WHERE id = $1
    `, [tenantId])

    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]

    // Check if subscription exists
    const existingSubResult = await executeQuery(`
      SELECT id FROM subscriptions WHERE tenant_id = $1
    `, [tenantId])

    if (existingSubResult.rows.length > 0) {
      // Update existing subscription
      await executeQuery(`
        UPDATE subscriptions
        SET
          plan = $1,
          price = $2,
          billing_cycle = $3,
          custom_plan_id = $4,
          updated_at = CURRENT_TIMESTAMP
        WHERE tenant_id = $5
      `, [
        customPlan.name,
        customPlan.price,
        customPlan.billing_cycle,
        planId,
        tenantId
      ])
    } else {
      // Create new subscription
      await executeQuery(`
        INSERT INTO subscriptions (
          tenant_id, plan, price, billing_cycle,
          custom_plan_id, status, start_date, next_billing_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        tenantId,
        customPlan.name,
        customPlan.price,
        customPlan.billing_cycle,
        planId,
        'active',
        new Date(),
        new Date(Date.now() + (customPlan.billing_cycle === 'monthly' ? 30 : 365) * 24 * 60 * 60 * 1000)
      ])
    }

    // Enable features for tenant
    if (customPlan.features && Array.isArray(customPlan.features)) {
      for (const featureId of customPlan.features) {
        await executeQuery(`
          INSERT INTO tenant_features (tenant_id, feature_id, enabled, enabled_at, enabled_by)
          VALUES ($1, $2, true, CURRENT_TIMESTAMP, $3)
          ON CONFLICT (tenant_id, feature_id) DO UPDATE
          SET enabled = true, enabled_at = CURRENT_TIMESTAMP
        `, [tenantId, featureId, authResult.user?.email])
      }
    }

    // Log assignment
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, tenant_id, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [
      'CUSTOM_PLAN_ASSIGNED',
      `Assigned custom plan "${customPlan.name}" to tenant ${tenant.company_name}`,
      authResult.user?.email,
      tenantId,
      'high',
      req.headers.get('x-forwarded-for') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ planId, planName: customPlan.name, tenantId, tenantName: tenant.company_name })
    ])

    return NextResponse.json({
      success: true,
      message: 'Custom plan assigned successfully'
    })
  } catch (error) {
    console.error('Error assigning custom plan:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
