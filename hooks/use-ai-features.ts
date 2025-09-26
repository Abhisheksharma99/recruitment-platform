// hooks/use-ai-features.ts - Comprehensive AI Features Hook with Token Protection and LangSmith Tracing
"use client"

import { useState, useCallback, useRef } from 'react'
import { useTokens } from '@/components/tokens/token-provider'
import { useToast } from '@/components/ui/use-toast'
import { AIUsageLogger } from '@/lib/ai-usage-logger'
import langSmithService, { withLangSmithTrace } from '@/lib/langsmith-integration'

export interface AIOperationConfig {
  operationType: string
  estimatedTokens?: number
  onSuccess?: (result: any) => void
  onError?: (error: string) => void
  onTokenExhausted?: () => void
}

export interface AIOperationResult<T = any> {
  data: T | null
  loading: boolean
  error: string | null
  execute: (params?: any) => Promise<T | null>
  canExecute: boolean
  remainingTokens: number
}

export function useAIFeatures<T = any>(config: AIOperationConfig): AIOperationResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const {
    usage,
    checkTokens,
    setShowExhaustionModal,
    refreshUsage
  } = useTokens()

  const { toast } = useToast()

  const canExecute = usage ? usage.remainingTokens > (config.estimatedTokens || 100) : false
  const remainingTokens = usage?.remainingTokens || 0

  const execute = useCallback(async (params?: any): Promise<T | null> => {
    const startTime = Date.now()
    let traceId: string | null = null
    let tokensUsed = 0

    // Pre-flight token check
    if (!canExecute) {
      const errorMsg = 'Insufficient AI tokens to perform this operation'
      setError(errorMsg)

      toast({
        title: 'No tokens remaining',
        description: 'Please upgrade your plan to continue using AI features',
        variant: 'destructive'
      })

      config.onTokenExhausted?.()
      setShowExhaustionModal(true)
      return null
    }

    // Start LangSmith trace
    try {
      traceId = await AIUsageLogger.startTracedOperation(
        config.operationType,
        params,
        {
          estimatedTokens: config.estimatedTokens,
          platform: 'useAIFeatures-hook'
        }
      )
    } catch (error) {
      console.warn('Failed to start LangSmith trace (non-critical):', error)
    }

    // Abort any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    // Create new abort controller
    abortControllerRef.current = new AbortController()

    setLoading(true)
    setError(null)
    setData(null)

    try {
      // Double-check tokens before making the request
      const hasTokens = await checkTokens(config.estimatedTokens || 100)

      if (!hasTokens) {
        throw new Error('Token limit exceeded during request')
      }

      // Make the AI request with comprehensive error handling
      const result = await performAIRequest(
        config.operationType,
        params,
        abortControllerRef.current.signal
      )

      // Validate response
      if (!result) {
        throw new Error('No response received from AI service')
      }

      // Check for API-level errors
      if (result.error) {
        if (result.code === 'TOKEN_EXHAUSTED') {
          config.onTokenExhausted?.()
          setShowExhaustionModal(true)
          throw new Error('AI tokens exhausted')
        }
        throw new Error(result.error)
      }

      // Extract tokens used from response
      tokensUsed = result.tokensUsed || config.estimatedTokens || 0

      setData(result)
      config.onSuccess?.(result)

      // End successful LangSmith trace
      if (traceId) {
        try {
          await AIUsageLogger.endTracedOperation(traceId, {
            success: true,
            tokensUsed,
            processingTime: Date.now() - startTime,
            outputs: result
          })
        } catch (error) {
          console.warn('Failed to end LangSmith trace (non-critical):', error)
        }
      }

      // Refresh token usage after successful operation
      await refreshUsage()

      return result

    } catch (err) {
      const processingTime = Date.now() - startTime

      if (err instanceof Error && err.name === 'AbortError') {
        // End trace for aborted operation
        if (traceId) {
          try {
            await AIUsageLogger.endTracedOperation(traceId, {
              success: false,
              tokensUsed: 0,
              processingTime,
              error: 'Operation aborted'
            })
          } catch (error) {
            console.warn('Failed to end LangSmith trace (non-critical):', error)
          }
        }
        return null
      }

      // Check if this is a token exhaustion error
      const error = err as any
      if (error.status === 402 || error.code === 'TOKEN_EXHAUSTED') {
        console.log('🔴 Token exhaustion detected:', error)

        // End trace for token exhaustion
        if (traceId) {
          try {
            await AIUsageLogger.endTracedOperation(traceId, {
              success: false,
              tokensUsed: 0,
              processingTime,
              error: 'Token exhausted'
            })
          } catch (traceError) {
            console.warn('Failed to end LangSmith trace (non-critical):', traceError)
          }
        }

        // Update usage if provided
        if (error.usage) {
          await refreshUsage()
        }

        // Trigger callbacks and modal
        config.onTokenExhausted?.()
        setShowExhaustionModal(true)

        const errorMessage = 'AI tokens exhausted - Please upgrade your plan or purchase more tokens'
        setError(errorMessage)

        toast({
          title: 'No AI Tokens Remaining',
          description: 'Your AI token quota has been exhausted. Please upgrade your plan to continue.',
          variant: 'destructive'
        })

        return null
      }

      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred'

      // End trace for general error
      if (traceId) {
        try {
          await AIUsageLogger.endTracedOperation(traceId, {
            success: false,
            tokensUsed: 0,
            processingTime,
            error: errorMessage
          })
        } catch (traceError) {
          console.warn('Failed to end LangSmith trace (non-critical):', traceError)
        }
      }

      setError(errorMessage)
      config.onError?.(errorMessage)

      toast({
        title: 'AI Operation Failed',
        description: errorMessage,
        variant: 'destructive'
      })

      return null
    } finally {
      setLoading(false)
      abortControllerRef.current = null
    }
  }, [
    canExecute,
    config,
    checkTokens,
    refreshUsage,
    setShowExhaustionModal,
    toast
  ])

  return {
    data,
    loading,
    error,
    execute,
    canExecute,
    remainingTokens
  }
}

