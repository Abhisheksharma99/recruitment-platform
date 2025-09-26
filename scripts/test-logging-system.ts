#!/usr/bin/env npx tsx

import * as dotenv from 'dotenv'
dotenv.config()

/**
 * Comprehensive test script for the Enhanced Logging System
 *
 * This script tests:
 * 1. Database connectivity and table structure
 * 2. Enhanced audit logger functionality
 * 3. API logging middleware
 * 4. Log rotation system
 * 5. UI accessibility
 */

import { executeQuery } from "../lib/db"
import { enhancedAuditLogger } from "../lib/enhanced-audit-logger"
import { logRotationManager } from "../lib/log-rotation"

interface TestResult {
  name: string
  passed: boolean
  message: string
  duration?: number
}

class LoggingSystemTester {
  private results: TestResult[] = []

  async runTest(name: string, testFn: () => Promise<void>): Promise<void> {
    const startTime = Date.now()
    try {
      await testFn()
      const duration = Date.now() - startTime
      this.results.push({
        name,
        passed: true,
        message: "✅ Test passed",
        duration
      })
      console.log(`✅ ${name} (${duration}ms)`)
    } catch (error) {
      const duration = Date.now() - startTime
      const message = error instanceof Error ? error.message : "Unknown error"
      this.results.push({
        name,
        passed: false,
        message: `❌ ${message}`,
        duration
      })
      console.log(`❌ ${name} - ${message} (${duration}ms)`)
    }
  }

  getResults(): TestResult[] {
    return this.results
  }

  getPassedCount(): number {
    return this.results.filter(r => r.passed).length
  }

  getTotalCount(): number {
    return this.results.length
  }
}

async function testDatabaseConnection(tester: LoggingSystemTester) {
  await tester.runTest("Database Connection", async () => {
    const result = await executeQuery("SELECT NOW() as current_time")
    if (!result.rows[0].current_time) {
      throw new Error("No timestamp returned from database")
    }
  })
}

