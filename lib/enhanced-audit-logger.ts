import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { type NextRequest } from "next/server"
import { UAParser } from "ua-parser-js"

// Enhanced audit logging types
export interface EnhancedAuditLogData {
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

  // New fields for comprehensive logging
  httpMethod?: string
  endpoint?: string
  requestBody?: any
  responseStatus?: number
  responseBody?: any
  durationMs?: number
  errorDetails?: any
  sessionId?: string
  source?: string
  geoCountry?: string
  geoCity?: string
  deviceType?: string
  browser?: string
  os?: string
  referrer?: string
  apiVersion?: string
  transactionId?: string
  tags?: string[]
}

export interface EnhancedAuditContext {
  userId: string
  userName: string
  userRole: string
  ipAddress: string
  userAgent: string
  tenantId?: string

  // Enhanced context
  sessionId?: string
  deviceInfo?: UAParser.IResult
  referrer?: string
  acceptLanguage?: string
}

// Sensitive data patterns to filter out
const SENSITIVE_PATTERNS = [
  /password/i,
  /token/i,
  /secret/i,
  /key/i,
  /auth/i,
  /credential/i,
  /ssn/i,
  /social.security/i,
  /credit.card/i,
  /cvv/i,
  /pin/i
]

class EnhancedAuditLogger {
  private static instance: EnhancedAuditLogger
  private logQueue: Array<{
    context: EnhancedAuditContext
    data: EnhancedAuditLogData
    timestamp: string
  }> = []
  private isProcessing = false
  private transactionIdCounter = 0

  static getInstance(): EnhancedAuditLogger {
    if (!EnhancedAuditLogger.instance) {
      EnhancedAuditLogger.instance = new EnhancedAuditLogger()
    }
    return EnhancedAuditLogger.instance
  }

  // Generate transaction ID for grouping related operations
  generateTransactionId(): string {
    this.transactionIdCounter++
    return `txn_${Date.now()}_${this.transactionIdCounter}`
  }

  // Extract enhanced context from request
  async extractEnhancedContext(request: NextRequest): Promise<EnhancedAuditContext | null> {
    try {
      const user = await getCurrentUser()
      const userAgent = request.headers.get("user-agent") || "unknown"
      const parsedUA = new UAParser(userAgent)

      const baseContext = {
        userId: user?.id || "anonymous",
        userName: user?.name || "Anonymous User",
        userRole: user?.role || "guest",
        ipAddress: this.getClientIp(request),
        userAgent,
        tenantId: user?.tenantId,

        // Enhanced context
        sessionId: this.extractSessionId(request),
        deviceInfo: parsedUA,
        referrer: request.headers.get("referer") || undefined,
        acceptLanguage: request.headers.get("accept-language") || undefined
      }

      return baseContext
    } catch (error) {
      console.error("Failed to extract enhanced audit context:", error)
      return {
        userId: "system",
        userName: "System",
        userRole: "system",
        ipAddress: this.getClientIp(request),
        userAgent: request.headers.get("user-agent") || "unknown"
      }
    }
  }

  // Extract session ID from various sources
  private extractSessionId(request: NextRequest): string | undefined {
    // Try to get from cookie
    const sessionCookie = request.cookies.get("session-id")?.value
    if (sessionCookie) return sessionCookie

    // Try to get from auth token
    const authToken = request.cookies.get("auth-token")?.value
    if (authToken) {
      // Create a session ID based on the token (first 16 chars + timestamp)
      return `sess_${authToken.substring(0, 16)}_${Date.now()}`
    }

    // Try to get from headers
    const sessionHeader = request.headers.get("x-session-id")
    if (sessionHeader) return sessionHeader

    return undefined
  }

  private getClientIp(request: NextRequest): string {
    return (
      request.ip ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-client-ip") ||
      "unknown"
    )
  }

  // Sanitize sensitive data from request/response bodies
  private sanitizeData(data: any): any {
    if (!data || typeof data !== "object") {
      return data
    }

    if (Array.isArray(data)) {
      return data.map(item => this.sanitizeData(item))
    }

    const sanitized: any = {}
    for (const [key, value] of Object.entries(data)) {
      const isSensitive = SENSITIVE_PATTERNS.some(pattern => pattern.test(key))

      if (isSensitive) {
        sanitized[key] = "[REDACTED]"
      } else if (typeof value === "object" && value !== null) {
        sanitized[key] = this.sanitizeData(value)
      } else {
        sanitized[key] = value
      }
    }

    return sanitized
  }

