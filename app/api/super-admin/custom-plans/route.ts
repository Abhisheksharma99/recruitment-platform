import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'

// GET /api/super-admin/custom-plans - Get all custom plans
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId')

    let query = `
      SELECT
        cp.id,
        cp.name,
        cp.description,
        cp.price,
        cp.billing_cycle as "billingCycle",
        cp.features,
        cp.limits,
        cp.is_active as "isActive",
        cp.tenant_id as "tenantId",
        cp.created_at as "createdAt",
        cp.updated_at as "updatedAt",
        cp.created_by as "createdBy",
        t.company_name as "tenantName"
      FROM custom_plans cp
      LEFT JOIN tenants t ON t.id = cp.tenant_id
    `

    const params: any[] = []

    if (tenantId) {
      query += ` WHERE cp.tenant_id = $1`
      params.push(tenantId)
    }

    query += ` ORDER BY cp.created_at DESC`

    const result = await executeQuery(query, params)

    return NextResponse.json({ customPlans: result.rows })
  } catch (error) {
    console.error('Error fetching custom plans:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/super-admin/custom-plans - Create a new custom plan
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const {
      name,
      description,
      price,
      billingCycle,
      features,
      limits,
      tenantId,
      isActive
    } = body

    if (!name || !price || !billingCycle) {
      return NextResponse.json({
        error: 'Missing required fields: name, price, billingCycle'
      }, { status: 400 })
    }

    // Ensure the custom_plans table exists
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS custom_plans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10, 2) NOT NULL,
        billing_cycle VARCHAR(50) NOT NULL,
        features JSONB DEFAULT '[]',
        limits JSONB DEFAULT '{}',
        is_active BOOLEAN DEFAULT true,
        tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      )
    `)

    const result = await executeQuery(`
      INSERT INTO custom_plans (
        name, description, price, billing_cycle,
        features, limits, is_active, tenant_id, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `, [
      name,
      description || null,
      price,
      billingCycle,
      JSON.stringify(features || []),
      JSON.stringify(limits || {}),
      isActive !== undefined ? isActive : true,
      tenantId || null,
      authResult.user?.email
    ])

    // Log custom plan creation
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, tenant_id, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [
      'CUSTOM_PLAN_CREATED',
      `Created custom plan: ${name}`,
      authResult.user?.email,
      tenantId || null,
      'medium',
      req.headers.get('x-forwarded-for') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ planId: result.rows[0].id, name, price, billingCycle })
    ])

    return NextResponse.json({
      success: true,
      customPlan: result.rows[0]
    })
  } catch (error) {
    console.error('Error creating custom plan:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/super-admin/custom-plans - Update a custom plan
export async function PUT(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const {
      planId,
      name,
      description,
      price,
      billingCycle,
      features,
      limits,
      isActive
    } = body

    if (!planId) {
      return NextResponse.json({
        error: 'Missing required field: planId'
      }, { status: 400 })
    }

    const updates: string[] = []
    const values: any[] = []
    let paramCounter = 1

    if (name !== undefined) {
      updates.push(`name = $${paramCounter}`)
      values.push(name)
      paramCounter++
    }

    if (description !== undefined) {
      updates.push(`description = $${paramCounter}`)
      values.push(description)
      paramCounter++
    }

    if (price !== undefined) {
      updates.push(`price = $${paramCounter}`)
      values.push(price)
      paramCounter++
    }

    if (billingCycle !== undefined) {
      updates.push(`billing_cycle = $${paramCounter}`)
      values.push(billingCycle)
      paramCounter++
    }

    if (features !== undefined) {
      updates.push(`features = $${paramCounter}`)
      values.push(JSON.stringify(features))
      paramCounter++
    }

    if (limits !== undefined) {
      updates.push(`limits = $${paramCounter}`)
      values.push(JSON.stringify(limits))
      paramCounter++
    }

    if (isActive !== undefined) {
      updates.push(`is_active = $${paramCounter}`)
      values.push(isActive)
      paramCounter++
    }

    if (updates.length === 0) {
      return NextResponse.json({
        error: 'No fields to update'
      }, { status: 400 })
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`)
    values.push(planId)

    const result = await executeQuery(`
      UPDATE custom_plans
      SET ${updates.join(', ')}
      WHERE id = $${paramCounter}
      RETURNING *
    `, values)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Custom plan not found' }, { status: 404 })
    }

    // Log update
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      'CUSTOM_PLAN_UPDATED',
      `Updated custom plan: ${result.rows[0].name}`,
      authResult.user?.email,
      'medium',
      req.headers.get('x-forwarded-for') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ planId, updates: Object.keys(body) })
    ])

    return NextResponse.json({
      success: true,
      customPlan: result.rows[0]
    })
  } catch (error) {
    console.error('Error updating custom plan:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE /api/super-admin/custom-plans - Delete a custom plan
export async function DELETE(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const planId = searchParams.get('planId')

    if (!planId) {
      return NextResponse.json({
        error: 'Missing required parameter: planId'
      }, { status: 400 })
    }

    // Get plan details before deletion
    const planResult = await executeQuery(`
      SELECT name FROM custom_plans WHERE id = $1
    `, [planId])

    if (planResult.rows.length === 0) {
      return NextResponse.json({ error: 'Custom plan not found' }, { status: 404 })
    }

    const planName = planResult.rows[0].name

    // Delete the plan
    await executeQuery(`
      DELETE FROM custom_plans WHERE id = $1
    `, [planId])

    // Log deletion
    await executeQuery(`
      INSERT INTO audit_logs (
        action, description, user_email, severity,
        ip_address, user_agent, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      'CUSTOM_PLAN_DELETED',
      `Deleted custom plan: ${planName}`,
      authResult.user?.email,
      'high',
      req.headers.get('x-forwarded-for') || 'unknown',
      req.headers.get('user-agent') || 'unknown',
      JSON.stringify({ planId, planName })
    ])

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting custom plan:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
