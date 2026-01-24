"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import { Heart, AlertTriangle, Smile, Frown } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface PulseResponse {
  id: string
  employeeId: string
  week: string
  mood: number
  stress: number
  workload: number
  satisfaction: number
  burnoutRisk: "low" | "medium" | "high"
  comments: string
  submittedAt: string
}

interface PulseAlert {
  id: string
  employeeId: string
  type: "burnout_risk" | "low_satisfaction" | "high_stress"
  severity: "low" | "medium" | "high"
  message: string
  createdAt: string
  resolved: boolean
}

export function WellbeingPulsePage() {
  const [responses, setResponses] = useState<PulseResponse[]>([])
  const [alerts, setAlerts] = useState<PulseAlert[]>([])
  const [currentResponse, setCurrentResponse] = useState({
    mood: [3],
    stress: [3],
    workload: [3],
    satisfaction: [3],
    comments: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch("/api/wellbeing/pulse")
        if (response.ok) {
          const data = await response.json()
          setResponses(data.responses || [])
          setAlerts(data.alerts || [])
        }
      } catch (error) {
        console.error("Failed to load pulse data:", error)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleSubmitPulse = async () => {
    setSubmitting(true)
    try {
      const response = await fetch("/api/wellbeing/pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mood: currentResponse.mood[0],
          stress: currentResponse.stress[0],
          workload: currentResponse.workload[0],
          satisfaction: currentResponse.satisfaction[0],
          comments: currentResponse.comments,
        }),
      })

      if (response.ok) {
        const newResponse = await response.json()
        setResponses((prev) => [newResponse, ...prev])
        setCurrentResponse({
          mood: [3],
          stress: [3],
          workload: [3],
          satisfaction: [3],
          comments: "",
        })
        toast.success("Pulse check submitted successfully!")
      } else {
        toast.error("Failed to submit pulse check")
      }
    } catch (error) {
      toast.error("Error submitting pulse check")
    } finally {
      setSubmitting(false)
    }
  }

  const calculateBurnoutRisk = (mood: number, stress: number, workload: number, satisfaction: number) => {
    const riskScore = 5 - mood + stress + workload + (5 - satisfaction)
    if (riskScore >= 12) return "high"
    if (riskScore >= 8) return "medium"
    return "low"
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "high":
        return "bg-red-100 text-red-800 border-red-200"
      case "medium":
        return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "low":
        return "bg-green-100 text-green-800 border-green-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getSliderColor = (value: number, reverse = false) => {
    const score = reverse ? 6 - value : value
    if (score >= 4) return "bg-green-500"
    if (score >= 3) return "bg-yellow-500"
    return "bg-red-500"
  }

  const currentRisk = calculateBurnoutRisk(
    currentResponse.mood[0],
    currentResponse.stress[0],
    currentResponse.workload[0],
    currentResponse.satisfaction[0],
  )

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
        <Heart className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Wellbeing Pulse</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Weekly check-ins to monitor team wellbeing and prevent burnout
          </p>
        </div>
      </div>

      {/* Active Alerts */}
      {alerts.filter((alert) => !alert.resolved).length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-800">
              <AlertTriangle className="h-5 w-5" />
              Wellbeing Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {alerts
                .filter((alert) => !alert.resolved)
                .map((alert) => (
                  <div key={alert.id} className="flex items-center justify-between p-3 bg-white rounded border">
                    <div>
                      <div className="font-medium text-sm">{alert.message}</div>
                      <div className="text-xs text-gray-600">{new Date(alert.createdAt).toLocaleDateString()}</div>
                    </div>
                    <Badge className={getRiskColor(alert.severity)}>{alert.severity} priority</Badge>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pulse Check Form */}
        <Card>
          <CardHeader>
            <CardTitle>Weekly Pulse Check</CardTitle>
            <CardDescription>How are you feeling this week? Your responses are confidential.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Mood */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Mood</label>
                <div className="flex items-center gap-2">
                  <Frown className="h-4 w-4 text-red-500" />
                  <span className="text-sm">{currentResponse.mood[0]}/5</span>
                  <Smile className="h-4 w-4 text-green-500" />
                </div>
              </div>
              <Slider
                value={currentResponse.mood}
                onValueChange={(value) => setCurrentResponse({ ...currentResponse, mood: value })}
                max={5}
                min={1}
                step={1}
                className="w-full"
              />
            </div>

            {/* Stress Level */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Stress Level</label>
                <span className="text-sm">{currentResponse.stress[0]}/5</span>
              </div>
              <Slider
                value={currentResponse.stress}
                onValueChange={(value) => setCurrentResponse({ ...currentResponse, stress: value })}
                max={5}
                min={1}
                step={1}
                className="w-full"
              />
            </div>

            {/* Workload */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Workload</label>
                <span className="text-sm">{currentResponse.workload[0]}/5</span>
              </div>
              <Slider
                value={currentResponse.workload}
                onValueChange={(value) => setCurrentResponse({ ...currentResponse, workload: value })}
                max={5}
                min={1}
                step={1}
                className="w-full"
              />
            </div>

            {/* Job Satisfaction */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Job Satisfaction</label>
                <span className="text-sm">{currentResponse.satisfaction[0]}/5</span>
              </div>
              <Slider
                value={currentResponse.satisfaction}
                onValueChange={(value) => setCurrentResponse({ ...currentResponse, satisfaction: value })}
                max={5}
                min={1}
                step={1}
                className="w-full"
              />
            </div>

            {/* Comments */}
            <div className="space-y-3">
              <label className="text-sm font-medium">Additional Comments (Optional)</label>
              <Textarea
                placeholder="Share any thoughts or concerns..."
                value={currentResponse.comments}
                onChange={(e) => setCurrentResponse({ ...currentResponse, comments: e.target.value })}
                rows={3}
              />
            </div>

            {/* Burnout Risk Indicator */}
            <div className="p-3 rounded-lg border">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Burnout Risk Assessment</span>
                <Badge className={getRiskColor(currentRisk)}>{currentRisk} risk</Badge>
              </div>
            </div>

            <Button onClick={handleSubmitPulse} disabled={submitting} className="w-full">
              {submitting ? "Submitting..." : "Submit Pulse Check"}
            </Button>
          </CardContent>
        </Card>

        {/* Recent Responses & Trends */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Your Wellbeing Trends</CardTitle>
              <CardDescription>Track your wellbeing over time</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {responses.slice(0, 4).map((response, index) => (
                  <motion.div
                    key={response.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="p-3 border rounded-lg"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Week of {response.week}</span>
                      <Badge className={getRiskColor(response.burnoutRisk)}>{response.burnoutRisk} risk</Badge>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-xs">
                      <div className="text-center">
                        <div className="text-gray-600">Mood</div>
                        <div className="font-medium">{response.mood}/5</div>
                      </div>
                      <div className="text-center">
                        <div className="text-gray-600">Stress</div>
                        <div className="font-medium">{response.stress}/5</div>
                      </div>
                      <div className="text-center">
                        <div className="text-gray-600">Workload</div>
                        <div className="font-medium">{response.workload}/5</div>
                      </div>
                      <div className="text-center">
                        <div className="text-gray-600">Satisfaction</div>
                        <div className="font-medium">{response.satisfaction}/5</div>
                      </div>
                    </div>
                  </motion.div>
                ))}

                {responses.length === 0 && (
                  <div className="text-center py-8">
                    <Heart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No pulse data yet</h3>
                    <p className="text-gray-600 dark:text-gray-400">Submit your first pulse check to start tracking</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Wellbeing Resources</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="font-medium">Employee Assistance Program</div>
                  <div className="text-gray-600">24/7 confidential support available</div>
                </div>
                <div className="p-3 bg-green-50 rounded-lg">
                  <div className="font-medium">Mental Health Days</div>
                  <div className="text-gray-600">Take time off when you need it</div>
                </div>
                <div className="p-3 bg-purple-50 rounded-lg">
                  <div className="font-medium">Wellness Workshops</div>
                  <div className="text-gray-600">Monthly sessions on stress management</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
