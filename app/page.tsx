"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/providers/auth-provider"
import { LoginForm } from "@/components/auth/login-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Building2, Users, Briefcase, Shield } from "lucide-react"
import Link from "next/link"

export default function HomePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [countdown, setCountdown] = useState(3)

  console.log("🏠 Root page render:", { userExists: !!user, loading })

  // ✅ Auto-redirect authenticated users with countdown
  useEffect(() => {
    if (user && !loading) {
      console.log("🔄 Starting countdown redirect for user:", user.role)
      
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [user, loading])

  // ✅ Separate effect to handle redirect when countdown reaches 0
  useEffect(() => {
    if (countdown === 0 && user) {
      const dashboardUrl = getDashboardUrl(user.role)
      console.log("🚀 Redirecting to:", dashboardUrl)
      router.push(dashboardUrl)
    }
  }, [countdown, user, router])

  const getDashboardUrl = (role: string): string => {
    console.log(`🎯 Root page getDashboardUrl for role: "${role}"`)
    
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

  const handleManualRedirect = () => {
    if (user) {
      const dashboardUrl = getDashboardUrl(user.role)
      console.log("👆 Manual redirect to:", dashboardUrl)
      router.push(dashboardUrl)
    }
  }
  
  if (loading) {
    console.log("⏳ Root page: Loading...")
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // ✅ Show countdown redirect screen for authenticated users
  if (user) {
    console.log("✅ Root page: User authenticated, showing countdown redirect")
    console.log("🔍 DEBUG User details:", { 
      role: user.role, 
      email: user.email, 
      id: user.id 
    })
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center bg-white p-8 rounded-lg shadow-lg max-w-md">
          <div className="relative mb-6">
            <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center mb-4">
              <div className="text-2xl font-bold text-blue-600">{countdown}</div>
            </div>
            <div className="w-16 h-16 mx-auto absolute top-0 left-1/2 transform -translate-x-1/2">
              <div className="w-full h-full border-4 border-blue-200 rounded-full animate-spin border-t-blue-600"></div>
            </div>
          </div>
          
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Redirecting to your dashboard...
          </h2>
          <p className="text-gray-600 mb-1">Welcome back, {user.name}!</p>
          <p className="text-sm text-gray-500 mb-4">Role: {user.role}</p>
          
          <p className="text-sm text-gray-600 mb-6">
            Redirecting in {countdown} second{countdown !== 1 ? 's' : ''}...
          </p>
          
          <Button 
            onClick={handleManualRedirect}
            className="w-full"
            variant="outline"
          >
            Go Now
          </Button>
        </div>
      </div>
    )
  }

  console.log("❌ Root page: No user, showing login page")

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">RecruitPro</h1>
          <p className="text-xl text-gray-600">Complete Recruitment Management Platform</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Login Form */}
          <div className="flex items-center justify-center">
            <LoginForm />
          </div>

          {/* Features */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-blue-600" />
                  Multi-Tenant SaaS Platform
                </CardTitle>
                <CardDescription>Complete recruitment solution for companies of all sizes</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-green-600" />
                    <span className="text-sm">User Management</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Job Posting</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Role-Based Access</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-green-600" />
                    <span className="text-sm">Company Management</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Platform Access</CardTitle>
                <CardDescription>Different access levels for different roles</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                  <div>
                    <div className="font-medium text-red-900">Super Admin</div>
                    <div className="text-sm text-red-600">Platform Management</div>
                  </div>
                  <Link href="/super-admin/login">
                    <Button variant="outline" size="sm">
                      Access
                    </Button>
                  </Link>
                </div>
                <div className="text-sm text-gray-600">
                  <strong>Regular Users:</strong> Use the demo accounts in the login form
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}