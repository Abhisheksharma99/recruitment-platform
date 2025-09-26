import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get tenant info including AI token allocation
    const tenantQuery = `
      SELECT
        id,
        company_name,
        plan,
        ai_tokens,
        ai_tokens_used,
        ai_tokens_reset_date,
        created_at
      FROM tenants
      WHERE id = $1
    `

    const tenantResult = await executeQuery(tenantQuery, [user.tenantId])

    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]

    // Extract comprehensive token info from JSONB and columns
    const aiTokensData = tenant.ai_tokens || {}
    const monthlyLimit = aiTokensData.monthly_limit || 50000

    // Primary source: ai_tokens_used column, fallback to JSONB used_this_month
    const usedThisMonth = tenant.ai_tokens_used !== null && tenant.ai_tokens_used !== undefined
      ? tenant.ai_tokens_used
      : (aiTokensData.used_this_month || 0)

    // Calculate remaining tokens
    const remainingTokens = Math.max(0, monthlyLimit - usedThisMonth)

    // Extract additional data from JSONB
    const resetDate = aiTokensData.reset_date || tenant.ai_tokens_reset_date
    const usageHistory = aiTokensData.usage_history || []
    const upgradeRequested = aiTokensData.upgrade_requested || false

    // Calculate usage statistics from history
    const totalOperations = usageHistory.length
    const operationsByType = usageHistory.reduce((acc, entry) => {
      acc[entry.operation] = (acc[entry.operation] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    // Recent activity (last 7 days)
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    const recentActivity = usageHistory.filter(entry =>
      new Date(entry.timestamp) > sevenDaysAgo
    )

    // Daily usage breakdown for current month
    const currentMonth = new Date()
    currentMonth.setDate(1)
    const currentMonthUsage = usageHistory.filter(entry =>
      new Date(entry.timestamp) >= currentMonth
    )

    const dailyUsage = currentMonthUsage.reduce((acc, entry) => {
      const date = new Date(entry.timestamp).toISOString().split('T')[0]
      acc[date] = (acc[date] || 0) + entry.tokensUsed
      return acc
    }, {} as Record<string, number>)

    // Get available plans (simplified version)
    const plans = [
      {
        id: 'basic',
        name: 'Basic',
        monthlyTokens: 10000,
        price: 29
      },
      {
        id: 'professional',
        name: 'Professional',
        monthlyTokens: 50000,
        price: 99
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        monthlyTokens: 200000,
        price: 299
      }
    ]

    const usage = {
      tenantId: user.tenantId,
      tenantName: tenant.company_name,
      currentPlan: tenant.plan,
      monthlyLimit,
      usedThisMonth,
      remainingTokens,
      customTokens: 0, // Additional tokens purchased - can be extended later
      resetDate,
      upgradeRequested,
      lastUpdated: new Date().toISOString(),

      // Rich analytics data from JSONB
      analytics: {
        totalOperations,
        operationsByType,
        recentActivity: {
          count: recentActivity.length,
          tokensUsed: recentActivity.reduce((sum: number, entry: any) => sum + entry.tokensUsed, 0)
        },
        dailyUsage,
        topOperations: Object.entries(operationsByType)
          .sort(([,a], [,b]) => (b as number) - (a as number))
          .slice(0, 5)
          .map(([operation, count]) => ({ operation, count })),

        // Most recent activities (last 10)
        recentHistory: usageHistory
          .slice(-10)
          .reverse()
          .map((entry: any) => ({
            operation: entry.operation,
            tokensUsed: entry.tokensUsed,
            timestamp: entry.timestamp,
            details: entry.details
          }))
      }
    }

    return NextResponse.json({
      success: true,
      usage,
      plans
    })

  } catch (error) {
    console.error('Token API error:', error)
    return NextResponse.json({
      success: false,
      error: "Internal server error"
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let body
    try {
      body = await request.json()
    } catch (parseError) {
      console.error('❌ Invalid JSON in request body:', parseError)
      return NextResponse.json({
        error: "Invalid JSON in request body"
      }, { status: 400 })
    }

    const { action, tokensNeeded, tokensUsed, operationType, details, planId, tokens, tokenAmount } = body

    console.log('🔍 Token API POST request:', { action, user: user.email, tenantId: user.tenantId })

    if (!action) {
      console.error('❌ Missing action in request')
      return NextResponse.json({
        error: "Missing required field: action"
      }, { status: 400 })
    }

    switch (action) {
      case 'check_availability':
        return await checkTokenAvailability(user.tenantId, tokensNeeded || 0)

      case 'consume':
        return await consumeTokens(user.id, user.tenantId, tokensUsed || 0, operationType, details)

      case 'request_upgrade':
        return await requestUpgrade(user.tenantId, planId)

      case 'request_tokens':
        return await requestTokens(user.tenantId, tokens)

      case 'calculate_cost':
        return await calculateTokenCost(tokenAmount || 0)

      default:
        console.error('❌ Invalid action received:', action)
        return NextResponse.json({
          error: `Invalid action: ${action}. Supported actions: check_availability, consume, request_upgrade, request_tokens, calculate_cost`
        }, { status: 400 })
    }

  } catch (error) {
    console.error('Token POST API error:', error)
    return NextResponse.json({
      success: false,
      error: "Internal server error"
    }, { status: 500 })
  }
}

async function checkTokenAvailability(tenantId: string, tokensNeeded: number) {
  try {
    // Get tenant's current token allocation
    const tenantQuery = `
      SELECT ai_tokens, ai_tokens_used
      FROM tenants
      WHERE id = $1
    `

    const tenantResult = await executeQuery(tenantQuery, [tenantId])
    if (tenantResult.rows.length === 0) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 })
    }

    const tenant = tenantResult.rows[0]

    // Extract token info using hybrid approach
    const aiTokensData = tenant.ai_tokens || {}
    const monthlyLimit = aiTokensData.monthly_limit || 50000

    // Primary source: ai_tokens_used column, fallback to JSONB used_this_month
    const usedThisMonth = tenant.ai_tokens_used !== null && tenant.ai_tokens_used !== undefined
      ? tenant.ai_tokens_used
      : (aiTokensData.used_this_month || 0)

    const remainingTokens = Math.max(0, monthlyLimit - usedThisMonth)
    const hasTokens = remainingTokens >= tokensNeeded

    const usage = {
      tenantId,
      monthlyLimit,
      usedThisMonth,
      remainingTokens,
      customTokens: 0,
      lastUpdated: new Date().toISOString()
    }

    if (!hasTokens) {
      return NextResponse.json({
        success: false,
        hasTokens: false,
        usage,
        error: "Insufficient tokens"
      }, { status: 402 })
    }

    return NextResponse.json({
      success: true,
      hasTokens: true,
      usage
    })

  } catch (error) {
    console.error('Error checking token availability:', error)
    return NextResponse.json({
      success: false,
      error: "Failed to check token availability"
    }, { status: 500 })
  }
}

