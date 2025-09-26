#!/usr/bin/env tsx

/**
 * Test AI Usage Logging System
 * This script tests that the AI usage logging is working correctly
 */

import { AIUsageLogger } from '../lib/ai-usage-logger'

async function testAIUsageLogging() {
  console.log('🧪 Testing AI Usage Logging System...')

  try {
    const testEntry = {
      tenantId: 'test-tenant-123',
      userId: 'test-user-456',
      sessionId: 'test-session-789',
      operationType: 'agent_chat',
      agentType: 'CandidateSearchAgent',
      requestData: {
        message: 'Find React developers',
        messageLength: 20
      },
      responseData: {
        success: true,
        outputLength: 150,
        toolsUsed: ['search_candidates']
      },
      tokensUsed: 245,
      processingTimeMs: 1200,
      success: true,
      ipAddress: '192.168.1.100',
      userAgent: 'Mozilla/5.0 (Test Browser)'
    }

    console.log('📝 Logging test AI usage entry...')
    await AIUsageLogger.logUsage(testEntry)
    console.log('✅ Test entry logged successfully')

    console.log('📊 Fetching tenant usage stats...')
    const stats = await AIUsageLogger.getTenantUsageStats(
      'test-tenant-123',
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 24 hours ago
      new Date().toISOString()
    )
    console.log('✅ Tenant stats:', JSON.stringify(stats, null, 2))

    console.log('👤 Fetching user usage stats...')
    const userStats = await AIUsageLogger.getUserUsageStats(
      'test-tenant-123',
      'test-user-456',
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      new Date().toISOString()
    )
    console.log('✅ User stats:', JSON.stringify(userStats, null, 2))

    console.log('📋 Fetching recent logs...')
    const recentLogs = await AIUsageLogger.getRecentLogs('test-tenant-123', 5)
    console.log('✅ Recent logs:', JSON.stringify(recentLogs, null, 2))

    console.log('🏆 Fetching top users...')
    const topUsers = await AIUsageLogger.getTopUsers(
      'test-tenant-123',
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      new Date().toISOString(),
      5
    )
    console.log('✅ Top users:', JSON.stringify(topUsers, null, 2))

    console.log('🧹 Testing cleanup function...')
    console.log('Note: cleanup_old_ai_usage_logs() would remove logs older than 45 days')
    // await AIUsageLogger.cleanupOldLogs() // Don't run this as we just created test data

    console.log('📈 Testing summaries function...')
    await AIUsageLogger.updateSummaries()
    console.log('✅ Summaries updated successfully')

    console.log('🎉 AI Usage Logging System test completed successfully!')

  } catch (error) {
    console.error('❌ Test failed:', error)
    throw error
  }
}

// Only run if called directly
if (require.main === module) {
  testAIUsageLogging()
    .then(() => {
      console.log('✨ Test completed successfully')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Test failed:', error)
      process.exit(1)
    })
}

export { testAIUsageLogging }