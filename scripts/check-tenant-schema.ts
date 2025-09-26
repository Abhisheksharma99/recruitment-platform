// scripts/check-tenant-schema.ts - Check tenant table schema
import { executeQuery } from '../lib/db'

async function checkTenantSchema() {
  try {
    console.log('🔍 Checking current tenants table schema...')

    // Get table structure
    const schemaQuery = `
      SELECT
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'tenants'
      ORDER BY ordinal_position
    `

    const result = await executeQuery(schemaQuery)

    console.log('📋 Current tenants table columns:')
    console.table(result.rows)

    // Check for specific columns
    const columnNames = result.rows.map(row => row.column_name)

    console.log('\n🔍 Checking for missing columns:')
    console.log('ai_tokens_used:', columnNames.includes('ai_tokens_used') ? '✅ Exists' : '❌ Missing')
    console.log('ai_tokens_reset_date:', columnNames.includes('ai_tokens_reset_date') ? '✅ Exists' : '❌ Missing')

  } catch (error) {
    console.error('❌ Error checking schema:', error)
  }
}

checkTenantSchema()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })