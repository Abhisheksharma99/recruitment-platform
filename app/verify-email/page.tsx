"use client"

import React, { useEffect, useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Mail, 
  Building2, 
  ArrowRight,
  RefreshCw,
  Shield
} from "lucide-react"

function VerifyEmailContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [verificationStatus, setVerificationStatus] = useState<'loading' | 'success' | 'error' | 'invalid'>('loading')
  const [message, setMessage] = useState('')
  const [userDetails, setUserDetails] = useState<any>(null)
  const [isResending, setIsResending] = useState(false)
  const [resendEmail, setResendEmail] = useState('')
  const [showResendForm, setShowResendForm] = useState(false)

  const token = searchParams.get('token')
  const email = searchParams.get('email')

  useEffect(() => {
    if (token && email) {
      verifyEmail(token, email)
    } else {
      setVerificationStatus('invalid')
      setMessage('Invalid verification link. Please check your email and try again.')
    }
  }, [token, email])

  const verifyEmail = async (verificationToken: string, userEmail: string) => {
    try {
      setVerificationStatus('loading')
      
      const response = await fetch(`/api/auth/verify-email?token=${verificationToken}&email=${encodeURIComponent(userEmail)}`, {
        method: 'GET'
      })

      const result = await response.json()

      if (response.ok) {
        setVerificationStatus('success')
        setMessage(result.message)
        setUserDetails(result.data)
        
        // Auto-redirect to login after 5 seconds
        setTimeout(() => {
          router.push('/login?verified=true')
        }, 5000)
      } else {
        setVerificationStatus('error')
        setMessage(result.error || 'Verification failed')
        
        // Show resend form if token is expired or invalid
        if (result.code === 'INVALID_TOKEN') {
          setShowResendForm(true)
          setResendEmail(userEmail)
        }
      }
    } catch (error) {
      console.error('Verification error:', error)
      setVerificationStatus('error')
      setMessage('Verification failed. Please try again.')
    }
  }

  const handleResendVerification = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!resendEmail) return

    setIsResending(true)
    
    try {
      const response = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: resendEmail })
      })

      const result = await response.json()

      if (response.ok) {
        setMessage('Verification email sent! Please check your inbox and spam folder.')
        setShowResendForm(false)
      } else {
        setMessage(result.error || 'Failed to resend verification email')
      }
    } catch (error) {
      console.error('Resend error:', error)
      setMessage('Failed to resend verification email. Please try again.')
    } finally {
      setIsResending(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-850 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white hover:opacity-80 transition-opacity">
            <Building2 className="w-8 h-8 text-blue-600" />
            NCHRecruitPro
          </Link>
        </div>

        <div className="max-w-md mx-auto">
          {/* Loading State */}
          {verificationStatus === 'loading' && (
            <Card>
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mb-4">
                  <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
                </div>
                <CardTitle className="text-2xl">Verifying Your Email</CardTitle>
                <CardDescription>
                  Please wait while we verify your email address...
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          {/* Success State */}
          {verificationStatus === 'success' && (
            <Card>
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mb-4">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
                <CardTitle className="text-2xl text-green-800 dark:text-green-200">
                  Email Verified Successfully!
                </CardTitle>
                <CardDescription>
                  Welcome to NCHRecruitPro! Your free trial is now active.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Alert className="bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800 dark:text-green-200">
                    {message}
                  </AlertDescription>
                </Alert>

                {userDetails && (
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-900 dark:text-blue-200 mb-2">Account Details:</h3>
                    <div className="text-sm text-blue-800 dark:text-blue-300 space-y-1">
                      <p><strong>Name:</strong> {userDetails.name}</p>
                      <p><strong>Email:</strong> {userDetails.email}</p>
                      <p><strong>Company:</strong> {userDetails.companyName}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <Button asChild className="w-full">
                    <Link href="/login?verified=true">
                      <Shield className="w-4 h-4 mr-2" />
                      Access Your Dashboard
                    </Link>
                  </Button>
                  
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                    You will be automatically redirected to the login page in a few seconds...
                  </p>
                </div>

                {/* Trial Benefits */}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Your 14-Day Free Trial Includes:</h4>
                  <div className="grid grid-cols-1 gap-2 text-sm text-gray-600 dark:text-gray-300">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>Up to 10 active job postings</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>AI-powered resume matching</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>Advanced analytics dashboard</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>Team collaboration tools</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>Email support</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Error State */}
          {verificationStatus === 'error' && (
            <Card>
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4">
                  <AlertCircle className="w-8 h-8 text-red-600" />
                </div>
                <CardTitle className="text-2xl text-red-800 dark:text-red-200">
                  Verification Failed
                </CardTitle>
                <CardDescription>
                  We couldn't verify your email address
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {message}
                  </AlertDescription>
                </Alert>

                {showResendForm ? (
                  <form onSubmit={handleResendVerification} className="space-y-4">
                    <div>
                      <Label htmlFor="resendEmail">Email Address</Label>
                      <Input
                        id="resendEmail"
                        type="email"
                        value={resendEmail}
                        onChange={(e) => setResendEmail(e.target.value)}
                        placeholder="Enter your email address"
                        required
                      />
                    </div>
                    <Button type="submit" disabled={isResending} className="w-full">
                      {isResending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Resend Verification Email
                        </>
                      )}
                    </Button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    <Button 
                      onClick={() => setShowResendForm(true)} 
                      variant="outline" 
                      className="w-full"
                    >
                      <Mail className="w-4 h-4 mr-2" />
                      Request New Verification Email
                    </Button>
                    <Button asChild className="w-full">
                      <Link href="/register">
                        Create New Account
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Invalid State */}
          {verificationStatus === 'invalid' && (
            <Card>
              <CardHeader className="text-center">
                <div className="mx-auto w-16 h-16 bg-yellow-100 dark:bg-yellow-900/20 rounded-full flex items-center justify-center mb-4">
                  <AlertCircle className="w-8 h-8 text-yellow-600" />
                </div>
                <CardTitle className="text-2xl text-yellow-800 dark:text-yellow-200">
                  Invalid Verification Link
                </CardTitle>
                <CardDescription>
                  This verification link is not valid
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Alert className="bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800">
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                  <AlertDescription className="text-yellow-800 dark:text-yellow-200">
                    {message}
                  </AlertDescription>
                </Alert>

                <div className="space-y-3">
                  <Button asChild className="w-full">
                    <Link href="/register">
                      Create New Account
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/login">
                      Sign In Instead
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Help Section */}
          <div className="text-center mt-8 space-y-4">
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Need help? Contact our support team at{" "}
              <a href="mailto:support@nchrecruitpro.com" className="text-blue-600 hover:text-blue-700">
                support@nchrecruitpro.com
              </a>
            </div>
            
            <div className="flex justify-center gap-6 text-xs text-gray-400">
              <Link href="/" className="hover:text-gray-600">Home</Link>
              <Link href="/privacy" className="hover:text-gray-600">Privacy</Link>
              <Link href="/terms" className="hover:text-gray-600">Terms</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Loading...</p>
        </div>
      </div>
    }>
      <VerifyEmailContent />
    </Suspense>
  )
}