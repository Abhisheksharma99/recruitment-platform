"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, Clock, Users, Zap, RefreshCw, CheckCircle } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface InterviewSlot {
  id: string
  candidateId: string
  candidateName: string
  interviewerId: string
  interviewerName: string
  suggestedTime: string
  duration: number
  confidence: number
  conflicts: string[]
  alternativeTimes: string[]
}

interface SchedulingConflict {
  type: "meeting" | "unavailable" | "preference"
  description: string
  severity: "high" | "medium" | "low"
}

export function SmartSchedulerPage() {
  const [suggestedSlots, setSuggestedSlots] = useState<InterviewSlot[]>([])
  const [selectedCandidate, setSelectedCandidate] = useState<string>("")
  const [selectedInterviewer, setSelectedInterviewer] = useState<string>("")
  const [analyzing, setAnalyzing] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch("/api/scheduling/suggestions")
        if (response.ok) {
          const data = await response.json()
          setSuggestedSlots(data)
        }
      } catch (error) {
        console.error("Failed to load scheduling data:", error)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleGenerateSchedule = async () => {
    setAnalyzing(true)
    try {
      const response = await fetch("/api/scheduling/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: selectedCandidate,
          interviewerId: selectedInterviewer,
        }),
      })

      if (response.ok) {
        const newSlots = await response.json()
        setSuggestedSlots(newSlots)
        toast.success("Smart schedule generated!")
      } else {
        toast.error("Failed to generate schedule")
      }
    } catch (error) {
      toast.error("Error generating schedule")
    } finally {
      setAnalyzing(false)
    }
  }

  const handleScheduleInterview = async (slotId: string) => {
    try {
      const response = await fetch(`/api/scheduling/confirm/${slotId}`, {
        method: "POST",
      })

      if (response.ok) {
        setSuggestedSlots((prev) => prev.filter((slot) => slot.id !== slotId))
        toast.success("Interview scheduled successfully!")
      } else {
        toast.error("Failed to schedule interview")
      }
    } catch (error) {
      toast.error("Error scheduling interview")
    }
  }

  const handleReschedule = async (slotId: string, newTime: string) => {
    try {
      const response = await fetch(`/api/scheduling/reschedule/${slotId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newTime }),
      })

      if (response.ok) {
        toast.success("Interview rescheduled!")
        // Reload suggestions
        handleGenerateSchedule()
      } else {
        toast.error("Failed to reschedule")
      }
    } catch (error) {
      toast.error("Error rescheduling interview")
    }
  }

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return "text-green-600"
    if (confidence >= 60) return "text-yellow-600"
    return "text-red-600"
  }

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 80) return "High Confidence"
    if (confidence >= 60) return "Medium Confidence"
    return "Low Confidence"
  }

  const getConfidenceBadgeColor = (confidence: number) => {
    if (confidence >= 80) return "bg-green-100 text-green-800"
    if (confidence >= 60) return "bg-yellow-100 text-yellow-800"
    return "bg-red-100 text-red-800"
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-64 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Zap className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Smart Scheduler</h1>
          <p className="text-gray-600 dark:text-gray-400">
            AI-powered interview scheduling with conflict detection and auto-rescheduling
          </p>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "Pending Interviews",
            value: suggestedSlots.length,
            icon: Calendar,
            color: "text-blue-600",
          },
          {
            title: "High Confidence",
            value: suggestedSlots.filter((s) => s.confidence >= 80).length,
            icon: CheckCircle,
            color: "text-green-600",
          },
          {
            title: "Conflicts Detected",
            value: suggestedSlots.reduce((sum, s) => sum + s.conflicts.length, 0),
            icon: RefreshCw,
            color: "text-orange-600",
          },
          {
            title: "Auto-Scheduled",
            value: "12 this week",
            icon: Zap,
            color: "text-purple-600",
          },
        ].map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card className="hover:shadow-lg transition-shadow">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Schedule Generator */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              Generate Schedule
            </CardTitle>
            <CardDescription>AI-powered interview scheduling</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Candidate</label>
              <Select value={selectedCandidate} onValueChange={setSelectedCandidate}>
                <SelectTrigger>
                  <SelectValue placeholder="Select candidate" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="candidate-1">Jane Doe</SelectItem>
                  <SelectItem value="candidate-2">John Smith</SelectItem>
                  <SelectItem value="candidate-3">Alice Johnson</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium">Interviewer</label>
              <Select value={selectedInterviewer} onValueChange={setSelectedInterviewer}>
                <SelectTrigger>
                  <SelectValue placeholder="Select interviewer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user-1">Sarah Recruiter</SelectItem>
                  <SelectItem value="user-2">Mike Manager</SelectItem>
                  <SelectItem value="user-3">Lisa Lead</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={handleGenerateSchedule} disabled={analyzing} className="w-full">
              {analyzing ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing Calendars...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 mr-2" />
                  Generate Smart Schedule
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Suggested Slots */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>AI-Suggested Interview Slots</CardTitle>
              <CardDescription>Optimized scheduling based on availability and preferences</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {suggestedSlots.map((slot, index) => (
                  <motion.div
                    key={slot.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="border rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">{slot.candidateName}</h3>
                        <p className="text-sm text-gray-600">with {slot.interviewerName}</p>
                      </div>
                      <Badge className={getConfidenceBadgeColor(slot.confidence)}>
                        {getConfidenceBadge(slot.confidence)}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-gray-500" />
                        <span>{new Date(slot.suggestedTime).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-gray-500" />
                        <span>
                          {new Date(slot.suggestedTime).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          ({slot.duration} min)
                        </span>
                      </div>
                    </div>

                    {/* Conflicts */}
                    {slot.conflicts.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-sm font-medium text-orange-600">Potential Conflicts:</div>
                        {slot.conflicts.map((conflict, conflictIndex) => (
                          <div key={conflictIndex} className="text-xs text-orange-600 bg-orange-50 p-2 rounded">
                            {conflict}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Alternative Times */}
                    {slot.alternativeTimes.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-sm font-medium">Alternative Times:</div>
                        <div className="flex flex-wrap gap-2">
                          {slot.alternativeTimes.map((altTime, altIndex) => (
                            <Button
                              key={altIndex}
                              size="sm"
                              variant="outline"
                              onClick={() => handleReschedule(slot.id, altTime)}
                              className="text-xs"
                            >
                              {new Date(altTime).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button onClick={() => handleScheduleInterview(slot.id)} className="flex-1">
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Schedule Interview
                      </Button>
                      <Button variant="outline" className="flex-1">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Find Alternatives
                      </Button>
                    </div>
                  </motion.div>
                ))}

                {suggestedSlots.length === 0 && (
                  <div className="text-center py-8">
                    <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No suggestions yet</h3>
                    <p className="text-gray-600 dark:text-gray-400">
                      Generate a smart schedule to see AI-optimized interview slots
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AI Features */}
      <Card>
        <CardHeader>
          <CardTitle>Smart Scheduling Features</CardTitle>
          <CardDescription>How AI optimizes your interview scheduling</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
              <h3 className="font-medium mb-2">Calendar Analysis</h3>
              <p className="text-sm text-gray-600">AI analyzes all calendars to find optimal meeting times</p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <h3 className="font-medium mb-2">Preference Learning</h3>
              <p className="text-sm text-gray-600">Learns from past scheduling patterns and preferences</p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <RefreshCw className="h-6 w-6 text-purple-600" />
              </div>
              <h3 className="font-medium mb-2">Auto-Rescheduling</h3>
              <p className="text-sm text-gray-600">Automatically suggests alternatives when conflicts arise</p>
            </div>
            <div className="text-center p-4">
              <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <Zap className="h-6 w-6 text-orange-600" />
              </div>
              <h3 className="font-medium mb-2">Instant Optimization</h3>
              <p className="text-sm text-gray-600">Real-time scheduling optimization with conflict detection</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
