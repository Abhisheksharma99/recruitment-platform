import { executeQuery } from "@/lib/db"
import { enhancedAuditLogger } from "./enhanced-audit-logger"

// Log rotation configuration
interface LogRotationConfig {
  retentionDays: number
  batchSize: number
  archiveBeforeDeletion: boolean
  compressionEnabled: boolean
  notifyOnRotation: boolean
  dryRun: boolean
}

const DEFAULT_CONFIG: LogRotationConfig = {
  retentionDays: 7,
  batchSize: 1000,
  archiveBeforeDeletion: true,
  compressionEnabled: true,
  notifyOnRotation: true,
  dryRun: false
}

// Archive table for old logs (optional)
const ARCHIVE_TABLE_SCHEMA = `
CREATE TABLE IF NOT EXISTS audit_logs_archive (
  LIKE audit_logs INCLUDING ALL
);

-- Add additional columns for archive metadata
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'audit_logs_archive' AND column_name = 'archived_at') THEN
    ALTER TABLE audit_logs_archive ADD COLUMN archived_at TIMESTAMPTZ DEFAULT NOW();
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'audit_logs_archive' AND column_name = 'archived_by') THEN
    ALTER TABLE audit_logs_archive ADD COLUMN archived_by VARCHAR(255) DEFAULT 'system';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'audit_logs_archive' AND column_name = 'rotation_batch_id') THEN
    ALTER TABLE audit_logs_archive ADD COLUMN rotation_batch_id VARCHAR(255);
  END IF;
END $$;

-- Create indexes for archive table
CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_timestamp ON audit_logs_archive(timestamp);
CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_archived_at ON audit_logs_archive(archived_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_batch_id ON audit_logs_archive(rotation_batch_id);
`

class LogRotationManager {
  private static instance: LogRotationManager
  private config: LogRotationConfig
  private isRunning = false
  private lastRotationTime?: Date
  private rotationStats = {
    totalRotations: 0,
    totalLogsRotated: 0,
    totalLogsArchived: 0,
    lastRotationDuration: 0,
    errors: 0
  }

  constructor(config: Partial<LogRotationConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  static getInstance(config?: Partial<LogRotationConfig>): LogRotationManager {
    if (!LogRotationManager.instance) {
      LogRotationManager.instance = new LogRotationManager(config)
    }
    return LogRotationManager.instance
  }

  // Initialize archive table if archiving is enabled
  async initializeArchiveTable(): Promise<void> {
    if (!this.config.archiveBeforeDeletion) return

    try {
      await executeQuery(ARCHIVE_TABLE_SCHEMA)
      console.log("Archive table initialized successfully")
    } catch (error) {
      console.error("Failed to initialize archive table:", error)
      throw error
    }
  }

  // Main rotation method
  async performRotation(customConfig?: Partial<LogRotationConfig>): Promise<{
    success: boolean
    logsRotated: number
    logsArchived: number
    duration: number
    error?: string
  }> {
    if (this.isRunning) {
      return {
        success: false,
        logsRotated: 0,
        logsArchived: 0,
        duration: 0,
        error: "Rotation already in progress"
      }
    }

    this.isRunning = true
    const startTime = Date.now()
    const config = { ...this.config, ...customConfig }

    try {
      console.log(`Starting log rotation with ${config.retentionDays} days retention...`)

      // Flush any pending logs before rotation
      await enhancedAuditLogger.flush()

      // Calculate cutoff date
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - config.retentionDays)

      let totalLogsRotated = 0
      let totalLogsArchived = 0

      if (config.archiveBeforeDeletion) {
        // Archive old logs first
        totalLogsArchived = await this.archiveLogs(cutoffDate, config)
      }

      // Delete old logs
      totalLogsRotated = await this.deleteLogs(cutoffDate, config)

      // Vacuum and analyze table for better performance
      await this.optimizeTable()

      const duration = Date.now() - startTime
      this.updateStats(totalLogsRotated, totalLogsArchived, duration)

      if (config.notifyOnRotation) {
        await this.notifyRotationComplete(totalLogsRotated, totalLogsArchived, duration)
      }

      console.log(`Log rotation completed: ${totalLogsRotated} logs rotated, ${totalLogsArchived} archived in ${duration}ms`)

      return {
        success: true,
        logsRotated: totalLogsRotated,
        logsArchived: totalLogsArchived,
        duration
      }
    } catch (error) {
      this.rotationStats.errors++
      const errorMsg = error instanceof Error ? error.message : "Unknown error"
      console.error("Log rotation failed:", errorMsg)

      return {
        success: false,
        logsRotated: 0,
        logsArchived: 0,
        duration: Date.now() - startTime,
        error: errorMsg
      }
    } finally {
      this.isRunning = false
      this.lastRotationTime = new Date()
    }
  }

