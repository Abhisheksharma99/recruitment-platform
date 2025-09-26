import { type NextRequest, NextResponse } from "next/server"
import { enhancedAuditLogger } from "./enhanced-audit-logger"

// Middleware options
interface ApiLoggingOptions {
  // Whether to log request bodies (default: true for non-GET)
  logRequestBody?: boolean
  // Whether to log response bodies (default: false for security)
  logResponseBody?: boolean
  // Maximum response body size to log (default: 5KB)
  maxResponseBodySize?: number
  // Excluded paths (won't be logged)
  excludedPaths?: string[]
  // Include only these paths (if specified, only these will be logged)
  includedPaths?: string[]
  // Custom action name
  customAction?: string
  // Additional tags
  tags?: string[]
  // Custom severity level
  severity?: "low" | "medium" | "high" | "critical"
  // Whether to log internal/system requests
  logSystemRequests?: boolean
}

// Default options
const DEFAULT_OPTIONS: ApiLoggingOptions = {
  logRequestBody: true,
  logResponseBody: false,
  maxResponseBodySize: 5120, // 5KB
  excludedPaths: [
    "/api/health",
    "/api/ping",
    "/api/status",
    "/api/_next",
    "/favicon.ico"
  ],
  logSystemRequests: false
}

// API logging middleware
export function withApiLogging(
  handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
  options: ApiLoggingOptions = {}
) {
  return async (request: NextRequest, ...args: any[]): Promise<NextResponse> => {
    const startTime = Date.now()
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options }

    // Check if this path should be logged
    if (!shouldLogRequest(request, mergedOptions)) {
      return await handler(request, ...args)
    }

    let response: NextResponse
    let error: Error | null = null
    let transactionId: string | undefined

    try {
      // Generate transaction ID for this request
      transactionId = enhancedAuditLogger.generateTransactionId()

      // Execute the original handler (we'll pass transaction ID via context)
      response = await handler(request, ...args)
    } catch (err) {
      error = err as Error
      // Create error response
      response = NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      )
    }

    const endTime = Date.now()
    const durationMs = endTime - startTime

    // Log the API request asynchronously (non-blocking)
    setImmediate(async () => {
      try {
        await logApiRequest(request, response, {
          durationMs,
          error,
          transactionId,
          options: mergedOptions
        })
      } catch (logError) {
        console.error("Failed to log API request:", logError)
      }
    })

    // Re-throw error if one occurred
    if (error) {
      throw error
    }

    return response
  }
}

// Check if request should be logged
function shouldLogRequest(request: NextRequest, options: ApiLoggingOptions): boolean {
  const url = new URL(request.url)
  const pathname = url.pathname

  // Check excluded paths
  if (options.excludedPaths?.some(path => pathname.startsWith(path))) {
    return false
  }

  // Check included paths (if specified, only these will be logged)
  if (options.includedPaths && options.includedPaths.length > 0) {
    return options.includedPaths.some(path => pathname.startsWith(path))
  }

  // Check if this is a system request
  if (!options.logSystemRequests) {
    const userAgent = request.headers.get("user-agent") || ""
    const isSystemRequest =
      userAgent.includes("bot") ||
      userAgent.includes("crawler") ||
      userAgent.includes("spider") ||
      pathname.startsWith("/_next/") ||
      pathname.includes(".map")

    if (isSystemRequest) {
      return false
    }
  }

  return true
}

// Log API request
async function logApiRequest(
  request: NextRequest,
  response: NextResponse,
  context: {
    durationMs: number
    error?: Error | null
    transactionId?: string
    options: ApiLoggingOptions
  }
): Promise<void> {
  const { durationMs, error, transactionId, options } = context

  // Prepare response data
  let responseBody: any = undefined
  if (options.logResponseBody && response.status < 300) {
    try {
      const responseClone = response.clone()
      const responseText = await responseClone.text()

      if (responseText && responseText.length <= (options.maxResponseBodySize || 5120)) {
        try {
          responseBody = JSON.parse(responseText)
        } catch {
          // If not JSON, store as text (truncated)
          responseBody = {
            _type: "text",
            _content: responseText.substring(0, 1000)
          }
        }
      } else if (responseText) {
        responseBody = {
          _truncated: true,
          _size: responseText.length,
          _preview: responseText.substring(0, 500)
        }
      }
    } catch (responseError) {
      console.warn("Failed to read response body for logging:", responseError)
    }
  }

  // Prepare error details
  let errorDetails: any = undefined
  if (error) {
    errorDetails = {
      message: error.message,
      name: error.name,
      stack: error.stack?.split('\n').slice(0, 10) // Limit stack trace
    }
  }

  // Determine severity based on response status and error
  let severity: "low" | "medium" | "high" | "critical" = options.severity || "low"
  if (error || response.status >= 500) {
    severity = "high"
  } else if (response.status >= 400) {
    severity = "medium"
  }

  // Determine tags
  const tags = [
    ...(options.tags || []),
    `method:${request.method.toLowerCase()}`,
    `status:${response.status}`,
    `duration:${Math.floor(durationMs / 100) * 100}ms` // Round to nearest 100ms
  ]

  if (error) {
    tags.push("error")
  }

  // Log the request
  await enhancedAuditLogger.logApiRequest(request, {
    status: response.status,
    body: responseBody
  }, {
    action: options.customAction,
    durationMs,
    errorDetails,
    transactionId,
    tags,
    additionalDetails: {
      middleware: "api-logging",
      requestMethod: request.method,
      contentType: request.headers.get("content-type"),
      contentLength: request.headers.get("content-length"),
      responseContentType: response.headers.get("content-type"),
      responseContentLength: response.headers.get("content-length")
    }
  })
}

