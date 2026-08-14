"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Calendar, FileText, MessageSquare, Clock, CheckCircle } from "lucide-react"
import { toast } from "sonner"

interface Application {
  id: string
  jobTitle: string
  company: string
  status: string
  appliedDate: string
  lastUpdated: string
  stages: {
    name: string
    completed: boolean
    date?: string
  }[]
  feedback?: string
  nextSteps?: string
}

export function CandidateApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("all")

  useEffect(() => {
    fetchApplications()
  }, [])

  const fetchApplications = async () => {
    try {
      const response = await fetch('/api/candidate/applications', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch applications: ${response.statusText}`)
      }

      const data = await response.json()
      setApplications(data.applications || [])
    } catch (error) {
      console.error("Failed to fetch applications:", error)
      toast.error("Failed to load applications")
    } finally {
      setLoading(false)
    }
  }

  const filteredApplications =
    activeTab === "all" ? applications : applications.filter((app) => app.status === activeTab)

  if (loading) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="page-title text-foreground">My Applications</h1>
          <p className="text-[12.5px] text-muted-foreground">Track and manage your job applications</p>
        </div>
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    )
  }

  const kpis = [
    { label: "Total applications", value: applications.length, context: "all time" },
    { label: "Interviews", value: applications.filter((app) => app.status === "interview").length, context: "in progress" },
    { label: "Offers", value: applications.filter((app) => app.status === "offer").length, context: "received" },
    { label: "Rejected", value: applications.filter((app) => app.status === "rejected").length, context: "closed" },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title text-foreground">My Applications</h1>
        <p className="text-[12.5px] text-muted-foreground">Track and manage your job applications</p>
      </div>

      {/* KPI strip: one bordered container, internal border-separated cells */}
      <div className="grid grid-cols-2 md:grid-cols-4 rounded-lg border bg-card divide-y divide-border-subtle md:divide-y-0 md:divide-x">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="px-4 py-3">
            <p className="table-header-micro text-faint">{kpi.label}</p>
            <p className="text-xl font-semibold text-foreground">{kpi.value}</p>
            <p className="text-meta text-muted-foreground">{kpi.context}</p>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader className="border-b px-4 py-2.5">
          <CardTitle className="section-header">Application tracker</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-4">
            <TabsList>
              <TabsTrigger value="all">All ({applications.length})</TabsTrigger>
              <TabsTrigger value="applied">
                Applied ({applications.filter((app) => app.status === "applied").length})
              </TabsTrigger>
              <TabsTrigger value="interview">
                Interviews ({applications.filter((app) => app.status === "interview").length})
              </TabsTrigger>
              <TabsTrigger value="offer">
                Offers ({applications.filter((app) => app.status === "offer").length})
              </TabsTrigger>
              <TabsTrigger value="rejected">
                Rejected ({applications.filter((app) => app.status === "rejected").length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="space-y-4">
            {filteredApplications.map((application) => {
              const currentIndex = application.stages.findIndex((s) => !s.completed)
              return (
              <div key={application.id} className="rounded-lg border bg-card overflow-hidden">
                <div className="border-b px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[13.5px] font-semibold text-foreground truncate">{application.jobTitle}</h3>
                    <p className="text-meta text-muted-foreground">{application.company}</p>
                  </div>
                  <StatusBadge label={application.status} className="capitalize shrink-0" />
                </div>
                <div className="p-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-muted-foreground">
                      <span className="flex items-center">
                        <Calendar className="h-3 w-3 mr-1" />
                        Applied {new Date(application.appliedDate).toLocaleDateString()}
                      </span>
                      <span className="flex items-center">
                        <Clock className="h-3 w-3 mr-1" />
                        Last updated {new Date(application.lastUpdated).toLocaleDateString()}
                      </span>
                    </div>
                    <Button variant="outline" size="sm" className="h-8 text-[12.5px] shrink-0">
                      <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                      Contact Recruiter
                    </Button>
                  </div>

                  {/* Public-facing stage stepper */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[12.5px] font-medium text-foreground">Application progress</span>
                      <span className="text-meta text-muted-foreground">
                        {application.stages.filter((stage) => stage.completed).length} of {application.stages.length}{" "}
                        stages
                      </span>
                    </div>
                    <div className="flex gap-1">
                      {application.stages.map((stage, index) => (
                        <div
                          key={index}
                          title={stage.name}
                          className={`h-1.5 flex-1 rounded-full ${
                            stage.completed
                              ? "bg-primary"
                              : index === currentIndex
                                ? "bg-primary/60"
                                : "bg-surface-subtle"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {application.stages.map((stage, index) => (
                      <div key={index} className="flex items-center">
                        <div
                          className={`h-5 w-5 rounded-full flex items-center justify-center mr-3 ${
                            stage.completed
                              ? "bg-success-soft text-success"
                              : index === currentIndex
                                ? "bg-primary-soft text-primary"
                                : "bg-surface-subtle text-faint"
                          }`}
                        >
                          {stage.completed ? (
                            <CheckCircle className="h-3 w-3" />
                          ) : (
                            <div className="h-2 w-2 rounded-full bg-current"></div>
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[12.5px] font-medium ${
                                stage.completed
                                  ? "text-foreground"
                                  : index === currentIndex
                                    ? "text-primary"
                                    : "text-muted-foreground"
                              }`}
                            >
                              {stage.name}
                            </span>
                            {stage.date && (
                              <span className="text-meta text-faint">{new Date(stage.date).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {(application.feedback || application.nextSteps) && (
                    <div className="mt-4 pt-4 border-t">
                      {application.feedback && (
                        <div className="mb-3">
                          <h4 className="text-[12.5px] font-medium text-foreground mb-1">Feedback</h4>
                          <p className="text-[12.5px] text-muted-foreground">{application.feedback}</p>
                        </div>
                      )}
                      {application.nextSteps && (
                        <div>
                          <h4 className="text-[12.5px] font-medium text-foreground mb-1">Next Steps</h4>
                          <p className="text-[12.5px] text-muted-foreground">{application.nextSteps}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              )
            })}

            {filteredApplications.length === 0 && (
              <div className="text-center py-10">
                <FileText className="h-10 w-10 mx-auto text-faint" />
                <h3 className="mt-3 text-[13.5px] font-semibold text-foreground">No applications found</h3>
                <p className="mt-1 text-[12.5px] text-muted-foreground">
                  {activeTab === "all"
                    ? "You haven't applied to any jobs yet."
                    : `You don't have any applications with status "${activeTab}".`}
                </p>
                <Button className="mt-4 h-8 text-[12.5px]">Browse Jobs</Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
