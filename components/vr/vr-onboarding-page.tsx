"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Play, Pause, RotateCcw, Maximize, Volume2, Settings, CheckCircle, Book, Users, MapPin, Video, Headphones, Clock } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { useToast } from "@/components/ui/use-toast"

interface VRTourStop {
  id: string
  title: string
  description: string
  duration: number
  completed: boolean
  type: 'tour' | 'interactive' | 'assessment' | 'meeting'
  vrAssets?: {
    scene360Url?: string
    modelUrl?: string
    videoUrl?: string
    audioUrl?: string
  }
  interactions?: Array<{
    id: string
    type: 'click' | 'quiz' | 'form'
    position: { x: number; y: number; z: number }
    content: any
  }>
}

interface OnboardingModule {
  id: string
  title: string
  description: string
  category: 'orientation' | 'training' | 'culture' | 'systems'
  estimatedTime: number
  stops: VRTourStop[]
  completionRequired: boolean
  assessments?: Array<{
    id: string
    title: string
    questions: Array<{
      question: string
      options: string[]
      correctAnswer: number
    }>
  }>
}

interface VROnboardingState {
  currentModule: number
  currentStop: number
  progress: number
  isVRActive: boolean
  completedModules: string[]
  assessmentScores: Record<string, number>
}

export function VROnboardingPage() {
  const { toast } = useToast()
  const [onboardingState, setOnboardingState] = useState<VROnboardingState>({
    currentModule: 0,
    currentStop: 0,
    progress: 0,
    isVRActive: false,
    completedModules: [],
    assessmentScores: {}
  })
  const [loading, setLoading] = useState(true)
  const [vrSupported, setVrSupported] = useState(false)
  const [showAssessment, setShowAssessment] = useState(false)
  const [currentAssessment, setCurrentAssessment] = useState<any>(null)

  // Load VR onboarding data
  useEffect(() => {
    fetchOnboardingProgress()
    checkVRSupport()
  }, [])

  const fetchOnboardingProgress = async () => {
    try {
      const response = await fetch('/api/vr/onboarding/progress')
      if (response.ok) {
        const data = await response.json()
        setOnboardingState(prev => ({ ...prev, ...data.progress }))
      }
    } catch (error) {
      console.error('Error fetching VR onboarding progress:', error)
    } finally {
      setLoading(false)
    }
  }

  const checkVRSupport = () => {
    // Check if WebXR is supported
    if ('xr' in navigator) {
      (navigator as any).xr.isSessionSupported('immersive-vr').then((supported: boolean) => {
        setVrSupported(supported)
      })
    }
  }

  const onboardingModules: OnboardingModule[] = [
    {
      id: "company-orientation",
      title: "Company Orientation",
      description: "Learn about our company culture, values, and mission",
      category: "orientation",
      estimatedTime: 45,
      completionRequired: true,
      stops: [
        {
          id: "welcome",
          title: "Welcome Message",
          description: "Personal welcome from our CEO",
          duration: 5,
          completed: false,
          type: "interactive",
          vrAssets: {
            videoUrl: "/vr/welcome-ceo.mp4",
            scene360Url: "/vr/scenes/executive-office.jpg"
          }
        },
        {
          id: "company-history",
          title: "Company History",
          description: "Journey through our company's evolution",
          duration: 10,
          completed: false,
          type: "tour",
          vrAssets: {
            scene360Url: "/vr/scenes/company-timeline.jpg",
            audioUrl: "/vr/audio/company-story.mp3"
          }
        },
        {
          id: "values-culture",
          title: "Values & Culture",
          description: "Understanding our core values and workplace culture",
          duration: 15,
          completed: false,
          type: "interactive",
          vrAssets: {
            scene360Url: "/vr/scenes/culture-wall.jpg"
          }
        }
      ],
      assessments: [{
        id: "culture-quiz",
        title: "Culture Understanding Quiz",
        questions: [
          {
            question: "What is our primary company value?",
            options: ["Innovation", "Integrity", "Collaboration", "All of the above"],
            correctAnswer: 3
          },
          {
            question: "When was the company founded?",
            options: ["2018", "2019", "2020", "2021"],
            correctAnswer: 1
          }
        ]
      }]
    },
    {
      id: "office-tour",
      title: "Virtual Office Tour",
      description: "Explore our workspace and facilities",
      category: "orientation",
      estimatedTime: 30,
      completionRequired: true,
      stops: [
        {
          id: "reception",
          title: "Reception & Lobby",
          description: "Main entrance and visitor area",
          duration: 5,
          completed: false,
          type: "tour",
          vrAssets: {
            scene360Url: "/vr/scenes/reception.jpg",
            audioUrl: "/vr/audio/reception-guide.mp3"
          }
        },
        {
          id: "workspace",
          title: "Open Workspace",
          description: "Collaborative working areas",
          duration: 10,
          completed: false,
          type: "tour",
          vrAssets: {
            scene360Url: "/vr/scenes/workspace.jpg"
          }
        },
        {
          id: "meeting-rooms",
          title: "Meeting Rooms",
          description: "Conference and collaboration spaces",
          duration: 8,
          completed: false,
          type: "tour",
          vrAssets: {
            scene360Url: "/vr/scenes/meeting-room.jpg"
          }
        },
        {
          id: "break-areas",
          title: "Break Areas",
          description: "Kitchen, lounge, and relaxation spaces",
          duration: 7,
          completed: false,
          type: "tour",
          vrAssets: {
            scene360Url: "/vr/scenes/kitchen.jpg"
          }
        }
      ]
    },
    {
      id: "systems-training",
      title: "Systems Training",
      description: "Learn to use our tools and platforms",
      category: "systems",
      estimatedTime: 60,
      completionRequired: true,
      stops: [
        {
          id: "hr-system",
          title: "HR Management System",
          description: "Navigate our HRMS platform",
          duration: 20,
          completed: false,
          type: "interactive",
          vrAssets: {
            scene360Url: "/vr/scenes/computer-training.jpg"
          }
        },
        {
          id: "collaboration-tools",
          title: "Collaboration Tools",
          description: "Master our communication platforms",
          duration: 20,
          completed: false,
          type: "interactive"
        },
        {
          id: "security-protocols",
          title: "Security Protocols",
          description: "Important security and compliance training",
          duration: 20,
          completed: false,
          type: "assessment"
        }
      ],
      assessments: [{
        id: "systems-quiz",
        title: "Systems Proficiency Quiz",
        questions: [
          {
            question: "What is the first step when reporting a security incident?",
            options: ["Ignore it", "Report to IT immediately", "Try to fix it yourself", "Wait and see"],
            correctAnswer: 1
          }
        ]
      }]
    }
  ]

  const startVRSession = async () => {
    if (!vrSupported) {
      toast({
        title: "VR Not Supported",
        description: "Your device doesn't support VR. You can still view the 360° content.",
        variant: "destructive"
      })
      return
    }

    try {
      setOnboardingState(prev => ({ ...prev, isVRActive: true }))
      toast({
        title: "VR Session Started",
        description: "Put on your VR headset to begin the immersive experience"
      })
    } catch (error) {
      toast({
        title: "VR Error",
        description: "Failed to start VR session",
        variant: "destructive"
      })
    }
  }

  const completeStop = async (moduleId: string, stopId: string) => {
    try {
      const response = await fetch('/api/vr/onboarding/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId,
          stopId,
          completed: true,
          completedAt: new Date().toISOString()
        })
      })

      if (response.ok) {
        // Update local state
        setOnboardingState(prev => ({
          ...prev,
          currentStop: prev.currentStop + 1,
          progress: prev.progress + (100 / onboardingModules[prev.currentModule].stops.length)
        }))

        toast({
          title: "Progress Saved",
          description: "Your progress has been automatically saved"
        })
      }
    } catch (error) {
      console.error('Error saving progress:', error)
    }
  }

  const startAssessment = (assessment: any) => {
    setCurrentAssessment(assessment)
    setShowAssessment(true)
  }

  const currentModule = onboardingModules[onboardingState.currentModule]
  const currentModuleProgress = (onboardingState.currentStop / currentModule.stops.length) * 100

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg">
            <Headphones className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">VR Onboarding Experience</h1>
            <p className="text-gray-600 dark:text-gray-400">Immersive virtual reality training and orientation</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={vrSupported ? "default" : "secondary"}>
            {vrSupported ? "VR Ready" : "Desktop Mode"}
          </Badge>
          {vrSupported && (
            <Button onClick={startVRSession} className="bg-purple-600 hover:bg-purple-700">
              <Headphones className="h-4 w-4 mr-2" />
              Start VR
            </Button>
          )}
        </div>
      </div>

      {/* Overall Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Onboarding Progress</span>
            <span className="text-sm font-normal text-muted-foreground">
              Module {onboardingState.currentModule + 1} of {onboardingModules.length}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Progress value={currentModuleProgress} className="h-3" />
            <div className="flex justify-between text-sm">
              <span>{currentModule?.title}</span>
              <span>{Math.round(currentModuleProgress)}% Complete</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* VR Viewer */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Video className="h-5 w-5" />
                  VR Training Module
                </span>
                <Badge variant="outline" className="bg-gradient-to-r from-purple-100 to-pink-100">
                  {onboardingState.isVRActive ? "VR Active" : "360° View"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* VR Viewer */}
              <div className="relative aspect-video bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 rounded-lg overflow-hidden">
                <div className="absolute inset-0 bg-black/20" />

                {/* Current Module Content */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <motion.div
                    animate={{ rotate: onboardingState.isVRActive ? 360 : 0 }}
                    transition={{ duration: 20, repeat: onboardingState.isVRActive ? Number.POSITIVE_INFINITY : 0, ease: "linear" }}
                    className="w-32 h-32 border-4 border-white/30 rounded-full flex items-center justify-center"
                  >
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                      {currentModule?.category === 'orientation' && <Users className="h-8 w-8 text-white" />}
                      {currentModule?.category === 'training' && <Book className="h-8 w-8 text-white" />}
                      {currentModule?.category === 'culture' && <Users className="h-8 w-8 text-white" />}
                      {currentModule?.category === 'systems' && <Settings className="h-8 w-8 text-white" />}
                    </div>
                  </motion.div>
                </div>

                {/* Module Info Overlay */}
                <div className="absolute bottom-4 left-4 right-4">
                  <div className="bg-black/70 backdrop-blur-sm rounded-lg p-4">
                    <h3 className="text-white font-medium">{currentModule?.stops[onboardingState.currentStop]?.title}</h3>
                    <p className="text-white/80 text-sm mt-1">
                      {currentModule?.stops[onboardingState.currentStop]?.description}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-white/60" />
                        <span className="text-white/60 text-sm">
                          {currentModule?.stops[onboardingState.currentStop]?.duration}min
                        </span>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => completeStop(currentModule.id, currentModule.stops[onboardingState.currentStop].id)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Complete
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="absolute top-4 left-4 right-4">
                  <Progress value={currentModuleProgress} className="h-2" />
                </div>
              </div>

            </CardContent>
          </Card>
        </div>

        {/* Module Navigation */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Training Modules</CardTitle>
              <CardDescription>Complete all modules to finish onboarding</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {onboardingModules.map((module, index) => (
                  <motion.div
                    key={module.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                      index === onboardingState.currentModule
                        ? "border-purple-200 bg-purple-50"
                        : onboardingState.completedModules.includes(module.id)
                          ? "border-green-200 bg-green-50"
                          : "border-gray-200 hover:border-gray-300"
                    }`}
                    onClick={() => setOnboardingState(prev => ({ ...prev, currentModule: index, currentStop: 0 }))}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${
                          module.category === 'orientation' ? 'bg-blue-100' :
                          module.category === 'training' ? 'bg-green-100' :
                          module.category === 'culture' ? 'bg-purple-100' :
                          'bg-orange-100'
                        }`}>
                          {module.category === 'orientation' && <Users className="h-4 w-4" />}
                          {module.category === 'training' && <Book className="h-4 w-4" />}
                          {module.category === 'culture' && <Users className="h-4 w-4" />}
                          {module.category === 'systems' && <Settings className="h-4 w-4" />}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{module.title}</div>
                          <div className="text-xs text-gray-600">{module.estimatedTime}min • {module.stops.length} stops</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {onboardingState.completedModules.includes(module.id) && (
                          <Badge className="bg-green-100 text-green-800">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Complete
                          </Badge>
                        )}
                        {index === onboardingState.currentModule && (
                          <Badge className="bg-purple-100 text-purple-800">Active</Badge>
                        )}
                      </div>
                    </div>

                    {/* Module Steps */}
                    {index === onboardingState.currentModule && (
                      <div className="mt-3 space-y-2">
                        {module.stops.map((stop, stopIndex) => (
                          <div key={stop.id} className={`flex items-center gap-2 text-xs p-2 rounded ${
                            stopIndex === onboardingState.currentStop ? 'bg-white border' :
                            stopIndex < onboardingState.currentStop ? 'text-green-600' :
                            'text-gray-500'
                          }`}>
                            <div className={`w-2 h-2 rounded-full ${
                              stopIndex < onboardingState.currentStop ? 'bg-green-500' :
                              stopIndex === onboardingState.currentStop ? 'bg-purple-500' :
                              'bg-gray-300'
                            }`} />
                            <span>{stop.title}</span>
                            <Badge variant="outline" size="sm">{stop.type}</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              {/* Assessment Button */}
              {currentModule?.assessments && (
                <div className="mt-4 pt-4 border-t">
                  <Button
                    onClick={() => startAssessment(currentModule.assessments![0])}
                    className="w-full"
                    variant="outline"
                  >
                    <Book className="h-4 w-4 mr-2" />
                    Take Assessment
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* VR Equipment Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">VR Equipment</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">WebXR Support</span>
                  <Badge variant={vrSupported ? "default" : "secondary"}>
                    {vrSupported ? "Yes" : "No"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">360° Video</span>
                  <Badge variant="default">Supported</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Spatial Audio</span>
                  <Badge variant="default">Enabled</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Assessment Modal */}
      <ResponsiveModal open={showAssessment} onOpenChange={setShowAssessment}>
        <ResponsiveModalContent className="max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>{currentAssessment?.title}</ResponsiveModalTitle>
            <ResponsiveModalDescription>
              Complete this assessment to proceed to the next module
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>

          {currentAssessment && (
            <div className="space-y-4">
              {currentAssessment.questions.map((question: any, index: number) => (
                <Card key={index}>
                  <CardHeader>
                    <CardTitle className="text-sm">
                      Question {index + 1}: {question.question}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {question.options.map((option: string, optionIndex: number) => (
                        <Button
                          key={optionIndex}
                          variant="outline"
                          className="w-full justify-start"
                        >
                          {option}
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowAssessment(false)}>
                  Cancel
                </Button>
                <Button onClick={() => {
                  setShowAssessment(false)
                  toast({
                    title: "Assessment Complete",
                    description: "Great job! Moving to next module."
                  })
                }}>
                  Submit Assessment
                </Button>
              </div>
            </div>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}
