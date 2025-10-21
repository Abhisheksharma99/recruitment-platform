"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { useAuth } from "@/components/providers/auth-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { Loader2, Eye, EyeOff, AlertCircle, Building } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { PasswordChangeModal } from "../ui/passwordChange"

export function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  
  // Password change modal state
  const [passwordChangeModalOpen, setPasswordChangeModalOpen] = useState(false)
  const [userNeedsPasswordChange, setUserNeedsPasswordChange] = useState<{
    email: string
    isDefaultPassword: boolean
  } | null>(null)
  
  // Use your existing auth provider
  const { login } = useAuth()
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
      console.log('🔄 Using existing auth provider login...')
      
      // Use YOUR existing login function
      const result = await login(email.trim().toLowerCase(), password)
      
      if (result) {
        console.log('✅ Auth provider login successful')
        console.log('📋 Login result:', result)
        
        // CHECK if user needs password change
        if (result.user?.mustChangePassword || result.mustChangePassword) {
          console.log('🔄 User must change password, intercepting redirect')
          
          setUserNeedsPasswordChange({
            email: result.user?.email || email,
            isDefaultPassword: result.user?.isDefaultPassword || result.isDefaultPassword || false
          })
          setPasswordChangeModalOpen(true)
          setLoading(false) // Stop loading but don't redirect yet
          return // Prevent normal auth flow
        }
        
        // If no password change needed, let your auth provider handle the redirect
        toast.success("Login successful!")
        // Your auth provider will handle the redirect automatically
      } else {
        setError("Invalid email or password. Please try again.")
      }
    } catch (error: any) {
      console.error('💥 Login error:', error)
      
      // Handle specific error messages
      if (error?.message?.includes("suspended")) {
        setError("Your account has been suspended. Please reach out to administrator.")
      } else if (error?.message?.includes("rate limit")) {
        setError("Too many login attempts. Please try again later.")
      } else if (error?.message?.includes("not set up")) {
        setError("Account not set up. Please contact your administrator.")
      } else if (error?.message?.includes("locked")) {
        setError("Account is temporarily locked. Please contact support.")
      } else if (error?.message?.includes("verify")) {
        setError("Please verify your email address before logging in.")
      } else {
        setError(error?.message || "Login failed. Please check your credentials and try again.")
      }
    } finally {
      if (!userNeedsPasswordChange) {
        setLoading(false)
      }
    }
  }

  const handlePasswordChangeSuccess = async () => {
    console.log('✅ Password changed successfully, clearing auth and requiring re-login')
    setPasswordChangeModalOpen(false)
    setUserNeedsPasswordChange(null)
    
    // Clear the form
    setEmail("")
    setPassword("")
    setLoading(false)
    
    toast.success("Password changed successfully! Please log in with your new password.")
    
    // Log out the user to force re-login with new password (for security)
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      })
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  const handlePasswordChangeModalClose = (open: boolean) => {
    if (!open) {
      console.log('❌ User cancelled password change')
      setPasswordChangeModalOpen(false)
      setUserNeedsPasswordChange(null)
      setLoading(false)
      
      // Clear form
      setEmail("")
      setPassword("")
      
      // Log out the user since they didn't change the password
      fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      }).catch(console.error)
    }
  }

  const handleForgotPassword = () => {
    toast.info("Please contact your administrator to reset your password.")
  }

  return (
    <>
      <div className="min-h-screen flex items-center justify-center bg-background py-12 px-4 sm:px-6 lg:px-8">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 flex items-center justify-center mb-4">
              <Image
                src="/assets/nch_logo.png"
                alt="NCHRecruitPro Logo"
                width={64}
                height={64}
                className="rounded-lg"
              />
            </div>
            <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
            <CardDescription>
              Sign in to NCHRecruitPro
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
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setError("")
                  }}
                  placeholder="your.email@company.com"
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
                    placeholder="Enter your password"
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

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    id="remember-me"
                    name="remember-me"
                    type="checkbox"
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                    disabled={loading}
                  />
                  <label htmlFor="remember-me" className="ml-2 block text-sm text-muted-foreground">
                    Remember me
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 disabled:opacity-50"
                  disabled={loading}
                >
                  Forgot password?
                </button>
              </div>

              <Button 
                type="submit" 
                className="w-full h-11 text-base" 
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </form>

            {/* Info box for new users */}
            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="text-center text-sm text-blue-800 dark:text-blue-200">
                <p className="font-medium mb-1">New to the platform?</p>
                <p>Your administrator will provide you with your login credentials.</p>
                <p className="mt-2 text-xs">
                  For the first login, you'll be asked to set up your personal password.
                </p>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Need help?{" "}
                <button
                  type="button"
                  onClick={() => toast.info("Please contact your system administrator or IT support.")}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300"
                >
                  Contact Support
                </button>
              </p>
            </div>

            {/* Footer info */}
            <div className="mt-8 pt-6 border-t border-border">
              <div className="text-center text-xs text-muted-foreground space-y-1">
                <p>By signing in, you agree to our Terms of Service and Privacy Policy.</p>
                <p>© 2024 Your Company. All rights reserved.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Password Change Modal - Only shows when password change is needed */}
      {userNeedsPasswordChange && (
        <PasswordChangeModal
          open={passwordChangeModalOpen}
          userEmail={userNeedsPasswordChange.email}
          isDefaultPassword={userNeedsPasswordChange.isDefaultPassword}
          onSuccess={handlePasswordChangeSuccess}
          onOpenChange={handlePasswordChangeModalClose}
        />
      )}
    </>
  )
}