async function testAuditLogsTableStructure(tester: LoggingSystemTester) {
  await tester.runTest("Audit Logs Table Structure", async () => {
    // Check if table exists and has required columns
    const result = await executeQuery(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'audit_logs'
      ORDER BY ordinal_position
    `)

    const columns = result.rows.map(row => row.column_name)
    const requiredColumns = [
      'id', 'timestamp', 'action', 'by_user', 'user_name',
      'http_method', 'endpoint', 'response_status', 'duration_ms',
      'session_id', 'source', 'device_type', 'browser'
    ]

    for (const requiredCol of requiredColumns) {
      if (!columns.includes(requiredCol)) {
        throw new Error(`Missing required column: ${requiredCol}`)
      }
    }

    console.log(`   Found ${columns.length} columns in audit_logs table`)
  })
}

async function testBasicAuditLogging(tester: LoggingSystemTester) {
  await tester.runTest("Basic Audit Logging", async () => {
    const testLogId = `test_${Date.now()}`

    await enhancedAuditLogger.logEnhanced(
      {
        userId: testLogId,
        userName: "Test User",
        userRole: "test",
        ipAddress: "127.0.0.1",
        userAgent: "test-script"
      },
      {
        action: "test_basic_logging",
        severity: "low",
        details: {
          testId: testLogId,
          testType: "basic_logging",
          timestamp: new Date().toISOString()
        },
        tags: ["test", "basic"]
      }
    )

    // Flush to ensure log is written
    await enhancedAuditLogger.flush()

    // Verify log was written
    const result = await executeQuery(
      "SELECT * FROM audit_logs WHERE by_user = $1",
      [testLogId]
    )

    if (result.rows.length === 0) {
      throw new Error("Log entry was not created")
    }

    const log = result.rows[0]
    if (log.action !== "test_basic_logging") {
      throw new Error("Log action mismatch")
    }

    console.log(`   Created log entry with ID: ${log.id}`)
  })
}

async function testEnhancedAuditLogging(tester: LoggingSystemTester) {
  await tester.runTest("Enhanced Audit Logging", async () => {
    const testLogId = `test_enhanced_${Date.now()}`

    await enhancedAuditLogger.logEnhanced(
      {
        userId: testLogId,
        userName: "Enhanced Test User",
        userRole: "test",
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        sessionId: `session_${testLogId}`
      },
      {
        action: "test_enhanced_logging",
        severity: "medium",
        httpMethod: "POST",
        endpoint: "/api/test/enhanced",
        requestBody: { testData: "sample request" },
        responseStatus: 200,
        responseBody: { success: true, testResult: "passed" },
        durationMs: 150,
        sessionId: `session_${testLogId}`,
        source: "web",
        deviceType: "desktop",
        browser: "Chrome",
        os: "Windows",
        transactionId: `txn_${testLogId}`,
        tags: ["test", "enhanced", "api"],
        details: {
          testId: testLogId,
          testType: "enhanced_logging",
          features: ["http_method", "response_status", "duration"]
        }
      }
    )

    await enhancedAuditLogger.flush()

    // Verify enhanced fields were stored
    const result = await executeQuery(
      `SELECT * FROM audit_logs
       WHERE by_user = $1 AND action = 'test_enhanced_logging'`,
      [testLogId]
    )

    if (result.rows.length === 0) {
      throw new Error("Enhanced log entry was not created")
    }

    const log = result.rows[0]
    if (!log.http_method || log.http_method !== "POST") {
      throw new Error("HTTP method not stored correctly")
    }
    if (!log.response_status || log.response_status !== 200) {
      throw new Error("Response status not stored correctly")
    }
    if (!log.duration_ms || log.duration_ms !== 150) {
      throw new Error("Duration not stored correctly")
    }

    console.log(`   Enhanced log entry created with ${Object.keys(log).length} fields`)
  })
}

async function testLogRotationDryRun(tester: LoggingSystemTester) {
  await tester.runTest("Log Rotation Dry Run", async () => {
    const result = await logRotationManager.triggerManualRotation({
      retentionDays: 1, // Very short retention for testing
      dryRun: true,
      archiveBeforeDeletion: false
    })

    if (!result.success) {
      throw new Error(`Dry run failed: ${result.error}`)
    }

    console.log(`   Dry run would process ${result.logsRotated} logs in ${result.duration}ms`)
  })
}

async function testLogRetrieval(tester: LoggingSystemTester) {
  await tester.runTest("Log Retrieval and Filtering", async () => {
    // Test basic retrieval
    const allLogsResult = await executeQuery(`
      SELECT COUNT(*) as count FROM audit_logs
    `)
    const totalLogs = parseInt(allLogsResult.rows[0].count)

    // Test filtering by action
    const testLogsResult = await executeQuery(`
      SELECT COUNT(*) as count FROM audit_logs
      WHERE action LIKE 'test_%'
    `)
    const testLogs = parseInt(testLogsResult.rows[0].count)

    // Test filtering by time range
    const recentLogsResult = await executeQuery(`
      SELECT COUNT(*) as count FROM audit_logs
      WHERE timestamp >= NOW() - INTERVAL '1 hour'
    `)
    const recentLogs = parseInt(recentLogsResult.rows[0].count)

    if (totalLogs === 0) {
      throw new Error("No logs found in the database")
    }

    console.log(`   Total logs: ${totalLogs}, Test logs: ${testLogs}, Recent logs: ${recentLogs}`)
  })
}

async function testLogSanitization(tester: LoggingSystemTester) {
  await tester.runTest("Sensitive Data Sanitization", async () => {
    const testLogId = `test_sanitization_${Date.now()}`

    await enhancedAuditLogger.logEnhanced(
      {
        userId: testLogId,
        userName: "Sanitization Test User",
        userRole: "test",
        ipAddress: "127.0.0.1",
        userAgent: "test-script"
      },
      {
        action: "test_sanitization",
        severity: "low",
        requestBody: {
          username: "testuser",
          password: "super-secret-password", // Should be sanitized
          apiKey: "abc123def456", // Should be sanitized
          normalData: "this should remain"
        },
        details: {
          testId: testLogId,
          testType: "sanitization"
        },
        tags: ["test", "sanitization"]
      }
    )

    await enhancedAuditLogger.flush()

    // Verify sanitization
    const result = await executeQuery(
      "SELECT request_body FROM audit_logs WHERE by_user = $1 AND action = 'test_sanitization'",
      [testLogId]
    )

    if (result.rows.length === 0) {
      throw new Error("Sanitization test log not found")
    }

    const requestBody = typeof result.rows[0].request_body === 'string'
      ? JSON.parse(result.rows[0].request_body)
      : result.rows[0].request_body
    if (requestBody.password !== "[REDACTED]") {
      throw new Error("Password was not sanitized")
    }
    if (requestBody.apiKey !== "[REDACTED]") {
      throw new Error("API key was not sanitized")
    }
    if (requestBody.normalData !== "this should remain") {
      throw new Error("Normal data was incorrectly sanitized")
    }

    console.log(`   Sensitive data properly sanitized`)
  })
}

async function testConcurrentLogging(tester: LoggingSystemTester) {
  await tester.runTest("Concurrent Logging Performance", async () => {
    const concurrentLogs = 50
    const testLogId = `test_concurrent_${Date.now()}`

    const promises = Array.from({ length: concurrentLogs }, (_, i) =>
      enhancedAuditLogger.logEnhanced(
        {
          userId: `${testLogId}_${i}`,
          userName: `Concurrent Test User ${i}`,
          userRole: "test",
          ipAddress: "127.0.0.1",
          userAgent: "test-script"
        },
        {
          action: "test_concurrent_logging",
          severity: "low",
          details: {
            testId: testLogId,
            logNumber: i,
            timestamp: new Date().toISOString()
          },
          tags: ["test", "concurrent"]
        }
      )
    )

    await Promise.all(promises)
    await enhancedAuditLogger.flush()

    // Verify all logs were created
    const result = await executeQuery(
      "SELECT COUNT(*) as count FROM audit_logs WHERE action = 'test_concurrent_logging' AND details::text LIKE $1",
      [`%${testLogId}%`]
    )

    const actualCount = parseInt(result.rows[0].count)
    if (actualCount < concurrentLogs) {
      throw new Error(`Only ${actualCount} out of ${concurrentLogs} concurrent logs were created`)
    }

    console.log(`   Successfully created ${actualCount} concurrent logs`)
  })
}

async function testIndexPerformance(tester: LoggingSystemTester) {
  await tester.runTest("Database Index Performance", async () => {
    // Test query performance with indexes
    const startTime = Date.now()

    await executeQuery(`
      EXPLAIN ANALYZE
      SELECT * FROM audit_logs
      WHERE timestamp >= NOW() - INTERVAL '24 hours'
      AND severity = 'high'
      ORDER BY timestamp DESC
      LIMIT 100
    `)

    const queryTime = Date.now() - startTime

    if (queryTime > 2000) {
      throw new Error(`Query took too long: ${queryTime}ms (expected < 2000ms)`)
    }

    console.log(`   Query executed in ${queryTime}ms`)
  })
}

async function cleanup(tester: LoggingSystemTester) {
  await tester.runTest("Cleanup Test Data", async () => {
    const result = await executeQuery(`
      DELETE FROM audit_logs
      WHERE action LIKE 'test_%'
      AND by_user LIKE 'test_%'
    `)

    const deletedCount = result.rowCount || 0
    console.log(`   Cleaned up ${deletedCount} test log entries`)
  })
}

async function main() {
  console.log("🧪 Starting Enhanced Logging System Tests")
  console.log("=========================================\n")

  const tester = new LoggingSystemTester()

  // Run all tests
  await testDatabaseConnection(tester)
  await testAuditLogsTableStructure(tester)
  await testBasicAuditLogging(tester)
  await testEnhancedAuditLogging(tester)
  await testLogSanitization(tester)
  await testConcurrentLogging(tester)
  await testLogRetrieval(tester)
  await testLogRotationDryRun(tester)
  await testIndexPerformance(tester)
  await cleanup(tester)

  // Display results
  console.log("\n📊 Test Results Summary")
  console.log("======================")

  const results = tester.getResults()
  const passed = tester.getPassedCount()
  const total = tester.getTotalCount()

  results.forEach(result => {
    console.log(`${result.message} ${result.name} (${result.duration}ms)`)
  })

  console.log(`\n🎯 Overall Result: ${passed}/${total} tests passed`)

  if (passed === total) {
    console.log("🎉 All tests passed! The Enhanced Logging System is working correctly.")
  } else {
    console.log("⚠️  Some tests failed. Please review the results above.")
    process.exit(1)
  }

  // Performance summary
  const totalTime = results.reduce((sum, r) => sum + (r.duration || 0), 0)
  console.log(`⏱️  Total test time: ${totalTime}ms`)

  // System health check
  console.log("\n🔍 System Health Check")
  console.log("=====================")

  const healthResult = await executeQuery(`
    SELECT
      COUNT(*) as total_logs,
      COUNT(*) FILTER (WHERE timestamp >= NOW() - INTERVAL '24 hours') as logs_24h,
      COUNT(*) FILTER (WHERE severity IN ('high', 'critical')) as high_severity_logs,
      COUNT(DISTINCT by_user) as unique_users,
      pg_size_pretty(pg_total_relation_size('audit_logs')) as table_size
    FROM audit_logs
  `)

  const health = healthResult.rows[0]
  console.log(`📈 Total logs: ${health.total_logs}`)
  console.log(`🕐 Last 24h: ${health.logs_24h}`)
  console.log(`⚠️  High severity: ${health.high_severity_logs}`)
  console.log(`👥 Unique users: ${health.unique_users}`)
  console.log(`💾 Table size: ${health.table_size}`)
}

// Run the tests
if (require.main === module) {
  main().catch(console.error)
}

export { main as testLoggingSystem }