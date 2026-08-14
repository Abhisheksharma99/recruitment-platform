"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, Clock, Users, Zap, RefreshCw, CheckCircle } from "lucide-react"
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

  const getConfidenceTone = (confidence: number): StatusTone => {
    if (confidence >= 80) return "success"
    if (confidence >= 60) return "warning"
    return "danger"
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg lg:col-span-2" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Smart Scheduler</h1>
        <p className="text-meta text-muted-foreground">
          AI-powered interview scheduling with conflict detection and auto-rescheduling
        </p>
      </div>

      {/* Stats Overview */}
      <div className="rounded-lg border bg-card">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-border-subtle">
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Pending interviews</p>
            <p className="text-xl font-semibold">{suggestedSlots.length}</p>
            <p className="text-meta text-faint">Awaiting confirmation</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">High confidence</p>
            <p className="text-xl font-semibold">{suggestedSlots.filter((s) => s.confidence >= 80).length}</p>
            <p className="text-meta text-faint">≥80% fit</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Conflicts detected</p>
            <p className="text-xl font-semibold">{suggestedSlots.reduce((sum, s) => sum + s.conflicts.length, 0)}</p>
            <p className="text-meta text-faint">Across suggestions</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Auto-scheduled</p>
            <p className="text-xl font-semibold">12</p>
            <p className="text-meta text-faint">This week</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Schedule Generator */}
        <div className="rounded-lg border bg-card self-start">
          <div className="border-b border-border-subtle px-4 py-2.5">
            <h2 className="section-header">Generate schedule</h2>
          </div>
          <div className="space-y-4 p-4">
            <div>
              <label className="text-meta font-medium text-muted-foreground">Candidate</label>
              <Select value={selectedCandidate} onValueChange={setSelectedCandidate}>
                <SelectTrigger className="mt-1 h-8 text-[12.5px]">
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
              <label className="text-meta font-medium text-muted-foreground">Interviewer</label>
              <Select value={selectedInterviewer} onValueChange={setSelectedInterviewer}>
                <SelectTrigger className="mt-1 h-8 text-[12.5px]">
                  <SelectValue placeholder="Select interviewer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user-1">Sarah Recruiter</SelectItem>
                  <SelectItem value="user-2">Mike Manager</SelectItem>
                  <SelectItem value="user-3">Lisa Lead</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={handleGenerateSchedule} disabled={analyzing} className="h-8 w-full text-[12.5px]">
              {analyzing ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Analyzing Calendars...
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5 mr-1.5" />
                  Generate Smart Schedule
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Suggested Slots */}
        <div className="lg:col-span-2">
          <div className="rounded-lg border bg-card">
            <div className="border-b border-border-subtle px-4 py-2.5">
              <h2 className="section-header">Suggested interview slots</h2>
              <p className="text-meta text-faint">Optimized for availability and preferences</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {suggestedSlots.map((slot) => (
                <div key={slot.id} className="space-y-3 p-4 hover:bg-surface-subtle transition-colors duration-150">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-soft text-violet text-[11px] font-medium">
                        {slot.candidateName.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium truncate">{slot.candidateName}</p>
                        <p className="text-meta text-muted-foreground truncate">with {slot.interviewerName}</p>
                      </div>
                    </div>
                    <StatusBadge tone={getConfidenceTone(slot.confidence)} label={getConfidenceBadge(slot.confidence)} />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-meta text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-faint" />
                      {new Date(slot.suggestedTime).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-faint" />
                      {new Date(slot.suggestedTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      ({slot.duration} min)
                    </span>
                  </div>

                  {/* Conflicts */}
                  {slot.conflicts.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-meta font-medium text-warning">Potential conflicts</div>
                      {slot.conflicts.map((conflict, conflictIndex) => (
                        <div
                          key={conflictIndex}
                          className="rounded-[5px] bg-warning-soft px-2 py-1.5 text-meta text-warning"
                        >
                          {conflict}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Alternative Times */}
                  {slot.alternativeTimes.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-meta font-medium text-muted-foreground">Alternative times</div>
                      <div className="flex flex-wrap gap-1.5">
                        {slot.alternativeTimes.map((altTime, altIndex) => (
                          <Button
                            key={altIndex}
                            size="sm"
                            variant="outline"
                            onClick={() => handleReschedule(slot.id, altTime)}
                            className="h-7 rounded-[14px] px-2.5 text-[11.5px]"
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
                    <Button
                      variant="outline"
                      onClick={() => handleScheduleInterview(slot.id)}
                      className="h-8 flex-1 text-[12.5px]"
                    >
                      <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
                      Schedule Interview
                    </Button>
                    <Button variant="outline" className="h-8 flex-1 text-[12.5px]">
                      <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                      Find Alternatives
                    </Button>
                  </div>
                </div>
              ))}

              {suggestedSlots.length === 0 && (
                <div className="flex flex-col items-center py-12 text-center">
                  <Calendar className="h-8 w-8 text-faint mb-3" />
                  <p className="text-[13px] font-medium">No suggestions yet</p>
                  <p className="text-meta text-muted-foreground mt-1">
                    Generate a smart schedule to see AI-optimized interview slots
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Features */}
      <div className="rounded-lg border bg-card">
        <div className="border-b border-border-subtle px-4 py-2.5">
          <h2 className="section-header">Smart scheduling features</h2>
          <p className="text-meta text-faint">How AI optimizes your interview scheduling</p>
        </div>
        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="text-center p-4">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft">
              <Calendar className="h-5 w-5 text-primary" />
            </div>
            <h3 className="text-[13px] font-medium mb-1">Calendar Analysis</h3>
            <p className="text-meta text-muted-foreground">AI analyzes all calendars to find optimal meeting times</p>
          </div>
          <div className="text-center p-4">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-success-soft">
              <Users className="h-5 w-5 text-success" />
            </div>
            <h3 className="text-[13px] font-medium mb-1">Preference Learning</h3>
            <p className="text-meta text-muted-foreground">Learns from past scheduling patterns and preferences</p>
          </div>
          <div className="text-center p-4">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-violet-soft">
              <RefreshCw className="h-5 w-5 text-violet" />
            </div>
            <h3 className="text-[13px] font-medium mb-1">Auto-Rescheduling</h3>
            <p className="text-meta text-muted-foreground">Automatically suggests alternatives when conflicts arise</p>
          </div>
          <div className="text-center p-4">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-warning-soft">
              <Zap className="h-5 w-5 text-warning" />
            </div>
            <h3 className="text-[13px] font-medium mb-1">Instant Optimization</h3>
            <p className="text-meta text-muted-foreground">Real-time scheduling optimization with conflict detection</p>
          </div>
        </div>
      </div>
    </div>
  )
}
