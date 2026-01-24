"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, FileText, Users, Calendar, Clock, CheckCircle, Plus, Eye, MessageSquare } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

interface RecruiterStats {
  activeJobs: number
  totalApplications: number
  interviewsScheduled: number
  candidatesHired: number
  avgTimeToHire: number
  responseRate: number
}

interface Job {
  id: string
  job: string
  candidates: {
    applied: number
    screening: number
    interview: number
    offer: number
  }
}

interface Interview {
  id: string
  candidate: string
  job: string
  time: string
  type: string
  status: string
}

interface JobPosting {
  id: string
  title: string
  status: string
  applications: number
  posted: string
  expires: string
}

interface RecruiterDashboardData {
  stats: RecruiterStats
  pipeline: Job[]
  interviews: Interview[]
  jobPostings: JobPosting[]
}

export function RecruiterDashboard() {
  const [dashboardData, setDashboardData] = useState<RecruiterDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchRecruiterData = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch('/api/recruiter/dashboard', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        if (!response.ok) {
          throw new Error(`Failed to fetch recruiter dashboard data: ${response.statusText}`)
        }

        const data = await response.json()
        setDashboardData(data)
      } catch (err) {
        console.error('Recruiter dashboard data fetch error:', err)
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }

    fetchRecruiterData()
  }, [])

  const getStatCards = (stats: RecruiterStats) => [
    {
      title: "Active Jobs",
      value: stats.activeJobs.toString(),
      icon: Briefcase,
      description: "Jobs you're managing"
    },
    {
      title: "Total Applications",
      value: stats.totalApplications.toString(),
      icon: FileText,
      description: "Applications received"
    },
    {
      title: "Interviews Scheduled",
      value: stats.interviewsScheduled.toString(),
      icon: Calendar,
      description: "Upcoming interviews"
    },
    {
      title: "Hired This Month",
      value: stats.candidatesHired.toString(),
      icon: CheckCircle,
      description: "Successfully hired"
    },
    {
      title: "Avg. Time to Hire",
      value: stats.avgTimeToHire > 0 ? `${stats.avgTimeToHire} days` : "No data",
      icon: Clock,
      description: "Average hiring time"
    },
    {
      title: "Response Rate",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      description: "Candidate response rate"
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="h-4 bg-gray-200 rounded w-24 animate-pulse" />
                <div className="h-4 w-4 bg-gray-200 rounded animate-pulse" />
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-gray-200 rounded w-16 animate-pulse mb-2" />
                <div className="h-3 bg-gray-200 rounded w-20 animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Recruiter Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your recruitment pipeline and track your progress.</p>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                Retry
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!dashboardData) {
    return null
  }

  const statCards = getStatCards(dashboardData.stats)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Recruiter Dashboard</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage your recruitment pipeline and track your progress.</p>
      </div>

      {/* Post Job Button */}
      <div className="flex justify-between items-center">
        <div></div>
        <Button asChild>
          <Link href="/recruiter/jobs/new">
            <Plus className="mr-2 h-4 w-4" />
            Post New Job
          </Link>
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3">
        {statCards.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3">
        <Link href="/ai/resume-matching">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-blue-500">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">AI Resume Match</h3>
                  <p className="text-xs text-gray-500">Find best candidates</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/ai/culture-fit-scoring">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-green-500">
                  <CheckCircle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">Culture Fit</h3>
                  <p className="text-xs text-gray-500">Score candidates</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/scheduling/smart-scheduler">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-purple-500">
                  <Calendar className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">Smart Scheduler</h3>
                  <p className="text-xs text-gray-500">Schedule interviews</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="pipeline" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="interviews">Interviews</TabsTrigger>
          <TabsTrigger value="jobs">My Jobs</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recruitment Pipeline</CardTitle>
              <CardDescription>Track candidates through your hiring process</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {dashboardData.pipeline.length > 0 ? (
                  dashboardData.pipeline.map((job, index) => (
                  <div key={index} className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-3">{job.job}</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                      <div>
                        <p className="text-2xl font-bold text-blue-600">{job.candidates.applied}</p>
                        <p className="text-xs text-gray-500">Applied</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-yellow-600">{job.candidates.screening}</p>
                        <p className="text-xs text-gray-500">Screening</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-purple-600">{job.candidates.interview}</p>
                        <p className="text-xs text-gray-500">Interview</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-green-600">{job.candidates.offer}</p>
                        <p className="text-xs text-gray-500">Offer</p>
                      </div>
                    </div>
                  </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No active recruitment pipelines</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="interviews" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Interviews</CardTitle>
              <CardDescription>Your scheduled interviews for this week</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {dashboardData.interviews.length > 0 ? (
                  dashboardData.interviews.map((interview, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{interview.candidate}</p>
                      <p className="text-sm text-gray-500">{interview.job}</p>
                      <p className="text-xs text-gray-400">{interview.type}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{interview.time}</p>
                      <Badge variant={interview.status === "confirmed" ? "default" : "secondary"}>
                        {interview.status}
                      </Badge>
                    </div>
                  </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No upcoming interviews</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="jobs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>My Job Postings</CardTitle>
              <CardDescription>Jobs you're currently managing</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {dashboardData.jobPostings.length > 0 ? (
                  dashboardData.jobPostings.map((job, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{job.title}</p>
                      <p className="text-sm text-gray-500">
                        {job.applications} applications • Posted {job.posted}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant={job.status === "Active" ? "default" : "secondary"}>{job.status}</Badge>
                      <p className="text-xs text-gray-500 mt-1">Expires {job.expires}</p>
                    </div>
                  </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No job postings</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
