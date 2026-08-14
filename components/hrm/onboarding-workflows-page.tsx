"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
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
import { CheckCircle, Clock, User, Calendar, Plus, Play } from "lucide-react"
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
        return "bg-primary-soft text-primary border-primary-soft-border"
      case "manager":
        return "bg-success-soft text-success border-success/20"
      case "hr":
        return "bg-violet-soft text-violet border-violet/20"
      case "it_department":
        return "bg-warning-soft text-warning border-warning/20"
      default:
        return "bg-surface-subtle text-muted-foreground border-border"
    }
  }

  if (loading) {
    return (
 <div className="space-y-6">
 <Skeleton className="h-8 w-1/3" />
 <Skeleton className="h-20 w-full rounded-lg" />
 <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
 <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  // TODO(design): buddy assignment and blocking badges per onboarding are in the handoff
  // but no buddy/blocker data exists in EmployeeOnboarding — skipped.
  return (
    <FeatureGate feature="automated_onboarding">
 <div className="space-y-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
 <h1 className="page-title">Onboarding workflows</h1>
 <p className="text-meta text-muted-foreground">
              Manage automated onboarding processes and track employee progress
            </p>
          </div>
 <Button className="h-8 text-[12.5px]">
 <Plus className="h-4 w-4 mr-2" />
            Create Workflow
          </Button>
        </div>

        {/* KPI strip */}
 <div className="rounded-lg border bg-card">
 <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-border-subtle">
            {[
              {
                title: "Active onboardings",
                value: activeOnboardings.filter((ob) => !ob.completed).length,
                context: "in progress today",
              },
              {
                title: "Completed",
                value: activeOnboardings.filter((ob) => ob.completed).length,
                context: "this month",
              },
              {
                title: "Workflows",
                value: workflows.length,
                context: "templates available",
              },
              {
                title: "Avg. completion",
                value: "12 days",
                context: "across all workflows",
              },
            ].map((stat) => (
 <div key={stat.title} className="px-4 py-3">
 <div className="table-header-micro text-faint">{stat.title}</div>
 <div className="mt-1 text-xl font-semibold">{stat.value}</div>
 <div className="text-meta text-muted-foreground">{stat.context}</div>
              </div>
            ))}
          </div>
        </div>

 <Tabs defaultValue="active" className="space-y-6">
          <TabsList>
            <TabsTrigger value="active">Active Onboardings</TabsTrigger>
            <TabsTrigger value="workflows">Workflow Templates</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

 <TabsContent value="active" className="space-y-6">
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Current onboarding progress</div>
 <CardContent className="p-4">
 <div className="space-y-4">
                  {activeOnboardings
                    .filter((ob) => !ob.completed)
                    .map((onboarding) => {
                      const workflow = workflows.find((w) => w.id === onboarding.workflowId)
                      const progress = (onboarding.completedSteps.length / (workflow?.totalSteps || 1)) * 100

                      return (
                        <div
                          key={onboarding.id}
 className="border border-border-subtle rounded-lg p-4 space-y-4"
                        >
 <div className="flex items-center justify-between">
 <div className="flex items-center gap-3">
 <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary text-[11px] font-semibold">
                                {onboarding.employeeName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                              </div>
                              <div>
 <h3 className="text-[13.5px] font-semibold">{onboarding.employeeName}</h3>
 <p className="text-meta text-muted-foreground">{workflow?.name}</p>
                              </div>
                            </div>
 <Badge variant="outline" className="rounded-[5px]">
                              Day{" "}
                              {Math.ceil(
                                (Date.now() - new Date(onboarding.startedAt).getTime()) / (1000 * 60 * 60 * 24),
                              )}
                            </Badge>
                          </div>

 <div className="space-y-1.5">
 <div className="flex items-center justify-between text-meta text-muted-foreground">
                              <span>Progress</span>
 <span className="font-mono tabular-nums">
                                {onboarding.completedSteps.length}/{workflow?.totalSteps} steps
                              </span>
                            </div>
 <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
 <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                            </div>
                          </div>

                          {workflow && (
 <div className="space-y-1.5">
 <h4 className="table-header-micro text-faint">Steps</h4>
                              {workflow.steps.map((step) => (
                                <div
                                  key={step.id}
 className={`flex items-center gap-3 rounded-md border p-2 transition-colors duration-150 ${
                                    step.id === onboarding.currentStep
                                      ? "bg-primary-soft border-primary-soft-border"
                                      : onboarding.completedSteps.includes(step.id)
                                        ? "bg-success-soft border-success/20"
                                        : "bg-surface-subtle border-transparent"
                                  }`}
                                >
                                  <div
 className={`p-1 rounded ${
                                      onboarding.completedSteps.includes(step.id)
                                        ? "text-success"
                                        : step.id === onboarding.currentStep
                                          ? "text-primary"
                                          : "text-faint"
                                    }`}
                                  >
                                    {getStepIcon(step.type)}
                                  </div>
 <div className="flex-1 min-w-0">
 <div className="text-[12.5px] font-medium truncate">{step.title}</div>
 <div className="text-meta text-muted-foreground truncate">{step.description}</div>
                                  </div>
 <span className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-[11px] font-medium capitalize ${getAssigneeColor(step.assignedTo)}`}>
                                    {step.assignedTo.replace("_", " ")}
                                  </span>
                                  {step.id === onboarding.currentStep && (
 <Button variant="outline" size="sm" className="h-7 text-[12px]" onClick={() => handleCompleteStep(onboarding.id, step.id)}>
                                      Complete
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}

                  {activeOnboardings.filter((ob) => !ob.completed).length === 0 && (
 <div className="text-center py-10">
 <Clock className="h-10 w-10 text-faint mx-auto mb-3" />
 <h3 className="text-[13.5px] font-semibold text-foreground mb-1">No active onboardings</h3>
 <p className="text-meta text-muted-foreground">
                        New hires appear here once a workflow is started for them
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

 <TabsContent value="workflows" className="space-y-6">
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">Workflow templates</div>
 <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(180px,1.5fr)_minmax(110px,1fr)_70px_90px_auto] items-center gap-x-4 bg-surface-subtle px-4 py-2 table-header-micro text-faint">
 <div>Workflow</div>
 <div className="max-sm:hidden">Department</div>
 <div className="max-sm:hidden text-right">Steps</div>
 <div className="max-sm:hidden text-right">Duration</div>
 <div className="text-right">Actions</div>
              </div>
 <div className="divide-y divide-border-subtle">
                {workflows.map((workflow) => (
                  <div
                    key={workflow.id}
 className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(180px,1.5fr)_minmax(110px,1fr)_70px_90px_auto] items-center gap-x-4 px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150"
                  >
 <div className="min-w-0">
 <div className="text-[13px] font-medium truncate">{workflow.name}</div>
 <div className="text-meta text-muted-foreground truncate sm:hidden">
                        {workflow.department} · {workflow.totalSteps} steps · ~{workflow.estimatedDuration} days
                      </div>
                    </div>
 <div className="max-sm:hidden text-[12.5px] text-muted-foreground truncate">{workflow.department}</div>
 <div className="max-sm:hidden text-right font-mono text-[12px] tabular-nums">{workflow.totalSteps}</div>
 <div className="max-sm:hidden text-right font-mono text-[12px] tabular-nums">~{workflow.estimatedDuration}d</div>
 <div className="flex justify-end gap-2">
                      <ResponsiveModal>
                        <ResponsiveModalTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
 className="h-7 text-[12px]"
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
 <div className="space-y-2">
                              {selectedWorkflow.steps.map((step) => (
 <div key={step.id} className="flex items-start gap-3 rounded-md border border-border-subtle p-3">
 <div className="p-1 rounded bg-primary-soft text-primary">{getStepIcon(step.type)}</div>
 <div className="flex-1 min-w-0">
 <div className="text-[13px] font-medium">{step.title}</div>
 <div className="text-meta text-muted-foreground mb-2">{step.description}</div>
 <div className="flex flex-wrap items-center gap-2">
 <span className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 text-[11px] font-medium capitalize ${getAssigneeColor(step.assignedTo)}`}>
                                        {step.assignedTo.replace("_", " ")}
                                      </span>
 <Badge variant="outline" className="rounded-[5px]">
                                        {step.estimatedDays} day{step.estimatedDays !== 1 ? "s" : ""}
                                      </Badge>
                                      {step.required && (
 <span className="inline-flex items-center rounded-[5px] border border-destructive/20 bg-destructive-soft px-2 py-0.5 text-[11px] font-medium text-destructive">
                                          Required
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </ResponsiveModalContent>
                      </ResponsiveModal>
 <Button variant="outline" size="sm" className="h-7 text-[12px]" onClick={() => handleStartOnboarding(workflow.id, "new-employee")}>
 <Play className="h-3 w-3 mr-1" />
                        Start
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

 <TabsContent value="analytics" className="space-y-6">
 <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Completion rates</div>
 <CardContent className="p-4">
 <div className="space-y-4">
                    {["Engineering", "Design", "Sales", "Marketing"].map((dept) => {
                      const completed = Math.floor(Math.random() * 20) + 10
                      const total = completed + Math.floor(Math.random() * 5) + 2
                      const rate = (completed / total) * 100

                      return (
 <div key={dept} className="space-y-1.5">
 <div className="flex items-center justify-between">
 <span className="text-[13px] font-medium">{dept}</span>
 <span className="text-meta text-muted-foreground font-mono tabular-nums">
                              {completed}/{total} ({rate.toFixed(1)}%)
                            </span>
                          </div>
 <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
 <div className="h-full rounded-full bg-primary" style={{ width: `${rate}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">Average completion time</div>
 <CardContent className="p-4">
 <div className="divide-y divide-border-subtle">
                    {workflows.map((workflow) => {
                      const avgDays = Math.floor(Math.random() * 10) + workflow.estimatedDuration - 2

                      return (
 <div key={workflow.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                          <div>
 <div className="text-[13px] font-medium">{workflow.name}</div>
 <div className="text-meta text-muted-foreground">{workflow.department}</div>
                          </div>
 <div className="text-right">
 <div className="text-[13px] font-medium font-mono tabular-nums">{avgDays} days</div>
                            <div
 className={`text-meta ${
                                avgDays <= workflow.estimatedDuration ? "text-success" : "text-warning"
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
