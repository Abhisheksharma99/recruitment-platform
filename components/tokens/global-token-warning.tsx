"use client"

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useTokens } from '@/components/tokens/token-provider'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertTriangle,
  Zap,
  TrendingUp,
  CreditCard,
  X,
  Sparkles
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface GlobalTokenWarningProps {
  className?: string
  showOnAllRoutes?: boolean
}

export function GlobalTokenWarning({
  className,
  showOnAllRoutes = false
}: GlobalTokenWarningProps) {
  const { usage, setShowExhaustionModal } = useTokens()
  const [isDismissed, setIsDismissed] = useState(false)
  const [shouldShowOnNavigation, setShouldShowOnNavigation] = useState(false)
  const pathname = usePathname()

  // Track route navigation to show warning only on route change
  useEffect(() => {
    if (!usage) return

    // Only show on route navigation when tokens are below 5000
    const isLowTokens = usage.remainingTokens <= 5000

    if (isLowTokens && !showOnAllRoutes) {
      // Show warning on route navigation, auto-dismiss after 10 seconds
      setShouldShowOnNavigation(true)
      setIsDismissed(false)

      const timer = setTimeout(() => {
        setShouldShowOnNavigation(false)
      }, 10000) // Auto-dismiss after 10 seconds

      return () => clearTimeout(timer)
    } else if (showOnAllRoutes) {
      // Legacy behavior for showOnAllRoutes
      setShouldShowOnNavigation(true)
    } else {
      setShouldShowOnNavigation(false)
    }
  }, [pathname, usage?.remainingTokens, showOnAllRoutes])

  if (!usage || isDismissed) return null

  // Different warning thresholds
  const isExhausted = usage.remainingTokens <= 0
  const isCritical = usage.remainingTokens > 0 && usage.remainingTokens <= 1000
  const isLow = usage.remainingTokens > 1000 && usage.remainingTokens <= 5000
  const isWarning = usage.remainingTokens > 5000 && usage.remainingTokens <= 10000

  // Show warnings based on showOnAllRoutes or route navigation trigger
  const shouldShow = showOnAllRoutes
    ? (isExhausted || isCritical || isLow || isWarning)
    : (shouldShowOnNavigation && usage.remainingTokens <= 5000)

  if (!shouldShow) return null

  const getWarningConfig = () => {
    if (isExhausted) {
      return {
        variant: 'destructive' as const,
        icon: AlertTriangle,
        title: 'AI Tokens Exhausted',
        message: 'You have no AI tokens remaining. Upgrade your plan or purchase more tokens to continue using AI features.',
        badgeText: '0 tokens left',
        badgeVariant: 'destructive' as const,
        urgency: 'critical' as const
      }
    } else if (isCritical) {
      return {
        variant: 'destructive' as const,
        icon: AlertTriangle,
        title: 'Critical: Very Low AI Tokens',
        message: `Only ${usage.remainingTokens.toLocaleString()} tokens remaining. Consider upgrading or purchasing more tokens immediately.`,
        badgeText: `${usage.remainingTokens.toLocaleString()} tokens left`,
        badgeVariant: 'destructive' as const,
        urgency: 'critical' as const
      }
    } else if (isLow) {
      return {
        variant: 'destructive' as const,
        icon: AlertTriangle,
        title: 'Low AI Tokens Warning',
        message: `You have ${usage.remainingTokens.toLocaleString()} tokens remaining out of ${usage.monthlyLimit.toLocaleString()}. Consider upgrading your plan or purchasing additional tokens.`,
        badgeText: `${usage.remainingTokens.toLocaleString()} tokens left`,
        badgeVariant: 'secondary' as const,
        urgency: 'high' as const
      }
    } else if (isWarning) {
      return {
        variant: 'default' as const,
        icon: Zap,
        title: 'AI Token Usage Notice',
        message: `You have ${usage.remainingTokens.toLocaleString()} tokens remaining. Monitor your usage to avoid interruptions.`,
        badgeText: `${usage.remainingTokens.toLocaleString()} tokens left`,
        badgeVariant: 'outline' as const,
        urgency: 'medium' as const
      }
    } else {
      return {
        variant: 'default' as const,
        icon: Sparkles,
        title: 'AI Features Available',
        message: `You have ${usage.remainingTokens.toLocaleString()} AI tokens available this month.`,
        badgeText: `${usage.remainingTokens.toLocaleString()} tokens available`,
        badgeVariant: 'secondary' as const,
        urgency: 'info' as const
      }
    }
  }

  const config = getWarningConfig()
  const Icon = config.icon

  const handleUpgrade = () => {
    setShowExhaustionModal(true)
  }

  const handleBuyCredits = () => {
    setShowExhaustionModal(true)
  }

  return (
    <Alert className={cn(
      "relative border-l-4",
      config.variant === 'destructive' && "border-l-red-500 bg-red-50 dark:bg-red-950/20",
      config.variant === 'default' && "border-l-blue-500 bg-blue-50 dark:bg-blue-950/20",
      className
    )}>
      <Icon className={cn(
        "h-4 w-4",
        config.variant === 'destructive' && "text-red-600 dark:text-red-400",
        config.variant === 'default' && "text-blue-600 dark:text-blue-400"
      )} />

      <div className="flex items-start justify-between w-full">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm">{config.title}</span>
            <Badge variant={config.badgeVariant} className="text-xs">
              {config.badgeText}
            </Badge>
          </div>

          <AlertDescription className="text-sm mb-3">
            {config.message}
          </AlertDescription>

          {/* Usage Progress Bar */}
          <div className="mb-3">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Monthly Usage</span>
              <span>{usage.usedThisMonth.toLocaleString()} / {usage.monthlyLimit.toLocaleString()}</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div
                className={cn(
                  "h-2 rounded-full transition-all",
                  config.variant === 'destructive' ? "bg-red-500" : "bg-blue-500"
                )}
                style={{
                  width: `${Math.min((usage.usedThisMonth / usage.monthlyLimit) * 100, 100)}%`
                }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          {(isExhausted || isCritical || isLow) && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={handleUpgrade}
                className="h-8 px-3 text-xs"
              >
                <TrendingUp className="h-3 w-3 mr-1" />
                Upgrade Plan
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={handleBuyCredits}
                className="h-8 px-3 text-xs"
              >
                <CreditCard className="h-3 w-3 mr-1" />
                Buy Credits
              </Button>
            </div>
          )}
        </div>

        {/* Dismiss Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsDismissed(true)}
          className="h-6 w-6 p-0 hover:bg-transparent"
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    </Alert>
  )
}