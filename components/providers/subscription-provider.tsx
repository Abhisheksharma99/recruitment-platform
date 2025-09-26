"use client"

import type React from "react"

import { createContext, useContext, useEffect, useState } from "react"
import { useAuth } from "./auth-provider"
import { TIER_FEATURES, getFeaturesByTier, Feature, FEATURES } from "@/lib/features"

interface SubscriptionContextType {
  tier: "free" | "pro" | "enterprise"
  features: string[]
  hasFeature: (feature: string) => boolean
  loading: boolean
  getUserFeatures: () => Feature[]
  getFeaturesByCategory: (category: string) => Feature[]
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined)

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [tier, setTier] = useState<"free" | "pro" | "enterprise">("free")
  const [features, setFeatures] = useState<string[]>(TIER_FEATURES.free)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()

  useEffect(() => {

    const fetchTenantFeatures = async () => {
      if (!user?.tenantId) {
        setFeatures(TIER_FEATURES.free)
        setLoading(false)
        return
      }

      try {
        const response = await fetch(`/api/tenants/${user.tenantId}`, {
          credentials: 'include'
        })

        if (response.ok) {
          const tenantData = await response.json()

          if (tenantData.settings?.featuresEnabled && Array.isArray(tenantData.settings.featuresEnabled)) {
            setFeatures(tenantData.settings.featuresEnabled)

            // Determine tier from plan or features
            let tenantTier: "free" | "pro" | "enterprise" = "free"
            if (tenantData.plan === 'enterprise') {
              tenantTier = 'enterprise'
            } else if (tenantData.plan === 'pro') {
              tenantTier = 'pro'
            } else {
              // Fallback: determine from features
              tenantTier = determineTierFromFeatures(tenantData.settings.featuresEnabled)
            }

            setTier(tenantTier)
          } else {
            fallbackToUserSubscription()
          }
        } else {
          fallbackToUserSubscription()
        }
      } catch (error) {
        fallbackToUserSubscription()
      }

      setLoading(false)
    }

    const fallbackToUserSubscription = () => {
      if (user?.subscription) {
      let subscription = user.subscription
      
      // If subscription is a string, parse it
      if (typeof subscription === 'string') {
        try {
          subscription = JSON.parse(subscription)
          console.log('🔧 Parsed subscription JSON:', subscription)
        } catch (error) {
          console.error('❌ Failed to parse subscription JSON:', error)
          subscription = null
        }
      }
      
      if (subscription) {
        // Check for individual features first
        if (subscription.features && Array.isArray(subscription.features)) {
          setFeatures(subscription.features)
          
          // Handle free_trial tier specially - treat as pro tier for feature access
          let userTier: "free" | "pro" | "enterprise"
          if (subscription.tier === "free_trial") {
            userTier = "pro" // Free trial gets pro-level access
          } else {
            userTier = subscription.tier as "free" | "pro" | "enterprise" || determineTierFromFeatures(subscription.features)
          }
          setTier(userTier)
        } else if (subscription.tier) {
          // Fallback to tier-based features
          let userTier: "free" | "pro" | "enterprise"
          if (subscription.tier === "free_trial") {
            userTier = "pro" // Free trial gets pro-level access
          } else {
            userTier = subscription.tier as "free" | "pro" | "enterprise"
          }
          setTier(userTier)
          setFeatures(TIER_FEATURES[userTier] || TIER_FEATURES.free)
        } else {
          setTier("free")
          setFeatures(TIER_FEATURES.free)
        }
      } else {
        setTier("free")
        setFeatures(TIER_FEATURES.free)
      }
      } else {
        // Default to free tier if no user or subscription
        setTier("free")
        setFeatures(TIER_FEATURES.free)
      }
    }

    if (user) {
      fetchTenantFeatures()
    } else {
      setTier("free")
      setFeatures(TIER_FEATURES.free)
      setLoading(false)
    }
  }, [user])

  // Helper function to determine tier based on features
  const determineTierFromFeatures = (userFeatures: string[]): "free" | "pro" | "enterprise" => {
    const enterpriseFeatures = getFeaturesByTier("enterprise").map(f => f.id)
    const proFeatures = getFeaturesByTier("pro").map(f => f.id)
    
    // Check if user has any enterprise-only features
    const hasEnterpriseFeatures = userFeatures.some(feature => 
      enterpriseFeatures.includes(feature) && !proFeatures.includes(feature)
    )
    
    if (hasEnterpriseFeatures) return "enterprise"
    
    // Check if user has any pro features
    const hasProFeatures = userFeatures.some(feature => 
      proFeatures.includes(feature) && !TIER_FEATURES.free.includes(feature)
    )
    
    if (hasProFeatures) return "pro"
    
    return "free"
  }

  const hasFeature = (feature: string) => {
    // Safety check for features array
    if (!Array.isArray(features)) {
      console.warn('⚠️ Features is not an array:', features)
      return false
    }

    const result = features.includes(feature)
    return result
  }

  const getUserFeatures = (): Feature[] => {
    return FEATURES.filter(feature => features.includes(feature.id))
  }

  const getFeaturesByCategory = (category: string): Feature[] => {
    return getUserFeatures().filter(feature => feature.category === category)
  }

  return (
    <SubscriptionContext.Provider value={{ 
      tier, 
      features, 
      hasFeature, 
      loading, 
      getUserFeatures, 
      getFeaturesByCategory 
    }}>
      {children}
    </SubscriptionContext.Provider>
  )
}

export function useSubscription() {
  const context = useContext(SubscriptionContext)
  if (context === undefined) {
    throw new Error("useSubscription must be used within a SubscriptionProvider")
  }
  return context
}
