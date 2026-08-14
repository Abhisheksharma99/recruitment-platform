"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/ui/status-badge"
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
      title: "Jobs applied",
      value: stats.appliedJobs.toString(),
      icon: Briefcase,
      description: "Applications submitted"
    },
    {
      title: "Interviews",
      value: stats.interviewsScheduled.toString(),
      icon: Calendar,
      description: "Upcoming interviews"
    },
    {
      title: "Profile views",
      value: stats.profileViews.toString(),
      icon: User,
      description: "Recruiter views"
    },
    {
      title: "Response rate",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      description: "Application responses"
    },
  ]

  if (loading) {
    return (
      <div className="space-y-4">
        <div>
          <Skeleton className="mb-2 h-6 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-28 w-full rounded-lg" />
        <div className="grid grid-cols-2 rounded-lg border bg-card lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="space-y-2 border-b border-r border-border-subtle p-4 lg:border-b-0">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-12" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="page-title">Welcome back!</h1>
          <p className="text-[13px] text-muted-foreground">Track your job applications and discover new opportunities.</p>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <p className="mb-4 text-[13px] text-destructive">{error}</p>
              <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => window.location.reload()}>
                Retry
              </Button>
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

  const quickActions = [
    { href: "/candidate/jobs", icon: Search, tint: "bg-primary-soft text-primary", title: "Job Search", desc: "Find opportunities" },
    { href: "/candidate/profile", icon: User, tint: "bg-success-soft text-success", title: "My Profile", desc: "Update information" },
    { href: "/credentials", icon: Award, tint: "bg-violet-soft text-violet", title: "Credentials", desc: "Manage certificates" },
    { href: "/candidate/messages", icon: MessageSquare, tint: "bg-warning-soft text-warning", title: "Messages", desc: "Chat with recruiters" },
  ]

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Welcome back!</h1>
          <p className="text-[13px] text-muted-foreground">
            Track your job applications and discover new opportunities.
          </p>
        </div>
        <Button asChild className="h-8 text-[12.5px]">
          <Link href="/candidate/jobs">
            <Search className="mr-1.5 h-3.5 w-3.5" />
            Browse jobs
          </Link>
        </Button>
      </div>

      {/* Profile Completion */}
      <Card className="overflow-hidden rounded-lg">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <div>
            <h2 className="section-header">Profile completion</h2>
            <p className="text-meta text-muted-foreground">Complete your profile to get better job matches</p>
          </div>
          <span className="text-[13px] font-semibold text-foreground">{dashboardData.stats.profileCompletion}%</span>
        </div>
        <CardContent className="p-4">
          <Progress value={dashboardData.stats.profileCompletion} className="mb-3 h-1.5" />
          <div className="flex gap-2">
            <Button variant="outline" className="h-8 text-[12.5px]" asChild>
              <Link href="/candidate/profile">
                <User className="mr-1.5 h-3.5 w-3.5" />
                Update profile
              </Link>
            </Button>
            <Button variant="outline" className="h-8 text-[12.5px]" asChild>
              <Link href="/candidate/resume">
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                Upload resume
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPI strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <div
            key={index}
            className="border-b border-r border-border-subtle p-4 last:border-r-0 [&:nth-child(2n)]:border-r-0 lg:border-b-0 lg:[&:nth-child(2n)]:border-r"
          >
            <p className="table-header-micro text-faint">{stat.title}</p>
            <p className="mt-1 text-xl font-semibold text-foreground">{stat.value}</p>
            <p className="text-meta text-muted-foreground">{stat.description}</p>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((action, i) => (
          <Link key={i} href={action.href}>
            <Card className="h-full rounded-lg transition-colors duration-150 hover:bg-surface-subtle">
              <CardContent className="p-3.5">
                <div className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full ${action.tint}`}>
                    <action.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-[13px] font-medium text-foreground">{action.title}</h3>
                    <p className="text-meta text-muted-foreground">{action.desc}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="applications" className="space-y-3">
        <TabsList>
          <TabsTrigger value="applications">My Applications</TabsTrigger>
          <TabsTrigger value="interviews">Interviews</TabsTrigger>
          <TabsTrigger value="recommendations">Recommended Jobs</TabsTrigger>
        </TabsList>

        <TabsContent value="applications">
          <Card className="overflow-hidden rounded-lg">
            <div className="border-b px-4 py-2.5">
              <h2 className="section-header">Recent applications</h2>
              <p className="text-meta text-muted-foreground">Track the status of your job applications</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {dashboardData.applications.length > 0 ? (
                dashboardData.applications.map((application, index) => (
                  <div key={index} className="flex items-center justify-between px-4 py-2.5 transition-colors duration-150 hover:bg-surface-subtle">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{application.job}</p>
                      <p className="truncate text-meta text-muted-foreground">{application.company} · Applied {application.applied}</p>
                    </div>
                    <StatusBadge label={application.status} className="ml-3 shrink-0" />
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center">
                  <Briefcase className="mx-auto mb-2 h-5 w-5 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">No applications yet</p>
                  <p className="text-meta text-muted-foreground">Browse jobs and apply — your applications will show up here.</p>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="interviews">
          <Card className="overflow-hidden rounded-lg">
            <div className="border-b px-4 py-2.5">
              <h2 className="section-header">Upcoming interviews</h2>
              <p className="text-meta text-muted-foreground">Your scheduled interviews</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {dashboardData.interviews.length > 0 ? (
                dashboardData.interviews.map((interview, index) => (
                  <div key={index} className="flex items-center justify-between px-4 py-2.5 transition-colors duration-150 hover:bg-surface-subtle">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{interview.job}</p>
                      <p className="truncate text-meta text-muted-foreground">{interview.company} · with {interview.interviewer}</p>
                    </div>
                    <div className="ml-3 flex shrink-0 items-center gap-3">
                      <p className="text-[12.5px] font-medium text-foreground">{interview.time}</p>
                      <StatusBadge label={interview.type} tone="violet" />
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center">
                  <Calendar className="mx-auto mb-2 h-5 w-5 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">No upcoming interviews</p>
                  <p className="text-meta text-muted-foreground">When a recruiter schedules time with you, it appears here.</p>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="recommendations">
          <Card className="overflow-hidden rounded-lg">
            <div className="border-b px-4 py-2.5">
              <h2 className="section-header">Recommended jobs</h2>
              <p className="text-meta text-muted-foreground">Jobs that match your profile and preferences</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {dashboardData.recommendedJobs.length > 0 ? (
                dashboardData.recommendedJobs.map((job, index) => (
                  <div key={index} className="px-4 py-3 transition-colors duration-150 hover:bg-surface-subtle">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-foreground">{job.job}</p>
                        <p className="truncate text-meta text-muted-foreground">
                          {job.company} · {job.location}
                        </p>
                        <p className="text-meta font-medium text-success">{job.salary}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        {/* TODO(design): match % is candidate-visible pre-existing data; flagged for review */}
                        <p className="text-[12.5px] font-medium text-primary">{job.match}% match</p>
                        <p className="text-meta text-faint">{job.posted}</p>
                      </div>
                    </div>
                    <Button variant="outline" className="mt-2 h-8 text-[12.5px]">
                      Apply now
                    </Button>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center">
                  <Search className="mx-auto mb-2 h-5 w-5 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">No recommended jobs available</p>
                  <p className="text-meta text-muted-foreground">Complete your profile so we can match you with roles.</p>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
