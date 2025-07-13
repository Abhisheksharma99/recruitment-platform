"use client"

import type React from "react"

import { createContext, useContext, useEffect, useState } from "react"

interface TenantData {
  id: string
  name: string
  domain: string
  settings: {
    theme: {
      primaryColor: string
      logo: string
    }
    features: {
      aiMatching: boolean
      sentimentAnalysis: boolean
      predictiveRetention: boolean
      liveInterviews: boolean
    }
  }
}

interface TenantContextType {
  tenant: TenantData | null
  setTenant: (tenant: TenantData | null) => void
  loading: boolean
}

const TenantContext = createContext<TenantContextType | undefined>(undefined)

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [tenant, setTenant] = useState<TenantData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadTenant()
  }, [])

  const loadTenant = async () => {
    try {
      const response = await fetch("/api/tenants/acme-corp")
      if (response.ok) {
        const tenantData = await response.json()
        setTenant(tenantData)
      }
    } catch (error) {
      console.error("Failed to load tenant:", error)
    } finally {
      setLoading(false)
    }
  }

  return <TenantContext.Provider value={{ tenant, setTenant, loading }}>{children}</TenantContext.Provider>
}

export function useTenant() {
  const context = useContext(TenantContext)
  if (context === undefined) {
    throw new Error("useTenant must be used within a TenantProvider")
  }
  return context
}
