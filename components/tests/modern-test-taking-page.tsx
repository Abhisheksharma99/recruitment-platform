"use client"

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useTestProgressStore, type TestStep } from '@/lib/stores/test-progress-store'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { 
  Camera, 
  Mic, 
  Shield, 
  Clock, 
  User, 
  Mail, 
  AlertTriangle, 
  CheckCircle, 
  Eye, 
  EyeOff, 
  RefreshCw,
  ArrowRight,
  Video,
  VideoOff,
  AlertCircle,
  FileText,
  Code,
  Trophy,
  Target
} from 'lucide-react'
import { toast } from 'sonner'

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
  points?: number
}

interface TestStepProps {
  testId: string
}

interface TestCompletionStats {
  totalQuestions: number
  answeredQuestions: number
  mcqAnswered: number
  codingAnswered: number
  totalPoints: number
  timeSpent: number
}

export function ModernTestTakingPage({ testId }: TestStepProps) {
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
    initializeTestData,
    setCurrentQuestion: setStoreCurrentQuestion,
    saveAnswer,
    setTimeRemaining: setStoreTimeRemaining,
    pauseTest,
    resumeTest,
    completeTest,
    getElapsedTime
  } = useTestProgressStore()

  // State management
  const [testData, setTestData] = useState<TestData | null>(null)
  const [currentStep, setCurrentStep] = useState<TestStep>('email-verify')
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [timeRemaining, setTimeRemaining] = useState(0)
  const [isTestStarted, setIsTestStarted] = useState(false)
  const [isTestCompleted, setIsTestCompleted] = useState(false)
  
  // UI state
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // Video monitoring
  const [isVideoActive, setIsVideoActive] = useState(false)
  const [videoWarning, setVideoWarning] = useState('')
  const [isUserVisible, setIsUserVisible] = useState(true)
  const [windowFocused, setWindowFocused] = useState(true)
  const [tabChangeCount, setTabChangeCount] = useState(0)
  const [copyAttempts, setCopyAttempts] = useState(0)
  
  // Refs
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const visibilityCheckRef = useRef<NodeJS.Timeout | null>(null)

  // Initialize test
  useEffect(() => {
    initializeTest(testId)
  }, [testId, initializeTest])

  // Get test progress
  const testProgress = getTestProgress(testId)

  // Update state from store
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
    const loadTestData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      
      const response = await fetch(`/api/public/tests/${testId}`)
      if (!response.ok) {
        throw new Error('Test not found or expired')
      }
      
      const data = await response.json()
      setTestData(data)
      initializeTestData(testId, data.duration * 60) // Convert to seconds
      setTimeRemaining(data.duration * 60) // Convert to seconds
      
      console.log('✅ Test data loaded:', data)
    } catch (err: any) {
      setError(err.message || 'Failed to load test')
      console.error('❌ Test data loading error:', err)
    } finally {
      setLoading(false)
    }
  }, [testId, initializeTestData])

    // Initialize video monitoring
  const startVideoMonitoring = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 320, 
          height: 240,
          frameRate: 15 
        }, 
        audio: true 
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play() // Ensure video plays
        streamRef.current = stream
        setIsVideoActive(true)
        
        // Start visibility checking
        visibilityCheckRef.current = setInterval(() => {
          checkUserVisibility()
        }, 2000)
      }
    } catch (err) {
      console.error('Camera access failed:', err)
      toast.error("Camera access is required for test monitoring")
    }
  }, [])

  // Load test data early for the email verification display
  useEffect(() => {
    loadTestData()
  }, [loadTestData])

  // Restart video monitoring if needed after page refresh
  useEffect(() => {
    if (testProgress?.cameraPermissionGranted && !isVideoActive && 
        ['id-verification', 'instructions', 'test-active'].includes(testProgress.currentStep)) {
      startVideoMonitoring()
    }
  }, [testProgress, isVideoActive, startVideoMonitoring])

  // Enhanced monitoring: window focus, visibility change, and copy/paste prevention
  useEffect(() => {
    const handleFocus = () => {
      setWindowFocused(true)
      setVideoWarning('')
    }
    
    const handleBlur = () => {
      setWindowFocused(false)
      if (isTestStarted && !isTestCompleted) {
        setTabChangeCount(prev => prev + 1)
        toast.error("🚨 Tab change detected! Stay on the test window")
        setVideoWarning("⚠️ Window focus lost - return to test immediately")
      }
    }
    
    const handleVisibilityChange = () => {
      if (document.hidden && isTestStarted && !isTestCompleted) {
        setTabChangeCount(prev => prev + 1)
        toast.error("🚨 Tab switching detected! This is being monitored")
        setVideoWarning("⚠️ Tab switching detected - stay on test window")
      }
    }
    
    const handleCopy = (e: ClipboardEvent) => {
      if (isTestStarted && !isTestCompleted) {
        e.preventDefault()
        setCopyAttempts(prev => prev + 1)
        toast.error("🚫 Copy operation blocked! This attempt has been logged")
        setVideoWarning("⚠️ Copy attempt detected and blocked")
      }
    }
    
    const handlePaste = (e: ClipboardEvent) => {
      if (isTestStarted && !isTestCompleted) {
        e.preventDefault()
        setCopyAttempts(prev => prev + 1)
        toast.error("🚫 Paste operation blocked! This attempt has been logged")
        setVideoWarning("⚠️ Paste attempt detected and blocked")
      }
    }
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTestStarted && !isTestCompleted) {
        // Block common copy/paste shortcuts
        if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'v' || e.key === 'x')) {
          e.preventDefault()
          setCopyAttempts(prev => prev + 1)
          toast.error("🚫 Copy/Paste shortcuts blocked! This attempt has been logged")
          setVideoWarning("⚠️ Copy/Paste shortcut blocked")
        }
        
        // Block right-click context menu
        if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I')) {
          e.preventDefault()
          toast.error("🚫 Developer tools access blocked!")
        }
      }
    }
    
    const handleContextMenu = (e: MouseEvent) => {
      if (isTestStarted && !isTestCompleted) {
        e.preventDefault()
        toast.error("🚫 Right-click is disabled during the test")
      }
    }
    
    window.addEventListener('focus', handleFocus)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    document.addEventListener('copy', handleCopy)
    document.addEventListener('paste', handlePaste)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('contextmenu', handleContextMenu)
    
    return () => {
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      document.removeEventListener('copy', handleCopy)
      document.removeEventListener('paste', handlePaste)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('contextmenu', handleContextMenu)
    }
  }, [isTestStarted, isTestCompleted])


  // Check user visibility using basic face detection
  const checkUserVisibility = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return
    
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx) return
    
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)
    
    // Simple brightness check to detect if user is visible
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data
    let brightness = 0
    
    for (let i = 0; i < data.length; i += 4) {
      brightness += (data[i] + data[i + 1] + data[i + 2]) / 3
    }
    
    brightness = brightness / (canvas.width * canvas.height)
    
    const wasVisible = isUserVisible
    const nowVisible = brightness > 50 // Threshold for visibility
    
    setIsUserVisible(nowVisible)
    
    if (wasVisible && !nowVisible && isTestStarted && !isTestCompleted) {
      setVideoWarning("🚨 You are not visible in the camera! Stay in view")
      toast.error("🚨 Camera visibility lost! Please stay visible in the camera frame")
    } else if (!wasVisible && nowVisible) {
      setVideoWarning("")
      toast.success("✅ Camera visibility restored")
    }
  }, [isUserVisible, isTestStarted, isTestCompleted])

  // Timer management
  useEffect(() => {
    if (isTestStarted && timeRemaining > 0 && !isTestCompleted) {
      timerRef.current = setTimeout(() => {
        const newTime = timeRemaining - 1
        setTimeRemaining(newTime)
        setStoreTimeRemaining(testId, newTime)
        
        // Auto-submit when time runs out
        if (newTime <= 0) {
          handleSubmitTest()
        }
      }, 1000)
    }
    
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [isTestStarted, timeRemaining, isTestCompleted, testId, setStoreTimeRemaining])

  // Format time display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  // Handle answer selection
  const handleAnswerChange = (questionId: string, answer: any) => {
    const newAnswers = { ...answers, [questionId]: answer }
    setAnswers(newAnswers)
    saveAnswer(testId, questionId, answer)
  }

  // Navigate to next question (one-way only)
  const goToNextQuestion = () => {
    if (testData && currentQuestion < testData.questions.length - 1) {
      const nextIndex = currentQuestion + 1
      setCurrentQuestion(nextIndex)
      setStoreCurrentQuestion(testId, nextIndex)
    }
  }

  // Calculate test completion stats
  const getCompletionStats = (): TestCompletionStats => {
    if (!testData) return {
      totalQuestions: 0,
      answeredQuestions: 0,
      mcqAnswered: 0,
      codingAnswered: 0,
      totalPoints: 0,
      timeSpent: 0
    }

    const answeredQuestions = Object.keys(answers).length
    const mcqAnswered = testData.questions.filter(q => 
      q.type === 'mcq' && answers[q.id] !== undefined
    ).length
    const codingAnswered = testData.questions.filter(q => 
      q.type === 'coding' && answers[q.id] !== undefined
    ).length
    const totalPoints = testData.questions.reduce((sum, q) => sum + (q.points || 5), 0)
    const timeSpent = (testData.duration * 60) - timeRemaining

    return {
      totalQuestions: testData.questions.length,
      answeredQuestions,
      mcqAnswered,
      codingAnswered,
      totalPoints,
      timeSpent
    }
  }

  // Handle test submission
  const handleSubmitTest = async () => {
    if (!testData) return
    
    setIsSubmitting(true)
    try {
      const timeSpent = (testData.duration * 60) - timeRemaining
      
      const response = await fetch(`/api/tests/${testId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers,
          timeSpent,
          completed: true,
          monitoringData: {
            tabChangeCount,
            copyAttempts,
            windowFocusLost: !windowFocused,
            cameraVisibilityIssues: !isUserVisible
          }
        })
      })

      if (!response.ok) {
        throw new Error('Failed to submit test')
      }

      // Stop video monitoring
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop())
        setIsVideoActive(false)
      }
      
      if (visibilityCheckRef.current) {
        clearInterval(visibilityCheckRef.current)
      }
      
      completeTest(testId)
      setIsTestCompleted(true)
      setShowConfirmSubmit(false)
      toast.success("Test submitted successfully!")
      
    } catch (err: any) {
      toast.error(err.message || "Failed to submit test")
      console.error('Test submission error:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Email verification
  const handleEmailSubmit = async () => {
    if (!email) {
      setError('Please enter your email address')
      return
    }
    
    setLoading(true)
    try {
      const response = await fetch(`/api/tests/${testId}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Email verification failed')
      }
      
      setStoreEmail(testId, email)
      setEmailVerified(testId, true)
      setStoreCurrentStep(testId, 'otp-verify')
      setSuccess('OTP sent to your email!')
      setError('')
    } catch (err: any) {
      setError(err.message || 'Email verification failed')
    } finally {
      setLoading(false)
    }
  }

  // OTP verification  
  const handleOTPSubmit = async () => {
    if (!otp || otp.length !== 6) {
      setError('Please enter the 6-digit OTP')
      return
    }
    
    setLoading(true)
    try {
      const response = await fetch(`/api/tests/${testId}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'OTP verification failed')
      }
      
      setOtpVerified(testId, true)
      setStoreCurrentStep(testId, 'permissions')
      setSuccess('Email verified successfully!')
      setError('')
    } catch (err: any) {
      setError(err.message || 'OTP verification failed')
    } finally {
      setLoading(false)
    }
  }

  // Camera setup
  const handleCameraSetup = async () => {
    try {
      await startVideoMonitoring()
      setCameraPermission(testId, true)
      setMicrophonePermission(testId, true)
      setStoreCurrentStep(testId, 'id-verification')
    } catch (err) {
      setError('Camera access is required to proceed with the test')
    }
  }

  // ID verification
  const handleIdVerification = async () => {
    if (!capturedImage) {
      setError('Please capture your ID photo')
      return
    }
    
    setLoading(true)
    try {
      // Convert base64 to blob
      const response = await fetch(capturedImage)
      const blob = await response.blob()
      
      const formData = new FormData()
      formData.append('idPhoto', blob, 'id-photo.jpg')
      
      const submitResponse = await fetch(`/api/tests/${testId}/verify-id`, {
        method: 'POST',
        body: formData
      })
      
      if (!submitResponse.ok) {
        throw new Error('ID verification failed')
      }
      
      setIdVerified(testId, true)
      await loadTestData()
      setStoreCurrentStep(testId, 'instructions')
      setSuccess('ID verified successfully!')
    } catch (err: any) {
      setError(err.message || 'ID verification failed')
    } finally {
      setLoading(false)
    }
  }

  // Start test
  const handleStartTest = () => {
    setTestStarted(testId)
    setIsTestStarted(true)
    setStoreCurrentStep(testId, 'test-active')
    setCurrentQuestion(0)
  }

  // Capture ID photo
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return
    
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx) return
    
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0)
    
    const imageData = canvas.toDataURL('image/jpeg', 0.8)
    setCapturedImage(imageData)
  }

  // Render steps based on current step
  const renderCurrentStep = () => {
    switch (currentStep) {
      case 'email-verify':
        return renderEmailVerification()
      case 'otp-verify':
        return renderOTPVerification()
      case 'permissions':
        return renderCameraSetup()
      case 'id-verification':
        return renderIdVerification()
      case 'instructions':
        return renderTestInstructions()
      case 'test-active':
        return renderTestTaking()
      case 'completed':
        return renderTestCompletion()
      default:
        return renderEmailVerification()
    }
  }

  const renderEmailVerification = () => (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-5xl mx-auto shadow-2xl border-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            {/* Left Column - Information */}
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 dark:from-blue-700 dark:to-indigo-800 p-8 lg:p-12 text-white relative overflow-hidden">
              {/* Background decorative elements */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32"></div>
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full -ml-24 -mb-24"></div>
              
              <div className="relative z-10">
                <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mb-8">
                  <Mail className="w-10 h-10 text-white" />
                </div>
                
                <h1 className="text-2xl sm:text-3xl lg:text-2xl sm:text-3xl lg:text-4xl font-bold mb-6 leading-tight">
                  Welcome to Your Assessment
                </h1>
                
                <p className="text-blue-100 text-lg mb-8 leading-relaxed">
                  Begin your professional evaluation journey. We'll guide you through a secure, 
                  monitored assessment designed to showcase your skills and expertise.
                </p>

                {testData && (
                  <div className="space-y-6">
                    <div className="bg-white/10 rounded-lg p-6 backdrop-blur-sm">
                      <h3 className="font-semibold text-xl mb-4">Assessment Details</h3>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Target className="w-4 h-4" />
                            <span className="text-blue-100">Position:</span>
                          </div>
                          <span className="font-semibold">{testData.jobTitle}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4" />
                            <span className="text-blue-100">Duration:</span>
                          </div>
                          <span className="font-semibold">{testData.duration} minutes</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <FileText className="w-4 h-4" />
                            <span className="text-blue-100">Questions:</span>
                          </div>
                          <span className="font-semibold">{testData.questions.length}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <Trophy className="w-4 h-4" />
                            <span className="text-blue-100">Difficulty:</span>
                          </div>
                          <span className="font-semibold capitalize">{testData.difficulty}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-8 space-y-4">
                  <h3 className="font-semibold text-lg mb-3">What to expect:</h3>
                  <div className="space-y-3">
                    <div className="flex items-start space-x-3">
                      <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center mt-0.5">
                        <span className="text-xs font-bold">1</span>
                      </div>
                      <div>
                        <h4 className="font-medium">Identity Verification</h4>
                        <p className="text-blue-100 text-sm">Secure ID check for test integrity</p>
                      </div>
                    </div>
                    <div className="flex items-start space-x-3">
                      <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center mt-0.5">
                        <span className="text-xs font-bold">2</span>
                      </div>
                      <div>
                        <h4 className="font-medium">Proctored Assessment</h4>
                        <p className="text-blue-100 text-sm">Camera monitoring for fair evaluation</p>
                      </div>
                    </div>
                    <div className="flex items-start space-x-3">
                      <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center mt-0.5">
                        <span className="text-xs font-bold">3</span>
                      </div>
                      <div>
                        <h4 className="font-medium">Immediate Results</h4>
                        <p className="text-blue-100 text-sm">Quick evaluation and feedback</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Form */}
            <div className="p-8 lg:p-12">
              <div className="max-w-md mx-auto">
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Mail className="w-8 h-8 text-blue-600" />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Email Verification</h2>
                  <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300">Enter your email address to begin the secure assessment process</p>
                </div>

                {error && (
                  <Alert variant="destructive" className="mb-6">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                
                {success && (
                  <Alert className="border-green-200 bg-green-50 mb-6">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">{success}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Email Address
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-12 pl-10 border-gray-300 dark:border-gray-600 dark:bg-gray-800 dark:text-white focus:border-blue-500 focus:ring-blue-500"
                        disabled={loading}
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 dark:text-gray-400">
                      We'll send a verification code to this email address
                    </p>
                  </div>

                  <Button
                    onClick={handleEmailSubmit}
                    disabled={loading || !email}
                    className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-all duration-200 transform hover:scale-105"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                        Sending Verification Code...
                      </>
                    ) : (
                      <>
                        Send Verification Code
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </>
                    )}
                  </Button>

                  <div className="mt-8 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div className="flex items-start space-x-2">
                      <Shield className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-0.5" />
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white text-sm">Secure & Private</h4>
                        <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300 text-xs mt-1">
                          Your email is encrypted and used only for verification. We respect your privacy and follow strict data protection protocols.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-8 text-center text-xs text-gray-500 dark:text-gray-400 dark:text-gray-400">
                  <p>By proceeding, you agree to our assessment terms and conditions</p>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )

  const renderOTPVerification = () => (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-16">
        <Card className="max-w-md mx-auto shadow-xl border-0 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
          <CardHeader className="text-center pb-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-green-600" />
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">Enter Verification Code</CardTitle>
            <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300 mt-2">We sent a 6-digit code to {email}</p>
          </CardHeader>
          <CardContent className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="otp">Verification Code</Label>
              <Input
                id="otp"
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit code"
                className="h-12 text-center text-lg font-mono tracking-wider dark:bg-gray-800 dark:text-white dark:border-gray-600"
                disabled={loading}
                maxLength={6}
              />
            </div>
            <Button
              onClick={handleOTPSubmit}
              disabled={loading || otp.length !== 6}
              className="w-full h-12 bg-green-600 hover:bg-green-700"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  Verify Code
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  const renderCameraSetup = () => (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-16">
        <Card className="max-w-lg mx-auto shadow-xl border-0 bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
          <CardHeader className="text-center pb-4">
            <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Camera className="w-8 h-8 text-purple-600" />
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">Camera & Microphone Setup</CardTitle>
            <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300 mt-2">We need access to monitor the test session</p>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <Camera className="w-5 h-5 text-purple-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white">Camera Access</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300 dark:text-gray-300">Required for identity verification and proctoring</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <Mic className="w-5 h-5 text-purple-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white">Microphone Access</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300 dark:text-gray-300">Required for audio monitoring during the test</p>
                </div>
              </div>
            </div>
            <Alert className="border-blue-200 bg-blue-50">
              <Shield className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                Your privacy is protected. Video and audio are only used for test monitoring purposes.
              </AlertDescription>
            </Alert>
            <Button
              onClick={handleCameraSetup}
              className="w-full h-12 bg-purple-600 hover:bg-purple-700"
            >
              Enable Camera & Microphone
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  const renderIdVerification = () => (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-red-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-2xl mx-auto shadow-xl border-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm">
          <CardHeader className="text-center pb-6">
            <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <User className="w-8 h-8 text-orange-600" />
            </div>
            <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">ID Verification</CardTitle>
            <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300 mt-2">Hold your ID clearly in front of the camera</p>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Video monitoring corner */}
            <div className="relative">
              <div className="w-full max-w-md mx-auto rounded-lg overflow-hidden bg-gray-900 dark:bg-gray-800">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-auto"
                />
                {isVideoActive && (
                  <div className="absolute top-2 right-2">
                    <Badge variant="destructive" className="bg-red-500">
                      <Video className="w-3 h-3 mr-1" />
                      LIVE
                    </Badge>
                  </div>
                )}
              </div>
              <canvas ref={canvasRef} className="hidden" />
            </div>
            
            {capturedImage && (
              <div className="text-center">
                <div className="w-48 h-32 mx-auto rounded-lg overflow-hidden border-2 border-green-200">
                  <img
                    src={capturedImage}
                    alt="Captured ID"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-sm text-green-600 mt-2">✓ ID photo captured</p>
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex space-x-4">
              <Button
                onClick={capturePhoto}
                variant="outline"
                className="flex-1 h-12"
                disabled={!isVideoActive}
              >
                <Camera className="w-4 h-4 mr-2" />
                {capturedImage ? 'Retake Photo' : 'Capture ID Photo'}
              </Button>
              <Button
                onClick={handleIdVerification}
                disabled={!capturedImage || loading}
                className="flex-1 h-12 bg-orange-600 hover:bg-orange-700"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    Verify ID
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  const renderTestInstructions = () => {
    if (!testData) return null
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="container mx-auto px-4 py-8">
          <Card className="max-w-3xl mx-auto shadow-xl border-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm">
            <CardHeader className="text-center pb-6">
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8 text-indigo-600" />
              </div>
              <CardTitle className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{testData.jobTitle} Assessment</CardTitle>
              <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300 mt-2">Please read the instructions carefully before starting</p>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Clock className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">Duration</h3>
                  <p className="text-2xl font-bold text-blue-600">{testData.duration} mins</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Target className="w-6 h-6 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">Questions</h3>
                  <p className="text-2xl font-bold text-green-600">{testData.questions.length}</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Trophy className="w-6 h-6 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">Difficulty</h3>
                  <p className="text-2xl font-bold text-purple-600 capitalize">{testData.difficulty}</p>
                </div>
              </div>

              <Separator />

              <div className="space-y-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Test Instructions</h3>
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6">
                  <div className="prose prose-sm max-w-none">
                    {testData.instructions ? (
                      <div dangerouslySetInnerHTML={{ __html: testData.instructions.replace(/\n/g, '<br>') }} />
                    ) : (
                      <div className="space-y-3 text-gray-700 dark:text-gray-300">
                        <p>• Answer all questions to the best of your ability</p>
                        <p>• You cannot go back to previous questions once answered</p>
                        <p>• Ensure you stay visible to the camera throughout the test</p>
                        <p>• Do not switch tabs or minimize the browser window</p>
                        <p>• The test will auto-submit when time expires</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <Alert className="border-amber-200 bg-amber-50">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800">
                  Once you start the test, the timer cannot be paused. Make sure you're ready before proceeding.
                </AlertDescription>
              </Alert>

              <Button
                onClick={handleStartTest}
                className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 text-lg font-semibold"
              >
                Start Test
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const renderTestTaking = () => {
    if (!testData || isTestCompleted) return renderTestCompletion()
    
    const currentQ = testData.questions[currentQuestion]
    const progress = ((currentQuestion + 1) / testData.questions.length) * 100

    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* Header with timer and video */}
        <div className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 shadow-sm sticky top-0 z-10">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6">
                <div className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-blue-600" />
                  <span className="text-lg font-mono font-bold text-gray-900 dark:text-white">
                    {formatTime(timeRemaining)}
                  </span>
                  {timeRemaining <= 300 && (
                    <Badge variant="destructive" className="animate-pulse">
                      Low Time!
                    </Badge>
                  )}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-300">
                  Question {currentQuestion + 1} of {testData.questions.length}
                </div>
              </div>
              
              {/* Video monitoring corner */}
              <div className="flex items-center space-x-2">
                {!windowFocused && (
                  <Badge variant="destructive" className="animate-pulse">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Focus Lost!
                  </Badge>
                )}
                {tabChangeCount > 0 && (
                  <Badge variant="destructive">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Tab Changes: {tabChangeCount}
                  </Badge>
                )}
                {copyAttempts > 0 && (
                  <Badge variant="destructive">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Copy Attempts: {copyAttempts}
                  </Badge>
                )}
                {videoWarning && (
                  <Badge variant="destructive" className="max-w-56 truncate animate-pulse">
                    {videoWarning}
                  </Badge>
                )}
                <div className="w-24 h-18 bg-gray-900 dark:bg-gray-700 rounded-lg overflow-hidden relative">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {isVideoActive && (
                    <div className="absolute top-1 right-1">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    </div>
                  )}
                  {!isUserVisible && (
                    <div className="absolute inset-0 bg-red-500/20 flex items-center justify-center">
                      <VideoOff className="w-4 h-4 text-red-600" />
                    </div>
                  )}
                </div>
              </div>
            </div>
            <Progress value={progress} className="mt-3" />
          </div>
        </div>

        <div className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            <Card className="shadow-lg border-0 bg-white dark:bg-gray-800">
              <CardHeader className="pb-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <Badge variant={currentQ.type === 'mcq' ? 'default' : 'secondary'} className="text-xs">
                        {currentQ.type === 'mcq' ? (
                          <>
                            <FileText className="w-3 h-3 mr-1" />
                            Multiple Choice
                          </>
                        ) : (
                          <>
                            <Code className="w-3 h-3 mr-1" />
                            Coding
                          </>
                        )}
                      </Badge>
                      {currentQ.points && (
                        <Badge variant="outline" className="text-xs">
                          {currentQ.points} points
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-xl font-bold text-gray-900 dark:text-white leading-relaxed">
                      {currentQ.question}
                    </CardTitle>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-6">
                {currentQ.type === 'mcq' && currentQ.options && (
                  <RadioGroup
                    value={answers[currentQ.id]?.toString() || ''}
                    onValueChange={(value) => handleAnswerChange(currentQ.id, parseInt(value))}
                    className="space-y-4"
                  >
                    {currentQ.options.map((option, index) => (
                      <div 
                        key={index} 
                        className={`flex items-start space-x-3 p-4 rounded-lg border transition-all ${
                          answers[currentQ.id] === index 
                            ? 'border-blue-200 bg-blue-50 dark:border-blue-600 dark:bg-blue-900/30' 
                            : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                        }`}
                      >
                        <RadioGroupItem
                          value={index.toString()}
                          id={`option-${index}`}
                          className="mt-0.5"
                        />
                        <Label
                          htmlFor={`option-${index}`}
                          className="flex-1 cursor-pointer text-sm leading-relaxed"
                        >
                          {option}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                )}
                
                {currentQ.type === 'coding' && (
                  <div className="space-y-4">
                    {currentQ.testCases && currentQ.testCases.length > 0 && (
                      <div className="bg-gray-50 rounded-lg p-4">
                        <h4 className="font-semibold text-gray-900 mb-3">Test Cases:</h4>
                        <div className="space-y-2">
                          {currentQ.testCases.map((testCase, index) => (
                            <div key={index} className="text-sm">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <span className="font-medium text-gray-700">Input:</span>
                                  <code className="block bg-white p-2 rounded mt-1 font-mono text-xs">
                                    {testCase.input}
                                  </code>
                                </div>
                                <div>
                                  <span className="font-medium text-gray-700">Expected Output:</span>
                                  <code className="block bg-white p-2 rounded mt-1 font-mono text-xs">
                                    {testCase.output}
                                  </code>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <Label htmlFor="code-answer" className="text-sm font-medium dark:text-gray-300">
                        Your Solution:
                      </Label>
                      <Textarea
                        id="code-answer"
                        value={answers[currentQ.id] || ''}
                        onChange={(e) => handleAnswerChange(currentQ.id, e.target.value)}
                        placeholder="Write your code here..."
                        className="mt-2 min-h-[300px] font-mono text-sm dark:bg-gray-900 dark:text-white dark:border-gray-600"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-6 border-t">
                  <div className="text-sm text-gray-600 dark:text-gray-300">
                    {answers[currentQ.id] !== undefined ? (
                      <span className="text-green-600 flex items-center">
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Answered
                      </span>
                    ) : (
                      <span className="text-amber-600 flex items-center">
                        <AlertCircle className="w-4 h-4 mr-1" />
                        Not answered
                      </span>
                    )}
                  </div>
                  
                  <div className="flex space-x-4">
                    {currentQuestion < testData.questions.length - 1 ? (
                      <Button
                        onClick={goToNextQuestion}
                        className="bg-blue-600 hover:bg-blue-700 px-8"
                      >
                        Next Question
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    ) : (
                      <Button
                        onClick={() => setShowConfirmSubmit(true)}
                        className="bg-green-600 hover:bg-green-700 px-8"
                      >
                        <Trophy className="w-4 h-4 mr-2" />
                        Submit Test
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        
        <canvas ref={canvasRef} className="hidden" />
        
        {/* Submit confirmation dialog */}
        {renderSubmitConfirmation()}
      </div>
    )
  }

  const renderSubmitConfirmation = () => {
    const stats = getCompletionStats()
    const unansweredQuestions = stats.totalQuestions - stats.answeredQuestions

    return (
      <ResponsiveModal open={showConfirmSubmit} onOpenChange={setShowConfirmSubmit}>
        <ResponsiveModalContent className="max-w-md">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="text-xl font-bold">Submit Test?</ResponsiveModalTitle>
            <ResponsiveModalDescription>
              Please review your progress before submitting. You cannot change answers after submission.
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>
          
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-300">Total Questions:</span>
                <span className="font-semibold">{stats.totalQuestions}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-300">Answered:</span>
                <span className={`font-semibold ${stats.answeredQuestions === stats.totalQuestions ? 'text-green-600' : 'text-amber-600'}`}>
                  {stats.answeredQuestions}
                </span>
              </div>
              {unansweredQuestions > 0 && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-300">Unanswered:</span>
                  <span className="font-semibold text-red-600">{unansweredQuestions}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-300">Time Spent:</span>
                <span className="font-semibold">{formatTime(stats.timeSpent)}</span>
              </div>
            </div>
            
            {unansweredQuestions > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  You have {unansweredQuestions} unanswered question(s). These will be marked as incorrect.
                </AlertDescription>
              </Alert>
            )}
          </div>

          <ResponsiveModalFooter className="space-x-2">
            <Button
              variant="outline"
              onClick={() => setShowConfirmSubmit(false)}
              disabled={isSubmitting}
            >
              Continue Test
            </Button>
            <Button
              onClick={handleSubmitTest}
              disabled={isSubmitting}
              className="bg-green-600 hover:bg-green-700"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Trophy className="w-4 h-4 mr-2" />
                  Submit Test
                </>
              )}
            </Button>
          </ResponsiveModalFooter>
        </ResponsiveModalContent>
      </ResponsiveModal>
    )
  }

  const renderTestCompletion = () => {
    const actualTimeSpent = getElapsedTime(testId)
    const stats = {
      ...getCompletionStats(),
      timeSpent: actualTimeSpent
    }
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-emerald-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="container mx-auto px-4 py-16">
          <Card className="max-w-2xl mx-auto shadow-2xl border-0 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm">
            <CardHeader className="text-center pb-8">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trophy className="w-10 h-10 text-green-600" />
              </div>
              <CardTitle className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
                Test Completed Successfully!
              </CardTitle>
              <p className="text-gray-600 dark:text-gray-300 text-lg">
                Thank you for completing the {testData?.jobTitle} assessment
              </p>
            </CardHeader>
            
            <CardContent className="space-y-8">
              <div className="bg-gradient-to-r from-blue-50 to-green-50 rounded-xl p-6">
                <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">
                  Your Test Summary
                </h3>
                <div className="grid grid-cols-2 gap-6">
                  <div className="text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-blue-600 mb-1">
                      {stats.answeredQuestions}/{stats.totalQuestions}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-300">Questions Answered</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-green-600 mb-1">
                      {formatTime(stats.timeSpent)}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-300">Time Spent</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-purple-600 mb-1">
                      {stats.mcqAnswered}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-300">MCQ Answered</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl sm:text-3xl font-bold text-orange-600 mb-1">
                      {stats.codingAnswered}
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-300">Coding Answered</div>
                  </div>
                </div>
              </div>

              <div className="text-center space-y-4">
                <div className="bg-green-50 rounded-lg p-6">
                  <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-3" />
                  <h4 className="font-bold text-gray-900 mb-2">Submission Successful</h4>
                  <p className="text-gray-600 dark:text-gray-300 text-sm">
                    Your test has been submitted and is being evaluated. You will receive the results via email within 24-48 hours.
                  </p>
                </div>
                
                <Alert className="border-blue-200 bg-blue-50 text-left">
                  <AlertCircle className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-800">
                    <strong>What happens next?</strong><br />
                    • Your answers are being evaluated by our assessment team<br />
                    • Results will be sent to your email address: {email}<br />
                    • The hiring team will contact you about next steps
                  </AlertDescription>
                </Alert>
              </div>

              <div className="text-center">
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  You can safely close this window now.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="font-sans">
      {renderCurrentStep()}
    </div>
  )
}