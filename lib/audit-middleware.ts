import { type NextRequest, NextResponse } from "next/server"
import { auditLogger, type AuditLogData } from "./audit-logger"

// Middleware wrapper for API routes that automatically logs requests
export function withAuditLogging<T extends any[]>(
  handler: (request: NextRequest, ...args: T) => Promise<NextResponse>,
  options: {
    action: string
    severity?: "low" | "medium" | "high" | "critical"
    logRequest?: boolean
    logResponse?: boolean
    extractDetails?: (request: NextRequest, ...args: T) => Record<string, any>
    extractTenantId?: (request: NextRequest, ...args: T) => string | undefined
    extractCompanyName?: (request: NextRequest, ...args: T) => string | undefined
  }
) {
  return async (request: NextRequest, ...args: T): Promise<NextResponse> => {
    const startTime = Date.now()
    let response: NextResponse
    let error: Error | null = null

    try {
      // Execute the original handler
      response = await handler(request, ...args)
    } catch (err) {
      error = err as Error
      // Create error response
      response = NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      )
    }

    // Extract additional context if provided
    const details: Record<string, any> = {
      method: request.method,
      url: request.url,
      duration: Date.now() - startTime,
      statusCode: response.status
    }

    if (options.extractDetails) {
      try {
        const additionalDetails = options.extractDetails(request, ...args)
        Object.assign(details, additionalDetails)
      } catch (detailsError) {
        details.extractDetailsError = "Failed to extract additional details"
      }
    }

    if (options.logRequest) {
      try {
        const body = await request.clone().text()
        if (body) {
          details.requestBody = JSON.parse(body)
        }
      } catch {
        // Ignore if body is not JSON or empty
      }
    }

    if (options.logResponse && response.status < 500) {
      try {
        const responseClone = response.clone()
        const responseBody = await responseClone.text()
        if (responseBody) {
          details.responseBody = JSON.parse(responseBody)
        }
      } catch {
        // Ignore if response is not JSON
      }
    }

    if (error) {
      details.error = {
        message: error.message,
        stack: error.stack?.split('\n').slice(0, 5) // Limit stack trace
      }
    }

    // Prepare audit log data
    const auditData: AuditLogData = {
      action: error ? `${options.action}_failed` : options.action,
      details,
      severity: error ? "high" : (options.severity || "low"),
      tenantId: options.extractTenantId?.(request, ...args),
      companyName: options.extractCompanyName?.(request, ...args)
    }

    // Log asynchronously (non-blocking)
    auditLogger.logFromRequest(request, auditData).catch(logError => {
      console.error("Failed to log audit:", logError)
    })

    // Re-throw error if one occurred
    if (error) {
      throw error
    }

    return response
  }
}

// Specialized middleware for different types of operations
export function withUserActionLogging<T extends any[]>(
  handler: (request: NextRequest, ...args: T) => Promise<NextResponse>,
  action: string,
  extractDetails?: (request: NextRequest, ...args: T) => Record<string, any>
) {
  return withAuditLogging(handler, {
    action,
    severity: "medium",
    logRequest: true,
    extractDetails
  })
}

export function withSecurityLogging<T extends any[]>(
  handler: (request: NextRequest, ...args: T) => Promise<NextResponse>,
  action: string,
  extractDetails?: (request: NextRequest, ...args: T) => Record<string, any>
) {
  return withAuditLogging(handler, {
    action,
    severity: "high",
    logRequest: true,
    logResponse: false, // Don't log sensitive response data
    extractDetails
  })
}

export function withDataChangeLogging<T extends any[]>(
  handler: (request: NextRequest, ...args: T) => Promise<NextResponse>,
  action: string,
  extractDetails?: (request: NextRequest, ...args: T) => Record<string, any>
) {
  return withAuditLogging(handler, {
    action,
    severity: "medium",
    logRequest: true,
    logResponse: true,
    extractDetails
  })
}

// Helper to extract common parameters from route handlers
export function extractTenantFromParams(params: any): string | undefined {
  return params?.tenantId || params?.params?.tenantId
}

export function extractUserFromParams(params: any): string | undefined {
  return params?.userId || params?.id || params?.params?.userId || params?.params?.id
}

// Decorator-style wrapper for class methods (if using class-based handlers)
export function AuditLog(
  action: string,
  options?: {
    severity?: "low" | "medium" | "high" | "critical"
    logRequest?: boolean
    logResponse?: boolean
  }
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value
    descriptor.value = withAuditLogging(method, {
      action,
      ...options
    })
  }
}

// Rate limiting for audit logs to prevent spam
class AuditRateLimiter {
  private actionCounts = new Map<string, { count: number; resetTime: number }>()
  private readonly maxActionsPerMinute = 100
  private readonly windowMs = 60 * 1000 // 1 minute

  shouldLog(userId: string, action: string): boolean {
    const key = `${userId}:${action}`
    const now = Date.now()
    const current = this.actionCounts.get(key)

    if (!current || now > current.resetTime) {
      this.actionCounts.set(key, { count: 1, resetTime: now + this.windowMs })
      return true
    }

    if (current.count < this.maxActionsPerMinute) {
      current.count++
      return true
    }

    return false
  }

  cleanup(): void {
    const now = Date.now()
    for (const [key, value] of this.actionCounts.entries()) {
      if (now > value.resetTime) {
        this.actionCounts.delete(key)
      }
    }
  }
}

export const auditRateLimiter = new AuditRateLimiter()

// Cleanup old rate limit entries every 5 minutes
setInterval(() => {
  auditRateLimiter.cleanup()
}, 5 * 60 * 1000)