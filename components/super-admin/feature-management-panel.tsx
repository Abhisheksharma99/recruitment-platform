"use client"

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Settings2, Search, CheckCircle, XCircle, AlertTriangle, Info, Zap, Shield, BarChart, MessageSquare, Users, Briefcase, Brain, Target, FileText, Link, Palette, Download } from 'lucide-react'
import { toast } from 'sonner'
import {
  ALL_FEATURES,
  FeatureCategory,
  FEATURE_CATEGORIES_INFO,
  Feature,
  SubscriptionPlan,
  getFeaturesByCategory,
  getFeaturesByPlan,
  canEnableFeature
} from '@/lib/features/feature-definitions'

interface FeatureManagementPanelProps {
  tenantId: string
  tenantName: string
  currentPlan: SubscriptionPlan
  onFeatureChange?: () => void
}

const categoryIcons: Record<FeatureCategory, any> = {
  [FeatureCategory.CORE]: Briefcase,
  [FeatureCategory.AI_ANALYTICS]: Brain,
  [FeatureCategory.RECRUITMENT]: Users,
  [FeatureCategory.HRM]: Shield,
  [FeatureCategory.LEADS]: Target,
  [FeatureCategory.TESTING]: FileText,
  [FeatureCategory.COMMUNICATION]: MessageSquare,
  [FeatureCategory.INTEGRATIONS]: Link,
  [FeatureCategory.ADVANCED]: Zap,
  [FeatureCategory.CUSTOMIZATION]: Palette,
  [FeatureCategory.SECURITY]: Shield,
  [FeatureCategory.REPORTING]: BarChart
}

