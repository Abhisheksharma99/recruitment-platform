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
    console.log('🔍 Subscription Provider - checking user:', user?.email)
    console.log('🔍 Raw subscription data:', user?.subscription)
    console.log('🔍 Subscription type:', typeof user?.subscription)
    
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
          console.log('✅ Using individual features:', subscription.features)
          setFeatures(subscription.features)
          
          // Handle free_trial tier specially - treat as pro tier for feature access
          let userTier: "free" | "pro" | "enterprise"
          if (subscription.tier === "free_trial") {
            userTier = "pro" // Free trial gets pro-level access
            console.log('✅ Free trial detected, treating as pro tier')
          } else {
            userTier = subscription.tier as "free" | "pro" | "enterprise" || determineTierFromFeatures(subscription.features)
          }
          console.log('✅ Setting tier to:', userTier)
          setTier(userTier)
        } else if (subscription.tier) {
          // Fallback to tier-based features
          let userTier: "free" | "pro" | "enterprise"
          if (subscription.tier === "free_trial") {
            userTier = "pro" // Free trial gets pro-level access
            console.log('✅ Free trial detected, treating as pro tier')
          } else {
            userTier = subscription.tier as "free" | "pro" | "enterprise"
          }
          console.log('✅ Using tier-based features for tier:', userTier)
          console.log('✅ Features for tier:', TIER_FEATURES[userTier])
          setTier(userTier)
          setFeatures(TIER_FEATURES[userTier] || TIER_FEATURES.free)
        } else {
          console.log('⚠️ No valid tier or features found in subscription, defaulting to free')
          setTier("free")
          setFeatures(TIER_FEATURES.free)
        }
      } else {
        console.log('⚠️ Invalid subscription data, defaulting to free')
        setTier("free")
        setFeatures(TIER_FEATURES.free)
      }
    } else {
      // Default to free tier if no user or subscription
      console.log('⚠️ No subscription found, defaulting to free tier')
      setTier("free")
      setFeatures(TIER_FEATURES.free)
    }
    setLoading(false)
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
    return features.includes(feature)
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
