"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { CheckCircle, Clock, User, Calendar, Plus, Play, RotateCcw } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface OnboardingStep {
  id: string
  title: string
  description: string
  type: "task" | "training" | "meeting" | "document"
  estimatedDays: number
  required: boolean
  assignedTo: "employee" | "manager" | "hr" | "it_department"
  completed?: boolean
  completedAt?: string
}

interface OnboardingWorkflow {
  id: string
  name: string
  department: string
  steps: OnboardingStep[]
  totalSteps: number
  estimatedDuration: number
}

interface EmployeeOnboarding {
  id: string
  employeeId: string
  employeeName: string
  workflowId: string
  startedAt: string
  completedSteps: string[]
  currentStep: string
  completed: boolean
  completedAt?: string
}

export function OnboardingWorkflowsPage() {
  const [workflows, setWorkflows] = useState<OnboardingWorkflow[]>([])
  const [activeOnboardings, setActiveOnboardings] = useState<EmployeeOnboarding[]>([])
  const [selectedWorkflow, setSelectedWorkflow] = useState<OnboardingWorkflow | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [workflowsRes, onboardingsRes] = await Promise.all([
          fetch("/api/hrm/onboarding-workflows"),
          fetch("/api/hrm/active-onboardings"),
        ])

        if (workflowsRes.ok) setWorkflows(await workflowsRes.json())
        if (onboardingsRes.ok) setActiveOnboardings(await onboardingsRes.json())
      } catch (error) {
        console.error("Failed to load onboarding data:", error)
        toast.error("Failed to load data")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleStartOnboarding = async (workflowId: string, employeeId: string) => {
    try {
      const response = await fetch("/api/hrm/onboarding/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowId, employeeId }),
      })

      if (response.ok) {
        const newOnboarding = await response.json()
        setActiveOnboardings((prev) => [...prev, newOnboarding])
        toast.success("Onboarding started successfully!")
      } else {
        toast.error("Failed to start onboarding")
      }
    } catch (error) {
      toast.error("Error starting onboarding")
    }
  }

  const handleCompleteStep = async (onboardingId: string, stepId: string) => {
    try {
      const response = await fetch("/api/hrm/onboarding/complete-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingId, stepId }),
      })

      if (response.ok) {
        const updatedOnboarding = await response.json()
        setActiveOnboardings((prev) => prev.map((ob) => (ob.id === onboardingId ? updatedOnboarding : ob)))
        toast.success("Step completed!")
      } else {
        toast.error("Failed to complete step")
      }
    } catch (error) {
      toast.error("Error completing step")
    }
  }

  const getStepIcon = (type: string) => {
    switch (type) {
      case "task":
        return <CheckCircle className="h-4 w-4" />
      case "training":
        return <Play className="h-4 w-4" />
      case "meeting":
        return <Calendar className="h-4 w-4" />
      case "document":
        return <User className="h-4 w-4" />
      default:
        return <Clock className="h-4 w-4" />
    }
  }

  const getAssigneeColor = (assignedTo: string) => {
    switch (assignedTo) {
      case "employee":
        return "bg-blue-100 text-blue-800"
      case "manager":
        return "bg-green-100 text-green-800"
      case "hr":
        return "bg-purple-100 text-purple-800"
      case "it_department":
        return "bg-orange-100 text-orange-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <FeatureGate feature="automated_onboarding">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Onboarding Workflows</h1>
            <p className="text-gray-600 dark:text-gray-400">
              Manage automated onboarding processes and track employee progress
            </p>
          </div>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Create Workflow
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Active Onboardings",
              value: activeOnboardings.filter((ob) => !ob.completed).length,
              icon: Clock,
              color: "text-blue-600",
            },
            {
              title: "Completed This Month",
              value: activeOnboardings.filter((ob) => ob.completed).length,
              icon: CheckCircle,
              color: "text-green-600",
            },
            {
              title: "Total Workflows",
              value: workflows.length,
              icon: RotateCcw,
              color: "text-purple-600",
            },
            {
              title: "Avg. Completion Time",
              value: "12 days",
              icon: Calendar,
              color: "text-orange-600",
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

        <Tabs defaultValue="active" className="space-y-6">
          <TabsList>
            <TabsTrigger value="active">Active Onboardings</TabsTrigger>
            <TabsTrigger value="workflows">Workflow Templates</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Current Onboarding Progress</CardTitle>
                <CardDescription>Track the progress of employees currently going through onboarding</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {activeOnboardings
                    .filter((ob) => !ob.completed)
                    .map((onboarding, index) => {
                      const workflow = workflows.find((w) => w.id === onboarding.workflowId)
                      const progress = (onboarding.completedSteps.length / (workflow?.totalSteps || 1)) * 100

                      return (
                        <motion.div
                          key={onboarding.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          className="border rounded-lg p-4 space-y-4"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-semibold">{onboarding.employeeName}</h3>
                              <p className="text-sm text-gray-600">{workflow?.name}</p>
                            </div>
                            <Badge variant="outline">
                              Day{" "}
                              {Math.ceil(
                                (Date.now() - new Date(onboarding.startedAt).getTime()) / (1000 * 60 * 60 * 24),
                              )}
                            </Badge>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span>Progress</span>
                              <span>
                                {onboarding.completedSteps.length}/{workflow?.totalSteps} steps
                              </span>
                            </div>
                            <Progress value={progress} className="h-2" />
                          </div>

                          {workflow && (
                            <div className="space-y-2">
                              <h4 className="text-sm font-medium">Current Step:</h4>
                              {workflow.steps.map((step) => (
                                <div
                                  key={step.id}
                                  className={`flex items-center gap-3 p-2 rounded ${
                                    step.id === onboarding.currentStep
                                      ? "bg-blue-50 border border-blue-200"
                                      : onboarding.completedSteps.includes(step.id)
                                        ? "bg-green-50 border border-green-200"
                                        : "bg-gray-50"
                                  }`}
                                >
                                  <div
                                    className={`p-1 rounded ${
                                      onboarding.completedSteps.includes(step.id)
                                        ? "bg-green-500 text-white"
                                        : step.id === onboarding.currentStep
                                          ? "bg-blue-500 text-white"
                                          : "bg-gray-300"
                                    }`}
                                  >
                                    {getStepIcon(step.type)}
                                  </div>
                                  <div className="flex-1">
                                    <div className="text-sm font-medium">{step.title}</div>
                                    <div className="text-xs text-gray-600">{step.description}</div>
                                  </div>
                                  <Badge className={getAssigneeColor(step.assignedTo)}>
                                    {step.assignedTo.replace("_", " ")}
                                  </Badge>
                                  {step.id === onboarding.currentStep && (
                                    <Button size="sm" onClick={() => handleCompleteStep(onboarding.id, step.id)}>
                                      Complete
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </motion.div>
                      )
                    })}

                  {activeOnboardings.filter((ob) => !ob.completed).length === 0 && (
                    <div className="text-center py-8">
                      <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No active onboardings</h3>
                      <p className="text-gray-600 dark:text-gray-400">
                        Start a new onboarding process to see progress here
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="workflows" className="space-y-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {workflows.map((workflow, index) => (
                <motion.div
                  key={workflow.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        {workflow.name}
                        <Badge variant="outline">{workflow.department}</Badge>
                      </CardTitle>
                      <CardDescription>
                        {workflow.totalSteps} steps • ~{workflow.estimatedDuration} days
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        {workflow.steps.slice(0, 3).map((step) => (
                          <div key={step.id} className="flex items-center gap-2 text-sm">
                            {getStepIcon(step.type)}
                            <span className="truncate">{step.title}</span>
                          </div>
                        ))}
                        {workflow.steps.length > 3 && (
                          <div className="text-xs text-gray-500">+{workflow.steps.length - 3} more steps</div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <ResponsiveModal>
                          <ResponsiveModalTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => setSelectedWorkflow(workflow)}
                            >
                              View Details
                            </Button>
                          </ResponsiveModalTrigger>
                          <ResponsiveModalContent className="max-w-2xl">
                            <ResponsiveModalHeader>
                              <ResponsiveModalTitle>{selectedWorkflow?.name}</ResponsiveModalTitle>
                              <ResponsiveModalDescription>Detailed workflow steps and requirements</ResponsiveModalDescription>
                            </ResponsiveModalHeader>
                            {selectedWorkflow && (
                              <div className="space-y-4">
                                {selectedWorkflow.steps.map((step, stepIndex) => (
                                  <div key={step.id} className="flex items-start gap-3 p-3 border rounded">
                                    <div className="p-1 bg-primary/10 rounded">{getStepIcon(step.type)}</div>
                                    <div className="flex-1">
                                      <div className="font-medium">{step.title}</div>
                                      <div className="text-sm text-gray-600 mb-2">{step.description}</div>
                                      <div className="flex items-center gap-2">
                                        <Badge className={getAssigneeColor(step.assignedTo)}>
                                          {step.assignedTo.replace("_", " ")}
                                        </Badge>
                                        <Badge variant="outline">
                                          {step.estimatedDays} day{step.estimatedDays !== 1 ? "s" : ""}
                                        </Badge>
                                        {step.required && <Badge variant="destructive">Required</Badge>}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </ResponsiveModalContent>
                        </ResponsiveModal>
                        <Button size="sm" onClick={() => handleStartOnboarding(workflow.id, "new-employee")}>
                          <Play className="h-3 w-3 mr-1" />
                          Start
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Completion Rates</CardTitle>
                  <CardDescription>Onboarding completion statistics by department</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {["Engineering", "Design", "Sales", "Marketing"].map((dept) => {
                      const completed = Math.floor(Math.random() * 20) + 10
                      const total = completed + Math.floor(Math.random() * 5) + 2
                      const rate = (completed / total) * 100

                      return (
                        <div key={dept} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{dept}</span>
                            <span className="text-sm text-gray-600">
                              {completed}/{total} ({rate.toFixed(1)}%)
                            </span>
                          </div>
                          <Progress value={rate} className="h-2" />
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Average Completion Time</CardTitle>
                  <CardDescription>Time to complete onboarding by workflow</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {workflows.map((workflow) => {
                      const avgDays = Math.floor(Math.random() * 10) + workflow.estimatedDuration - 2

                      return (
                        <div key={workflow.id} className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{workflow.name}</div>
                            <div className="text-sm text-gray-600">{workflow.department}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-medium">{avgDays} days</div>
                            <div
                              className={`text-sm ${
                                avgDays <= workflow.estimatedDuration ? "text-green-600" : "text-orange-600"
                              }`}
                            >
                              {avgDays <= workflow.estimatedDuration ? "On track" : "Delayed"}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </FeatureGate>
  )
}
