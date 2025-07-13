"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Play, Pause, RotateCcw, Maximize, Volume2, Settings } from "lucide-react"
import { motion } from "framer-motion"

interface VRTourStop {
  id: string
  title: string
  description: string
  duration: number
  completed: boolean
}

export function VROnboardingPage() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentStop, setCurrentStop] = useState(0)
  const [progress, setProgress] = useState(0)

  const tourStops: VRTourStop[] = [
    {
      id: "reception",
      title: "Reception & Lobby",
      description: "Welcome to our modern office space. This is where visitors check in and employees gather.",
      duration: 30,
      completed: false,
    },
    {
      id: "workspace",
      title: "Open Workspace",
      description: "Our collaborative open workspace designed for creativity and teamwork.",
      duration: 45,
      completed: false,
    },
    {
      id: "meeting-rooms",
      title: "Meeting Rooms",
      description: "State-of-the-art meeting rooms equipped with the latest technology.",
      duration: 35,
      completed: false,
    },
    {
      id: "kitchen",
      title: "Kitchen & Break Area",
      description: "Fully stocked kitchen and comfortable break area for relaxation.",
      duration: 25,
      completed: false,
    },
    {
      id: "innovation-lab",
      title: "Innovation Lab",
      description: "Our dedicated space for experimentation and prototype development.",
      duration: 40,
      completed: false,
    },
  ]

  const handlePlayPause = () => {
    setIsPlaying(!isPlaying)
    // In a real VR implementation, this would control the 360° video playback
  }

  const handleRestart = () => {
    setCurrentStop(0)
    setProgress(0)
    setIsPlaying(false)
  }

  const handleNextStop = () => {
    if (currentStop < tourStops.length - 1) {
      setCurrentStop(currentStop + 1)
      setProgress(((currentStop + 1) / tourStops.length) * 100)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg">
          <Maximize className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">VR Office Tour</h1>
          <p className="text-gray-600 dark:text-gray-400">Immersive 360° virtual reality onboarding experience</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* VR Viewer */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                360° Virtual Tour
                <Badge variant="outline" className="bg-gradient-to-r from-purple-100 to-pink-100">
                  VR Ready
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* VR Viewer Placeholder */}
              <div className="relative aspect-video bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 rounded-lg overflow-hidden">
                <div className="absolute inset-0 bg-black/20" />

                {/* 360° Placeholder Content */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <motion.div
                    animate={{ rotate: isPlaying ? 360 : 0 }}
                    transition={{ duration: 10, repeat: isPlaying ? Number.POSITIVE_INFINITY : 0, ease: "linear" }}
                    className="w-32 h-32 border-4 border-white/30 rounded-full flex items-center justify-center"
                  >
                    <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                      <Maximize className="h-8 w-8 text-white" />
                    </div>
                  </motion.div>
                </div>

                {/* VR Controls Overlay */}
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={handlePlayPause}>
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={handleRestart}>
                      <RotateCcw className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="secondary">
                      <Volume2 className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="secondary">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="text-white text-sm bg-black/50 px-3 py-1 rounded">
                    {tourStops[currentStop]?.title}
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="absolute top-4 left-4 right-4">
                  <Progress value={progress} className="h-2" />
                </div>
              </div>

              {/* Current Stop Info */}
              <div className="mt-4 p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg">
                <h3 className="font-semibold text-lg">{tourStops[currentStop]?.title}</h3>
                <p className="text-gray-600 mt-1">{tourStops[currentStop]?.description}</p>
                <div className="flex items-center justify-between mt-3">
                  <Badge variant="outline">
                    Stop {currentStop + 1} of {tourStops.length}
                  </Badge>
                  <Button onClick={handleNextStop} disabled={currentStop >= tourStops.length - 1}>
                    Next Stop
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tour Navigation */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tour Progress</CardTitle>
              <CardDescription>Navigate through different areas of our office</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {tourStops.map((stop, index) => (
                  <motion.div
                    key={stop.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      index === currentStop
                        ? "border-purple-200 bg-purple-50"
                        : index < currentStop
                          ? "border-green-200 bg-green-50"
                          : "border-gray-200 hover:border-gray-300"
                    }`}
                    onClick={() => setCurrentStop(index)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-sm">{stop.title}</div>
                        <div className="text-xs text-gray-600">{stop.duration}s duration</div>
                      </div>
                      <div className="flex items-center">
                        {index < currentStop && <Badge className="bg-green-100 text-green-800">✓</Badge>}
                        {index === currentStop && <Badge className="bg-purple-100 text-purple-800">Current</Badge>}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>VR Features</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>360° Immersive View</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Interactive Hotspots</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>Spatial Audio</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>VR Headset Compatible</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <span>Mobile VR Support</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* VR Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>How to Use VR Tour</CardTitle>
          <CardDescription>Get the most out of your virtual onboarding experience</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-xl">🥽</span>
              </div>
              <h3 className="font-medium mb-2">VR Headset</h3>
              <p className="text-sm text-gray-600">
                For the best experience, use a VR headset like Oculus Quest or similar device
              </p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-xl">📱</span>
              </div>
              <h3 className="font-medium mb-2">Mobile Device</h3>
              <p className="text-sm text-gray-600">
                Use your smartphone with a mobile VR viewer for a portable experience
              </p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-xl">🖥️</span>
              </div>
              <h3 className="font-medium mb-2">Desktop</h3>
              <p className="text-sm text-gray-600">
                Click and drag to look around, or use keyboard controls to navigate the tour
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