// Specialized middleware for different types of API routes
export function withUserActionLogging(
  handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
  action?: string,
  additionalOptions: Partial<ApiLoggingOptions> = {}
) {
  return withApiLogging(handler, {
    customAction: action,
    severity: "medium",
    logRequestBody: true,
    logResponseBody: true,
    tags: ["user-action"],
    ...additionalOptions
  })
}

export function withSecurityLogging(
  handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
  action?: string,
  additionalOptions: Partial<ApiLoggingOptions> = {}
) {
  return withApiLogging(handler, {
    customAction: action,
    severity: "high",
    logRequestBody: true,
    logResponseBody: false, // Don't log sensitive response data
    tags: ["security"],
    ...additionalOptions
  })
}

export function withDataChangeLogging(
  handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
  action?: string,
  additionalOptions: Partial<ApiLoggingOptions> = {}
) {
  return withApiLogging(handler, {
    customAction: action,
    severity: "medium",
    logRequestBody: true,
    logResponseBody: true,
    tags: ["data-change"],
    ...additionalOptions
  })
}

export function withSystemLogging(
  handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
  action?: string,
  additionalOptions: Partial<ApiLoggingOptions> = {}
) {
  return withApiLogging(handler, {
    customAction: action,
    severity: "low",
    logRequestBody: false,
    logResponseBody: false,
    logSystemRequests: true,
    tags: ["system"],
    ...additionalOptions
  })
}

// Batch logging middleware (for high-throughput APIs)
class BatchApiLogger {
  private static instance: BatchApiLogger
  private batchQueue: Array<{
    request: NextRequest
    response: NextResponse
    context: any
  }> = []
  private batchSize = 50
  private flushInterval = 5000 // 5 seconds

  static getInstance(): BatchApiLogger {
    if (!BatchApiLogger.instance) {
      BatchApiLogger.instance = new BatchApiLogger()
      // Start the flush timer
      setInterval(() => {
        BatchApiLogger.instance.flushBatch()
      }, BatchApiLogger.instance.flushInterval)
    }
    return BatchApiLogger.instance
  }

  addToBatch(request: NextRequest, response: NextResponse, context: any) {
    this.batchQueue.push({ request, response, context })

    if (this.batchQueue.length >= this.batchSize) {
      this.flushBatch()
    }
  }

  private async flushBatch() {
    if (this.batchQueue.length === 0) return

    const batch = this.batchQueue.splice(0, this.batchSize)

    // Process batch in parallel
    await Promise.allSettled(
      batch.map(({ request, response, context }) =>
        logApiRequest(request, response, context)
      )
    )
  }

  async flush() {
    await this.flushBatch()
  }
}

export const batchApiLogger = BatchApiLogger.getInstance()

export function withBatchApiLogging(
  handler: (request: NextRequest, ...args: any[]) => Promise<NextResponse>,
  options: ApiLoggingOptions = {}
) {
  return async (request: NextRequest, ...args: any[]): Promise<NextResponse> => {
    const startTime = Date.now()
    const mergedOptions = { ...DEFAULT_OPTIONS, ...options }

    if (!shouldLogRequest(request, mergedOptions)) {
      return await handler(request, ...args)
    }

    let response: NextResponse
    let error: Error | null = null

    try {
      response = await handler(request, ...args)
    } catch (err) {
      error = err as Error
      response = NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      )
    }

    const durationMs = Date.now() - startTime

    // Add to batch queue
    batchApiLogger.addToBatch(request, response, {
      durationMs,
      error,
      transactionId: enhancedAuditLogger.generateTransactionId(),
      options: mergedOptions
    })

    if (error) {
      throw error
    }

    return response
  }
}