  // Enhanced logging method
  async logEnhanced(context: EnhancedAuditContext, data: EnhancedAuditLogData): Promise<void> {
    const timestamp = new Date().toISOString()

    // Sanitize request and response bodies
    if (data.requestBody) {
      data.requestBody = this.sanitizeData(data.requestBody)
    }
    if (data.responseBody) {
      data.responseBody = this.sanitizeData(data.responseBody)
    }

    // Add to queue for async processing
    this.logQueue.push({ context, data, timestamp })

    // Process queue if not already processing
    if (!this.isProcessing) {
      setImmediate(() => this.processQueue())
    }
  }

  // Convenience method for logging API requests
  async logApiRequest(
    request: NextRequest,
    response: {
      status: number
      body?: any
    },
    options: {
      action?: string
      durationMs?: number
      errorDetails?: any
      transactionId?: string
      tags?: string[]
      additionalDetails?: Record<string, any>
    } = {}
  ): Promise<void> {
    const context = await this.extractEnhancedContext(request)
    if (!context) return

    const url = new URL(request.url)
    const endpoint = url.pathname + url.search

    // Extract device and browser info
    const deviceInfo = context.deviceInfo
    const deviceType = deviceInfo?.device?.type ||
                      (deviceInfo?.device?.model ? "mobile" : "desktop")
    const browser = deviceInfo?.browser?.name
    const os = deviceInfo?.os?.name

    const logData: EnhancedAuditLogData = {
      action: options.action || this.inferActionFromRequest(request),
      httpMethod: request.method,
      endpoint,
      responseStatus: response.status,
      durationMs: options.durationMs,
      sessionId: context.sessionId,
      source: this.inferSource(request),
      deviceType,
      browser,
      os,
      referrer: context.referrer,
      apiVersion: request.headers.get("x-api-version") || "1.0",
      transactionId: options.transactionId,
      tags: options.tags,
      tenantId: context.tenantId,
      severity: response.status >= 500 ? "high" :
                response.status >= 400 ? "medium" : "low",
      details: {
        ...options.additionalDetails,
        userAgent: context.userAgent,
        acceptLanguage: context.acceptLanguage
      }
    }

    // Add request body for non-GET requests
    if (request.method !== "GET") {
      try {
        const bodyText = await request.clone().text()
        if (bodyText) {
          logData.requestBody = JSON.parse(bodyText)
        }
      } catch {
        // Ignore parsing errors
      }
    }

    // Add response body for successful requests (limited size)
    if (response.status < 300 && response.body) {
      const bodyStr = JSON.stringify(response.body)
      if (bodyStr.length < 10000) { // Limit to 10KB
        logData.responseBody = response.body
      } else {
        logData.responseBody = {
          _truncated: true,
          _size: bodyStr.length,
          _preview: bodyStr.substring(0, 1000)
        }
      }
    }

    // Add error details if present
    if (options.errorDetails) {
      logData.errorDetails = this.sanitizeData(options.errorDetails)
    }

    await this.logEnhanced(context, logData)
  }

  // Infer action from request method and path
  private inferActionFromRequest(request: NextRequest): string {
    const method = request.method.toLowerCase()
    const url = new URL(request.url)
    const path = url.pathname

    // Extract resource from path
    const pathParts = path.split('/').filter(Boolean)
    const resource = pathParts[pathParts.length - 1] || "unknown"

    const actionMap: Record<string, string> = {
      get: `${resource}_read`,
      post: `${resource}_create`,
      put: `${resource}_update`,
      patch: `${resource}_update`,
      delete: `${resource}_delete`
    }

    return actionMap[method] || `${resource}_${method}`
  }

  // Infer source from user agent and headers
  private inferSource(request: NextRequest): string {
    const userAgent = request.headers.get("user-agent") || ""
    const apiKey = request.headers.get("x-api-key")

    if (apiKey) return "api"
    if (userAgent.includes("Mobile")) return "mobile"
    if (userAgent.includes("Tablet")) return "tablet"
    return "web"
  }

