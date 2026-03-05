// lib/token-security-middleware.ts - Comprehensive Token Security Middleware
import { NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { TokenManager } from "@/lib/token-manager"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { headers } from "next/headers"

export interface TokenSecurityConfig {
  estimatedTokens?: number
  operationType: string
  allowBypass?: boolean // Only for system operations
  maxRequestsPerMinute?: number
}

export interface TokenSecurityResult {
  success: boolean
  user: any
  tokenUsage: any
  errorResponse?: NextResponse
  consumeTokens: (actualTokens: number, details?: any) => Promise<void>
}

// Rate limiting storage (in production, use Redis)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>()
let lastCleanup = Date.now()
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000 // Clean up stale entries every 5 minutes

export class TokenSecurityMiddleware {
  /**
   * Comprehensive security check for AI operations
   */
  static async validateTokenSecurity(
    request: NextRequest,
    config: TokenSecurityConfig
  ): Promise<TokenSecurityResult> {
    const startTime = Date.now()

    try {
      // 1. Authentication check
      const user = await getCurrentUser()
      if (!user || !user.tenantId) {
        return {
          success: false,
          user: null,
          tokenUsage: null,
          errorResponse: NextResponse.json({
            error: "Unauthorized - Authentication required",
            code: "AUTH_REQUIRED",
            timestamp: new Date().toISOString()
          }, { status: 401 })
        } as any
      }

      // 2. Rate limiting check
      const clientIP = this.getClientIP(request)
      const rateLimitKey = `${user.tenantId}:${clientIP}:${config.operationType}`

      if (!this.checkRateLimit(rateLimitKey, config.maxRequestsPerMinute || 60)) {
        await this.logSecurityEvent(user.tenantId, user.id, 'rate_limit_exceeded', {
          ip: clientIP,
          operationType: config.operationType,
          userAgent: request.headers.get("user-agent")
        })

        return {
          success: false,
          user,
          tokenUsage: null,
          errorResponse: NextResponse.json({
            error: "Rate limit exceeded - Too many requests",
            code: "RATE_LIMIT_EXCEEDED",
            retryAfter: 60,
            timestamp: new Date().toISOString()
          }, { status: 429 })
        } as any
      }

      // 3. Request validation
      const requestValidation = await this.validateRequest(request, config)
      if (!requestValidation.valid) {
        return {
          success: false,
          user,
          tokenUsage: null,
          errorResponse: NextResponse.json({
            error: requestValidation.error,
            code: "INVALID_REQUEST",
            timestamp: new Date().toISOString()
          }, { status: 400 })
        } as any
      }

      // 4. Token availability check (skip for bypass operations)
      let tokenUsage = null
      if (!config.allowBypass) {
        const estimatedTokens = config.estimatedTokens || this.estimateTokensFromRequest(request)

        try {
          const tokenCheck = await TokenManager.checkTokenAvailability(user.tenantId, estimatedTokens)
          tokenUsage = tokenCheck.usage

          if (!tokenCheck.hasTokens) {
            await this.logSecurityEvent(user.tenantId, user.id, 'token_exhausted', {
              requestedTokens: estimatedTokens,
              availableTokens: tokenCheck.remainingTokens,
              operationType: config.operationType
            })

            return {
              success: false,
              user,
              tokenUsage,
              errorResponse: NextResponse.json({
                error: "AI tokens exhausted - Please upgrade your plan or purchase additional tokens",
                code: "TOKEN_EXHAUSTED",
                usage: tokenCheck.usage,
                upgradeUrl: "/admin/token-management",
                timestamp: new Date().toISOString()
              }, { status: 402 })
            } as any
          }
        } catch (tokenError) {
          console.error('Token validation error:', tokenError)

          return {
            success: false,
            user,
            tokenUsage: null,
            errorResponse: NextResponse.json({
              error: "Token validation failed - Please try again",
              code: "TOKEN_VALIDATION_ERROR",
              timestamp: new Date().toISOString()
            }, { status: 500 })
          } as any
        }
      }

      // 5. Create token consumption function
      const consumeTokens = async (actualTokens: number, details: any = {}) => {
        try {
          if (!config.allowBypass && actualTokens > 0) {
            await TokenManager.consumeTokens(
              user.tenantId,
              actualTokens,
              config.operationType,
              {
                ...details,
                requestIP: clientIP,
                userAgent: request.headers.get("user-agent"),
                processingTimeMs: Date.now() - startTime,
                estimatedTokens: config.estimatedTokens || 0,
                actualTokens
              }
            )
          }

          // Log successful usage
          await AIUsageLogger.logUsage({
            tenantId: user.tenantId,
            userId: user.id,
            operationType: config.operationType,
            tokensUsed: actualTokens,
            processingTimeMs: Date.now() - startTime,
            success: true,
            ipAddress: clientIP,
            userAgent: request.headers.get("user-agent") || undefined,
            requestData: this.sanitizeRequestData(request),
            responseData: { ...details, tokenSecurityPassed: true }
          })
        } catch (error) {
          console.error('Error consuming tokens:', error)
          // Log the error but don't fail the request
          await this.logSecurityEvent(user.tenantId, user.id, 'token_consumption_error', {
            error: (error as Error).message,
            actualTokens,
            operationType: config.operationType
          })
        }
      }

      return {
        success: true,
        user,
        tokenUsage,
        consumeTokens
      }

    } catch (error) {
      console.error('Token security middleware error:', error)

      return {
        success: false,
        user: null,
        tokenUsage: null,
        errorResponse: NextResponse.json({
          error: "Security validation failed",
          code: "SECURITY_ERROR",
          timestamp: new Date().toISOString()
        }, { status: 500 })
      } as any
    }
  }

  /**
   * Get client IP address with multiple fallbacks
   */
  private static getClientIP(request: NextRequest): string {
    const forwarded = request.headers.get("x-forwarded-for")
    const realIP = request.headers.get("x-real-ip")
    const remoteAddress = request.headers.get("remote-addr")
    const cfConnectingIP = request.headers.get("cf-connecting-ip")

    if (cfConnectingIP) return cfConnectingIP
    if (forwarded) return forwarded.split(",")[0].trim()
    if (realIP) return realIP
    if (remoteAddress) return remoteAddress
    return "unknown"
  }

  /**
   * Rate limiting check with periodic cleanup of stale entries
   */
  private static checkRateLimit(key: string, maxRequests: number): boolean {
    const now = Date.now()
    const windowMs = 60 * 1000 // 1 minute window

    // Periodically clean up expired entries to prevent memory leaks
    if (now - lastCleanup > CLEANUP_INTERVAL_MS) {
      for (const [k, v] of rateLimitStore) {
        if (now > v.resetTime) {
          rateLimitStore.delete(k)
        }
      }
      lastCleanup = now
    }

    const existing = rateLimitStore.get(key)

    if (!existing || now > existing.resetTime) {
      rateLimitStore.set(key, { count: 1, resetTime: now + windowMs })
      return true
    }

    if (existing.count >= maxRequests) {
      return false
    }

    existing.count++
    return true
  }

  /**
   * Validate request structure and content
   */
  private static async validateRequest(request: NextRequest, config: TokenSecurityConfig): Promise<{ valid: boolean; error?: string }> {
    try {
      // Check content type for POST requests
      if (request.method === 'POST') {
        const contentType = request.headers.get("content-type") || ""

        if (!contentType.includes("application/json") && !contentType.includes("multipart/form-data")) {
          return { valid: false, error: "Invalid content type - JSON or multipart/form-data required" }
        }
      }

      // Check for required headers
      const userAgent = request.headers.get("user-agent")
      if (!userAgent) {
        return { valid: false, error: "User-Agent header required" }
      }

      // Check for suspicious patterns
      if (userAgent.toLowerCase().includes("bot") && !userAgent.includes("chrome") && !userAgent.includes("firefox")) {
        return { valid: false, error: "Automated requests not allowed" }
      }

      // Validate request size
      const contentLength = request.headers.get("content-length")
      if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) { // 10MB limit
        return { valid: false, error: "Request too large - Maximum 10MB allowed" }
      }

      return { valid: true }
    } catch (error) {
      return { valid: false, error: "Request validation failed" }
    }
  }

  /**
   * Estimate tokens from request content
   */
  private static estimateTokensFromRequest(request: NextRequest): number {
    const url = request.url
    const method = request.method

    // Conservative estimates based on operation type
    if (url.includes("/resume")) return 1500
    if (url.includes("/job-description")) return 800
    if (url.includes("/generate")) return 1200
    if (url.includes("/match")) return 600
    if (url.includes("/agent-chat")) return 400
    if (url.includes("/culture-fit")) return 300

    // Default estimate
    return 200
  }

  /**
   * Sanitize request data for logging
   */
  private static sanitizeRequestData(request: NextRequest): any {
    return {
      method: request.method,
      url: request.url.split('?')[0], // Remove query parameters for privacy
      headers: {
        'content-type': request.headers.get("content-type"),
        'user-agent': request.headers.get("user-agent")?.substring(0, 100) // Truncate
      }
    }
  }

  /**
   * Log security events
   */
  private static async logSecurityEvent(tenantId: string, userId: string, eventType: string, details: any) {
    try {
      await AIUsageLogger.logUsage({
        tenantId,
        userId,
        operationType: `security_${eventType}`,
        tokensUsed: 0,
        success: false,
        errorMessage: `Security event: ${eventType}`,
        requestData: { eventType, ...details },
        responseData: { securityEvent: true }
      })
    } catch (error) {
      console.error('Failed to log security event:', error)
    }
  }
}

/**
 * Decorator function for easy API protection
 */
export function withTokenSecurity(config: TokenSecurityConfig) {
  return function(handler: Function) {
    return async function(request: NextRequest, ...args: any[]) {
      const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, config)

      if (!securityResult.success) {
        return securityResult.errorResponse
      }

      // Add security result to request context
      (request as any).tokenSecurity = securityResult

      return handler(request, ...args)
    }
  }
}