// app/api/admin/tokens/manage/route.ts - Admin Token Management API
import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// GET /api/admin/tokens/manage - Get all tenants' token information
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    console.log('Fetching all tenants token information')

    // Get all tenants with their token data
    const tenantsResult = await executeQuery(`
      SELECT
        id as "tenantId",
        company_name as "tenantName",
        plan as "currentPlan",
        ai_tokens,
        created_at as "createdAt"
      FROM tenants
      ORDER BY company_name
    `)

    const tenants = tenantsResult.rows.map(tenant => {
      const aiTokensData = tenant.ai_tokens || {}
      const monthlyLimit = aiTokensData.monthly_limit || 50000
      const usedThisMonth = aiTokensData.used_this_month || 0
      const customTokens = aiTokensData.custom_tokens || 0
      const resetDate = aiTokensData.reset_date || new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString()
      const upgradeRequested = aiTokensData.upgrade_requested || false

      return {
        tenantId: tenant.tenantId,
        tenantName: tenant.tenantName,
        currentPlan: tenant.currentPlan,
        monthlyLimit,
        usedThisMonth,
        customTokens,
        resetDate,
        upgradeRequested
      }
    })

    return NextResponse.json({
      success: true,
      tenants
    })

  } catch (error) {
    console.error('Error fetching tenants token data:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch tenants token data'
    }, { status: 500 })
  }
}

// POST /api/admin/tokens/manage - Manage tenant tokens
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { action, tenantId, tokensToAdd, newPlan, monthlyLimit } = body

    if (!action || !tenantId) {
      return NextResponse.json({
        error: 'Missing required fields: action and tenantId'
      }, { status: 400 })
    }

    console.log('Token management action:', { action, tenantId, user: user.email })

    switch (action) {
      case 'add_custom_tokens':
        return await addCustomTokens(tenantId, tokensToAdd)

      case 'change_plan':
        return await changePlan(tenantId, newPlan, monthlyLimit)

      default:
        return NextResponse.json({
          error: `Invalid action: ${action}. Supported actions: add_custom_tokens, change_plan`
        }, { status: 400 })
    }

  } catch (error) {
    console.error('Token management API error:', error)
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}

async function addCustomTokens(tenantId: string, tokensToAdd: number) {
  try {
    if (!tokensToAdd || tokensToAdd <= 0) {
      return NextResponse.json({
        error: 'Invalid token amount. Must be greater than 0'
      }, { status: 400 })
    }

    // Get current tenant data
    const tenantResult = await executeQuery(
      'SELECT id, company_name, ai_tokens FROM tenants WHERE id = $1',
      [tenantId]
    )

    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]
    const currentTokens = tenant.ai_tokens || {}
    const currentCustomTokens = currentTokens.custom_tokens || 0

    // Update custom tokens in JSONB
    const updateResult = await executeQuery(`
      UPDATE tenants
      SET ai_tokens = jsonb_set(
        COALESCE(ai_tokens, '{}'::jsonb),
        '{custom_tokens}',
        $1::text::jsonb
      )
      WHERE id = $2
      RETURNING ai_tokens
    `, [
      (currentCustomTokens + tokensToAdd).toString(),
      tenantId
    ])

    const updatedTokens = updateResult.rows[0].ai_tokens

    console.log(`Added ${tokensToAdd} custom tokens to tenant ${tenantId}`)

    return NextResponse.json({
      success: true,
      message: `Added ${tokensToAdd.toLocaleString()} custom tokens successfully`,
      tenant: {
        tenantId,
        tenantName: tenant.company_name,
        customTokens: updatedTokens.custom_tokens || 0,
        monthlyLimit: updatedTokens.monthly_limit || 50000,
        usedThisMonth: updatedTokens.used_this_month || 0
      }
    })

  } catch (error) {
    console.error('Error adding custom tokens:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to add custom tokens'
    }, { status: 500 })
  }
}

async function changePlan(tenantId: string, newPlan: string, monthlyLimit?: number) {
  try {
    if (!newPlan) {
      return NextResponse.json({
        error: 'Missing required field: newPlan'
      }, { status: 400 })
    }

    // Get current tenant data
    const tenantResult = await executeQuery(
      'SELECT id, company_name, ai_tokens FROM tenants WHERE id = $1',
      [tenantId]
    )

    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: 'Tenant not found' }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]

    // Calculate new monthly limit based on plan
    let newMonthlyLimit = monthlyLimit
    if (!newMonthlyLimit) {
      const planLimits: Record<string, number> = {
        'free': 50000,
        'starter': 200000,
        'professional': 500000,
        'enterprise': 1000000
      }
      newMonthlyLimit = planLimits[newPlan] || 50000
    }

    // Start transaction
    await executeQuery('BEGIN')

    try {
      // Update tenant plan
      await executeQuery(
        'UPDATE tenants SET plan = $1 WHERE id = $2',
        [newPlan, tenantId]
      )

      // Update monthly limit in ai_tokens JSONB
      const updateResult = await executeQuery(`
        UPDATE tenants
        SET ai_tokens = jsonb_set(
          COALESCE(ai_tokens, '{}'::jsonb),
          '{monthly_limit}',
          $1::text::jsonb
        )
        WHERE id = $2
        RETURNING ai_tokens
      `, [
        newMonthlyLimit.toString(),
        tenantId
      ])

      await executeQuery('COMMIT')

      const updatedTokens = updateResult.rows[0].ai_tokens

      console.log(`Changed plan for tenant ${tenantId} to ${newPlan} with ${newMonthlyLimit} monthly tokens`)

      return NextResponse.json({
        success: true,
        message: `Plan changed to ${newPlan} successfully`,
        tenant: {
          tenantId,
          tenantName: tenant.company_name,
          currentPlan: newPlan,
          monthlyLimit: updatedTokens.monthly_limit || newMonthlyLimit,
          usedThisMonth: updatedTokens.used_this_month || 0,
          customTokens: updatedTokens.custom_tokens || 0
        }
      })

    } catch (innerError) {
      await executeQuery('ROLLBACK')
      throw innerError
    }

  } catch (error) {
    console.error('Error changing plan:', error)
    return NextResponse.json({
      success: false,
      error: 'Failed to change plan'
    }, { status: 500 })
  }
}
