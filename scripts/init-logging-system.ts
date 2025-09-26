#!/usr/bin/env npx tsx

import * as dotenv from 'dotenv'
dotenv.config()

/**
 * Initialization script for the Enhanced Logging System
 *
 * This script:
 * 1. Runs the database migration for audit_logs table
 * 2. Initializes the log rotation system
 * 3. Sets up scheduled tasks
 * 4. Performs initial system checks
 */

import { executeQuery } from "../lib/db"
import { initializeLogRotation, performManualRotation } from "../lib/log-rotation"
import { enhancedAuditLogger } from "../lib/enhanced-audit-logger"
import { readFileSync } from "fs"
import { join } from "path"

async function runDatabaseMigration() {
  console.log("🗄️  Running database migration for audit_logs table...")

  try {
    const migrationScript = readFileSync(
      join(__dirname, "migrate-audit-logs.sql"),
      "utf-8"
    )

    // Split by semicolon and execute each statement
    const statements = migrationScript
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'))

    for (const statement of statements) {
      if (statement.includes('PRINT')) continue // Skip PRINT statements
      await executeQuery(statement)
    }

    console.log("✅ Database migration completed successfully")
  } catch (error) {
    console.error("❌ Database migration failed:", error)
    throw error
  }
}

async function testDatabaseConnection() {
  console.log("🔗 Testing database connection...")

  try {
    const result = await executeQuery("SELECT NOW() as current_time")
    console.log("✅ Database connection successful:", result.rows[0].current_time)
  } catch (error) {
    console.error("❌ Database connection failed:", error)
    throw error
  }
}

async function initializeLogRotationSystem() {
  console.log("🔄 Initializing log rotation system...")

  try {
    await initializeLogRotation()
    console.log("✅ Log rotation system initialized")

    // Perform a dry run to test the system
    console.log("🧪 Running log rotation dry run...")
    const dryRunResult = await performManualRotation({
      retentionDays: 7,
      dryRun: true,
      archiveBeforeDeletion: true
    })

    console.log(`✅ Dry run completed: Would process ${dryRunResult.logsRotated} logs`)
  } catch (error) {
    console.error("❌ Log rotation initialization failed:", error)
    throw error
  }
}

async function testLoggingSystem() {
  console.log("🧪 Testing enhanced logging system...")

  try {
    // Create a test log entry
    await enhancedAuditLogger.logEnhanced(
      {
        userId: "system-init",
        userName: "System Initialization",
        userRole: "system",
        ipAddress: "127.0.0.1",
        userAgent: "logging-init-script"
      },
      {
        action: "logging_system_initialized",
        severity: "low",
        details: {
          timestamp: new Date().toISOString(),
          version: "1.0.0",
          features: [
            "comprehensive-api-logging",
            "log-rotation",
            "enhanced-ui",
            "security-monitoring"
          ]
        },
        tags: ["system", "initialization", "logging"]
      }
    )

    // Flush any pending logs
    await enhancedAuditLogger.flush()

    console.log("✅ Logging system test completed")
  } catch (error) {
    console.error("❌ Logging system test failed:", error)
    throw error
  }
}

async function createSystemUserIfNeeded() {
  console.log("👤 Checking system user setup...")

  try {
    // Check if we can log system events
    const testResult = await executeQuery(`
      SELECT COUNT(*) as count
      FROM audit_logs
      WHERE by_user = 'system'
      AND timestamp >= NOW() - INTERVAL '1 hour'
    `)

    console.log(`✅ Found ${testResult.rows[0].count} recent system logs`)
  } catch (error) {
    console.warn("⚠️  Could not verify system user setup:", error.message)
  }
}

async function displaySystemInfo() {
  console.log("\n📊 Enhanced Logging System Information:")
  console.log("=====================================")

  try {
    // Get total log count
    const totalLogsResult = await executeQuery("SELECT COUNT(*) as count FROM audit_logs")
    const totalLogs = parseInt(totalLogsResult.rows[0].count)

    // Get logs from last 24 hours
    const recentLogsResult = await executeQuery(`
      SELECT COUNT(*) as count
      FROM audit_logs
      WHERE timestamp >= NOW() - INTERVAL '24 hours'
    `)
    const recentLogs = parseInt(recentLogsResult.rows[0].count)

    // Get unique users count
    const usersResult = await executeQuery(`
      SELECT COUNT(DISTINCT by_user) as count
      FROM audit_logs
      WHERE timestamp >= NOW() - INTERVAL '7 days'
    `)
    const uniqueUsers = parseInt(usersResult.rows[0].count)

    // Get table size
    const sizeResult = await executeQuery(`
      SELECT pg_size_pretty(pg_total_relation_size('audit_logs')) as size
    `)
    const tableSize = sizeResult.rows[0].size

    console.log(`📈 Total logs: ${totalLogs.toLocaleString()}`)
    console.log(`🕐 Last 24h logs: ${recentLogs.toLocaleString()}`)
    console.log(`👥 Active users (7d): ${uniqueUsers}`)
    console.log(`💾 Table size: ${tableSize}`)

    // Check for recent errors
    const errorsResult = await executeQuery(`
      SELECT COUNT(*) as count
      FROM audit_logs
      WHERE severity IN ('high', 'critical')
      AND timestamp >= NOW() - INTERVAL '24 hours'
    `)
    const recentErrors = parseInt(errorsResult.rows[0].count)

    if (recentErrors > 0) {
      console.log(`⚠️  Recent high-severity logs: ${recentErrors}`)
    } else {
      console.log(`✅ No recent high-severity logs`)
    }

  } catch (error) {
    console.error("❌ Could not retrieve system info:", error)
  }
}

async function main() {
  console.log("🚀 Starting Enhanced Logging System Initialization")
  console.log("=================================================\n")

  try {
    // Step 1: Test database connection
    await testDatabaseConnection()

    // Step 2: Run database migration
    await runDatabaseMigration()

    // Step 3: Initialize log rotation
    await initializeLogRotationSystem()

    // Step 4: Test logging system
    await testLoggingSystem()

    // Step 5: Check system user
    await createSystemUserIfNeeded()

    // Step 6: Display system information
    await displaySystemInfo()

    console.log("\n🎉 Enhanced Logging System initialization completed successfully!")
    console.log("\nNext steps:")
    console.log("1. Apply logging middleware to your API routes")
    console.log("2. Access logs via the admin UI at /admin/logs")
    console.log("3. Configure log rotation schedule as needed")
    console.log("4. Monitor system performance and adjust retention policies")

  } catch (error) {
    console.error("\n❌ Initialization failed:", error)
    process.exit(1)
  }
}

// Run the initialization
if (require.main === module) {
  main().catch(console.error)
}

export { main as initializeLoggingSystem }