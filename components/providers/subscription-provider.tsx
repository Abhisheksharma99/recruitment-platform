"use client"

import type React from "react"

import { createContext, useContext, useEffect, useState } from "react"
import { useAuth } from "./auth-provider"

interface SubscriptionContextType {
  tier: "free" | "pro" | "enterprise"
  features: string[]
  hasFeature: (feature: string) => boolean
  loading: boolean
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined)

// Define feature sets for each tier
const TIER_FEATURES = {
  free: ["basic_dashboard", "job_search", "basic_applications", "profile_management"],
  pro: [
    "basic_dashboard",
    "job_search",
    "basic_applications",
    "profile_management",
    "ai_resume_matching",
    "advanced_analytics",
    "culture_fit_scoring",
    "skill_gap_analysis",
    "bias_detection",
    "next_best_action",
  ],
  enterprise: [
    "basic_dashboard",
    "job_search",
    "basic_applications",
    "profile_management",
    "ai_resume_matching",
    "advanced_analytics",
    "culture_fit_scoring",
    "skill_gap_analysis",
    "bias_detection",
    "next_best_action",
    "org_chart_builder",
    "compensation_modeling",
    "onboarding_workflows",
    "vr_onboarding",
    "wellbeing_pulse",
    "credential_vault",
    "smart_scheduler",
  ],
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [tier, setTier] = useState<"free" | "pro" | "enterprise">("free")
  const [features, setFeatures] = useState<string[]>(TIER_FEATURES.free)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()

  useEffect(() => {
    if (user?.subscription) {
      const userTier = user.subscription.tier as "free" | "pro" | "enterprise"
      setTier(userTier)
      setFeatures(TIER_FEATURES[userTier] || TIER_FEATURES.free)
    } else {
      // Default to free tier if no user or subscription
      setTier("free")
      setFeatures(TIER_FEATURES.free)
    }
    setLoading(false)
  }, [user])

  const hasFeature = (feature: string) => {
    return features.includes(feature)
  }

  return (
    <SubscriptionContext.Provider value={{ tier, features, hasFeature, loading }}>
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
