"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { Brain, AlertTriangle, CheckCircle, Clock, TrendingUp, Users, Calendar } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface NextBestAction {
  id: string
  userId: string
  type: "candidate_follow_up" | "skill_development" | "retention_risk" | "interview_scheduling" | "performance_review"
  priority: "high" | "medium" | "low"
  title: string
  description: string
  suggestedAction: string
  reasoning: string
  candidateId?: string
  employeeId?: string
  createdAt: string
  completed?: boolean
  completedAt?: string
}

export function NextBestActionPage() {
  const [actions, setActions] = useState<NextBestAction[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadActions = async () => {
      try {
        const response = await fetch("/api/ai/next-best-actions")
        if (response.ok) {
          const data = await response.json()
          setActions(data)
        }
      } catch (error) {
        console.error("Failed to load next best actions:", error)
        toast.error("Failed to load recommendations")
      } finally {
        setLoading(false)
      }
    }

    loadActions()
  }, [])

  const handleCompleteAction = async (actionId: string) => {
    try {
      const response = await fetch(`/api/ai/next-best-actions/${actionId}/complete`, {
        method: "POST",
      })

      if (response.ok) {
        setActions((prev) =>
          prev.map((action) =>
            action.id === actionId ? { ...action, completed: true, completedAt: new Date().toISOString() } : action,
          ),
        )
        toast.success("Action completed!")
      } else {
        toast.error("Failed to complete action")
      }
    } catch (error) {
      toast.error("Error completing action")
    }
  }

  const handleDismissAction = async (actionId: string) => {
    try {
      const response = await fetch(`/api/ai/next-best-actions/${actionId}/dismiss`, {
        method: "POST",
      })

      if (response.ok) {
        setActions((prev) => prev.filter((action) => action.id !== actionId))
        toast.success("Action dismissed")
      } else {
        toast.error("Failed to dismiss action")
      }
    } catch (error) {
      toast.error("Error dismissing action")
    }
  }

  const getActionIcon = (type: string) => {
    switch (type) {
      case "candidate_follow_up":
        return <Users className="h-4 w-4" />
      case "skill_development":
        return <TrendingUp className="h-4 w-4" />
      case "retention_risk":
        return <AlertTriangle className="h-4 w-4" />
      case "interview_scheduling":
        return <Calendar className="h-4 w-4" />
      case "performance_review":
        return <CheckCircle className="h-4 w-4" />
      default:
        return <Brain className="h-4 w-4" />
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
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

  const getTypeColor = (type: string) => {
    switch (type) {
      case "candidate_follow_up":
        return "bg-blue-100 text-blue-800"
      case "skill_development":
        return "bg-purple-100 text-purple-800"
      case "retention_risk":
        return "bg-red-100 text-red-800"
      case "interview_scheduling":
        return "bg-green-100 text-green-800"
      case "performance_review":
        return "bg-orange-100 text-orange-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const activeActions = actions.filter((action) => !action.completed)
  const completedActions = actions.filter((action) => action.completed)

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <FeatureGate feature="next_best_action">
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Brain className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">AI Next Best Actions</h1>
            <p className="text-gray-600 dark:text-gray-400">
              AI-powered recommendations for optimal HR decisions and actions
            </p>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Active Recommendations",
              value: activeActions.length,
              icon: Brain,
              color: "text-blue-600",
            },
            {
              title: "High Priority",
              value: activeActions.filter((a) => a.priority === "high").length,
              icon: AlertTriangle,
              color: "text-red-600",
            },
            {
              title: "Completed Today",
              value: completedActions.filter(
                (a) => new Date(a.completedAt || "").toDateString() === new Date().toDateString(),
              ).length,
              icon: CheckCircle,
              color: "text-green-600",
            },
            {
              title: "Avg. Response Time",
              value: "2.3 hours",
              icon: Clock,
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

        {/* Active Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Recommended Actions</CardTitle>
            <CardDescription>AI-generated recommendations based on current data and patterns</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activeActions.map((action, index) => (
                <motion.div
                  key={action.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`border rounded-lg p-4 space-y-4 ${
                    action.priority === "high" ? "border-red-200 bg-red-50/50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded ${getTypeColor(action.type)}`}>{getActionIcon(action.type)}</div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{action.title}</h3>
                          <Badge className={getPriorityColor(action.priority)}>{action.priority} priority</Badge>
                          <Badge variant="outline" className={getTypeColor(action.type)}>
                            {action.type.replace("_", " ")}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{action.description}</p>
                        <div className="text-xs text-gray-500">
                          <strong>AI Reasoning:</strong> {action.reasoning}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-gray-500">{new Date(action.createdAt).toLocaleDateString()}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleCompleteAction(action.id)}
                      className="flex items-center gap-1"
                    >
                      <CheckCircle className="h-3 w-3" />
                      {action.suggestedAction.replace("_", " ")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDismissAction(action.id)}>
                      Dismiss
                    </Button>
                    {action.candidateId && (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={`/candidates/${action.candidateId}`}>View Candidate</a>
                      </Button>
                    )}
                    {action.employeeId && (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={`/employees/${action.employeeId}`}>View Employee</a>
                      </Button>
                    )}
                  </div>
                </motion.div>
              ))}

              {activeActions.length === 0 && (
                <div className="text-center py-8">
                  <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No active recommendations</h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    AI is analyzing your data to generate new recommendations
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Completed Actions */}
        {completedActions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recently Completed Actions</CardTitle>
              <CardDescription>Actions you've completed based on AI recommendations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {completedActions.slice(0, 5).map((action, index) => (
                  <div
                    key={action.id}
                    className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <div>
                        <div className="font-medium text-sm">{action.title}</div>
                        <div className="text-xs text-gray-600">
                          Completed {new Date(action.completedAt || "").toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-green-700">
                      Completed
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </FeatureGate>
  )
}
