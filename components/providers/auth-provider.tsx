"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState } from "react"
import { useRouter } from "next/navigation"

interface User {
  id: string
  email: string
  name: string
  role: string
  tenantId: string | null
  subscription?: {
    tier: string
    features: string[]
  }
}

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => Promise<boolean>
  logout: () => Promise<void>
  loading: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    checkSession()
  }, [])

  // ✅ ADDED: Fallback redirect for authenticated users on root path
  useEffect(() => {
    if (user && !loading) {
      const currentPath = window.location.pathname
      console.log(`🔄 Auth check: User ${user.role} on path: ${currentPath}`)
      
      if (currentPath === '/') {
        console.log(`🔄 Redirecting ${user.role} from root to dashboard`)
        const dashboardUrl = getDashboardUrl(user.role)
        router.push(dashboardUrl)
      }
    }
  }, [user, loading, router])

  const getDashboardUrl = (role: string): string => {
    console.log(`🎯 Auth provider getDashboardUrl for role: "${role}"`)
    
    switch (role) {
      case "admin":
        return "/dashboard/admin"
      case "recruiter":
        return "/dashboard/recruiter"
      case "candidate":
        return "/dashboard/candidate"
      case "super_admin":
      case "superadmin": // Handle both variations
        return "/super-admin"
      default:
        return "/dashboard"
    }
  }

  useEffect(() => {
    checkSession()
  }, [])

  const checkSession = async () => {
    try {
      const response = await fetch("/api/auth/session", {
        credentials: "include",
      })
      if (response.ok) {
        const data = await response.json()
        setUser(data.user)
        console.log("✅ Session restored for user:", data.user.role)
      } else {
        setUser(null)
        console.log("❌ No valid session found")
      }
    } catch (error) {
      console.error("Session check failed:", error)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const endpoint = email.includes("@superadmin.") ? "/api/super-admin/auth/login" : "/api/auth/login"

      console.log("🔐 Attempting login to:", endpoint)

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      })

      if (response.ok) {
        const data = await response.json()
        setUser(data.user)
        console.log("✅ Login successful for user:", data.user.role)

        // ✅ SIMPLIFIED: Let middleware handle role-based routing
        // Just redirect to /dashboard and middleware will route appropriately
        router.push("/dashboard")

        return true
      } else {
        console.log("❌ Login failed:", response.status)
        return false
      }
    } catch (error) {
      console.error("Login failed:", error)
      return false
    }
  }

  const logout = async () => {
    try {
      console.log("🚪 Logging out...")
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      })
      setUser(null)
      router.push("/login")
    } catch (error) {
      console.error("Logout failed:", error)
      setUser(null)
      router.push("/login")
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        loading,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}