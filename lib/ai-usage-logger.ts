// lib/ai-usage-logger.ts - AI Usage Logging Service with LangSmith Integration
import { executeQuery } from "@/lib/db"
import langSmithService, { getTraceMetadata } from "@/lib/langsmith-integration"

export interface AIUsageLogEntry {
  tenantId: string
  userId: string
  sessionId?: string
  operationType: string // 'agent_chat', 'resume_processing', 'candidate_search', etc.
  agentType?: string // 'CandidateSearchAgent', 'ResumeProcessorAgent', etc.
  requestData?: any
  responseData?: any
  tokensUsed: number
  costEstimate?: number // Cost in USD
  processingTimeMs?: number
  success: boolean
  errorMessage?: string
  ipAddress?: string
  userAgent?: string
  langSmithTraceId?: string // LangSmith trace ID for correlation
  model?: string // AI model used
  provider?: string // AI provider (OpenAI, Anthropic, etc.)
}

export interface AIUsageStats {
  totalRequests: number
  totalTokens: number
  totalCost: number
  successRate: number
  avgProcessingTime: number
  operationsBreakdown: Record<string, number>
  agentsBreakdown: Record<string, number>
}

export class AIUsageLogger {

  /**
   * Log an AI usage entry
   */
  static async logUsage(entry: AIUsageLogEntry): Promise<void> {
    try {
      const logId = `ai_log_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`

      await executeQuery(`
        INSERT INTO ai_usage_logs (
          id, tenant_id, user_id, session_id, operation_type, agent_type,
          request_data, response_data, tokens_used, cost_estimate,
          processing_time_ms, success, error_message, ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      `, [
        logId,
        entry.tenantId,
        entry.userId,
        entry.sessionId || null,
        entry.operationType,
        entry.agentType || null,
        entry.requestData ? JSON.stringify(entry.requestData) : null,
        entry.responseData ? JSON.stringify(entry.responseData) : null,
        entry.tokensUsed,
        entry.costEstimate || AIUsageLogger.calculateCost(entry.tokensUsed),
        entry.processingTimeMs || null,
        entry.success,
        entry.errorMessage || null,
        entry.ipAddress || null,
        entry.userAgent || null
      ])

      // 2. Log to LangSmith (if enabled)
      if (langSmithService.isEnabled()) {
        try {
          await langSmithService.logEvent('ai_usage_logged', {
            userId: entry.userId,
            tenantId: entry.tenantId,
            operationType: entry.operationType,
            sessionId: entry.sessionId,
            userAgent: entry.userAgent,
            ipAddress: entry.ipAddress
          }, {
            logId,
            tokensUsed: entry.tokensUsed,
            costEstimate: entry.costEstimate,
            processingTimeMs: entry.processingTimeMs,
            success: entry.success,
            errorMessage: entry.errorMessage,
            agentType: entry.agentType,
            model: entry.model,
            provider: entry.provider,
            langSmithTraceId: entry.langSmithTraceId,
            requestData: entry.requestData,
            responseData: entry.responseData
          })
        } catch (langSmithError) {
          console.error('Failed to log to LangSmith (non-critical):', langSmithError)
        }
      }

      console.log(`📊 AI Usage logged: ${entry.operationType} - ${entry.tokensUsed} tokens`)
    } catch (error) {
      console.error('❌ Failed to log AI usage:', error)
      // Don't throw to avoid breaking the main operation
    }
  }

  /**
   * Calculate cost estimate based on tokens used
   * Using approximate pricing for Gemini API
   */
  static calculateCost(tokensUsed: number): number {
    // Approximate cost: $0.075 per 1000 tokens for Gemini 2.0 Flash
    const costPer1000Tokens = 0.075
    return (tokensUsed / 1000) * costPer1000Tokens
  }

