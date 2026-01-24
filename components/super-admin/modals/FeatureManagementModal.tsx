"use client"

import React, { useState, useEffect } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { FEATURES, getAllCategories, getFeaturesByCategory } from "@/lib/features"
import { toast } from "sonner"
import { Zap, User, Building } from "lucide-react"

interface FeatureManagementModalProps {
  isOpen: boolean
  onClose: () => void
  user: {
    id: string
    name: string
    email: string
    role: string
    tenantId: string
    subscription?: {
      tier: string
      features: string[]
    }
  }
  onSuccess: () => void
}

export function FeatureManagementModal({ isOpen, onClose, user, onSuccess }: FeatureManagementModalProps) {
  const [loading, setLoading] = useState(false)
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([])

  useEffect(() => {
    if (user?.subscription?.features) {
      setSelectedFeatures(user.subscription.features)
    } else {
      // Default to tier-based features if no individual features set
      const tierFeatures = {
        free: FEATURES.filter(f => f.requiredTier === "free").map(f => f.id),
        pro: FEATURES.filter(f => f.requiredTier === "free" || f.requiredTier === "pro").map(f => f.id),
        enterprise: FEATURES.map(f => f.id)
      }
      const tier = user?.subscription?.tier as keyof typeof tierFeatures
      setSelectedFeatures(tierFeatures[tier] || tierFeatures.free)
    }
  }, [user])

  const toggleFeature = (featureId: string) => {
    setSelectedFeatures(prev => 
      prev.includes(featureId) 
        ? prev.filter(id => id !== featureId)
        : [...prev, featureId]
    )
  }

  const handleSave = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/super-admin/users/${
        credentials: 'include',
        credentials: 'include',user.id}/features`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          features: selectedFeatures
        }),
      })

      if (response.ok) {
        toast.success("User features updated successfully")
        onSuccess()
        onClose()
      } else {
        const error = await response.json()
        toast.error(error.message || "Failed to update user features")
      }
    } catch (error) {
      console.error('Error updating user features:', error)
      toast.error("Failed to update user features")
    } finally {
      setLoading(false)
    }
  }

  const categorizedFeatures = getAllCategories().map(category => ({
    category,
    features: getFeaturesByCategory(category)
  }))

  const getFeatureStats = () => {
    const total = FEATURES.length
    const selected = selectedFeatures.length
    const byTier = {
      free: selectedFeatures.filter(id => FEATURES.find(f => f.id === id)?.requiredTier === "free").length,
      pro: selectedFeatures.filter(id => FEATURES.find(f => f.id === id)?.requiredTier === "pro").length,
      enterprise: selectedFeatures.filter(id => FEATURES.find(f => f.id === id)?.requiredTier === "enterprise").length,
    }
    return { total, selected, byTier }
  }

  const stats = getFeatureStats()

  return (
    <ResponsiveModal open={isOpen} onOpenChange={onClose}>
      <ResponsiveModalContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <ResponsiveModalHeader>
          <ResponsiveModalTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Manage User Features
          </ResponsiveModalTitle>
          <ResponsiveModalDescription>
            Configure individual feature access for this user
          </ResponsiveModalDescription>
        </ResponsiveModalHeader>

        {/* User Info */}
        <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4" />
            <span className="font-medium">{user.name}</span>
            <span className="text-gray-500">({user.email})</span>
          </div>
          <Badge variant="outline">{user.role}</Badge>
          <div className="flex items-center gap-2">
            <Building className="h-4 w-4" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Tenant: {user.tenantId}</span>
          </div>
        </div>

        {/* Feature Stats */}
        <div className="flex items-center gap-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="text-sm">
            <span className="font-medium">Features: {stats.selected}/{stats.total}</span>
          </div>
          <div className="flex gap-2">
            <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
              Free: {stats.byTier.free}
            </Badge>
            <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
              Pro: {stats.byTier.pro}
            </Badge>
            <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
              Enterprise: {stats.byTier.enterprise}
            </Badge>
          </div>
        </div>

        {/* Features List */}
        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-6">
            {categorizedFeatures.map((categoryGroup) => (
              <div key={categoryGroup.category} className="space-y-3">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white border-b pb-1">
                  {categoryGroup.category}
                </h4>
                <div className="space-y-3 pl-2">
                  {categoryGroup.features.map((feature) => (
                    <div key={feature.id} className="flex items-start space-x-3">
                      <Checkbox
                        id={feature.id}
                        checked={selectedFeatures.includes(feature.id)}
                        onCheckedChange={() => toggleFeature(feature.id)}
                      />
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <Label htmlFor={feature.id} className="text-sm font-medium cursor-pointer">
                            {feature.name}
                          </Label>
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${
                              feature.requiredTier === 'free' ? 'bg-green-50 text-green-700' :
                              feature.requiredTier === 'pro' ? 'bg-blue-50 text-blue-700' :
                              'bg-purple-50 text-purple-700'
                            }`}
                          >
                            {feature.requiredTier}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-500">{feature.description}</p>
                        {feature.routePath && (
                          <p className="text-xs text-blue-600 dark:text-blue-400">
                            Route: {feature.routePath}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <Separator />

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Save Features"}
          </Button>
        </div>
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}