async function consumeTokens(userId: string, tenantId: string, tokensUsed: number, operationType: string, details: any) {
  try {
    // Log the usage
    const logQuery = `
      INSERT INTO ai_usage_logs (
        user_id, tenant_id, operation_type, tokens_used,
        success, request_timestamp, details
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
    `

    await executeQuery(logQuery, [
      userId,
      tenantId,
      operationType,
      tokensUsed,
      true,
      new Date().toISOString(),
      JSON.stringify(details || {})
    ])

    // Update both the ai_tokens_used column AND the JSONB data
    const newUsageEntry = {
      operation: operationType,
      timestamp: new Date().toISOString(),
      tokensUsed,
      details: details || {}
    }

    const updateUsageQuery = `
      UPDATE tenants
      SET
        ai_tokens_used = ai_tokens_used + $1,
        ai_tokens = jsonb_set(
          jsonb_set(
            ai_tokens,
            '{used_this_month}',
            (COALESCE((ai_tokens->>'used_this_month')::integer, 0) + $1)::text::jsonb
          ),
          '{usage_history}',
          COALESCE(ai_tokens->'usage_history', '[]'::jsonb) || $3::jsonb
        )
      WHERE id = $2
      RETURNING ai_tokens, ai_tokens_used
    `

    const updateResult = await executeQuery(updateUsageQuery, [
      tokensUsed,
      tenantId,
      JSON.stringify([newUsageEntry])
    ])
    const tenant = updateResult.rows[0]

    // Extract token info using hybrid approach
    const aiTokensData = tenant.ai_tokens || {}
    const monthlyLimit = aiTokensData.monthly_limit || 50000

    // Primary source: ai_tokens_used column
    const usedThisMonth = tenant.ai_tokens_used || 0
    const remainingTokens = Math.max(0, monthlyLimit - usedThisMonth)

    const usage = {
      tenantId,
      monthlyLimit,
      usedThisMonth,
      remainingTokens,
      customTokens: 0,
      lastUpdated: new Date().toISOString()
    }

    return NextResponse.json({
      success: true,
      usage
    })

  } catch (error) {
    console.error('Error consuming tokens:', error)
    return NextResponse.json({
      success: false,
      error: "Failed to consume tokens"
    }, { status: 500 })
  }
}

async function requestUpgrade(tenantId: string, planId: string) {
  try {
    // In a real implementation, this would integrate with a billing system
    // For now, we'll just log the request

    console.log(`Upgrade request: Tenant ${tenantId} wants to upgrade to plan ${planId}`)

    return NextResponse.json({
      success: true,
      message: "Upgrade request submitted. Our team will contact you shortly."
    })

  } catch (error) {
    console.error('Error requesting upgrade:', error)
    return NextResponse.json({
      success: false,
      error: "Failed to request upgrade"
    }, { status: 500 })
  }
}

async function requestTokens(tenantId: string, tokens: number) {
  try {
    // In a real implementation, this would integrate with a payment system
    // For now, we'll just log the request

    console.log(`Token purchase request: Tenant ${tenantId} wants to buy ${tokens} tokens`)

    return NextResponse.json({
      success: true,
      message: "Token purchase request submitted. Payment processing will begin shortly."
    })

  } catch (error) {
    console.error('Error requesting tokens:', error)
    return NextResponse.json({
      success: false,
      error: "Failed to request tokens"
    }, { status: 500 })
  }
}

async function calculateTokenCost(tokenAmount: number) {
  try {
    // Cost calculation: ₹6.25 per 1,000 tokens
    const costPer1000 = 6.25
    const cost = Math.ceil((tokenAmount / 1000) * costPer1000)

    return NextResponse.json({
      success: true,
      cost,
      tokenAmount,
      costPer1000,
      currency: 'INR'
    })

  } catch (error) {
    console.error('Error calculating token cost:', error)
    return NextResponse.json({
      success: false,
      error: "Failed to calculate cost"
    }, { status: 500 })
  }
}