// Secure API request function
async function performAIRequest(
  operationType: string,
  params: any,
  signal: AbortSignal
): Promise<any> {
  const endpoints: Record<string, string> = {
    'agent_chat': '/api/ai/agent-chat',
    'resume_parsing': '/api/candidates/parse-resume',
    'resume_matching': '/api/ai/resume-match',
    'job_description': '/api/ai/job-description',
    'culture_fit': '/api/ai/culture-fit-analysis',
    'skill_clusters': '/api/ai/skill-clusters',
    'org_chart': '/api/ai/org-chart-recommendations',
    'test_generation': '/api/tests/generate',
    'test_review': '/api/tests/ai-review',
    'lead_ai_scoring': '/api/leads/ai-scoring',
    'lead_discovery': '/api/leads/discovery',
    'lead_analytics': '/api/leads/analytics'
  }

  const endpoint = endpoints[operationType]
  if (!endpoint) {
    throw new Error(`Unknown operation type: ${operationType}`)
  }

  let requestOptions: RequestInit = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    signal,
    body: JSON.stringify(params)
  }

  // Handle file uploads
  if (params instanceof FormData) {
    requestOptions = {
      ...requestOptions,
      headers: {}, // Remove Content-Type for FormData
      body: params
    }
  }

  const response = await fetch(endpoint, requestOptions)

  // Handle non-JSON responses (like streaming)
  const contentType = response.headers.get('content-type')
  if (contentType?.includes('text/event-stream')) {
    return handleStreamingResponse(response)
  }

  const result = await response.json()

  // Check for token exhaustion (402 Payment Required)
  if (response.status === 402) {
    const error = new Error(result.error || 'AI tokens exhausted')
    ;(error as any).code = result.code || 'TOKEN_EXHAUSTED'
    ;(error as any).usage = result.usage
    ;(error as any).status = 402
    throw error
  }

  // Check for other HTTP errors
  if (!response.ok) {
    const error = new Error(result.error || `HTTP ${response.status}: ${response.statusText}`)
    ;(error as any).status = response.status
    ;(error as any).code = result.code
    throw error
  }

  return result
}

// Handle streaming responses
async function handleStreamingResponse(response: Response): Promise<any> {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('No readable stream available')
  }

  const decoder = new TextDecoder()
  let finalResult = null

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value)
      const lines = chunk.split('\n')

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6))

            if (data.type === 'COMPLETE') {
              finalResult = data
            } else if (data.type === 'ERROR') {
              throw new Error(data.content)
            }
          } catch (parseError) {
            // Ignore malformed JSON
          }
        }
      }
    }
  } finally {
    reader.releaseLock()
  }

  return finalResult
}

// Specialized hooks for common AI operations
export function useResumeParser() {
  return useAIFeatures({
    operationType: 'resume_parsing',
    estimatedTokens: 1500
  })
}

export function useResumeMatching() {
  return useAIFeatures({
    operationType: 'resume_matching',
    estimatedTokens: 600
  })
}

export function useJobDescriptionGenerator() {
  return useAIFeatures({
    operationType: 'job_description',
    estimatedTokens: 800
  })
}

export function useCultureFitAnalysis() {
  return useAIFeatures({
    operationType: 'culture_fit',
    estimatedTokens: 300
  })
}

export function useSkillClustering() {
  return useAIFeatures({
    operationType: 'skill_clusters',
    estimatedTokens: 400
  })
}

export function useTestGeneration() {
  return useAIFeatures({
    operationType: 'test_generation',
    estimatedTokens: 1200
  })
}

export function useTestReview() {
  return useAIFeatures({
    operationType: 'test_review',
    estimatedTokens: 800
  })
}

// Lead Generation AI Hooks
export function useLeadAIScoring() {
  return useAIFeatures({
    operationType: 'lead_ai_scoring',
    estimatedTokens: 500
  })
}

export function useLeadDiscovery() {
  return useAIFeatures({
    operationType: 'lead_discovery',
    estimatedTokens: 700
  })
}

export function useLeadAnalytics() {
  return useAIFeatures({
    operationType: 'lead_analytics',
    estimatedTokens: 600
  })
}

// Token status hook for UI components
export function useTokenStatus() {
  const { usage, loading, error } = useTokens()

  if (!usage) {
    return {
      status: 'loading',
      percentage: 0,
      message: 'Loading token information...',
      color: 'gray'
    }
  }

  const totalAvailable = usage.monthlyLimit + usage.customTokens
  const percentage = (usage.usedThisMonth / totalAvailable) * 100

  let status: 'healthy' | 'warning' | 'critical' | 'exhausted'
  let message: string
  let color: string

  if (usage.remainingTokens <= 0) {
    status = 'exhausted'
    message = 'No tokens remaining'
    color = 'red'
  } else if (percentage >= 95) {
    status = 'critical'
    message = `${usage.remainingTokens.toLocaleString()} tokens left`
    color = 'red'
  } else if (percentage >= 80) {
    status = 'warning'
    message = `${usage.remainingTokens.toLocaleString()} tokens remaining`
    color = 'orange'
  } else {
    status = 'healthy'
    message = `${usage.remainingTokens.toLocaleString()} tokens available`
    color = 'green'
  }

  return {
    status,
    percentage,
    message,
    color,
    usage
  }
}