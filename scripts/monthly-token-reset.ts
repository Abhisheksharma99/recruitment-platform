#!/usr/bin/env tsx

/**
 * Monthly Token Reset Script
 *
 * This script should be run daily via cron job to:
 * 1. Check for tenants whose monthly token reset date has passed
 * 2. Reset their monthly usage counters
 * 3. Log the reset activities
 *
 * Usage:
 * npx tsx scripts/monthly-token-reset.ts
 *
 * Cron job example (daily at 1 AM):
 * 0 1 * * * cd /path/to/project && npx tsx scripts/monthly-token-reset.ts
 */

import { TokenManager } from '../lib/token-manager'
import { AIUsageLogger } from '../lib/ai-usage-logger'

async function runMonthlyTokenReset() {
  console.log('🔄 Starting monthly token reset process...')
  console.log(`📅 Current time: ${new Date().toISOString()}`)

  try {
    // Reset monthly tokens for all eligible tenants
    const resetCount = await TokenManager.resetMonthlyTokens()

    if (resetCount > 0) {
      console.log(`✅ Successfully reset monthly tokens for ${resetCount} tenants`)

      // Log the reset activity
      await AIUsageLogger.logUsage({
        tenantId: 'system',
        userId: 'system',
        operationType: 'monthly_token_reset',
        tokensUsed: 0,
        success: true,
        requestData: { resetCount, timestamp: new Date().toISOString() },
        responseData: { tenantsReset: resetCount }
      })
    } else {
      console.log('ℹ️  No tenants required token reset at this time')
    }

    console.log('🎉 Monthly token reset completed successfully!')

  } catch (error) {
    console.error('❌ Monthly token reset failed:', error)

    // Log the failure
    try {
      await AIUsageLogger.logUsage({
        tenantId: 'system',
        userId: 'system',
        operationType: 'monthly_token_reset',
        tokensUsed: 0,
        success: false,
        errorMessage: (error as Error).message,
        requestData: { timestamp: new Date().toISOString() },
        responseData: { error: (error as Error).message }
      })
    } catch (logError) {
      console.error('Failed to log reset failure:', logError)
    }

    process.exit(1)
  }
}

// Only run if called directly
if (require.main === module) {
  runMonthlyTokenReset()
    .then(() => {
      console.log('✨ Monthly token reset script finished')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Monthly token reset script failed:', error)
      process.exit(1)
    })
}

export { runMonthlyTokenReset }