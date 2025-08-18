"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { Loader2, Shield, Eye, EyeOff, AlertCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

export function SuperAdminLoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    // Basic validation
    if (!email || !password) {
      setError("Please enter both email and password")
      setLoading(false)
      return
    }

    try {
      console.log('🔄 Attempting super admin login...')
      
      const response = await fetch("/api/super-admin/auth/login", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json" 
        },
        credentials: 'include',
        body: JSON.stringify({ 
          email: email.trim().toLowerCase(), 
          password: password 
        }),
      })

      const data = await response.json()
      console.log('📋 Super admin login response:', data)

      if (response.ok && data.success) {
        console.log('✅ Super admin login successful')
        toast.success("Super admin login successful!")
        
        // Redirect to super admin dashboard
        router.push("/super-admin")
      } else {
        console.log('❌ Super admin login failed:', data.error)
        // Handle specific error messages for super admin
        if (data.error?.includes("suspended")) {
          setError("Your account has been suspended. Please reach out to administrator.")
        } else {
          setError(data.error || "Invalid super admin credentials")
        }
      }
    } catch (error: any) {
      console.error('💥 Super admin login error:', error)
      setError("Super admin login failed. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleDemoFill = () => {
    setEmail("superadmin@recruitpro.com")
    setPassword("superadmin123")
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center mb-4">
            <Shield className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>
          <CardTitle className="text-2xl font-bold text-red-600 dark:text-red-400">
            Super Admin Access
          </CardTitle>
          <CardDescription>
            Platform administration and management
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Super Admin Email
              </Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError("")
                }}
                placeholder="superadmin@recruitpro.com"
                className="h-11"
                disabled={loading}
                required
                autoComplete="email"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError("")
                  }}
                  placeholder="Enter super admin password"
                  className="h-11 pr-10"
                  disabled={loading}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                  )}
                </button>
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full h-11 text-base bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800" 
              disabled={loading}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? "Signing in..." : "Sign In as Super Admin"}
            </Button>
          </form>

          {/* Demo credentials info */}
          <div className="mt-6 p-4 bg-yellow-50 dark:bg-yellow-950 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <div className="text-center text-sm text-yellow-800 dark:text-yellow-200">
              <p className="font-medium mb-2">Demo Credentials:</p>
              <p className="mb-1">Email: superadmin@recruitpro.com</p>
              <p className="mb-3">Password: superadmin123</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDemoFill}
                disabled={loading}
                className="text-yellow-800 border-yellow-300 hover:bg-yellow-100 dark:text-yellow-200 dark:border-yellow-700 dark:hover:bg-yellow-900"
              >
                Fill Demo Credentials
              </Button>
            </div>
          </div>

          {/* Security notice */}
          <div className="mt-6 p-4 bg-red-50 dark:bg-red-950 rounded-lg border border-red-200 dark:border-red-800">
            <div className="text-center text-xs text-red-800 dark:text-red-200">
              <p className="font-medium mb-1">⚠️ Security Notice</p>
              <p>Super admin access provides full platform control.</p>
              <p>All actions are logged and monitored.</p>
            </div>
          </div>

          {/* Footer info */}
          <div className="mt-8 pt-6 border-t border-border">
            <div className="text-center text-xs text-muted-foreground">
              <p>© 2024 Recruitment Platform - Super Admin Portal</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}