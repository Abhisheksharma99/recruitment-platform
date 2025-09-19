import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type TestStep = 'email-verify' | 'otp-verify' | 'permissions' | 'id-verification' | 'instructions' | 'test-active' | 'completed'

interface TestProgress {
  testId: string
  currentStep: TestStep
  completedSteps: TestStep[]
  email: string
  emailVerified: boolean
  otpVerified: boolean
  cameraPermissionGranted: boolean
  microphonePermissionGranted: boolean
  idVerified: boolean
  testStartedAt?: string
  lastUpdated: string
  
  // Test-taking progress
  currentQuestionIndex: number
  answers: Record<string, any>
  timeRemaining: number
  totalTestTime: number
  testPausedAt?: string
  testResumedAt?: string
  lastAnswerSavedAt?: string
}

interface TestProgressStore {
  testProgresses: Record<string, TestProgress>
  
  // Actions
  initializeTest: (testId: string) => void
  setCurrentStep: (testId: string, step: TestStep) => void
  markStepCompleted: (testId: string, step: TestStep) => void
  setEmail: (testId: string, email: string) => void
  setEmailVerified: (testId: string, verified: boolean) => void
  setOtpVerified: (testId: string, verified: boolean) => void
  setCameraPermission: (testId: string, granted: boolean) => void
  setMicrophonePermission: (testId: string, granted: boolean) => void
  setIdVerified: (testId: string, verified: boolean) => void
  setTestStarted: (testId: string) => void
  getTestProgress: (testId: string) => TestProgress | null
  clearTestProgress: (testId: string) => void
  
  // Test-taking methods
  initializeTestData: (testId: string, totalTime: number) => void
  setCurrentQuestion: (testId: string, questionIndex: number) => void
  saveAnswer: (testId: string, questionId: string, answer: any) => void
  setTimeRemaining: (testId: string, timeRemaining: number) => void
  pauseTest: (testId: string) => void
  resumeTest: (testId: string) => void
  completeTest: (testId: string) => void
  
  // Helper methods
  getNextStep: (testId: string) => TestStep
  canAccessStep: (testId: string, step: TestStep) => boolean
  getElapsedTime: (testId: string) => number
}

export const useTestProgressStore = create<TestProgressStore>()(
  persist(
    (set, get) => ({
      testProgresses: {},

      initializeTest: (testId: string) => {
        const existing = get().testProgresses[testId]
        if (existing) return // Don't reinitialize if already exists

        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              testId,
              currentStep: 'email-verify',
              completedSteps: [],
              email: '',
              emailVerified: false,
              otpVerified: false,
              cameraPermissionGranted: false,
              microphonePermissionGranted: false,
              idVerified: false,
              lastUpdated: new Date().toISOString(),
              
              // Test-taking initial values
              currentQuestionIndex: 0,
              answers: {},
              timeRemaining: 0,
              totalTestTime: 0
            }
          }
        }))
      },

      setCurrentStep: (testId: string, step: TestStep) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              currentStep: step,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      markStepCompleted: (testId: string, step: TestStep) => {
        set((state) => {
          const progress = state.testProgresses[testId]
          if (!progress) return state

          const completedSteps = [...progress.completedSteps]
          if (!completedSteps.includes(step)) {
            completedSteps.push(step)
          }

          return {
            testProgresses: {
              ...state.testProgresses,
              [testId]: {
                ...progress,
                completedSteps,
                lastUpdated: new Date().toISOString()
              }
            }
          }
        })
      },

      setEmail: (testId: string, email: string) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              email,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setEmailVerified: (testId: string, verified: boolean) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              emailVerified: verified,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setOtpVerified: (testId: string, verified: boolean) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              otpVerified: verified,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setCameraPermission: (testId: string, granted: boolean) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              cameraPermissionGranted: granted,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setMicrophonePermission: (testId: string, granted: boolean) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              microphonePermissionGranted: granted,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setIdVerified: (testId: string, verified: boolean) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              idVerified: verified,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setTestStarted: (testId: string) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              testStartedAt: new Date().toISOString(),
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      getTestProgress: (testId: string) => {
        return get().testProgresses[testId] || null
      },

      clearTestProgress: (testId: string) => {
        set((state) => {
          const newProgresses = { ...state.testProgresses }
          delete newProgresses[testId]
          return { testProgresses: newProgresses }
        })
      },

      // Test-taking methods
      initializeTestData: (testId: string, totalTime: number) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              totalTestTime: totalTime,
              timeRemaining: totalTime,
              currentQuestionIndex: 0,
              answers: {},
              testResumedAt: new Date().toISOString(),
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setCurrentQuestion: (testId: string, questionIndex: number) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              currentQuestionIndex: questionIndex,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      saveAnswer: (testId: string, questionId: string, answer: any) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              answers: {
                ...state.testProgresses[testId].answers,
                [questionId]: answer
              },
              lastAnswerSavedAt: new Date().toISOString(),
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      setTimeRemaining: (testId: string, timeRemaining: number) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              timeRemaining,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      pauseTest: (testId: string) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              testPausedAt: new Date().toISOString(),
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      resumeTest: (testId: string) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              testResumedAt: new Date().toISOString(),
              testPausedAt: undefined,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
      },

      completeTest: (testId: string) => {
        set((state) => ({
          testProgresses: {
            ...state.testProgresses,
            [testId]: {
              ...state.testProgresses[testId],
              currentStep: 'completed',
              timeRemaining: 0,
              lastUpdated: new Date().toISOString()
            }
          }
        }))
        
        get().markStepCompleted(testId, 'test-active')
        get().markStepCompleted(testId, 'completed')
      },

      getNextStep: (testId: string): TestStep => {
        const progress = get().testProgresses[testId]
        if (!progress) return 'email-verify'

        // Determine next step based on what's been completed
        if (!progress.emailVerified) return 'email-verify'
        if (!progress.otpVerified) return 'otp-verify'
        if (!progress.cameraPermissionGranted || !progress.microphonePermissionGranted) return 'permissions'
        if (!progress.idVerified) return 'id-verification'
        if (!progress.testStartedAt) return 'instructions'
        return 'test-active'
      },

      canAccessStep: (testId: string, step: TestStep): boolean => {
        const progress = get().testProgresses[testId]
        if (!progress) return step === 'email-verify'

        const stepOrder: TestStep[] = ['email-verify', 'otp-verify', 'permissions', 'id-verification', 'instructions', 'test-active', 'completed']
        const currentStepIndex = stepOrder.indexOf(progress.currentStep)
        const targetStepIndex = stepOrder.indexOf(step)

        // Can access current step or any completed step
        return targetStepIndex <= currentStepIndex || progress.completedSteps.includes(step)
      },

      getElapsedTime: (testId: string): number => {
        const progress = get().testProgresses[testId]
        if (!progress || !progress.testStartedAt) return 0

        const startTime = new Date(progress.testStartedAt).getTime()
        const currentTime = new Date().getTime()
        const elapsedMs = currentTime - startTime

        // If test was paused, subtract pause duration
        if (progress.testPausedAt && !progress.testResumedAt) {
          const pausedTime = new Date(progress.testPausedAt).getTime()
          return Math.max(0, (pausedTime - startTime) / 1000)
        }

        return Math.max(0, elapsedMs / 1000)
      }
    }),
    {
      name: 'test-progress-storage',
      partialize: (state) => ({ testProgresses: state.testProgresses })
    }
  )
)