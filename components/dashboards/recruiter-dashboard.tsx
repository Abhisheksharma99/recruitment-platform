"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/ui/status-badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, FileText, Users, Calendar, Clock, CheckCircle, Plus, MessageSquare } from "lucide-react"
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
      title: "Active jobs",
      value: stats.activeJobs.toString(),
      icon: Briefcase,
      description: "Jobs you're managing"
    },
    {
      title: "Applications",
      value: stats.totalApplications.toString(),
      icon: FileText,
      description: "Applications received"
    },
    {
      title: "Interviews",
      value: stats.interviewsScheduled.toString(),
      icon: Calendar,
      description: "Upcoming interviews"
    },
    {
      title: "Hired this month",
      value: stats.candidatesHired.toString(),
      icon: CheckCircle,
      description: "Successfully hired"
    },
    {
      title: "Avg. time to hire",
      value: stats.avgTimeToHire > 0 ? `${stats.avgTimeToHire}d` : "No data",
      icon: Clock,
      description: "Average hiring time"
    },
    {
      title: "Response rate",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      description: "Candidate response rate"
    },
  ]

  if (loading) {
    return (
      <div className="space-y-4">
        <div>
          <Skeleton className="mb-2 h-6 w-52" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="grid grid-cols-2 rounded-lg border bg-card sm:grid-cols-3 lg:grid-cols-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="space-y-2 border-b border-r border-border-subtle p-4 lg:border-b-0">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-6 w-14" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="page-title">Recruiter dashboard</h1>
          <p className="text-[13px] text-muted-foreground">Manage your recruitment pipeline and track your progress.</p>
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
    { href: "/ai/resume-matching", icon: Users, tint: "bg-primary-soft text-primary", title: "AI Resume Match", desc: "Find best candidates" },
    { href: "/ai/culture-fit-scoring", icon: CheckCircle, tint: "bg-success-soft text-success", title: "Culture Fit", desc: "Score candidates" },
    { href: "/scheduling/smart-scheduler", icon: Calendar, tint: "bg-violet-soft text-violet", title: "Smart Scheduler", desc: "Schedule interviews" },
  ]

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">Recruiter dashboard</h1>
          <p className="text-[13px] text-muted-foreground">Manage your recruitment pipeline and track your progress.</p>
        </div>
        <Button asChild className="h-8 text-[12.5px]">
          <Link href="/recruiter/jobs/new">
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Post new job
          </Link>
        </Button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((stat, index) => (
          <div
            key={index}
            className="border-b border-r border-border-subtle p-4 last:border-r-0 sm:[&:nth-child(3n)]:border-r-0 lg:border-b-0 lg:[&:nth-child(3n)]:border-r"
          >
            <p className="table-header-micro text-faint">{stat.title}</p>
            <p className="mt-1 text-xl font-semibold text-foreground">{stat.value}</p>
            <p className="text-meta text-muted-foreground">{stat.description}</p>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {quickActions.map((action, index) => (
          <Link key={index} href={action.href}>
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
      <Tabs defaultValue="pipeline" className="space-y-3">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="interviews">Interviews</TabsTrigger>
          <TabsTrigger value="jobs">My Jobs</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline">
          <Card className="overflow-hidden rounded-lg">
            <div className="border-b px-4 py-2.5">
              <h2 className="section-header">Recruitment pipeline</h2>
              <p className="text-meta text-muted-foreground">Track candidates through your hiring process</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {dashboardData.pipeline.length > 0 ? (
                dashboardData.pipeline.map((job, index) => (
                  <div key={index} className="px-4 py-3 transition-colors duration-150 hover:bg-surface-subtle">
                    <h3 className="mb-2 text-[13px] font-medium text-foreground">{job.job}</h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        { label: "Applied", value: job.candidates.applied },
                        { label: "Screening", value: job.candidates.screening },
                        { label: "Interview", value: job.candidates.interview },
                        { label: "Offer", value: job.candidates.offer },
                      ].map((stage) => (
                        <div key={stage.label}>
                          <p className="text-lg font-semibold text-foreground">{stage.value}</p>
                          <p className="table-header-micro text-faint">{stage.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center">
                  <Briefcase className="mx-auto mb-2 h-5 w-5 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">No active recruitment pipelines</p>
                  <p className="text-meta text-muted-foreground">Candidates appear here once your jobs receive applications.</p>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="interviews">
          <Card className="overflow-hidden rounded-lg">
            <div className="border-b px-4 py-2.5">
              <h2 className="section-header">Upcoming interviews</h2>
              <p className="text-meta text-muted-foreground">Your scheduled interviews for this week</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {dashboardData.interviews.length > 0 ? (
                dashboardData.interviews.map((interview, index) => (
                  <div key={index} className="flex items-center justify-between px-4 py-2.5 transition-colors duration-150 hover:bg-surface-subtle">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{interview.candidate}</p>
                      <p className="truncate text-meta text-muted-foreground">{interview.job} · {interview.type}</p>
                    </div>
                    <div className="ml-3 flex shrink-0 items-center gap-3 text-right">
                      <p className="text-[12.5px] font-medium text-foreground">{interview.time}</p>
                      <StatusBadge label={interview.status} />
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center">
                  <Calendar className="mx-auto mb-2 h-5 w-5 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">No upcoming interviews</p>
                  <p className="text-meta text-muted-foreground">Scheduled interviews will show up here.</p>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="jobs">
          <Card className="overflow-hidden rounded-lg">
            <div className="border-b px-4 py-2.5">
              <h2 className="section-header">My job postings</h2>
              <p className="text-meta text-muted-foreground">Jobs you're currently managing</p>
            </div>
            <div className="divide-y divide-border-subtle">
              {dashboardData.jobPostings.length > 0 ? (
                dashboardData.jobPostings.map((job, index) => (
                  <div key={index} className="flex items-center justify-between px-4 py-2.5 transition-colors duration-150 hover:bg-surface-subtle">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{job.title}</p>
                      <p className="text-meta text-muted-foreground">
                        {job.applications} applications · Posted {job.posted}
                      </p>
                    </div>
                    <div className="ml-3 flex shrink-0 flex-col items-end gap-0.5">
                      <StatusBadge label={job.status} />
                      <p className="text-meta text-faint">Expires {job.expires}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-8 text-center">
                  <FileText className="mx-auto mb-2 h-5 w-5 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">No job postings</p>
                  <p className="text-meta text-muted-foreground">Post a job to start receiving applications.</p>
                </div>
              )}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
