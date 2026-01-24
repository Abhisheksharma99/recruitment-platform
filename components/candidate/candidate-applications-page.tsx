"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { Calendar, FileText, MessageSquare, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react"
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

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "applied":
        return "bg-blue-100 text-blue-800"
      case "screening":
        return "bg-yellow-100 text-yellow-800"
      case "interview":
        return "bg-purple-100 text-purple-800"
      case "offer":
        return "bg-green-100 text-green-800"
      case "rejected":
        return "bg-red-100 text-red-800"
      case "withdrawn":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "applied":
        return <FileText className="h-4 w-4" />
      case "screening":
        return <AlertCircle className="h-4 w-4" />
      case "interview":
        return <Calendar className="h-4 w-4" />
      case "offer":
        return <CheckCircle className="h-4 w-4" />
      case "rejected":
        return <XCircle className="h-4 w-4" />
      case "withdrawn":
        return <XCircle className="h-4 w-4" />
      default:
        return <FileText className="h-4 w-4" />
    }
  }

  const calculateProgress = (stages: Application["stages"]) => {
    const completed = stages.filter((stage) => stage.completed).length
    return (completed / stages.length) * 100
  }

  const filteredApplications =
    activeTab === "all" ? applications : applications.filter((app) => app.status === activeTab)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">My Applications</h1>
        <p className="text-gray-600 dark:text-gray-400">Track and manage your job applications</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <FileText className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Applications</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{applications.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Interviews</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {applications.filter((app) => app.status === "interview").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Offers</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {applications.filter((app) => app.status === "offer").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <XCircle className="h-8 w-8 text-red-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Rejected</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {applications.filter((app) => app.status === "rejected").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Application Tracker</CardTitle>
          <CardDescription>Track the status of your job applications</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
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

          <div className="space-y-6">
            {filteredApplications.map((application) => (
              <Card key={application.id} className="overflow-hidden">
                <div className="border-b px-6 py-4 flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-lg">{application.jobTitle}</h3>
                    <p className="text-gray-600">{application.company}</p>
                  </div>
                  <Badge className={getStatusBadgeColor(application.status)}>
                    <span className="flex items-center">
                      {getStatusIcon(application.status)}
                      <span className="ml-1 capitalize">{application.status}</span>
                    </span>
                  </Badge>
                </div>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between mb-4">
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span className="flex items-center">
                        <Calendar className="h-3 w-3 mr-1" />
                        Applied {new Date(application.appliedDate).toLocaleDateString()}
                      </span>
                      <span className="flex items-center">
                        <Clock className="h-3 w-3 mr-1" />
                        Last updated {new Date(application.lastUpdated).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="mt-2 md:mt-0">
                      <Button variant="outline" size="sm">
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Contact Recruiter
                      </Button>
                    </div>
                  </div>

                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Application Progress</span>
                      <span className="text-sm text-gray-600">
                        {application.stages.filter((stage) => stage.completed).length} of {application.stages.length}{" "}
                        stages
                      </span>
                    </div>
                    <Progress value={calculateProgress(application.stages)} className="h-2" />
                  </div>

                  <div className="space-y-3">
                    {application.stages.map((stage, index) => (
                      <div key={index} className="flex items-center">
                        <div
                          className={`h-5 w-5 rounded-full flex items-center justify-center mr-3 ${
                            stage.completed
                              ? "bg-green-100 text-green-600"
                              : index === application.stages.findIndex((s) => !s.completed)
                                ? "bg-blue-100 text-blue-600"
                                : "bg-gray-100 text-gray-400"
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
                              className={`text-sm font-medium ${
                                stage.completed
                                  ? "text-gray-900 dark:text-white"
                                  : index === application.stages.findIndex((s) => !s.completed)
                                    ? "text-blue-600"
                                    : "text-gray-400"
                              }`}
                            >
                              {stage.name}
                            </span>
                            {stage.date && (
                              <span className="text-xs text-gray-500">{new Date(stage.date).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {(application.feedback || application.nextSteps) && (
                    <div className="mt-6 pt-4 border-t">
                      {application.feedback && (
                        <div className="mb-3">
                          <h4 className="text-sm font-medium mb-1">Feedback</h4>
                          <p className="text-sm text-gray-600">{application.feedback}</p>
                        </div>
                      )}
                      {application.nextSteps && (
                        <div>
                          <h4 className="text-sm font-medium mb-1">Next Steps</h4>
                          <p className="text-sm text-gray-600">{application.nextSteps}</p>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}

            {filteredApplications.length === 0 && (
              <div className="text-center py-10">
                <FileText className="h-12 w-12 mx-auto text-gray-400" />
                <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No applications found</h3>
                <p className="mt-1 text-gray-600">
                  {activeTab === "all"
                    ? "You haven't applied to any jobs yet."
                    : `You don't have any applications with status "${activeTab}".`}
                </p>
                <Button className="mt-4">Browse Jobs</Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
