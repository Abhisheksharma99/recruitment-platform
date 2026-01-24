"use client"

import React, { useState, useEffect } from 'react'
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Zap,
  Crown,
  Star,
  Building2,
  CreditCard,
  Calculator,
  Clock,
  CheckCircle,
  Mail,
  IndianRupee,
  Sparkles
} from 'lucide-react'
import { TokenUsage, TokenPlan } from '@/lib/token-manager'

interface TokenExhaustionModalProps {
  isOpen: boolean
  onClose: () => void
  usage: TokenUsage
  plans: TokenPlan[]
  onUpgradeRequest: (planId: string) => Promise<void>
  onTokenPurchase: (tokens: number) => Promise<void>
}

const TokenExhaustionModal: React.FC<TokenExhaustionModalProps> = ({
  isOpen,
  onClose,
  usage,
  plans,
  onUpgradeRequest,
  onTokenPurchase
}) => {
  const [selectedPlan, setSelectedPlan] = useState<string>('')
  const [customTokens, setCustomTokens] = useState<number>(10000)
  const [customCost, setCustomCost] = useState<number>(0)
  const [loading, setLoading] = useState(false)
  const [requestSent, setRequestSent] = useState(false)

  // Calculate days until reset
  const daysUntilReset = usage.resetDate ? Math.ceil(
    (new Date(usage.resetDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  ) : 30 // Default to 30 days if resetDate is not available

  // Get plan icons
  const getPlanIcon = (planId: string) => {
    switch (planId) {
      case 'free': return <Zap className="h-5 w-5" />
      case 'starter': return <Star className="h-5 w-5" />
      case 'professional': return <Crown className="h-5 w-5" />
      case 'enterprise': return <Building2 className="h-5 w-5" />
      default: return <Zap className="h-5 w-5" />
    }
  }

  // Calculate custom token cost
  useEffect(() => {
    const calculateCost = async () => {
      if (customTokens > 0) {
        try {
          const response = await fetch('/api/tokens', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'calculate_cost',
              tokenAmount: customTokens
            })
          })

          if (response.ok) {
            const data = await response.json()
            setCustomCost(data.cost)
          }
        } catch (error) {
          console.error('Error calculating cost:', error)
        }
      }
    }

    calculateCost()
  }, [customTokens])

  const handleUpgradeRequest = async (planId: string) => {
    setLoading(true)
    try {
      await onUpgradeRequest(planId)
      setRequestSent(true)
    } catch (error) {
      console.error('Upgrade request failed:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleTokenPurchase = async () => {
    if (customTokens <= 0) return

    setLoading(true)
    try {
      await onTokenPurchase(customTokens)
      setRequestSent(true)
    } catch (error) {
      console.error('Token purchase request failed:', error)
    } finally {
      setLoading(false)
    }
  }

  if (requestSent) {
    return (
      <ResponsiveModal open={isOpen} onOpenChange={onClose}>
        <ResponsiveModalContent className="max-w-md">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Request Submitted
            </ResponsiveModalTitle>
          </ResponsiveModalHeader>

          <div className="space-y-4">
            <Alert>
              <Mail className="h-4 w-4" />
              <AlertDescription>
                Your request has been sent to our team. You'll receive an email confirmation shortly with next steps.
              </AlertDescription>
            </Alert>

            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                You can continue using the platform. Your tokens will reset in {daysUntilReset} days.
              </p>
            </div>

            <Button onClick={onClose} className="w-full">
              Continue
            </Button>
          </div>
        </ResponsiveModalContent>
      </ResponsiveModal>
    )
  }

  return (
    <ResponsiveModal open={isOpen} onOpenChange={onClose}>
      <ResponsiveModalContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <ResponsiveModalHeader>
          <ResponsiveModalTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-orange-500" />
            AI Tokens Exhausted
          </ResponsiveModalTitle>
        </ResponsiveModalHeader>

        <div className="space-y-6">
          {/* Current Usage Info */}
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertDescription>
              You've used {(usage.usedThisMonth || 0).toLocaleString()} of your {(usage.monthlyLimit || 0).toLocaleString()} monthly tokens.
              Your tokens will reset in {daysUntilReset} days.
            </AlertDescription>
          </Alert>

          <Tabs defaultValue="upgrade" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="upgrade">Upgrade Plan</TabsTrigger>
              <TabsTrigger value="tokens">Buy Tokens</TabsTrigger>
            </TabsList>

            {/* Upgrade Plans Tab */}
            <TabsContent value="upgrade" className="space-y-4">
              {!plans || plans.length === 0 ? (
                <Alert>
                  <AlertDescription>
                    Loading upgrade plans... Please wait.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
                  {plans.filter(plan => plan.id !== 'free').map((plan) => (
                  <Card
                    key={plan.id}
                    className={`cursor-pointer transition-all ${
                      selectedPlan === plan.id ? 'ring-2 ring-primary' : ''
                    } ${plan.id === 'professional' ? 'border-primary/50' : ''}`}
                    onClick={() => setSelectedPlan(plan.id)}
                  >
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {getPlanIcon(plan.id)}
                          {plan.name}
                        </div>
                        {plan.id === 'professional' && (
                          <Badge variant="secondary">
                            <Sparkles className="h-3 w-3 mr-1" />
                            Popular
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription>
                        <div className="flex items-center gap-1">
                          <IndianRupee className="h-4 w-4" />
                          <span className="text-2xl font-bold">₹{plan.price || 0}</span>
                          <span className="text-sm">/month</span>
                        </div>
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="text-sm font-medium">
                          {((plan.monthlyLimit || 0) / 1000).toLocaleString()}K tokens/month
                        </div>
                        <ul className="text-xs space-y-1 text-muted-foreground">
                          {plan.features && plan.features.map((feature, index) => (
                            <li key={index} className="flex items-center gap-1">
                              <CheckCircle className="h-3 w-3 text-green-500" />
                              {feature}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              <Button
                onClick={() => handleUpgradeRequest(selectedPlan)}
                disabled={!selectedPlan || loading}
                className="w-full"
                size="lg"
              >
                {loading ? 'Sending Request...' : 'Request Upgrade'}
              </Button>

              <p className="text-xs text-center text-muted-foreground">
                Upgrade requests are processed manually. You'll receive an email within 24 hours.
              </p>
            </TabsContent>

            {/* Buy Custom Tokens Tab */}
            <TabsContent value="tokens" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5" />
                    Purchase Custom Tokens
                  </CardTitle>
                  <CardDescription>
                    Get additional tokens for immediate use at ₹6.25 per 1,000 tokens
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="custom-tokens">Number of Tokens</Label>
                    <Input
                      id="custom-tokens"
                      type="number"
                      min="1000"
                      step="1000"
                      value={customTokens}
                      onChange={(e) => setCustomTokens(parseInt(e.target.value) || 0)}
                      placeholder="Enter token amount"
                    />
                  </div>

                  {customCost > 0 && (
                    <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div className="flex items-center gap-2">
                        <Calculator className="h-4 w-4" />
                        <span className="font-medium">Total Cost</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <IndianRupee className="h-4 w-4" />
                        <span className="text-lg font-bold">₹{customCost}</span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    {[5000, 10000, 25000].map((amount) => (
                      <Button
                        key={amount}
                        variant="outline"
                        size="sm"
                        onClick={() => setCustomTokens(amount)}
                        className="text-xs"
                      >
                        {(amount / 1000).toLocaleString()}K
                      </Button>
                    ))}
                  </div>

                  <Button
                    onClick={handleTokenPurchase}
                    disabled={customTokens <= 0 || loading}
                    className="w-full"
                    size="lg"
                  >
                    {loading ? 'Sending Request...' : `Request ${customTokens.toLocaleString()} Tokens`}
                  </Button>

                  <p className="text-xs text-center text-muted-foreground">
                    Token purchases are processed manually. Payment instructions will be sent via email.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Footer */}
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              Need help? Contact support at support@neocodehub.com
            </p>
            <Button variant="outline" onClick={onClose}>
              Continue with Current Plan
            </Button>
          </div>
        </div>
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}

export default TokenExhaustionModal