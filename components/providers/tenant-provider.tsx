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
    contact?: {
      phone: string
      address: string
    }
  }
}

interface TenantContextType {
  tenant: TenantData | null
  setTenant: (tenant: TenantData | null) => void
  loading: boolean
  loadTenantById: (tenantId: string) => Promise<void>
}

const TenantContext = createContext<TenantContextType | undefined>(undefined)

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [tenant, setTenant] = useState<TenantData | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState<any>(null)

  useEffect(() => {
    checkAuthAndLoadTenant()
  }, [])

  const checkAuthAndLoadTenant = async () => {
    try {
      // Get current user session first
      const authResponse = await fetch("/api/auth/session", {
        credentials: "include",
      })
      
      if (authResponse.ok) {
        const authData = await authResponse.json()
        setCurrentUser(authData.user)
        
        // Load tenant based on user's tenantId
        if (authData.user?.tenantId) {
          await loadTenantById(authData.user.tenantId)
        } else {
          // Fallback for users without tenantId
          console.log("No tenantId found for user:", authData.user)
        }
      } else {
        // No auth, load default tenant
        console.log("No auth found, loading default tenant")
      }
    } catch (error) {
      console.error("Failed to check auth and load tenant:", error)
    }
  }

  const loadTenantById = async (tenantId: string) => {
    try {
      const response = await fetch(`/api/tenants/${tenantId}`)
      if (response.ok) {
        const tenantData = await response.json()
        setTenant(tenantData)
      } else {
        console.warn(`Failed to load tenant ${tenantId}, falling back to default`)
      }
    } catch (error) {
      console.error("Failed to load tenant by ID:", error)
    } finally {
      setLoading(false)
    }
  }

  return <TenantContext.Provider value={{ tenant, setTenant, loading, loadTenantById }}>{children}</TenantContext.Provider>
}

export function useTenant() {
  const context = useContext(TenantContext)
  if (context === undefined) {
    throw new Error("useTenant must be used within a TenantProvider")
  }
  return context
}
