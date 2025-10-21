"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { TokenUsage, TokenPlan } from '@/lib/token-manager'
import TokenExhaustionModal from './token-exhaustion-modal'
import { toast } from 'sonner';

interface TokenContextType {
  usage: TokenUsage | null
  plans: TokenPlan[]
  loading: boolean
  error: string | null
  checkTokens: (tokensNeeded: number) => Promise<boolean>
  consumeTokens: (tokensUsed: number, operationType: string, details?: any) => Promise<boolean>
  refreshUsage: () => Promise<void>
  showExhaustionModal: boolean
  setShowExhaustionModal: (show: boolean) => void
}

const TokenContext = createContext<TokenContextType | undefined>(undefined)

interface TokenProviderProps {
  children: ReactNode
}

export const TokenProvider: React.FC<TokenProviderProps> = ({ children }) => {
  const [usage, setUsage] = useState<TokenUsage | null>(null)
  const [plans, setPlans] = useState<TokenPlan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showExhaustionModal, setShowExhaustionModal] = useState(false)

  // Fetch token usage and plans
  const fetchTokenData = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch('/api/tokens')

      if (!response.ok) {
        toast.error('Welcome back! Please log in to continue.')
        return
      }

      const data = await response.json()

      if (data.success) {
        setUsage(data.usage)
        setPlans(data.plans)
      } else {
        throw new Error(data.error || 'Unknown error')
      }
    } catch (err) {
      const error = err as Error
      console.error('Error fetching token data:', error)
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  // Check if tokens are available for a request
  const checkTokens = async (tokensNeeded: number): Promise<boolean> => {
    try {
      const response = await fetch('/api/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'check_availability',
          tokensNeeded
        })
      })

      if (!response.ok) {
        if (response.status === 402) {
          // Token exhausted
          const data = await response.json()
          console.log('🔴 Token exhaustion detected in checkTokens:', data)
          if (data.usage) {
            setUsage(data.usage)
          }
          setShowExhaustionModal(true)
          return false
        }
        throw new Error('Token check failed')
      }

      const data = await response.json()
      if (data.success) {
        setUsage(data.usage)
        return data.hasTokens
      }

      return false
    } catch (error) {
      console.error('Error checking tokens:', error)
      return false
    }
  }

  // Consume tokens after usage
  const consumeTokens = async (
    tokensUsed: number,
    operationType: string,
    details: any = {}
  ): Promise<boolean> => {
    try {
      const response = await fetch('/api/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'consume',
          tokensUsed,
          operationType,
          details
        })
      })

      if (!response.ok) {
        if (response.status === 402) {
          // Token exhausted
          const data = await response.json()
          console.log('🔴 Token exhaustion detected in consumeTokens:', data)
          if (data.usage) {
            setUsage(data.usage)
          }
          setShowExhaustionModal(true)
          return false
        }
        throw new Error('Token consumption failed')
      }

      const data = await response.json()
      if (data.success) {
        setUsage(data.usage)
        return true
      }

      return false
    } catch (error) {
      console.error('Error consuming tokens:', error)
      return false
    }
  }

  // Refresh usage data
  const refreshUsage = async () => {
    await fetchTokenData()
  }

  // Handle upgrade request
  const handleUpgradeRequest = async (planId: string) => {
    try {
      const response = await fetch('/api/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_upgrade',
          planId
        })
      })

      if (!response.ok) {
        throw new Error('Upgrade request failed')
      }

      const data = await response.json()
      console.log('Upgrade requested:', data.message)

      // Refresh usage to update upgrade status
      await refreshUsage()
    } catch (error) {
      console.error('Error requesting upgrade:', error)
      throw error
    }
  }

  // Handle token purchase request
  const handleTokenPurchase = async (tokens: number) => {
    try {
      const response = await fetch('/api/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_tokens',
          tokens
        })
      })

      if (!response.ok) {
        throw new Error('Token purchase request failed')
      }

      const data = await response.json()
      console.log('Token purchase requested:', data.message)
    } catch (error) {
      console.error('Error requesting token purchase:', error)
      throw error
    }
  }

  // Load token data on mount
  useEffect(() => {
    fetchTokenData()

    // TODO: Re-enable global interceptor once fetch binding issue is resolved
    // For now, rely on useAIFeatures hook error handling

    // Listen for global token exhaustion events (if needed by other components)
    const handleTokenExhausted = (event: CustomEvent) => {
      console.log('🔴 Token exhaustion event received:', event.detail)
      if (event.detail.usage) {
        setUsage(event.detail.usage)
      }
      setShowExhaustionModal(true)
    }

    window.addEventListener('tokenExhausted', handleTokenExhausted as EventListener)

    // Cleanup
    return () => {
      window.removeEventListener('tokenExhausted', handleTokenExhausted as EventListener)
    }
  }, [])

  const contextValue: TokenContextType = {
    usage,
    plans,
    loading,
    error,
    checkTokens,
    consumeTokens,
    refreshUsage,
    showExhaustionModal,
    setShowExhaustionModal
  }

  return (
    <TokenContext.Provider value={contextValue}>
      {children}

      {/* Token Exhaustion Modal */}
      {usage && (
        <TokenExhaustionModal
          isOpen={showExhaustionModal}
          onClose={() => setShowExhaustionModal(false)}
          usage={usage}
          plans={plans}
          onUpgradeRequest={handleUpgradeRequest}
          onTokenPurchase={handleTokenPurchase}
        />
      )}
    </TokenContext.Provider>
  )
}

// Custom hook to use token context
export const useTokens = (): TokenContextType => {
  const context = useContext(TokenContext)
  if (context === undefined) {
    throw new Error('useTokens must be used within a TokenProvider')
  }
  return context
}

// HOC to wrap components that need token checking
export const withTokenProtection = <P extends object>(
  Component: React.ComponentType<P>
) => {
  return (props: P) => {
    const { usage, loading, error } = useTokens()

    if (loading) {
      return <div>Loading token information...</div>
    }

    if (error) {
      return <div>Error loading tokens: {error}</div>
    }

    if (!usage) {
      return <div>Token information unavailable</div>
    }

    return <Component {...props} />
  }
}