  /**
   * Get usage stats for a tenant within a date range
   */
  static async getTenantUsageStats(
    tenantId: string,
    startDate: string,
    endDate: string
  ): Promise<AIUsageStats> {
    try {
      const result = await executeQuery(`
        SELECT
          COUNT(*) as total_requests,
          SUM(tokens_used) as total_tokens,
          SUM(cost_estimate) as total_cost,
          ROUND((SUM(CASE WHEN success THEN 1 ELSE 0 END) * 100.0 / COUNT(*))::numeric, 2) as success_rate,
          AVG(processing_time_ms) as avg_processing_time,
          jsonb_object_agg(operation_type, operation_count) as operations_breakdown,
          jsonb_object_agg(COALESCE(agent_type, 'unknown'), agent_count) as agents_breakdown
        FROM (
          SELECT
            operation_type,
            agent_type,
            tokens_used,
            cost_estimate,
            success,
            processing_time_ms,
            COUNT(*) OVER (PARTITION BY operation_type) as operation_count,
            COUNT(*) OVER (PARTITION BY COALESCE(agent_type, 'unknown')) as agent_count
          FROM ai_usage_logs
          WHERE tenant_id = $1
            AND request_timestamp >= $2::timestamp
            AND request_timestamp <= $3::timestamp
        ) grouped_data
        GROUP BY ()
      `, [tenantId, startDate, endDate])

      if (result.rows.length === 0) {
        return {
          totalRequests: 0,
          totalTokens: 0,
          totalCost: 0,
          successRate: 100,
          avgProcessingTime: 0,
          operationsBreakdown: {},
          agentsBreakdown: {}
        }
      }

      const row = result.rows[0]
      return {
        totalRequests: parseInt(row.total_requests) || 0,
        totalTokens: parseInt(row.total_tokens) || 0,
        totalCost: parseFloat(row.total_cost) || 0,
        successRate: parseFloat(row.success_rate) || 100,
        avgProcessingTime: Math.round(parseFloat(row.avg_processing_time) || 0),
        operationsBreakdown: row.operations_breakdown || {},
        agentsBreakdown: row.agents_breakdown || {}
      }
    } catch (error) {
      console.error('❌ Failed to get tenant usage stats:', error)
      throw error
    }
  }