export function FeatureManagementPanel({
  tenantId,
  tenantName,
  currentPlan,
  onFeatureChange
}: FeatureManagementPanelProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [enabledFeatures, setEnabledFeatures] = useState<string[]>([])
  const [availableFeatures, setAvailableFeatures] = useState<Feature[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<FeatureCategory | 'all'>('all')
  const [selectedForBulk, setSelectedForBulk] = useState<string[]>([])
  const [showBulkActions, setShowBulkActions] = useState(false)

  useEffect(() => {
    fetchFeatures()
  }, [tenantId])

  const fetchFeatures = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/super-admin/features?tenantId=${tenantId}`, {
        credentials: 'include'
      })
      if (!response.ok) throw new Error('Failed to fetch features')

      const data = await response.json()
      setEnabledFeatures(data.enabledFeatureIds || [])
      setAvailableFeatures(data.availableFeatures || [])
    } catch (error) {
      console.error('Error fetching features:', error)
      toast.error('Failed to load features')
    } finally {
      setLoading(false)
    }
  }

  const toggleFeature = async (featureId: string, enabled: boolean) => {
    try {
      setSaving(true)
      const response = await fetch('/api/super-admin/features', {
        credentials: 'include',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, featureId, enabled })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update feature')
      }

      // Update local state
      if (enabled) {
        setEnabledFeatures([...enabledFeatures, featureId])
      } else {
        setEnabledFeatures(enabledFeatures.filter(id => id !== featureId))
      }

      toast.success(`Feature ${enabled ? 'enabled' : 'disabled'} successfully`)
      onFeatureChange?.()
    } catch (error: any) {
      console.error('Error toggling feature:', error)
      toast.error(error.message || 'Failed to update feature')
    } finally {
      setSaving(false)
    }
  }

  const bulkToggleFeatures = async (featureIds: string[], enabled: boolean) => {
    try {
      setSaving(true)
      const response = await fetch('/api/super-admin/features/bulk', {
        credentials: 'include',
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, featureIds, enabled })
      })

      if (!response.ok) {
        throw new Error('Failed to bulk update features')
      }

      const data = await response.json()

      // Update local state
      if (enabled) {
        setEnabledFeatures([...new Set([...enabledFeatures, ...featureIds])])
      } else {
        setEnabledFeatures(enabledFeatures.filter(id => !featureIds.includes(id)))
      }

      setSelectedForBulk([])
      setShowBulkActions(false)

      toast.success(`${featureIds.length} features ${enabled ? 'enabled' : 'disabled'} successfully`)
      onFeatureChange?.()
    } catch (error) {
      console.error('Error bulk toggling features:', error)
      toast.error('Failed to bulk update features')
    } finally {
      setSaving(false)
    }
  }

  const enablePlanDefaults = async () => {
    const defaultFeatures = ALL_FEATURES
      .filter(f => f.availableIn.includes(currentPlan) && f.defaultEnabled)
      .map(f => f.id)

    await bulkToggleFeatures(defaultFeatures, true)
  }

  const disableAllFeatures = async () => {
    if (!confirm(`Are you sure you want to disable all features for ${tenantName}? This action cannot be undone easily.`)) {
      return
    }

    await bulkToggleFeatures(enabledFeatures, false)
  }

  // Filter features
  const filteredFeatures = ALL_FEATURES.filter(feature => {
    // Category filter
    if (selectedCategory !== 'all' && feature.category !== selectedCategory) {
      return false
    }

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return (
        feature.name.toLowerCase().includes(query) ||
        feature.description.toLowerCase().includes(query) ||
        feature.id.toLowerCase().includes(query)
      )
    }

    return true
  })

  // Group by category
  const featuresByCategory = filteredFeatures.reduce((acc, feature) => {
    if (!acc[feature.category]) {
      acc[feature.category] = []
    }
    acc[feature.category].push(feature)
    return acc
  }, {} as Record<FeatureCategory, Feature[]>)

  const getPlanBadgeColor = (plan: SubscriptionPlan) => {
    switch (plan) {
      case SubscriptionPlan.FREE: return 'bg-gray-100 text-gray-700'
      case SubscriptionPlan.STARTER: return 'bg-blue-100 text-blue-700'
      case SubscriptionPlan.PROFESSIONAL: return 'bg-purple-100 text-purple-700'
      case SubscriptionPlan.ENTERPRISE: return 'bg-orange-100 text-orange-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  const getFeatureStatus = (feature: Feature): { canEnable: boolean; reason?: string; isEnabled: boolean } => {
    const isEnabled = enabledFeatures.includes(feature.id)
    const validation = canEnableFeature(feature.id, currentPlan, enabledFeatures)

    return {
      canEnable: validation.allowed,
      reason: validation.reason,
      isEnabled
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="h-5 w-5" />
                Feature Management - {tenantName}
              </CardTitle>
              <CardDescription>
                Manage enabled features for this tenant's {currentPlan} plan
              </CardDescription>
            </div>
            <Badge className={getPlanBadgeColor(currentPlan)}>
              {currentPlan.toUpperCase()}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search features..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <Select value={selectedCategory} onValueChange={(val) => setSelectedCategory(val as any)}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.entries(FEATURE_CATEGORIES_INFO).map(([key, info]) => (
                  <SelectItem key={key} value={key}>
                    {info.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Quick Actions */}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={enablePlanDefaults} variant="outline" size="sm" disabled={saving}>
              <CheckCircle className="h-4 w-4 mr-2" />
              Enable Plan Defaults
            </Button>
            <Button onClick={disableAllFeatures} variant="outline" size="sm" disabled={saving || enabledFeatures.length === 0}>
              <XCircle className="h-4 w-4 mr-2" />
              Disable All
            </Button>
            <Button
              onClick={() => setShowBulkActions(!showBulkActions)}
              variant="outline"
              size="sm"
            >
              {showBulkActions ? 'Hide' : 'Show'} Bulk Actions
            </Button>
            {showBulkActions && selectedForBulk.length > 0 && (
              <>
                <Button
                  onClick={() => bulkToggleFeatures(selectedForBulk, true)}
                  variant="default"
                  size="sm"
                  disabled={saving}
                >
                  Enable Selected ({selectedForBulk.length})
                </Button>
                <Button
                  onClick={() => bulkToggleFeatures(selectedForBulk, false)}
                  variant="destructive"
                  size="sm"
                  disabled={saving}
                >
                  Disable Selected ({selectedForBulk.length})
                </Button>
                <Button
                  onClick={() => setSelectedForBulk([])}
                  variant="ghost"
                  size="sm"
                >
                  Clear Selection
                </Button>
              </>
            )}
          </div>

          {/* Statistics */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="text-center p-3 bg-muted rounded-lg">
              <p className="text-2xl font-bold">{enabledFeatures.length}</p>
              <p className="text-xs text-muted-foreground">Enabled</p>
            </div>
            <div className="text-center p-3 bg-muted rounded-lg">
              <p className="text-2xl font-bold">{availableFeatures.length}</p>
              <p className="text-xs text-muted-foreground">Available in Plan</p>
            </div>
            <div className="text-center p-3 bg-muted rounded-lg">
              <p className="text-2xl font-bold">{ALL_FEATURES.length}</p>
              <p className="text-xs text-muted-foreground">Total Features</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Features List by Category */}
      <div className="space-y-6">
        {Object.entries(featuresByCategory).map(([category, features]) => {
          const categoryInfo = FEATURE_CATEGORIES_INFO[category as FeatureCategory]
          const Icon = categoryIcons[category as FeatureCategory]

          return (
            <Card key={category}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Icon className="h-5 w-5" />
                  {categoryInfo.name}
                  <Badge variant="outline">{features.length}</Badge>
                </CardTitle>
                <CardDescription>{categoryInfo.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {features.map(feature => {
                    const status = getFeatureStatus(feature)
                    const isAvailableInPlan = feature.availableIn.includes(currentPlan)

                    return (
                      <div
                        key={feature.id}
                        className={`flex items-start gap-4 p-4 rounded-lg border transition-colors ${
                          status.isEnabled ? 'bg-green-50 border-green-200' : 'bg-muted/30'
                        } ${!isAvailableInPlan ? 'opacity-50' : ''}`}
                      >
                        {showBulkActions && isAvailableInPlan && (
                          <Checkbox
                            checked={selectedForBulk.includes(feature.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedForBulk([...selectedForBulk, feature.id])
                              } else {
                                setSelectedForBulk(selectedForBulk.filter(id => id !== feature.id))
                              }
                            }}
                            className="mt-1"
                          />
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-medium">{feature.name}</h4>
                                {status.isEnabled && (
                                  <Badge className="bg-green-100 text-green-700">
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                    Enabled
                                  </Badge>
                                )}
                                {feature.requiresSetup && (
                                  <Badge variant="outline" className="text-orange-600">
                                    <AlertTriangle className="h-3 w-3 mr-1" />
                                    Requires Setup
                                  </Badge>
                                )}
                                {feature.dependencies && feature.dependencies.length > 0 && (
                                  <Badge variant="outline" className="text-blue-600">
                                    <Info className="h-3 w-3 mr-1" />
                                    Has Dependencies
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground mt-1">
                                {feature.description}
                              </p>

                              {/* Plan Availability */}
                              <div className="flex flex-wrap gap-1 mt-2">
                                {feature.availableIn.map(plan => (
                                  <Badge
                                    key={plan}
                                    variant="outline"
                                    className={getPlanBadgeColor(plan)}
                                    style={{ fontSize: '10px' }}
                                  >
                                    {plan}
                                  </Badge>
                                ))}
                              </div>

                              {/* Dependencies */}
                              {feature.dependencies && feature.dependencies.length > 0 && (
                                <div className="mt-2">
                                  <p className="text-xs text-muted-foreground">
                                    Requires: {feature.dependencies.map(dep => {
                                      const depFeature = ALL_FEATURES.find(f => f.id === dep)
                                      return depFeature?.name || dep
                                    }).join(', ')}
                                  </p>
                                </div>
                              )}

                              {/* Error Message */}
                              {!status.canEnable && status.reason && (
                                <Alert className="mt-2">
                                  <AlertTriangle className="h-4 w-4" />
                                  <AlertDescription className="text-xs">
                                    {status.reason}
                                  </AlertDescription>
                                </Alert>
                              )}
                            </div>

                            {/* Toggle Switch */}
                            <div className="flex items-center gap-2">
                              {!isAvailableInPlan ? (
                                <Badge variant="outline" className="whitespace-nowrap">
                                  Not Available
                                </Badge>
                              ) : (
                                <Switch
                                  checked={status.isEnabled}
                                  onCheckedChange={(checked) => toggleFeature(feature.id, checked)}
                                  disabled={saving || (!status.canEnable && !status.isEnabled)}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {filteredFeatures.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <p className="text-muted-foreground">No features found matching your search.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
