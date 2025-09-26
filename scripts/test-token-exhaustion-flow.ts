// scripts/test-token-exhaustion-flow.ts - Test Token Exhaustion Flow
import { executeQuery } from '../lib/db'

async function testTokenExhaustion() {
  try {
    console.log('🧪 Testing token exhaustion flow...')

    // Get a test tenant
    const tenantQuery = `
      SELECT id, company_name, ai_tokens
      FROM tenants
      LIMIT 1
    `

    const tenantResult = await executeQuery(tenantQuery)

    if (tenantResult.rows.length === 0) {
      console.log('❌ No tenants found for testing')
      return
    }

    const tenant = tenantResult.rows[0]
    console.log(`🏢 Testing with tenant: ${tenant.company_name} (${tenant.id})`)

    // Temporarily set tokens to 0 for this tenant
    const originalTokens = tenant.ai_tokens

    await executeQuery(
      'UPDATE tenants SET ai_tokens = 0 WHERE id = $1',
      [tenant.id]
    )

    console.log('⚠️  Temporarily set AI tokens to 0')

    // Add a large usage entry to ensure exhaustion
    const currentMonth = new Date()
    currentMonth.setDate(1)
    currentMonth.setHours(0, 0, 0, 0)

    const usageQuery = `
      INSERT INTO ai_usage_logs (
        tenant_id, user_id, operation_type, tokens_used,
        success, request_timestamp, details
      )
      SELECT
        $1, u.id, 'test_exhaustion', 10000,
        true, $2, '{}'
      FROM users u
      WHERE u.tenant_id = $1
      LIMIT 1
    `

    await executeQuery(usageQuery, [tenant.id, currentMonth.toISOString()])

    console.log('📊 Added test usage log to trigger exhaustion')

    console.log('✅ Token exhaustion test setup completed!')
    console.log('🔧 To test the UI:')
    console.log('   1. Login as a user from this tenant')
    console.log('   2. Try to use any AI feature')
    console.log('   3. You should see the token exhaustion modal')
    console.log('')
    console.log('⚠️  Remember to run this script again to clean up!')

    // Restore original tokens
    await executeQuery(
      'UPDATE tenants SET ai_tokens = $1 WHERE id = $2',
      [originalTokens, tenant.id]
    )

    // Clean up test usage log
    await executeQuery(
      "DELETE FROM ai_usage_logs WHERE operation_type = 'test_exhaustion' AND tenant_id = $1",
      [tenant.id]
    )

    console.log('🧹 Cleaned up test data')

  } catch (error) {
    console.error('❌ Token exhaustion test failed:', error)
  }
}

// Run the test if called directly
if (require.main === module) {
  testTokenExhaustion()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error)
      process.exit(1)
    })
}

export { testTokenExhaustion }