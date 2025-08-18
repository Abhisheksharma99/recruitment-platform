import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { type NextRequest } from "next/server"

// Types for audit logging
export interface AuditLogData {
  action: string
  tenantId?: string
  companyName?: string
  details: Record<string, any>
  severity?: "low" | "medium" | "high" | "critical"
  targetUserId?: string
  targetUserName?: string
  resourceId?: string
  resourceType?: string
  oldValue?: any
  newValue?: any
}

export interface AuditContext {
  userId: string
  userName: string
  userRole: string
  ipAddress: string
  userAgent: string
  tenantId?: string
}

// Centralized audit logger class
class AuditLogger {
  private static instance: AuditLogger
  private logQueue: Array<{
    context: AuditContext
    data: AuditLogData
    timestamp: string
  }> = []
  private isProcessing = false

  static getInstance(): AuditLogger {
    if (!AuditLogger.instance) {
      AuditLogger.instance = new AuditLogger()
    }
    return AuditLogger.instance
  }

  // Extract context from request
  async extractContext(request: NextRequest): Promise<AuditContext | null> {
    try {
      const user = await getCurrentUser()
      if (!user) {
        // For unauthenticated requests, we can still log with limited context
        return {
          userId: "anonymous",
          userName: "Anonymous User",
          userRole: "guest",
          ipAddress: this.getClientIp(request),
          userAgent: request.headers.get("user-agent") || "unknown"
        }
      }

      return {
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        ipAddress: this.getClientIp(request),
        userAgent: request.headers.get("user-agent") || "unknown",
        tenantId: user.tenantId || undefined
      }
    } catch (error) {
      console.error("Failed to extract audit context:", error)
      // Return minimal context to ensure logging doesn't fail
      return {
        userId: "system",
        userName: "System",
        userRole: "system",
        ipAddress: this.getClientIp(request),
        userAgent: request.headers.get("user-agent") || "unknown"
      }
    }
  }

  private getClientIp(request: NextRequest): string {
    return (
      request.ip ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown"
    )
  }

  // Main logging method - async and non-blocking
  async log(context: AuditContext, data: AuditLogData): Promise<void> {
    const timestamp = new Date().toISOString()
    
    // Add to queue for async processing
    this.logQueue.push({ context, data, timestamp })
    
    // Process queue if not already processing
    if (!this.isProcessing) {
      // Process asynchronously without blocking
      setImmediate(() => this.processQueue())
    }
  }

  // Convenience method that extracts context from request
  async logFromRequest(request: NextRequest, data: AuditLogData): Promise<void> {
    const context = await this.extractContext(request)
    if (context) {
      await this.log(context, data)
    }
  }

