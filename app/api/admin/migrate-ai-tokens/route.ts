// app/api/admin/migrate-ai-tokens/route.ts - Migration API for AI tokens column
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Add ai_tokens column to tenants table if it doesn't exist
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== AI Tokens Migration API Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log('🔧 Adding ai_tokens column to tenants table...')

    const results = []

    // Check if ai_tokens column exists
    try {
      await executeQuery(`
        SELECT ai_tokens FROM tenants LIMIT 1
      `)
      results.push('ℹ️  ai_tokens column already exists')
      console.log('ℹ️  ai_tokens column already exists')
    } catch (error) {
      // Column doesn't exist, create it
      try {
        await executeQuery(`
          ALTER TABLE tenants
          ADD COLUMN ai_tokens JSONB DEFAULT '{
            "monthly_limit": 50000,
            "used_this_month": 0,
            "reset_date": null,
            "usage_history": []
          }'::jsonb
        `)
        results.push('✅ Added ai_tokens column to tenants table')
        console.log('✅ Added ai_tokens column to tenants table')
      } catch (addError) {
        const message = `❌ Failed to add ai_tokens column: ${(addError as Error).message}`
        results.push(message)
        console.log(message)
        throw addError
      }
    }

    // Initialize ai_tokens for existing tenants that have null values
    try {
      const defaultTokenData = {
        monthly_limit: 50000,
        used_this_month: 0,
        reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
        usage_history: []
      }

      const updateResult = await executeQuery(`
        UPDATE tenants
        SET ai_tokens = $1::jsonb
        WHERE ai_tokens IS NULL
      `, [JSON.stringify(defaultTokenData)])

      results.push(`✅ Initialized ai_tokens for ${updateResult.rowCount} tenants`)
      console.log(`✅ Initialized ai_tokens for ${updateResult.rowCount} tenants`)
    } catch (error) {
      const message = `⚠️  Failed to initialize ai_tokens: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Verify the column exists and has data
    const verifyResult = await executeQuery(`
      SELECT id, ai_tokens
      FROM tenants
      WHERE id = $1
    `, [user.tenantId])

    if (verifyResult.rows.length > 0) {
      const tokenData = verifyResult.rows[0].ai_tokens
      results.push(`✅ Verified ai_tokens for tenant ${user.tenantId}`)
      console.log('Current token data:', tokenData)
    }

    console.log('✅ AI tokens migration completed successfully!')

    return NextResponse.json({
      success: true,
      message: "AI tokens migration completed successfully",
      results,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('❌ AI tokens migration failed:', error)
    const dbError = error as Error

    return NextResponse.json({
      error: "AI tokens migration failed",
      code: "MIGRATION_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}