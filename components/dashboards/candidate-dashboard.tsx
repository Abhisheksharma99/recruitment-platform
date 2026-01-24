"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, User, Calendar, Search, Upload, MessageSquare, Award } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

interface CandidateStats {
  appliedJobs: number
  interviewsScheduled: number
  profileViews: number
  responseRate: number
  profileCompletion: number
}

interface Application {
  id: string
  job: string
  company: string
  status: string
  applied: string
  statusColor: "default" | "secondary" | "outline" | "destructive"
}

interface Interview {
  id: string
  job: string
  company: string
  time: string
  type: string
  interviewer: string
}

interface RecommendedJob {
  id: string
  job: string
  company: string
  location: string
  salary: string
  match: number
  posted: string
}

interface CandidateDashboardData {
  stats: CandidateStats
  applications: Application[]
  interviews: Interview[]
  recommendedJobs: RecommendedJob[]
}

export function CandidateDashboard() {
  const [dashboardData, setDashboardData] = useState<CandidateDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchCandidateData = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch('/api/candidate/dashboard', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        if (!response.ok) {
          throw new Error(`Failed to fetch candidate dashboard data: ${response.statusText}`)
        }

        const data = await response.json()
        setDashboardData(data)
      } catch (err) {
        console.error('Candidate dashboard data fetch error:', err)
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }

    fetchCandidateData()
  }, [])

  const getStatCards = (stats: CandidateStats) => [
    {
      title: "Jobs Applied",
      value: stats.appliedJobs.toString(),
      icon: Briefcase,
      description: "Total applications submitted"
    },
    {
      title: "Interviews Scheduled",
      value: stats.interviewsScheduled.toString(),
      icon: Calendar,
      description: "Upcoming interviews"
    },
    {
      title: "Profile Views",
      value: stats.profileViews.toString(),
      icon: User,
      description: "Recruiter views"
    },
    {
      title: "Response Rate",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      description: "Application response rate"
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Welcome Back!</h1>
          <p className="text-gray-600 dark:text-gray-400">Track your job applications and discover new opportunities.</p>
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
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Welcome Back!</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Track your job applications and discover new opportunities.
        </p>
      </div>

      {/* Search Jobs Button Section */}
      <div className="flex justify-between items-center">
        <div></div>
        <Button asChild>
          <Link href="/candidate/jobs">
            <Search className="mr-2 h-4 w-4" />
            Browse Jobs
          </Link>
        </Button>
      </div>

      {/* Profile Completion */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Profile Completion
            <span className="text-sm font-normal">{dashboardData.stats.profileCompletion}%</span>
          </CardTitle>
          <CardDescription>Complete your profile to get better job matches</CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={dashboardData.stats.profileCompletion} className="mb-4" />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link href="/candidate/profile">
                <User className="mr-2 h-4 w-4" />
                Update Profile
              </Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/candidate/resume">
                <Upload className="mr-2 h-4 w-4" />
                Upload Resume
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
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
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        <Link href="/candidate/jobs">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-blue-500">
                  <Search className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">Job Search</h3>
                  <p className="text-xs text-gray-500">Find opportunities</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/candidate/profile">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-green-500">
                  <User className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">My Profile</h3>
                  <p className="text-xs text-gray-500">Update information</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/credentials">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-purple-500">
                  <Award className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">Credentials</h3>
                  <p className="text-xs text-gray-500">Manage certificates</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/candidate/messages">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-orange-500">
                  <MessageSquare className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">Messages</h3>
                  <p className="text-xs text-gray-500">Chat with recruiters</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="applications" className="space-y-4">
        <TabsList>
          <TabsTrigger value="applications">My Applications</TabsTrigger>
          <TabsTrigger value="interviews">Interviews</TabsTrigger>
          <TabsTrigger value="recommendations">Recommended Jobs</TabsTrigger>
        </TabsList>

        <TabsContent value="applications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Applications</CardTitle>
              <CardDescription>Track the status of your job applications</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {dashboardData.applications.length > 0 ? (
                  dashboardData.applications.map((application, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{application.job}</p>
                      <p className="text-sm text-gray-500">{application.company}</p>
                      <p className="text-xs text-gray-400">Applied {application.applied}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant={application.statusColor}>{application.status}</Badge>
                    </div>
                  </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No applications yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="interviews" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Interviews</CardTitle>
              <CardDescription>Your scheduled interviews</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {dashboardData.interviews.length > 0 ? (
                  dashboardData.interviews.map((interview, index) => (
                  <div key={index} className="p-3 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium">{interview.job}</p>
                        <p className="text-sm text-gray-500">{interview.company}</p>
                      </div>
                      <Badge variant="outline">{interview.type}</Badge>
                    </div>
                    <div className="flex justify-between items-center text-sm text-gray-600">
                      <span>{interview.time}</span>
                      <span>with {interview.interviewer}</span>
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

        <TabsContent value="recommendations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recommended Jobs</CardTitle>
              <CardDescription>Jobs that match your profile and preferences</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {dashboardData.recommendedJobs.length > 0 ? (
                  dashboardData.recommendedJobs.map((job, index) => (
                  <div key={index} className="p-3 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium">{job.job}</p>
                        <p className="text-sm text-gray-500">
                          {job.company} • {job.location}
                        </p>
                        <p className="text-sm text-green-600 font-medium">{job.salary}</p>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium text-blue-600">{job.match}% match</span>
                        </div>
                        <p className="text-xs text-gray-500">{job.posted}</p>
                      </div>
                    </div>
                    <Button size="sm" className="w-full">
                      Apply Now
                    </Button>
                  </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No recommended jobs available</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
