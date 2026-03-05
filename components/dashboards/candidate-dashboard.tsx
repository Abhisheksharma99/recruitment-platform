"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, User, Calendar, Search, Upload, MessageSquare, Award } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { PageTransition, StaggerChild } from "@/components/ui/page-transition"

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
        <div>
          <div className="h-8 bg-muted rounded-lg w-44 animate-shimmer mb-2" />
          <div className="h-4 bg-muted rounded w-72 animate-shimmer" />
        </div>
        <Card className="overflow-hidden">
          <CardHeader>
            <div className="h-5 bg-muted rounded-md w-36 animate-shimmer" />
            <div className="h-3 bg-muted rounded w-56 animate-shimmer mt-2" />
          </CardHeader>
          <CardContent>
            <div className="h-2 bg-muted rounded-full w-full animate-shimmer" />
          </CardContent>
        </Card>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="h-4 bg-muted rounded-md w-24 animate-shimmer" style={{ animationDelay: `${i * 100}ms` }} />
                <div className="h-4 w-4 bg-muted rounded animate-shimmer" style={{ animationDelay: `${i * 100 + 50}ms` }} />
              </CardHeader>
              <CardContent>
                <div className="h-7 bg-muted rounded-md w-16 animate-shimmer mb-2" style={{ animationDelay: `${i * 100 + 100}ms` }} />
                <div className="h-3 bg-muted rounded w-24 animate-shimmer" style={{ animationDelay: `${i * 100 + 150}ms` }} />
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
 <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Welcome Back!</h1>
 <p className="text-muted-foreground">Track your job applications and discover new opportunities.</p>
        </div>
        <Card>
 <CardContent className="p-6">
 <div className="text-center">
 <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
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
    <PageTransition>
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Welcome Back!</h1>
        <p className="text-muted-foreground">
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
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <StaggerChild key={index} index={index}>
            <Card className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 card-interactive h-full">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
                <stat.icon className="h-4 w-4 text-primary/60 group-hover:text-primary transition-colors" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stat.value}</div>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
              </CardContent>
            </Card>
          </StaggerChild>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/candidate/jobs", icon: Search, color: "bg-primary", title: "Job Search", desc: "Find opportunities" },
          { href: "/candidate/profile", icon: User, color: "bg-emerald-500", title: "My Profile", desc: "Update information" },
        ].map((action, i) => (
          <StaggerChild key={i} index={i + 4}>
            <Link href={action.href}>
              <Card className="hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 h-full">
                <CardContent className="p-4">
                  <div className="flex items-center space-x-3">
                    <div className={`p-2.5 rounded-xl ${action.color} shadow-sm`}>
                      <action.icon className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h3 className="font-medium text-sm">{action.title}</h3>
                      <p className="text-xs text-muted-foreground">{action.desc}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </StaggerChild>
        ))}

        <StaggerChild index={6}>
          <Link href="/credentials">
            <Card className="hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 h-full">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-chart-4 shadow-sm">
                    <Award className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-medium text-sm">Credentials</h3>
                    <p className="text-xs text-muted-foreground">Manage certificates</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerChild>

        <StaggerChild index={7}>
          <Link href="/candidate/messages">
            <Card className="hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 h-full">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-amber-500 shadow-sm">
                    <MessageSquare className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-medium text-sm">Messages</h3>
                    <p className="text-xs text-muted-foreground">Chat with recruiters</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        </StaggerChild>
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
 <p className="text-sm text-muted-foreground">{application.company}</p>
 <p className="text-xs text-muted-foreground">Applied {application.applied}</p>
                    </div>
 <div className="text-right">
                      <Badge variant={application.statusColor}>{application.status}</Badge>
                    </div>
                  </div>
                  ))
                ) : (
 <p className="text-muted-foreground text-center py-4">No applications yet</p>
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
 <p className="text-sm text-muted-foreground">{interview.company}</p>
                      </div>
                      <Badge variant="outline">{interview.type}</Badge>
                    </div>
 <div className="flex justify-between items-center text-sm text-muted-foreground">
                      <span>{interview.time}</span>
                      <span>with {interview.interviewer}</span>
                    </div>
                  </div>
                  ))
                ) : (
 <p className="text-muted-foreground text-center py-4">No upcoming interviews</p>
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
 <p className="text-sm text-muted-foreground">
                          {job.company} • {job.location}
                        </p>
 <p className="text-sm text-green-600 font-medium">{job.salary}</p>
                      </div>
 <div className="text-right">
 <div className="flex items-center space-x-2">
 <span className="text-sm font-medium text-primary">{job.match}% match</span>
                        </div>
 <p className="text-xs text-muted-foreground">{job.posted}</p>
                      </div>
                    </div>
 <Button size="sm" className="w-full">
                      Apply Now
                    </Button>
                  </div>
                  ))
                ) : (
 <p className="text-muted-foreground text-center py-4">No recommended jobs available</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
    </PageTransition>
  )
}
