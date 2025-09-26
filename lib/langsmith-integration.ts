// lib/langsmith-integration.ts - LangSmith Integration Service

import { Client } from "langsmith"

export interface LangSmithConfig {
  apiKey?: string
  projectName?: string
  enabled?: boolean
}

export interface TraceMetadata {
  userId?: string
  tenantId?: string
  operationType: string
  estimatedTokens?: number
  sessionId?: string
  userAgent?: string
  ipAddress?: string
}

export interface AIOperationResult {
  success: boolean
  tokensUsed: number
  processingTime: number
  error?: string
  response?: any
  model?: string
  provider?: string
}

class LangSmithService {
  private client: Client | null = null
  private enabled: boolean = false
  private projectName: string = "neocodehub-ai-tracking"
  private initialized: boolean = false

  constructor() {
    // Don't initialize immediately, do it lazily
  }

  private initialize() {
    if (this.initialized) return

    try {
      // Check if LangSmith is configured
      const apiKey = process.env.LANGSMITH_API_KEY || process.env.NEXT_PUBLIC_LANGSMITH_API_KEY

      if (apiKey) {
        this.client = new Client({
          apiKey,
          apiUrl: process.env.LANGSMITH_API_URL || "https://api.smith.langchain.com"
        })
        this.enabled = true
        console.log("🔍 LangSmith initialized successfully")
      } else {
        console.log("⚠️ LangSmith API key not found, running without LangSmith tracking")
        this.enabled = false
      }
    } catch (error) {
      console.error("❌ Failed to initialize LangSmith:", error)
      this.enabled = false
    }

    this.initialized = true
  }

  /**
   * Start a new trace for an AI operation
   */
  async startTrace(
    operationType: string,
    metadata: TraceMetadata,
    inputs: any = {}
  ): Promise<string | null> {
    this.initialize()
    if (!this.enabled || !this.client) return null

    try {
      const traceId = crypto.randomUUID()

      await this.client.createRun({
        id: traceId,
        name: `AI Operation: ${operationType}`,
        project_name: this.projectName,
        run_type: "llm",
        inputs,
        start_time: new Date(),
        tags: [
          `operation:${operationType}`,
          `tenant:${metadata.tenantId}`,
          `user:${metadata.userId}`,
          "neocodehub-platform"
        ],
        extra: {
          metadata: {
            ...metadata,
            platform: "neocodehub",
            version: "1.0.0"
          }
        }
      })

      console.log(`🔍 LangSmith trace started: ${traceId} for ${operationType}`)
      return traceId

    } catch (error) {
      console.error("❌ Failed to start LangSmith trace:", error)
      return null
    }
  }

  /**
   * End a trace with results
   */
  async endTrace(
    traceId: string | null,
    result: AIOperationResult,
    outputs: any = {}
  ): Promise<void> {
    this.initialize()
    if (!this.enabled || !this.client || !traceId) return

    try {
      await this.client.updateRun(traceId, {
        end_time: new Date(),
        outputs,
        error: result.error,
        extra: {
          result: {
            success: result.success,
            tokensUsed: result.tokensUsed,
            processingTime: result.processingTime,
            model: result.model,
            provider: result.provider
          }
        }
      })

      console.log(`✅ LangSmith trace completed: ${traceId}`)

    } catch (error) {
      console.error("❌ Failed to end LangSmith trace:", error)
    }
  }

  /**
   * Log a simple event without creating a full trace
   */
  async logEvent(
    eventType: string,
    metadata: TraceMetadata,
    data: any = {}
  ): Promise<void> {
    this.initialize()
    if (!this.enabled || !this.client) return

    try {
      const eventId = crypto.randomUUID()

      await this.client.createRun({
        id: eventId,
        name: `Event: ${eventType}`,
        project_name: this.projectName,
        run_type: "tool",
        inputs: data,
        outputs: { event: eventType },
        start_time: new Date(),
        end_time: new Date(),
        tags: [
          `event:${eventType}`,
          `tenant:${metadata.tenantId}`,
          "neocodehub-event"
        ],
        extra: {
          metadata: {
            ...metadata,
            eventType,
            platform: "neocodehub"
          }
        }
      })

    } catch (error) {
      console.error("❌ Failed to log LangSmith event:", error)
    }
  }

