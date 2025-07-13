"use client"

import type React from "react"
import { useSubscription } from "@/components/providers/subscription-provider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Lock, Crown, Zap } from "lucide-react"

interface FeatureGateProps {
  feature: string
  children: React.ReactNode
  fallback?: React.ReactNode
  showUpgrade?: boolean
}

export function FeatureGate({ feature, children, fallback, showUpgrade = true }: FeatureGateProps) {
  const { hasFeature, tier, loading } = useSubscription()

  // Show loading state while subscription data is loading
  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  // If user has the feature, show the content
  if (hasFeature(feature)) {
    return <>{children}</>
  }

  // If fallback is provided, show it
  if (fallback) {
    return <>{fallback}</>
  }

  // If showUpgrade is false, don't show anything
  if (!showUpgrade) {
    return null
  }

  // Show upgrade prompt
  const getRequiredTier = () => {
    if (feature.includes("ai") || feature.includes("advanced")) {
      return tier === "free" ? "pro" : "enterprise"
    }
    return "pro"
  }

  const requiredTier = getRequiredTier()
  const tierPrices = { free: 0, pro: 49, enterprise: 199 }

  return (
    <div className="relative">
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-lg blur-sm" />
      <Card className="relative border-2 border-dashed border-primary/30">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            {tier === "free" ? <Crown className="h-6 w-6 text-primary" /> : <Zap className="h-6 w-6 text-primary" />}
          </div>
          <CardTitle className="flex items-center justify-center gap-2">
            <Lock className="h-4 w-4" />
            Premium Feature
          </CardTitle>
          <CardDescription>This feature requires a {requiredTier} subscription</CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <div className="space-y-2">
            <Badge variant="outline" className="text-sm">
              {requiredTier.charAt(0).toUpperCase() + requiredTier.slice(1)} - $
              {tierPrices[requiredTier as keyof typeof tierPrices]}/month
            </Badge>
            <div className="text-sm text-muted-foreground">Unlock advanced AI features and unlimited access</div>
          </div>
          <Button className="w-full" onClick={() => console.log("Upgrade clicked")}>
            Upgrade to {requiredTier.charAt(0).toUpperCase() + requiredTier.slice(1)}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
