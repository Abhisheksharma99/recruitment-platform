// lib/token-exhaustion-interceptor.ts - Global Token Exhaustion Interceptor
"use client"

interface TokenExhaustionConfig {
  onTokenExhausted?: (usage?: any) => void
  onShow402Modal?: () => void
}

class TokenExhaustionInterceptor {
  private static instance: TokenExhaustionInterceptor
  private config: TokenExhaustionConfig = {}
  private originalFetch = globalThis.fetch

  private constructor() {
    this.setupGlobalInterceptor()
  }

  static getInstance(): TokenExhaustionInterceptor {
    if (!TokenExhaustionInterceptor.instance) {
      TokenExhaustionInterceptor.instance = new TokenExhaustionInterceptor()
    }
    return TokenExhaustionInterceptor.instance
  }

  configure(config: TokenExhaustionConfig) {
    this.config = { ...this.config, ...config }
  }

  private setupGlobalInterceptor() {
    // Store the original fetch with proper binding
    const originalFetch = this.originalFetch.bind(globalThis)

    // Override the global fetch function with proper context
    globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      try {
        const response = await originalFetch(input, init)

        // Check if this is an AI API call that returned 402
        if (response.status === 402 && this.isAIEndpoint(input)) {
          await this.handle402Response(response.clone(), input)
        }

        return response
      } catch (error) {
        throw error
      }
    }
  }

  private isAIEndpoint(input: RequestInfo | URL): boolean {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

    const aiEndpoints = [
      '/api/ai/',
      '/api/candidates/parse-resume',
      '/api/candidates/bulk-resume-upload',
      '/api/tests/generate',
      '/api/tests/ai-review',
      '/api/chat/help-bot'
    ]

    return aiEndpoints.some(endpoint => url.includes(endpoint))
  }

  private async handle402Response(response: Response, input: RequestInfo | URL) {
    try {
      const data = await response.json()

      console.log('🔴 Global token exhaustion detected:', {
        url: typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
        error: data.error,
        code: data.code,
        usage: data.usage
      })

      // Trigger callbacks
      if (data.code === 'TOKEN_EXHAUSTED' || response.status === 402) {
        this.config.onTokenExhausted?.(data.usage)
        this.config.onShow402Modal?.()

        // Dispatch a custom event for components to listen to
        window.dispatchEvent(new CustomEvent('tokenExhausted', {
          detail: {
            usage: data.usage,
            error: data.error,
            code: data.code,
            url: typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
          }
        }))
      }
    } catch (error) {
      console.error('Error handling 402 response:', error)
    }
  }

  // Method to restore original fetch (for cleanup)
  restore() {
    globalThis.fetch = this.originalFetch
  }
}

export default TokenExhaustionInterceptor