  /**
   * Get project analytics from LangSmith
   */
  async getProjectAnalytics(
    tenantId?: string,
    startTime?: Date,
    endTime?: Date
  ): Promise<any> {
    this.initialize()
    if (!this.enabled || !this.client) return null

    try {
      // Get runs for the project
      const runs = await this.client.listRuns({
        project_name: this.projectName,
        start_time: startTime,
        end_time: endTime,
        limit: 1000
      })

      // Filter by tenant if specified
      const filteredRuns = tenantId
        ? runs.filter(run => run.extra?.metadata?.tenantId === tenantId)
        : runs

      // Calculate analytics
      const analytics = {
        totalRuns: filteredRuns.length,
        successRate: filteredRuns.filter(run => !run.error).length / filteredRuns.length * 100,
        averageLatency: filteredRuns.reduce((sum, run) => {
          if (run.start_time && run.end_time) {
            return sum + (new Date(run.end_time).getTime() - new Date(run.start_time).getTime())
          }
          return sum
        }, 0) / filteredRuns.length,
        totalTokens: filteredRuns.reduce((sum, run) => {
          return sum + (run.extra?.result?.tokensUsed || 0)
        }, 0),
        operationBreakdown: filteredRuns.reduce((acc, run) => {
          const operation = run.extra?.metadata?.operationType || 'unknown'
          acc[operation] = (acc[operation] || 0) + 1
          return acc
        }, {} as Record<string, number>),
        errorRate: filteredRuns.filter(run => run.error).length / filteredRuns.length * 100,
        recentErrors: filteredRuns
          .filter(run => run.error)
          .slice(0, 10)
          .map(run => ({
            id: run.id,
            operation: run.extra?.metadata?.operationType,
            error: run.error,
            timestamp: run.start_time
          }))
      }

      return analytics

    } catch (error) {
      console.error("❌ Failed to get LangSmith analytics:", error)
      return null
    }
  }

  /**
   * Check if LangSmith is enabled and working
   */
  isEnabled(): boolean {
    this.initialize()
    return this.enabled
  }

  /**
   * Get LangSmith project URL for dashboard
   */
  getProjectUrl(): string | null {
    this.initialize()
    if (!this.enabled) return null
    return `https://smith.langchain.com/projects/p/${this.projectName}`
  }
}

// Singleton instance
const langSmithService = new LangSmithService()

export default langSmithService

// Helper function to get trace metadata from current context
export async function getTraceMetadata(operationType: string, userContext?: { userId?: string; tenantId?: string }): Promise<TraceMetadata> {
  try {
    let userId: string | undefined = userContext?.userId
    let tenantId: string | undefined = userContext?.tenantId

    // If user context not provided, try to get from client-side storage
    if (!userId || !tenantId) {
      if (typeof window !== 'undefined') {
        // Try to get user info from localStorage if available
        try {
          const userInfo = localStorage.getItem('user') || sessionStorage.getItem('user')
          if (userInfo) {
            const user = JSON.parse(userInfo)
            userId = userId || user.id
            tenantId = tenantId || user.tenantId
          }
        } catch (error) {
          // Ignore localStorage errors
        }
      }
    }

    return {
      userId,
      tenantId,
      operationType,
      sessionId: typeof window !== 'undefined' ? sessionStorage.getItem('sessionId') || undefined : undefined,
      userAgent: typeof window !== 'undefined' ? navigator.userAgent : undefined
    }
  } catch (error) {
    // Return minimal metadata if everything fails
    return {
      operationType
    }
  }
}

// Helper to create a traced AI operation
export async function withLangSmithTrace<T>(
  operationType: string,
  inputs: any,
  operation: (traceId: string | null) => Promise<{ result: T; tokensUsed: number; processingTime: number; error?: string }>,
  userContext?: { userId?: string; tenantId?: string }
): Promise<T> {
  const metadata = await getTraceMetadata(operationType, userContext)
  const traceId = await langSmithService.startTrace(operationType, metadata, inputs)

  const startTime = Date.now()

  try {
    const { result, tokensUsed, error } = await operation(traceId)
    const processingTime = Date.now() - startTime

    await langSmithService.endTrace(traceId, {
      success: !error,
      tokensUsed,
      processingTime,
      error
    }, { result })

    if (error) throw new Error(error)
    return result

  } catch (error) {
    const processingTime = Date.now() - startTime

    await langSmithService.endTrace(traceId, {
      success: false,
      tokensUsed: 0,
      processingTime,
      error: error instanceof Error ? error.message : 'Unknown error'
    })

    throw error
  }
}