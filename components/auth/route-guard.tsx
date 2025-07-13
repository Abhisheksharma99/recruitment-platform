"use client"

import type React from "react"
import { useAuth } from "@/components/providers/auth-provider"
import { usePathname } from "next/navigation"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

interface RouteGuardProps {
  children: React.ReactNode
  allowedRoles?: string[]
  requireAuth?: boolean
}

export function RouteGuard({ children, allowedRoles = [], requireAuth = true }: RouteGuardProps) {
  const { user, loading, isAuthenticated } = useAuth()
  const pathname = usePathname()

  console.log("🛡️ RouteGuard:", { 
    pathname, 
    userRole: user?.role, 
    allowedRoles, 
    requireAuth, 
    isAuthenticated, 
    loading 
  })

  // Show loading spinner while checking authentication
  if (loading) {
    console.log("⏳ RouteGuard: Loading...")
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    )
  }

  // ✅ SIMPLIFIED: Let middleware handle all redirects
  // RouteGuard just decides whether to show content or not

  // If authentication is required but user is not authenticated
  if (requireAuth && !isAuthenticated) {
    console.log("❌ RouteGuard: Auth required but not authenticated")
    return null // Middleware will handle redirect to login
  }

  // If user is authenticated but doesn't have required role
  if (isAuthenticated && allowedRoles.length > 0 && user) {
    if (!allowedRoles.includes(user.role)) {
      console.log("❌ RouteGuard: User role not allowed")
      return null // Middleware will handle redirect to appropriate dashboard
    }
  }

  console.log("✅ RouteGuard: Access granted")
  return <>{children}</>
}