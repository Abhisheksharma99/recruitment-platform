#!/usr/bin/env tsx

/**
 * AI Usage Maintenance Script
 *
 * This script should be run daily via cron job to:
 * 1. Update daily and monthly usage summaries
 * 2. Clean up logs older than 45 days
 *
 * Usage:
 * npx tsx scripts/ai-usage-maintenance.ts
 *
 * Cron job example (daily at 2 AM):
 * 0 2 * * * cd /path/to/project && npx tsx scripts/ai-usage-maintenance.ts
 */

import { AIUsageLogger } from '../lib/ai-usage-logger'

async function runMaintenance() {
  console.log('🔧 Starting AI usage maintenance...')
  console.log(`📅 Current time: ${new Date().toISOString()}`)

  try {
    // 1. Update summaries first
    console.log('📊 Updating daily and monthly summaries...')
    await AIUsageLogger.updateSummaries()
    console.log('✅ Summaries updated successfully')

    // 2. Clean up old logs
    console.log('🧹 Cleaning up old logs (45+ days)...')
    await AIUsageLogger.cleanupOldLogs()
    console.log('✅ Old logs cleaned up successfully')

    console.log('🎉 AI usage maintenance completed successfully!')

  } catch (error) {
    console.error('❌ AI usage maintenance failed:', error)
    process.exit(1)
  }
}

// Only run if called directly
if (require.main === module) {
  runMaintenance()
    .then(() => {
      console.log('✨ Maintenance script finished')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Maintenance script failed:', error)
      process.exit(1)
    })
}

export { runMaintenance }