  /**
   * Get usage stats for a specific user within a date range
   */
  static async getUserUsageStats(
    tenantId: string,
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<AIUsageStats> {
    try {
      const result = await executeQuery(`
        SELECT
          COUNT(*) as total_requests,
          SUM(tokens_used) as total_tokens,
          SUM(cost_estimate) as total_cost,
          ROUND((SUM(CASE WHEN success THEN 1 ELSE 0 END) * 100.0 / COUNT(*))::numeric, 2) as success_rate,
          AVG(processing_time_ms) as avg_processing_time
        FROM ai_usage_logs
        WHERE tenant_id = $1 AND user_id = $2
          AND request_timestamp >= $3::timestamp
          AND request_timestamp <= $4::timestamp
      `, [tenantId, userId, startDate, endDate])

      const operationsResult = await executeQuery(`
        SELECT operation_type, COUNT(*) as count
        FROM ai_usage_logs
        WHERE tenant_id = $1 AND user_id = $2
          AND request_timestamp >= $3::timestamp
          AND request_timestamp <= $4::timestamp
        GROUP BY operation_type
      `, [tenantId, userId, startDate, endDate])

      const agentsResult = await executeQuery(`
        SELECT COALESCE(agent_type, 'unknown') as agent_type, COUNT(*) as count
        FROM ai_usage_logs
        WHERE tenant_id = $1 AND user_id = $2
          AND request_timestamp >= $3::timestamp
          AND request_timestamp <= $4::timestamp
        GROUP BY agent_type
      `, [tenantId, userId, startDate, endDate])

      if (result.rows.length === 0) {
        return {
          totalRequests: 0,
          totalTokens: 0,
          totalCost: 0,
          successRate: 100,
          avgProcessingTime: 0,
          operationsBreakdown: {},
          agentsBreakdown: {}
        }
      }

      const row = result.rows[0]
      const operationsBreakdown: Record<string, number> = {}
      operationsResult.rows.forEach(op => {
        operationsBreakdown[op.operation_type] = parseInt(op.count)
      })

      const agentsBreakdown: Record<string, number> = {}
      agentsResult.rows.forEach(agent => {
        agentsBreakdown[agent.agent_type] = parseInt(agent.count)
      })

      return {
        totalRequests: parseInt(row.total_requests) || 0,
        totalTokens: parseInt(row.total_tokens) || 0,
        totalCost: parseFloat(row.total_cost) || 0,
        successRate: parseFloat(row.success_rate) || 100,
        avgProcessingTime: Math.round(parseFloat(row.avg_processing_time) || 0),
        operationsBreakdown,
        agentsBreakdown
      }
    } catch (error) {
      console.error('❌ Failed to get user usage stats:', error)
      throw error
    }
  }

  /**
   * Get recent usage logs for debugging
   */
  static async getRecentLogs(
    tenantId: string,
    limit: number = 50
  ): Promise<any[]> {
    try {
      const result = await executeQuery(`
        SELECT
          id, user_id, session_id, operation_type, agent_type,
          tokens_used, cost_estimate, processing_time_ms, success,
          error_message, request_timestamp
        FROM ai_usage_logs
        WHERE tenant_id = $1
        ORDER BY request_timestamp DESC
        LIMIT $2
      `, [tenantId, limit])

      return result.rows.map(row => ({
        id: row.id,
        userId: row.user_id,
        sessionId: row.session_id,
        operationType: row.operation_type,
        agentType: row.agent_type,
        tokensUsed: row.tokens_used,
        costEstimate: row.cost_estimate,
        processingTimeMs: row.processing_time_ms,
        success: row.success,
        errorMessage: row.error_message,
        timestamp: row.request_timestamp
      }))
    } catch (error) {
      console.error('❌ Failed to get recent logs:', error)
      throw error
    }
  }

  /**
   * Run log cleanup (should be called by a cron job)
   */
  static async cleanupOldLogs(): Promise<void> {
    try {
      await executeQuery('SELECT cleanup_old_ai_usage_logs()')
      console.log('✅ AI usage logs cleanup completed')
    } catch (error) {
      console.error('❌ Failed to cleanup old logs:', error)
      throw error
    }
  }

  /**
   * Update daily and monthly summaries (should be called by a cron job)
   */
  static async updateSummaries(): Promise<void> {
    try {
      await executeQuery('SELECT update_ai_usage_summaries()')
      console.log('✅ AI usage summaries updated')
    } catch (error) {
      console.error('❌ Failed to update summaries:', error)
      throw error
    }
  }

  /**
   * Get top users by token usage for a tenant
   */
  static async getTopUsers(
    tenantId: string,
    startDate: string,
    endDate: string,
    limit: number = 10
  ): Promise<Array<{ userId: string; totalTokens: number; totalRequests: number; totalCost: number }>> {
    try {
      const result = await executeQuery(`
        SELECT
          user_id,
          SUM(tokens_used) as total_tokens,
          COUNT(*) as total_requests,
          SUM(cost_estimate) as total_cost
        FROM ai_usage_logs
        WHERE tenant_id = $1
          AND request_timestamp >= $2::timestamp
          AND request_timestamp <= $3::timestamp
        GROUP BY user_id
        ORDER BY total_tokens DESC
        LIMIT $4
      `, [tenantId, startDate, endDate, limit])

      return result.rows.map(row => ({
        userId: row.user_id,
        totalTokens: parseInt(row.total_tokens),
        totalRequests: parseInt(row.total_requests),
        totalCost: parseFloat(row.total_cost)
      }))
    } catch (error) {
      console.error('❌ Failed to get top users:', error)
      throw error
    }
  }

  /**
   * Get hybrid analytics combining database and LangSmith data
   */
  static async getHybridAnalytics(
    tenantId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<{
    database: AIUsageStats | null,
    langsmith: any | null,
    combined: any
  }> {
    try {
      // For client-side calls, we might not have a specific tenantId
      // In that case, we'll get aggregated data
      let databaseAnalytics = null

      try {
        if (tenantId && tenantId !== 'global') {
          databaseAnalytics = await AIUsageLogger.getTenantUsageStats(
            tenantId,
            startDate?.toISOString() || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
            endDate?.toISOString() || new Date().toISOString()
          )
        }
      } catch (error) {
        console.warn('Failed to get database analytics (non-critical):', error)
      }

      // Get LangSmith analytics (if enabled)
      let langsmithAnalytics = null
      if (langSmithService.isEnabled()) {
        try {
          langsmithAnalytics = await langSmithService.getProjectAnalytics(
            tenantId === 'global' ? undefined : tenantId,
            startDate,
            endDate
          )
        } catch (error) {
          console.error('Failed to get LangSmith analytics (non-critical):', error)
        }
      }

      // Combine analytics
      const combined = {
        // Primary metrics from database (business logic)
        totalTokens: databaseAnalytics?.totalTokens || langsmithAnalytics?.totalTokens || 0,
        totalRequests: databaseAnalytics?.totalRequests || langsmithAnalytics?.totalRuns || 0,
        totalCost: databaseAnalytics?.totalCost || 0,
        successRate: databaseAnalytics?.successRate || langsmithAnalytics?.successRate || 0,

        // Enhanced metrics from LangSmith (technical insights)
        langsmithEnabled: langSmithService.isEnabled(),
        advancedMetrics: langsmithAnalytics ? {
          averageLatency: langsmithAnalytics.averageLatency || 0,
          errorRate: langsmithAnalytics.errorRate || 0,
          recentErrors: langsmithAnalytics.recentErrors || [],
          detailedOperationBreakdown: langsmithAnalytics.operationBreakdown || {}
        } : null,

        // Combined operation breakdown
        operationBreakdown: {
          database: databaseAnalytics?.operationsBreakdown || {},
          langsmith: langsmithAnalytics?.operationBreakdown || {}
        },

        // Data source availability
        dataSources: {
          database: !!databaseAnalytics,
          langsmith: !!langsmithAnalytics
        },

        // Links for detailed analysis
        dashboardLinks: {
          langsmith: langSmithService.getProjectUrl()
        }
      }

      return {
        database: databaseAnalytics,
        langsmith: langsmithAnalytics,
        combined
      }

    } catch (error) {
      console.error('❌ Failed to get hybrid analytics:', error)
      // Return a safe fallback instead of throwing
      return {
        database: null,
        langsmith: null,
        combined: {
          totalTokens: 0,
          totalRequests: 0,
          totalCost: 0,
          successRate: 0,
          langsmithEnabled: langSmithService.isEnabled(),
          advancedMetrics: null,
          operationBreakdown: { database: {}, langsmith: {} },
          dataSources: { database: false, langsmith: false },
          dashboardLinks: { langsmith: langSmithService.getProjectUrl() }
        }
      }
    }
  }

  /**
   * Start a traced AI operation (wrapper for LangSmith integration)
   */
  static async startTracedOperation(
    operationType: string,
    inputs: any = {},
    metadata: any = {}
  ): Promise<string | null> {
    if (!langSmithService.isEnabled()) return null

    try {
      // Extract user context from metadata if available
      const userContext = metadata.userId || metadata.tenantId ? {
        userId: metadata.userId,
        tenantId: metadata.tenantId
      } : undefined

      const traceMetadata = await getTraceMetadata(operationType, userContext)
      return await langSmithService.startTrace(operationType, {
        ...traceMetadata,
        ...metadata
      }, inputs)
    } catch (error) {
      console.error('Failed to start traced operation (non-critical):', error)
      return null
    }
  }

  /**
   * End a traced AI operation with results
   */
  static async endTracedOperation(
    traceId: string | null,
    result: {
      success: boolean
      tokensUsed: number
      processingTime: number
      error?: string
      outputs?: any
    }
  ): Promise<void> {
    if (!langSmithService.isEnabled() || !traceId) return

    try {
      await langSmithService.endTrace(traceId, {
        success: result.success,
        tokensUsed: result.tokensUsed,
        processingTime: result.processingTime,
        error: result.error
      }, result.outputs)
    } catch (error) {
      console.error('Failed to end traced operation (non-critical):', error)
    }
  }
}