  // Process the queue asynchronously
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.logQueue.length === 0) {
      return
    }

    this.isProcessing = true
    const batch = this.logQueue.splice(0, 10) // Process up to 10 logs at once

    try {
      // Process batch in parallel for better performance
      await Promise.allSettled(
        batch.map(item => this.writeLogToDatabase(item))
      )
    } catch (error) {
      console.error("Failed to process audit log batch:", error)
    }

    this.isProcessing = false

    // Continue processing if more logs are queued
    if (this.logQueue.length > 0) {
      setImmediate(() => this.processQueue())
    }
  }

  // Write individual log to database
  private async writeLogToDatabase({
    context,
    data,
    timestamp
  }: {
    context: AuditContext
    data: AuditLogData
    timestamp: string
  }): Promise<void> {
    try {
      const logId = `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
      
      // Prepare details object
      const details = {
        description: this.generateDescription(data),
        ...data.details,
        ...(data.oldValue && { oldValue: data.oldValue }),
        ...(data.newValue && { newValue: data.newValue }),
        ...(data.resourceId && { resourceId: data.resourceId }),
        ...(data.resourceType && { resourceType: data.resourceType }),
        ...(data.targetUserId && { targetUserId: data.targetUserId }),
        ...(data.targetUserName && { targetUserName: data.targetUserName })
      }

      await executeQuery(`
        INSERT INTO audit_logs (
          id, timestamp, action, by_user, user_name,
          tenant_id, company_name, details, ip_address, user_agent,
          severity, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      `, [
        logId,
        timestamp,
        data.action,
        context.userId,
        context.userName,
        data.tenantId || context.tenantId || null,
        data.companyName || null,
        JSON.stringify(details),
        context.ipAddress,
        context.userAgent,
        data.severity || "low",
        timestamp
      ])
    } catch (error) {
      console.error("Failed to write audit log to database:", error)
      // Optionally, implement fallback logging to file system or external service
    }
  }

  // Generate human-readable description
  private generateDescription(data: AuditLogData): string {
    const actionDescriptions: Record<string, string> = {
      // User actions
      "user_login": "User logged in",
      "user_logout": "User logged out", 
      "user_created": "User account created",
      "user_updated": "User profile updated",
      "user_deleted": "User account deleted",
      "user_activated": "User account activated",
      "user_suspended": "User account suspended",
      "password_changed": "Password changed",
      
      // Tenant actions
      "tenant_created": "Tenant created",
      "tenant_updated": "Tenant updated",
      "tenant_deleted": "Tenant deleted",
      "tenant_activated": "Tenant activated",
      "tenant_suspended": "Tenant suspended",
      
      // Job actions
      "job_created": "Job posting created",
      "job_updated": "Job posting updated", 
      "job_deleted": "Job posting deleted",
      "job_published": "Job posting published",
      "job_closed": "Job posting closed",
      
      // Application actions
      "application_submitted": "Job application submitted",
      "application_reviewed": "Application reviewed",
      "application_accepted": "Application accepted",
      "application_rejected": "Application rejected",
      
      // Company actions
      "company_created": "Company created",
      "company_updated": "Company information updated",
      "company_deleted": "Company deleted",
      
      // Data actions
      "data_exported": "Data exported",
      "data_imported": "Data imported",
      "bulk_operation": "Bulk operation performed",
      
      // Security actions
      "permission_changed": "User permissions changed",
      "role_assigned": "Role assigned to user",
      "role_removed": "Role removed from user",
      "access_denied": "Access denied",
      "security_alert": "Security alert triggered"
    }

    return actionDescriptions[data.action] || `Action: ${data.action}`
  }

  // Specialized logging methods for common actions
  async logUserAction(context: AuditContext, action: string, details: Record<string, any>, severity: "low" | "medium" | "high" | "critical" = "low"): Promise<void> {
    await this.log(context, {
      action,
      details,
      severity,
      tenantId: context.tenantId
    })
  }

  async logSecurityEvent(context: AuditContext, action: string, details: Record<string, any>): Promise<void> {
    await this.log(context, {
      action,
      details,
      severity: "high",
      tenantId: context.tenantId
    })
  }

  async logDataChange(context: AuditContext, action: string, resourceType: string, resourceId: string, oldValue: any, newValue: any, details: Record<string, any> = {}): Promise<void> {
    await this.log(context, {
      action,
      resourceType,
      resourceId,
      oldValue,
      newValue,
      details,
      severity: "medium",
      tenantId: context.tenantId
    })
  }

  // Method to flush remaining logs (useful for graceful shutdown)
  async flush(): Promise<void> {
    while (this.logQueue.length > 0) {
      await this.processQueue()
      // Small delay to prevent busy waiting
      await new Promise(resolve => setTimeout(resolve, 10))
    }
  }
}

// Export singleton instance
export const auditLogger = AuditLogger.getInstance()

// Convenience functions for easier usage
export async function logAudit(request: NextRequest, data: AuditLogData): Promise<void> {
  await auditLogger.logFromRequest(request, data)
}

export async function logUserAction(request: NextRequest, action: string, details: Record<string, any> = {}): Promise<void> {
  const context = await auditLogger.extractContext(request)
  if (context) {
    await auditLogger.logUserAction(context, action, details)
  }
}

export async function logSecurityEvent(request: NextRequest, action: string, details: Record<string, any> = {}): Promise<void> {
  const context = await auditLogger.extractContext(request)
  if (context) {
    await auditLogger.logSecurityEvent(context, action, details)
  }
}

export async function logDataChange(
  request: NextRequest,
  action: string,
  resourceType: string,
  resourceId: string,
  oldValue: any,
  newValue: any,
  details: Record<string, any> = {}
): Promise<void> {
  const context = await auditLogger.extractContext(request)
  if (context) {
    await auditLogger.logDataChange(context, action, resourceType, resourceId, oldValue, newValue, details)
  }
}