  // Archive logs before deletion
  private async archiveLogs(cutoffDate: Date, config: LogRotationConfig): Promise<number> {
    let totalArchived = 0
    let offset = 0
    const batchId = `rotation_${Date.now()}`

    console.log(`Archiving logs older than ${cutoffDate.toISOString()}...`)

    while (true) {
      const selectQuery = `
        SELECT * FROM audit_logs
        WHERE timestamp < $1
        ORDER BY timestamp
        LIMIT $2 OFFSET $3
      `

      const logsToArchive = await executeQuery(selectQuery, [
        cutoffDate.toISOString(),
        config.batchSize,
        offset
      ])

      if (logsToArchive.rows.length === 0) break

      if (!config.dryRun) {
        // Insert into archive table
        for (const log of logsToArchive.rows) {
          const insertQuery = `
            INSERT INTO audit_logs_archive (
              id, timestamp, action, by_user, user_name, tenant_id, company_name,
              details, ip_address, user_agent, severity, created_at,
              http_method, endpoint, request_body, response_status, response_body,
              duration_ms, error_details, session_id, source, geo_country, geo_city,
              device_type, browser, os, referrer, api_version, transaction_id, tags,
              archived_at, archived_by, rotation_batch_id
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
              $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23,
              $24, $25, $26, $27, $28, $29, $30,
              NOW(), 'log-rotation-system', $31
            )
            ON CONFLICT (id) DO NOTHING
          `

          const values = [
            log.id, log.timestamp, log.action, log.by_user, log.user_name,
            log.tenant_id, log.company_name, log.details, log.ip_address,
            log.user_agent, log.severity, log.created_at, log.http_method,
            log.endpoint, log.request_body, log.response_status,
            log.response_body, log.duration_ms, log.error_details,
            log.session_id, log.source, log.geo_country, log.geo_city,
            log.device_type, log.browser, log.os, log.referrer,
            log.api_version, log.transaction_id, log.tags, batchId
          ]

          await executeQuery(insertQuery, values)
        }
      }

      totalArchived += logsToArchive.rows.length
      offset += config.batchSize

      console.log(`Archived ${totalArchived} logs so far...`)

      // Small delay to prevent overwhelming the database
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    return totalArchived
  }

  // Delete old logs
  private async deleteLogs(cutoffDate: Date, config: LogRotationConfig): Promise<number> {
    let totalDeleted = 0

    console.log(`Deleting logs older than ${cutoffDate.toISOString()}...`)

    if (config.dryRun) {
      // Just count what would be deleted
      const countQuery = `
        SELECT COUNT(*) as count
        FROM audit_logs
        WHERE timestamp < $1
      `
      const countResult = await executeQuery(countQuery, [cutoffDate.toISOString()])
      console.log(`DRY RUN: Would delete ${countResult.rows[0].count} logs`)
      return parseInt(countResult.rows[0].count)
    }

    // Delete in batches to avoid long-running transactions
    while (true) {
      const deleteQuery = `
        DELETE FROM audit_logs
        WHERE id IN (
          SELECT id FROM audit_logs
          WHERE timestamp < $1
          ORDER BY timestamp
          LIMIT $2
        )
      `

      const deleteResult = await executeQuery(deleteQuery, [
        cutoffDate.toISOString(),
        config.batchSize
      ])

      const deletedCount = deleteResult.rowCount || 0
      totalDeleted += deletedCount

      console.log(`Deleted ${deletedCount} logs (total: ${totalDeleted})`)

      if (deletedCount === 0) break

      // Small delay between batches
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    return totalDeleted
  }

  // Optimize table after rotation
  private async optimizeTable(): Promise<void> {
    try {
      console.log("Optimizing audit_logs table...")
      await executeQuery("VACUUM ANALYZE audit_logs")
      console.log("Table optimization completed")
    } catch (error) {
      console.warn("Table optimization failed:", error)
    }
  }

  // Update rotation statistics
  private updateStats(logsRotated: number, logsArchived: number, duration: number): void {
    this.rotationStats.totalRotations++
    this.rotationStats.totalLogsRotated += logsRotated
    this.rotationStats.totalLogsArchived += logsArchived
    this.rotationStats.lastRotationDuration = duration
  }

  // Notify about rotation completion
  private async notifyRotationComplete(
    logsRotated: number,
    logsArchived: number,
    duration: number
  ): Promise<void> {
    try {
      // Log the rotation as an audit event
      await enhancedAuditLogger.logEnhanced(
        {
          userId: "system",
          userName: "Log Rotation System",
          userRole: "system",
          ipAddress: "127.0.0.1",
          userAgent: "log-rotation-service"
        },
        {
          action: "log_rotation_completed",
          severity: "low",
          details: {
            logsRotated,
            logsArchived,
            durationMs: duration,
            retentionDays: this.config.retentionDays
          },
          tags: ["system", "maintenance", "log-rotation"]
        }
      )
    } catch (error) {
      console.error("Failed to log rotation event:", error)
    }
  }

  // Get rotation statistics
  getStats(): typeof this.rotationStats & { lastRotationTime?: Date; isRunning: boolean } {
    return {
      ...this.rotationStats,
      lastRotationTime: this.lastRotationTime,
      isRunning: this.isRunning
    }
  }

  // Schedule automatic rotation
  scheduleRotation(intervalHours: number = 24): void {
    console.log(`Scheduling log rotation every ${intervalHours} hours`)

    const intervalMs = intervalHours * 60 * 60 * 1000

    setInterval(async () => {
      try {
        console.log("Starting scheduled log rotation...")
        await this.performRotation()
      } catch (error) {
        console.error("Scheduled log rotation failed:", error)
      }
    }, intervalMs)

    // Also run at startup if more than interval has passed since last rotation
    if (this.lastRotationTime) {
      const timeSinceLastRotation = Date.now() - this.lastRotationTime.getTime()
      if (timeSinceLastRotation > intervalMs) {
        setImmediate(() => this.performRotation())
      }
    } else {
      // Run immediately if never rotated
      setImmediate(() => this.performRotation())
    }
  }

  // Manual rotation trigger (for admin use)
  async triggerManualRotation(options?: {
    retentionDays?: number
    dryRun?: boolean
    archiveBeforeDeletion?: boolean
  }): Promise<{
    success: boolean
    logsRotated: number
    logsArchived: number
    duration: number
    error?: string
  }> {
    return await this.performRotation(options)
  }

  // Get log counts by date range
  async getLogCounts(days: number = 30): Promise<Array<{
    date: string
    count: number
    size_bytes?: number
  }>> {
    try {
      const query = `
        SELECT
          DATE(timestamp) as date,
          COUNT(*) as count,
          SUM(LENGTH(details::text) + LENGTH(COALESCE(request_body::text, '')) + LENGTH(COALESCE(response_body::text, ''))) as size_bytes
        FROM audit_logs
        WHERE timestamp >= NOW() - INTERVAL '${days} days'
        GROUP BY DATE(timestamp)
        ORDER BY date DESC
      `

      const result = await executeQuery(query)
      return result.rows.map(row => ({
        date: row.date,
        count: parseInt(row.count),
        size_bytes: parseInt(row.size_bytes || 0)
      }))
    } catch (error) {
      console.error("Failed to get log counts:", error)
      return []
    }
  }

  // Clean up orphaned sessions
  async cleanupOrphanedSessions(): Promise<number> {
    try {
      const query = `
        DELETE FROM audit_logs
        WHERE session_id IS NOT NULL
        AND timestamp < NOW() - INTERVAL '30 days'
        AND action LIKE '%session%'
      `

      const result = await executeQuery(query)
      return result.rowCount || 0
    } catch (error) {
      console.error("Failed to cleanup orphaned sessions:", error)
      return 0
    }
  }
}

// Export singleton instance
export const logRotationManager = LogRotationManager.getInstance({
  retentionDays: 7,
  archiveBeforeDeletion: true,
  notifyOnRotation: true
})

// Convenience functions
export async function initializeLogRotation(): Promise<void> {
  await logRotationManager.initializeArchiveTable()
  logRotationManager.scheduleRotation(24) // Run every 24 hours
}

export async function performManualRotation(options?: {
  retentionDays?: number
  dryRun?: boolean
  archiveBeforeDeletion?: boolean
}): Promise<{
  success: boolean
  logsRotated: number
  logsArchived: number
  duration: number
  error?: string
}> {
  return await logRotationManager.triggerManualRotation(options)
}

export function getRotationStats() {
  return logRotationManager.getStats()
}

export async function getLogCountsByDate(days: number = 30) {
  return await logRotationManager.getLogCounts(days)
}