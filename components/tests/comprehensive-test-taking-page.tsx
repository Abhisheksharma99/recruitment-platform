"use client"

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useTestProgressStore, type TestStep } from '@/lib/stores/test-progress-store'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Camera, Mic, Shield, Clock, User, Mail, AlertTriangle, CheckCircle, Eye, EyeOff, RefreshCw } from 'lucide-react'

interface TestData {
  id: string
  uuid: string
  candidateName: string
  candidateEmail: string
  jobTitle: string
  duration: number
  type: string
  difficulty: string
  questions: Question[]
  instructions: string
  expiresAt: string
  status: string
}

interface Question {
  id: string
  type: 'mcq' | 'coding'
  question: string
  options?: string[]
  correctAnswer?: number
  testCases?: { input: string; output: string }[]
}

interface TestStepProps {
  testId: string
}

export function ComprehensiveTestTakingPage({ testId }: TestStepProps) {
  // Zustand store
  const {
    initializeTest,
    getTestProgress,
    setCurrentStep: setStoreCurrentStep,
    markStepCompleted,
    setEmail: setStoreEmail,
    setEmailVerified,
    setOtpVerified,
    setCameraPermission,
    setMicrophonePermission,
    setIdVerified,
    setTestStarted,
    getNextStep,
    // Test-taking methods
    initializeTestData,
    setCurrentQuestion: setStoreCurrentQuestion,
    saveAnswer,
    setTimeRemaining: setStoreTimeRemaining,
    pauseTest,
    resumeTest,
    completeTest,
    getElapsedTime
  } = useTestProgressStore()

  // Initialize test progress
  useEffect(() => {
    initializeTest(testId)
  }, [testId, initializeTest])

  // Get current progress from store
  const testProgress = getTestProgress(testId)
  const [currentStep, setCurrentStep] = useState<TestStep>('email-verify')
  
  const [testData, setTestData] = useState<TestData | null>(null)
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Update local state when store changes
  useEffect(() => {
    if (testProgress) {
      setCurrentStep(testProgress.currentStep)
      setEmail(testProgress.email)
      setCurrentQuestion(testProgress.currentQuestionIndex)
      setAnswers(testProgress.answers)
      setTimeRemaining(testProgress.timeRemaining)
      setIsTestStarted(!!testProgress.testStartedAt)
    }
  }, [testProgress])

  // Custom setCurrentStep that updates both local state and store
  const updateCurrentStep = useCallback((step: TestStep) => {
    setCurrentStep(step)
    setStoreCurrentStep(testId, step)
  }, [testId, setStoreCurrentStep])
  
  // Test taking state - initialize to default values to avoid hydration mismatch
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [timeRemaining, setTimeRemaining] = useState(0)
  const [isTestStarted, setIsTestStarted] = useState(false)
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const [showImagePreview, setShowImagePreview] = useState(false)
  const [proctoring, setProctoring] = useState({
    camera: false,
    microphone: false,
    screenShare: false,
    idVerified: false
  })

  // Determine the correct current step on component mount
  useEffect(() => {
    if (testProgress) {
      const nextStep = getNextStep(testId)
      if (nextStep !== currentStep) {
        console.log(`📍 Resuming from step: ${nextStep} (was ${currentStep})`)
        updateCurrentStep(nextStep)
      }
      
      // Update proctoring state from store
      setProctoring(prev => ({
        ...prev,
        camera: testProgress.cameraPermissionGranted,
        microphone: testProgress.microphonePermissionGranted,
        idVerified: testProgress.idVerified
      }))
    }
  }, [testProgress, testId, getNextStep, currentStep, updateCurrentStep])

  // Media refs
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // Load test data
  const loadTestData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      console.log('📊 Loading test data for testId:', testId)
      
      const response = await fetch(`/api/public/tests/${testId}`)
      console.log('📊 API response status:', response.status)
      
      if (!response.ok) {
        const errorData = await response.json()
        console.error('📊 API error response:', errorData)
        throw new Error(errorData.error || 'Test not found or expired')
      }
      
      const data = await response.json()
      console.log('📊 Test data received:', data)
      console.log('📊 Questions count:', data?.questions?.length || 0)
      
      setTestData(data)
      
      // Check if test is resumed
      const savedProgress = localStorage.getItem(`test_${testId}_progress`)
      if (savedProgress) {
        const progress = JSON.parse(savedProgress)
        setAnswers(progress.answers || {})
        setCurrentQuestion(progress.currentQuestion || 0)
        setTimeRemaining(progress.timeRemaining || data.duration * 60)
        if (progress.step) {
          setCurrentStep(progress.step)
        }
      } else {
        setTimeRemaining(data.duration * 60) // Convert minutes to seconds
      }
      
      console.log('📊 Test data loaded successfully')
    } catch (err: any) {
      console.error('📊 Error loading test data:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [testId])

  // Load test data when needed (instructions or test-active steps)
  useEffect(() => {
    if ((currentStep === 'instructions' || currentStep === 'test-active') && !testData) {
      console.log('📊 Loading test data for step:', currentStep)
      loadTestData()
    }
  }, [currentStep, testData, loadTestData])

  // Timer management
  useEffect(() => {
    if (isTestStarted && timeRemaining > 0) {
      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          const newTime = prev - 1
          
          if (newTime <= 0) {
            handleTestSubmit(true) // Auto-submit
            return 0
          }
          return newTime
        })
      }, 1000)
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
    }
  }, [isTestStarted, timeRemaining])

  // Update store when timeRemaining changes (separate from timer to avoid setState during render)
  useEffect(() => {
    if (isTestStarted && timeRemaining >= 0) {
      setStoreTimeRemaining(testId, timeRemaining)
    }
  }, [timeRemaining, isTestStarted, testId, setStoreTimeRemaining])

  // Save progress to localStorage
  const saveProgress = (currentTime?: number) => {
    const progress = {
      answers,
      currentQuestion,
      timeRemaining: currentTime ?? timeRemaining,
      step: currentStep,
      lastSaved: new Date().toISOString()
    }
    localStorage.setItem(`test_${testId}_progress`, JSON.stringify(progress))
  }

  // Email verification
  const handleEmailVerification = async () => {
    try {
      setLoading(true)
      setError('')
      
      const response = await fetch(`/api/tests/${testId}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })
      
      if (!response.ok) {
        throw new Error('Email verification failed')
      }
      
      // Update store
      setStoreEmail(testId, email)
      setEmailVerified(testId, true)
      markStepCompleted(testId, 'email-verify')
      
      setSuccess('OTP sent to your email. Please check your inbox.')
      updateCurrentStep('otp-verify')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // OTP verification
  const handleOTPVerification = async () => {
    try {
      setLoading(true)
      setError('')
      
      const response = await fetch(`/api/tests/${testId}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      })
      
      if (!response.ok) {
        throw new Error('Invalid OTP')
      }
      
      // Update store
      setOtpVerified(testId, true)
      markStepCompleted(testId, 'otp-verify')
      
      await loadTestData()
      updateCurrentStep('permissions')
      setSuccess('Email verified successfully!')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Request permissions
  const requestPermissions = async () => {
    try {
      setError('')
      
      // Request camera and microphone
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      })
      
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      
      setProctoring(prev => ({
        ...prev,
        camera: true,
        microphone: true
      }))

      // Update store
      setCameraPermission(testId, true)
      setMicrophonePermission(testId, true)
      markStepCompleted(testId, 'permissions')
      
      setSuccess('Camera and microphone access granted!')
      updateCurrentStep('id-verification')
    } catch (err: any) {
      setError('Camera and microphone access is required to proceed with the test.')
    }
  }

  // Ensure video stream is connected when component mounts or step changes
  useEffect(() => {
    if (streamRef.current && videoRef.current && currentStep === 'id-verification') {
      console.log('🔄 Attempting to reconnect video stream...')
      console.log('Stream tracks:', streamRef.current.getTracks().map(t => t.kind))
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(e => console.log('Video play error:', e))
      console.log('✅ Video stream reconnected to video element')
    }
  }, [currentStep])

  // Also connect stream when video element loads
  const handleVideoLoadedMetadata = () => {
    console.log('📹 Video metadata loaded')
    if (streamRef.current && videoRef.current) {
      if (!videoRef.current.srcObject) {
        videoRef.current.srcObject = streamRef.current
        console.log('📹 Video stream connected on metadata load')
      }
      videoRef.current.play().catch(e => console.log('Video play error:', e))
    }
  }

  // Manual reconnection function
  const reconnectCamera = async () => {
    console.log('🔌 Manual camera reconnection...')
    if (streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current
      try {
        await videoRef.current.play()
        console.log('✅ Camera reconnected successfully')
        setError('')
      } catch (e) {
        console.error('❌ Failed to play video:', e)
        setError('Failed to display camera feed. Please refresh the page.')
      }
    }
  }

  // Capture ID photo
  const captureIdPhoto = async () => {
    console.log('🔍 Capture ID photo clicked')
    
    if (!videoRef.current || !canvasRef.current) {
      console.log('❌ Missing video or canvas ref')
      setError('Camera not ready. Please refresh the page.')
      return
    }

    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    if (!context) {
      console.log('❌ Could not get canvas context')
      setError('Canvas not available. Please try again.')
      return
    }

    setError('') // Clear any previous errors
    console.log('📸 Starting photo capture...')

    canvas.width = videoRef.current.videoWidth
    canvas.height = videoRef.current.videoHeight
    context.drawImage(videoRef.current, 0, 0)
    
    // Convert to base64 for preview
    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.8)
    setCapturedImage(imageDataUrl)
    setShowImagePreview(true)
    
    console.log('📸 Photo captured, showing preview')
  }

  // Confirm and upload the captured photo
  const confirmIdPhoto = async () => {
    if (!capturedImage) return
    
    try {
      setLoading(true)
      console.log('📦 Converting and uploading confirmed photo...')
      
      // Convert base64 to blob
      const response = await fetch(capturedImage)
      const blob = await response.blob()
      
      const formData = new FormData()
      formData.append('idPhoto', blob, 'id-verification.jpg')
      formData.append('testId', testId)
      
      const uploadResponse = await fetch(`/api/tests/${testId}/verify-id`, {
        method: 'POST',
        body: formData
      })
      
      const result = await uploadResponse.json()
      console.log('📊 API response:', uploadResponse.status, result)
      
      if (uploadResponse.ok) {
        setProctoring(prev => ({ ...prev, idVerified: true }))
        
        // Update store
        setIdVerified(testId, true)
        markStepCompleted(testId, 'id-verification')
        
        setSuccess('ID verification completed!')
        setShowImagePreview(false)
        setCapturedImage(null)
        setTimeout(() => updateCurrentStep('instructions'), 1500)
      } else {
        setError(result.error || 'ID verification failed. Please try again.')
      }
    } catch (err) {
      console.error('💥 Upload error:', err)
      setError('Failed to upload ID photo. Please check your connection.')
    } finally {
      setLoading(false)
    }
  }

  // Retake the photo
  const retakePhoto = () => {
    setCapturedImage(null)
    setShowImagePreview(false)
    setError('')
  }

  // Start test
  const startTest = () => {
    setIsTestStarted(true)
    
    // Initialize test data in store with total time
    if (testData && testData.duration) {
      const totalTimeInSeconds = testData.duration * 60 // Convert minutes to seconds
      initializeTestData(testId, totalTimeInSeconds)
      if (timeRemaining === 0) {
        setTimeRemaining(totalTimeInSeconds)
      }
    }
    
    // Update store
    setTestStarted(testId)
    markStepCompleted(testId, 'instructions')
    
    updateCurrentStep('test-active')
    saveProgress()
  }

  // Handle answer change
  const handleAnswerChange = (questionId: string, answer: any) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }))
    
    // Save to both local storage and Zustand store
    saveProgress()
    saveAnswer(testId, questionId, answer)
  }

  // Submit test
  const handleTestSubmit = async (autoSubmit = false) => {
    try {
      setLoading(true)
      
      const response = await fetch(`/api/tests/${testId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          answers,
          autoSubmit,
          timeSpent: (testData!.duration * 60) - timeRemaining
        })
      })
      
      if (response.ok) {
        // Complete test in store
        completeTest(testId)
        updateCurrentStep('completed')
        localStorage.removeItem(`test_${testId}_progress`)
        
        // Stop media streams
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop())
        }
      } else {
        setError('Failed to submit test. Please try again.')
      }
    } catch (err) {
      setError('Failed to submit test.')
    } finally {
      setLoading(false)
    }
  }

  // Format time
  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  // Progress percentage
  const progressPercentage = testData ? ((currentQuestion + 1) / testData.questions.length) * 100 : 0

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  // Email Verification Step
  if (currentStep === 'email-verify') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
        <div className="w-full max-w-lg">
          <Card className="shadow-2xl border-0">
            <CardHeader className="text-center pb-8 pt-8">
              {/* Company Logo Placeholder */}
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center">
                <Shield className="w-10 h-10 text-white" />
              </div>
              
              <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Technical Assessment Portal
              </CardTitle>
              <CardDescription className="text-gray-600 mt-2 text-base">
                {testData?.jobTitle ? (
                  <>Secure access for <span className="font-semibold text-gray-800">{testData.jobTitle}</span> position</>
                ) : (
                  'Please verify your email to access your assigned assessment'
                )}
              </CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-6 px-8 pb-8">
              {/* Test Information Card */}
              {testData && (
                <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <h3 className="font-semibold text-gray-800 mb-2 flex items-center">
                    <User className="w-4 h-4 mr-2 text-blue-600" />
                    Assessment Details
                  </h3>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex justify-between">
                      <span>Position:</span>
                      <span className="font-medium text-gray-800">{testData.jobTitle}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Duration:</span>
                      <span className="font-medium text-gray-800">{testData.duration} minutes</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Type:</span>
                      <Badge variant="outline" className="text-xs">
                        {testData?.type?.toUpperCase() || 'ASSESSMENT'}
                      </Badge>
                    </div>
                    {testData.assignedByName && (
                      <div className="flex justify-between">
                        <span>Assigned by:</span>
                        <span className="font-medium text-gray-800">{testData.assignedByName}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {error && (
                <Alert variant="destructive" className="border-red-200">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              {success && (
                <Alert className="border-green-200 bg-green-50">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">{success}</AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-gray-700 font-medium">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your registered email address"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      setStoreEmail(testId, e.target.value)
                    }}
                    disabled={loading}
                    className="h-12 text-base border-gray-300 focus:border-blue-500 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500">
                    Use the same email address that received the test invitation
                  </p>
                </div>
                
                <Button 
                  onClick={handleEmailVerification}
                  disabled={!email || loading}
                  className="w-full h-12 text-base font-medium bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg"
                >
                  {loading ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Sending verification...
                    </div>
                  ) : (
                    <>
                      <Mail className="w-5 h-5 mr-2" />
                      Send Verification Code
                    </>
                  )}
                </Button>
              </div>

              {/* Security Notice */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start">
                  <Shield className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h4 className="text-sm font-medium text-yellow-800">Security Notice</h4>
                    <p className="text-xs text-yellow-700 mt-1">
                      This assessment is protected by email verification. A secure code will be sent to your registered email address.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Additional Info */}
          <div className="text-center mt-6 text-sm text-gray-500">
            <p>Having trouble? Contact the recruitment team for assistance.</p>
          </div>
        </div>
      </div>
    )
  }

  // OTP Verification Step
  if (currentStep === 'otp-verify') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 flex items-center justify-center p-4">
        <div className="w-full max-w-lg">
          <Card className="shadow-2xl border-0">
            <CardHeader className="text-center pb-8 pt-8">
              {/* Success Icon */}
              <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center">
                <Mail className="w-10 h-10 text-white" />
              </div>
              
              <CardTitle className="text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent">
                Email Verification
              </CardTitle>
              <CardDescription className="text-gray-600 mt-2 text-base">
                We've sent a 6-digit verification code to
              </CardDescription>
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 mt-3">
                <p className="font-semibold text-green-800 break-all">{email}</p>
              </div>
            </CardHeader>
            
            <CardContent className="space-y-6 px-8 pb-8">
              {error && (
                <Alert variant="destructive" className="border-red-200">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              
              {success && (
                <Alert className="border-green-200 bg-green-50">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">{success}</AlertDescription>
                </Alert>
              )}
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="otp" className="text-gray-700 font-medium">
                    Verification Code
                  </Label>
                  <Input
                    id="otp"
                    type="text"
                    placeholder="Enter 6-digit code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    disabled={loading}
                    maxLength={6}
                    className="h-12 text-center text-2xl font-mono tracking-widest border-gray-300 focus:border-green-500 focus:ring-green-500"
                  />
                  <p className="text-xs text-gray-500 text-center">
                    Enter the 6-digit code from your email
                  </p>
                </div>
                
                <Button 
                  onClick={handleOTPVerification}
                  disabled={!otp || otp.length !== 6 || loading}
                  className="w-full h-12 text-base font-medium bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 shadow-lg"
                >
                  {loading ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Verifying...
                    </div>
                  ) : (
                    <>
                      <CheckCircle className="w-5 h-5 mr-2" />
                      Verify Code
                    </>
                  )}
                </Button>
              </div>

              {/* Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-500">or</span>
                </div>
              </div>

              {/* Resend Button */}
              <Button 
                variant="outline"
                onClick={handleEmailVerification}
                disabled={loading}
                className="w-full h-12 border-gray-300 hover:border-gray-400"
              >
                <Mail className="w-4 h-4 mr-2" />
                Resend Verification Code
              </Button>

              {/* Help Text */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start">
                  <Eye className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                  <div>
                    <h4 className="text-sm font-medium text-blue-800">Can't find the email?</h4>
                    <ul className="text-xs text-blue-700 mt-1 space-y-1">
                      <li>• Check your spam/junk folder</li>
                      <li>• Verify you entered the correct email address</li>
                      <li>• Wait a few minutes for delivery</li>
                      <li>• Click "Resend" if needed</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Back Button */}
              <Button 
                variant="ghost"
                onClick={() => setCurrentStep('email-verify')}
                className="w-full text-gray-600 hover:text-gray-800"
              >
                ← Change Email Address
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Permissions Step
  if (currentStep === 'permissions') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <Camera className="w-12 h-12 text-blue-600 mx-auto mb-4" />
            <CardTitle>Permission Required</CardTitle>
            <CardDescription>
              We need access to your camera and microphone for test monitoring
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Camera className="w-5 h-5" />
                  <span>Camera Access</span>
                </div>
                <Badge variant={proctoring.camera ? "default" : "secondary"}>
                  {proctoring.camera ? "Granted" : "Required"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Mic className="w-5 h-5" />
                  <span>Microphone Access</span>
                </div>
                <Badge variant={proctoring.microphone ? "default" : "secondary"}>
                  {proctoring.microphone ? "Granted" : "Required"}
                </Badge>
              </div>
            </div>
            <Button 
              onClick={requestPermissions}
              disabled={proctoring.camera && proctoring.microphone}
              className="w-full"
            >
              Grant Permissions
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // ID Verification Step
  if (currentStep === 'id-verification') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-cyan-50 p-4">
        <Card className="w-full max-w-2xl shadow-2xl border-0">
          <CardHeader className="text-center pb-6 pt-8">
            <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-full flex items-center justify-center">
              <User className="w-10 h-10 text-white" />
            </div>
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
              Identity Verification
            </CardTitle>
            <CardDescription className="text-gray-600 mt-2 text-base">
              Position your government-issued ID within the frame and ensure it's clearly visible
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-8 pb-8">
            {error && (
              <Alert variant="destructive" className="border-red-200">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert className="border-green-200 bg-green-50">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">{success}</AlertDescription>
              </Alert>
            )}
            
            {/* Camera Preview with Overlay or Image Preview */}
            <div className="relative">
              {!showImagePreview ? (
                <>
                  {/* Live Camera Feed */}
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    onLoadedMetadata={handleVideoLoadedMetadata}
                    className="w-full h-80 bg-gray-900 rounded-lg object-cover"
                  />
                  
                  {/* ID Frame Overlay - Using CSS mask for proper transparency */}
                  <div className="absolute inset-0 pointer-events-none">
                    {/* Darkened overlay with hole cut out for ID area */}
                    <div 
                      className="absolute inset-0 bg-black bg-opacity-40"
                      style={{
                        maskImage: 'radial-gradient(ellipse 140px 90px at center, transparent 99%, black 100%)',
                        WebkitMaskImage: 'radial-gradient(ellipse 140px 90px at center, transparent 99%, black 100%)'
                      }}
                    ></div>
                    
                    {/* ID Frame Guide */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="relative">
                        {/* Frame border only (no background) */}
                        <div className="w-64 h-40 border-4 border-yellow-400 rounded-lg relative">
                          
                          {/* Label */}
                          <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 z-10">
                            <div className="bg-yellow-400 text-black rounded-full px-4 py-2 font-semibold shadow-lg">
                              <p className="text-sm font-bold">📋 Position ID Here</p>
                            </div>
                          </div>
                          
                          {/* Corner guides */}
                          <div className="absolute -top-2 -left-2 w-6 h-6 border-l-4 border-t-4 border-yellow-400 rounded-tl-lg bg-yellow-400"></div>
                          <div className="absolute -top-2 -right-2 w-6 h-6 border-r-4 border-t-4 border-yellow-400 rounded-tr-lg bg-yellow-400"></div>
                          <div className="absolute -bottom-2 -left-2 w-6 h-6 border-l-4 border-b-4 border-yellow-400 rounded-bl-lg bg-yellow-400"></div>
                          <div className="absolute -bottom-2 -right-2 w-6 h-6 border-r-4 border-b-4 border-yellow-400 rounded-br-lg bg-yellow-400"></div>
                          
                          {/* Center crosshair for better alignment */}
                          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                            <div className="w-8 h-0.5 bg-yellow-400"></div>
                            <div className="w-0.5 h-8 bg-yellow-400 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-4"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Image Preview */
                <div className="w-full h-80 bg-gray-900 rounded-lg overflow-hidden relative">
                  <img 
                    src={capturedImage || ''} 
                    alt="Captured ID" 
                    className="w-full h-full object-cover"
                  />
                  
                  {/* Preview Overlay */}
                  
                </div>
              )}
              
              <canvas
                ref={canvasRef}
                className="hidden"
              />
            </div>
            
            {/* Instructions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start">
                <Camera className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
                <div>
                  <h4 className="text-sm font-medium text-blue-800">Photo Guidelines</h4>
                  <ul className="text-xs text-blue-700 mt-2 space-y-1">
                    <li>• Hold your ID within the frame shown above</li>
                    <li>• Ensure all text and details are clearly visible</li>
                    <li>• Avoid glare or shadows on the ID</li>
                    <li>• Keep your face visible alongside the ID</li>
                  </ul>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-3">
              {!showImagePreview ? (
                <>
                  {/* Capture Button */}
                  <Button 
                    onClick={captureIdPhoto}
                    disabled={!proctoring.camera || proctoring.idVerified || loading}
                    className="flex-1 h-12 text-base font-medium bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-lg"
                  >
                    <Camera className="w-5 h-5 mr-2" />
                    {proctoring.idVerified ? 'ID Captured' : 'Capture ID Photo'}
                  </Button>
                  
                  {!proctoring.idVerified && (
                    <Button 
                      onClick={reconnectCamera}
                      variant="outline"
                      className="h-12 text-base font-medium border-2 border-indigo-300 text-indigo-600 hover:bg-indigo-50"
                    >
                      <RefreshCw className="w-5 h-5 mr-2" />
                      Fix Camera
                    </Button>
                  )}
                </>
              ) : (
                <>
                  {/* Preview Buttons */}
                  <Button 
                    onClick={confirmIdPhoto}
                    disabled={loading}
                    className="flex-1 h-12 text-base font-medium bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700 shadow-lg"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-5 h-5 mr-2" />
                        Looks Good - Confirm
                      </>
                    )}
                  </Button>
                  
                  <Button 
                    onClick={retakePhoto}
                    variant="outline"
                    disabled={loading}
                    className="flex-1 h-12 text-base font-medium border-2 border-red-300 text-red-600 hover:bg-red-50"
                  >
                    <RefreshCw className="w-5 h-5 mr-2" />
                    Retake Photo
                  </Button>
                </>
              )}
              
              {proctoring.idVerified && (
                <Button 
                  onClick={() => updateCurrentStep('instructions')}
                  className="flex-1 h-12 text-base font-medium bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700"
                >
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Continue
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Instructions Step
  if (currentStep === 'instructions') {
    if (!testData) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <Card className="w-full max-w-md text-center">
            <CardContent className="pt-6">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
              <h3 className="text-lg font-semibold text-gray-900">Loading Test Data...</h3>
              <p className="text-gray-600 mt-2">Please wait while we prepare your assessment.</p>
            </CardContent>
          </Card>
        </div>
      )
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Test Instructions</CardTitle>
            <CardDescription>
              {testData?.jobTitle || 'Position'} - {testData?.type?.toUpperCase() || 'Assessment'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <Clock className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <div className="font-semibold">{testData.duration} minutes</div>
                <div className="text-sm text-gray-500">Total Time</div>
              </div>
              <div className="text-center">
                <div className="font-semibold">{testData.questions.length}</div>
                <div className="text-sm text-gray-500">Questions</div>
              </div>
              <div className="text-center">
                <Badge variant="outline" className="text-lg px-3 py-1">
                  {testData.difficulty}
                </Badge>
                <div className="text-sm text-gray-500 mt-1">Difficulty</div>
              </div>
            </div>
            
            <Separator />
            
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Important Guidelines:</h3>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                  <span>You can navigate between questions freely</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                  <span>Your progress is saved automatically</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                  <span>You can resume the test if disconnected</span>
                </li>
                <li className="flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5" />
                  <span>Do not close the browser or navigate away</span>
                </li>
                <li className="flex items-start space-x-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5" />
                  <span>Test will auto-submit when time expires</span>
                </li>
              </ul>
            </div>
            
            {testData.instructions && (
              <>
                <Separator />
                <div>
                  <h3 className="font-semibold text-lg mb-2">Special Instructions:</h3>
                  <div className="bg-blue-50 p-4 rounded-lg text-sm">
                    {testData.instructions}
                  </div>
                </div>
              </>
            )}
            
            <Button 
              onClick={startTest}
              size="lg"
              className="w-full"
            >
              Start Test
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Active Test Step
  if (currentStep === 'test-active') {
    if (!testData) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <Card className="w-full max-w-md text-center">
            <CardContent className="pt-6">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
              <h3 className="text-lg font-semibold text-gray-900">Loading Test Questions...</h3>
              <p className="text-gray-600 mt-2">Please wait while we load your assessment.</p>
            </CardContent>
          </Card>
        </div>
      )
    }
    
    if (!isTestStarted) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <Card className="w-full max-w-md text-center">
            <CardContent className="pt-6">
              <h3 className="text-lg font-semibold text-gray-900">Test Not Started</h3>
              <p className="text-gray-600 mt-2">Please start the test from the instructions page.</p>
              <Button 
                onClick={() => updateCurrentStep('instructions')} 
                className="mt-4"
              >
                Go to Instructions
              </Button>
            </CardContent>
          </Card>
        </div>
      )
    }
    const question = testData?.questions?.[currentQuestion]
    
    if (!question) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
          <Card className="w-full max-w-md text-center">
            <CardContent className="pt-6">
              <h3 className="text-lg font-semibold text-gray-900">No Questions Available</h3>
              <p className="text-gray-600 mt-2">This test doesn't have any questions configured.</p>
              <Button 
                onClick={() => updateCurrentStep('instructions')} 
                className="mt-4"
              >
                Go Back
              </Button>
            </CardContent>
          </Card>
        </div>
      )
    }
    
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white shadow-sm border-b sticky top-0 z-50">
          <div className="max-w-4xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <h1 className="text-xl font-semibold">{testData.jobTitle}</h1>
                <Badge variant="outline">{testData.difficulty}</Badge>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-sm text-gray-500">
                  Question {currentQuestion + 1} of {testData.questions.length}
                </div>
                <div className={`flex items-center space-x-2 px-3 py-1 rounded-lg ${
                  timeRemaining < 300 ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                }`}>
                  <Clock className="w-4 h-4" />
                  <span className="font-mono">{formatTime(timeRemaining)}</span>
                </div>
              </div>
            </div>
            <Progress value={progressPercentage} className="mt-2" />
          </div>
        </div>

        <div className="max-w-4xl mx-auto p-4">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Question Panel */}
            <div className="lg:col-span-3">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">
                      Question {currentQuestion + 1}
                    </CardTitle>
                    <Badge variant={question?.type === 'mcq' ? 'default' : 'secondary'}>
                      {question?.type?.toUpperCase() || 'QUESTION'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="prose max-w-none">
                    <p className="text-gray-700 leading-relaxed">{question.question}</p>
                  </div>

                  {question?.type === 'mcq' && question?.options && (
                    <RadioGroup
                      value={answers[question.id]?.toString() || ""}
                      onValueChange={(value) => handleAnswerChange(question.id, parseInt(value))}
                    >
                      {question.options.map((option, index) => (
                        <div key={index} className="flex items-center space-x-2">
                          <RadioGroupItem value={index.toString()} id={`option-${index}`} />
                          <Label htmlFor={`option-${index}`} className="flex-1 cursor-pointer">
                            {option}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  )}

                  {question?.type === 'coding' && (
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="code">Your Solution:</Label>
                        <Textarea
                          id="code"
                          placeholder="Write your code here..."
                          value={answers[question.id] || ''}
                          onChange={(e) => handleAnswerChange(question.id, e.target.value)}
                          rows={12}
                          className="font-mono text-sm"
                        />
                      </div>
                      
                      {question.testCases && question.testCases.length > 0 && (
                        <div className="space-y-2">
                          <Label>Test Cases:</Label>
                          {question.testCases.map((testCase, index) => (
                            <div key={index} className="bg-gray-50 p-3 rounded-lg text-sm">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <strong>Input:</strong> <code>{testCase.input}</code>
                                </div>
                                <div>
                                  <strong>Expected Output:</strong> <code>{testCase.output}</code>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Navigation Panel */}
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Navigation</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-5 gap-2">
                    {testData?.questions?.map((_, index) => (
                      <Button
                        key={index}
                        variant={currentQuestion === index ? "default" : answers[testData?.questions?.[index]?.id] ? "outline" : "ghost"}
                        size="sm"
                        onClick={() => {
                          setCurrentQuestion(index)
                          setStoreCurrentQuestion(testId, index)
                        }}
                        className={`w-10 h-10 ${
                          answers[testData?.questions?.[index]?.id] ? 'bg-green-100 hover:bg-green-200' : ''
                        }`}
                      >
                        {index + 1}
                      </Button>
                    ))}
                  </div>
                  
                  <Separator />
                  
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                      disabled={currentQuestion === 0}
                      className="flex-1"
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentQuestion(Math.min(testData.questions.length - 1, currentQuestion + 1))}
                      disabled={currentQuestion === testData.questions.length - 1}
                      className="flex-1"
                    >
                      Next
                    </Button>
                  </div>

                  <Button
                    onClick={() => handleTestSubmit()}
                    className="w-full"
                    variant="destructive"
                  >
                    Submit Test
                  </Button>
                </CardContent>
              </Card>

              {/* Proctoring Status */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Monitoring Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2">
                      <Camera className="w-4 h-4" />
                      <span>Camera</span>
                    </div>
                    <Badge variant={proctoring.camera ? "default" : "destructive"} className="text-xs">
                      {proctoring.camera ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2">
                      <Mic className="w-4 h-4" />
                      <span>Audio</span>
                    </div>
                    <Badge variant={proctoring.microphone ? "default" : "destructive"} className="text-xs">
                      {proctoring.microphone ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Completed Step
  if (currentStep === 'completed') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
            <CardTitle className="text-2xl">Test Completed!</CardTitle>
            <CardDescription>
              Your test has been submitted successfully
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="text-2xl font-bold text-green-600">
                {Object.keys(answers).length} / {testData?.questions.length || 0}
              </div>
              <div className="text-sm text-gray-500">Questions Answered</div>
            </div>
            <p className="text-sm text-gray-600">
              Thank you for taking the assessment. You will be notified of the results soon.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return null
}