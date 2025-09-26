// scripts/add-missing-token-columns.ts - Add missing token tracking columns
import { executeQuery } from '../lib/db'

async function addMissingTokenColumns() {
  try {
    console.log('🔧 Adding missing token tracking columns to tenants table...')

    // Add ai_tokens_used column to track used tokens this month
    console.log('📝 Adding ai_tokens_used column...')
    await executeQuery(`
      ALTER TABLE tenants
      ADD COLUMN IF NOT EXISTS ai_tokens_used INTEGER DEFAULT 0 NOT NULL
    `)
    console.log('✅ ai_tokens_used column added')

    // Add ai_tokens_reset_date column to track when tokens were last reset
    console.log('📝 Adding ai_tokens_reset_date column...')
    await executeQuery(`
      ALTER TABLE tenants
      ADD COLUMN IF NOT EXISTS ai_tokens_reset_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    `)
    console.log('✅ ai_tokens_reset_date column added')

    // Initialize the reset date to the beginning of current month for existing tenants
    console.log('📝 Initializing reset dates for existing tenants...')
    const firstOfMonth = new Date()
    firstOfMonth.setDate(1)
    firstOfMonth.setHours(0, 0, 0, 0)

    await executeQuery(`
      UPDATE tenants
      SET ai_tokens_reset_date = $1
      WHERE ai_tokens_reset_date IS NULL
    `, [firstOfMonth.toISOString()])

    // Calculate current usage from ai_usage_logs for existing tenants
    console.log('📝 Calculating current usage for existing tenants...')

    const updateUsageQuery = `
      UPDATE tenants
      SET ai_tokens_used = COALESCE(
        (
          SELECT SUM(tokens_used)
          FROM ai_usage_logs
          WHERE ai_usage_logs.tenant_id = tenants.id
            AND ai_usage_logs.request_timestamp >= DATE_TRUNC('month', CURRENT_DATE)
        ),
        0
      )
      WHERE ai_tokens_used = 0
    `

    await executeQuery(updateUsageQuery)
    console.log('✅ Current usage calculated for existing tenants')

    // Verify the changes
    console.log('🔍 Verifying changes...')
    const verifyQuery = `
      SELECT
        id,
        company_name,
        ai_tokens,
        ai_tokens_used,
        ai_tokens_reset_date
      FROM tenants
      LIMIT 3
    `

    const result = await executeQuery(verifyQuery)
    console.log('📊 Sample of updated tenants:')
    console.table(result.rows)

    console.log('🎉 Successfully added missing token columns!')

  } catch (error) {
    console.error('❌ Error adding token columns:', error)
    throw error
  }
}

// Run the migration if called directly
if (require.main === module) {
  addMissingTokenColumns()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error)
      process.exit(1)
    })
}

export { addMissingTokenColumns }