  // Process the queue asynchronously
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.logQueue.length === 0) {
      return
    }

    this.isProcessing = true
    const batch = this.logQueue.splice(0, 10)

    try {
      await Promise.allSettled(
        batch.map(item => this.writeEnhancedLogToDatabase(item))
      )
    } catch (error) {
      console.error("Failed to process enhanced audit log batch:", error)
    }

    this.isProcessing = false

    if (this.logQueue.length > 0) {
      setImmediate(() => this.processQueue())
    }
  }

  // Write enhanced log to database
  private async writeEnhancedLogToDatabase({
    context,
    data,
    timestamp
  }: {
    context: EnhancedAuditContext
    data: EnhancedAuditLogData
    timestamp: string
  }): Promise<void> {
    try {
      const logId = `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      // Prepare details object (legacy format for backward compatibility)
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
          id, timestamp, action, by_user, user_name, tenant_id, company_name,
          details, ip_address, user_agent, severity, created_at,
          http_method, endpoint, request_body, response_status, response_body,
          duration_ms, error_details, session_id, source, geo_country, geo_city,
          device_type, browser, os, referrer, api_version, transaction_id, tags
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23,
          $24, $25, $26, $27, $28, $29, $30
        )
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
        timestamp,
        // New columns
        data.httpMethod || null,
        data.endpoint || null,
        data.requestBody ? (typeof data.requestBody === 'string' ? data.requestBody : JSON.stringify(data.requestBody)) : null,
        data.responseStatus || null,
        data.responseBody ? (typeof data.responseBody === 'string' ? data.responseBody : JSON.stringify(data.responseBody)) : null,
        data.durationMs || null,
        data.errorDetails ? (typeof data.errorDetails === 'string' ? data.errorDetails : JSON.stringify(data.errorDetails)) : null,
        data.sessionId || context.sessionId || null,
        data.source || "web",
        data.geoCountry || null,
        data.geoCity || null,
        data.deviceType || null,
        data.browser || null,
        data.os || null,
        data.referrer || null,
        data.apiVersion || null,
        data.transactionId || null,
        data.tags || null
      ])
    } catch (error) {
      console.error("Failed to write enhanced audit log to database:", error)
    }
  }

  // Generate human-readable description
  private generateDescription(data: EnhancedAuditLogData): string {
    if (data.httpMethod && data.endpoint) {
      return `${data.httpMethod} ${data.endpoint}`
    }

    // Fallback to action-based description
    const actionDescriptions: Record<string, string> = {
      "user_login": "User logged in",
      "user_logout": "User logged out",
      "user_created": "User account created",
      "user_updated": "User profile updated",
      "user_deleted": "User account deleted",
      "api_request": "API request made",
      "page_view": "Page viewed",
      "data_export": "Data exported",
      "data_import": "Data imported",
      "security_event": "Security event occurred"
    }

    return actionDescriptions[data.action] || `Action: ${data.action}`
  }

  // Flush remaining logs (useful for graceful shutdown)
  async flush(): Promise<void> {
    while (this.logQueue.length > 0) {
      await this.processQueue()
      await new Promise(resolve => setTimeout(resolve, 10))
    }
  }
}

// Export singleton instance
export const enhancedAuditLogger = EnhancedAuditLogger.getInstance()

// Convenience functions
export async function logApiCall(
  request: NextRequest,
  response: { status: number; body?: any },
  options?: {
    action?: string
    durationMs?: number
    errorDetails?: any
    transactionId?: string
    tags?: string[]
    additionalDetails?: Record<string, any>
  }
): Promise<void> {
  await enhancedAuditLogger.logApiRequest(request, response, options)
}

export async function logUserActivity(
  request: NextRequest,
  action: string,
  details: Record<string, any> = {},
  options?: {
    severity?: "low" | "medium" | "high" | "critical"
    transactionId?: string
    tags?: string[]
  }
): Promise<void> {
  const context = await enhancedAuditLogger.extractEnhancedContext(request)
  if (context) {
    await enhancedAuditLogger.logEnhanced(context, {
      action,
      details,
      severity: options?.severity || "low",
      transactionId: options?.transactionId,
      tags: options?.tags,
      tenantId: context.tenantId
    })
  }
}