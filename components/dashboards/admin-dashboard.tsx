"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Users,
  Briefcase,
  FileText,
  DollarSign,
  Clock,
  CheckCircle,
  ArrowRight,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

interface DashboardStats {
  totalUsers: number
  activeJobs: number
  totalApplications: number
  hiredThisMonth: number
  revenue: number
  avgTimeToHire: number
}

interface RecentApplication {
  id: string
  name: string
  job: string
  status: string
  time: string
}

interface ActiveJob {
  id: string
  title: string
  applications: number
  progress: number
}

interface NewUser {
  id: string
  name: string
  role: string
  company: string
  time: string
}

interface TodaysActivity {
  type: string
  description: string
  details: string
  time: string
  color: string
  timestamp: string
}

interface DashboardData {
  stats: DashboardStats
  recentData: {
    applications: RecentApplication[]
    activeJobs: ActiveJob[]
    newUsers: NewUser[]
    todaysActivity: TodaysActivity[]
  }
}

function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b px-4 py-2.5">
      <h2 className="section-header">{title}</h2>
      {action}
    </div>
  )
}

export function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch('/api/dashboard/stats', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })

        if (!response.ok) {
          throw new Error(`Failed to fetch dashboard data: ${response.statusText}`)
        }

        const data = await response.json()
        setDashboardData(data)
      } catch (err) {
        console.error('Dashboard data fetch error:', err)
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  // Segmented KPI strip — 6 cells in one bordered container, each a link (design handoff §4)
  const getKpiCells = (stats: DashboardStats) => [
    {
      title: "Total users",
      value: stats.totalUsers.toLocaleString(),
      context: "across all roles",
      icon: Users,
      href: "/admin/users",
    },
    {
      title: "Active jobs",
      value: stats.activeJobs.toString(),
      context: "open right now",
      icon: Briefcase,
      href: "/admin/jobs",
    },
    {
      title: "Applications",
      value: stats.totalApplications.toLocaleString(),
      context: "all time",
      icon: FileText,
      href: "/admin/applications",
    },
    {
      title: "Hired this month",
      value: stats.hiredThisMonth.toString(),
      context: "joined the team",
      icon: CheckCircle,
      href: "/admin/candidates",
    },
    {
      title: "Revenue",
      value: stats.revenue > 0 ? `$${(stats.revenue / 1000).toFixed(0)}K` : "$0",
      context: "this period",
      icon: DollarSign,
      href: "/admin/analytics",
    },
    {
      title: "Avg. time to hire",
      value: stats.avgTimeToHire > 0 ? `${stats.avgTimeToHire} days` : "N/A",
      context: "requisition to offer",
      icon: Clock,
      href: "/admin/analytics",
    },
  ]

  if (loading) {
    return (
      <div className="space-y-5">
        <div>
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 rounded-[10px] border bg-card shadow-card overflow-hidden">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="p-4 border-r border-b border-border-subtle last:border-r-0">
              <Skeleton className="h-3 w-20 mb-3" />
              <Skeleton className="h-6 w-14" />
            </div>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <Skeleton className="h-64 lg:col-span-2 rounded-[10px]" />
          <Skeleton className="h-64 rounded-[10px]" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-[12.5px] text-muted-foreground mt-0.5">
            Welcome back! Here's what's happening with your recruitment platform.
          </p>
        </div>
        <Card className="shadow-card">
          <CardContent className="p-6">
            <div className="text-center">
              <p className="text-destructive mb-4">{error}</p>
              <Button onClick={() => window.location.reload()} size="sm">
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

  const kpiCells = getKpiCells(dashboardData.stats)
  const { applications, activeJobs, newUsers, todaysActivity } = dashboardData.recentData
  const maxJobApplications = Math.max(1, ...activeJobs.map((j) => j.applications))

  const activityDotClass: Record<string, string> = {
    green: 'bg-success',
    red: 'bg-destructive',
    yellow: 'bg-warning',
    blue: 'bg-primary',
    purple: 'bg-violet',
    orange: 'bg-warning',
  }

  return (
    <div className="space-y-5">
      {/* Greeting header with context line */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="text-[12.5px] text-muted-foreground mt-0.5">
            {dashboardData.stats.activeJobs} open roles · {dashboardData.stats.totalApplications.toLocaleString()} applications · {dashboardData.stats.hiredThisMonth} hired this month
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="h-8 text-[12.5px]">
          <Link href="/admin/analytics">
            Reports & Analytics
            <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {/* Segmented KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 rounded-[10px] border bg-card shadow-card overflow-hidden">
        {kpiCells.map((cell) => {
          const Icon = cell.icon
          return (
            <Link
              key={cell.title}
              href={cell.href}
              className="group p-4 border-r border-b xl:border-b-0 border-border-subtle [&:nth-child(2n)]:border-r-0 md:[&:nth-child(2n)]:border-r md:[&:nth-child(3n)]:border-r-0 xl:[&:nth-child(3n)]:border-r xl:last:border-r-0 hover:bg-surface-subtle transition-colors duration-150"
            >
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Icon className="h-3.5 w-3.5 text-faint" />
                <span className="table-header-micro">{cell.title}</span>
              </div>
              <div className="mt-1.5 text-xl font-semibold tracking-tight group-hover:text-primary transition-colors duration-150">
                {cell.value}
              </div>
              <div className="text-meta text-faint mt-0.5">{cell.context}</div>
            </Link>
          )
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Needs attention — recent applications awaiting a decision */}
          <Card className="shadow-card rounded-[10px] py-0 gap-0">
            <SectionHeader
              title="Needs attention"
              action={
                <Link href="/admin/applications" className="text-[12px] font-medium text-primary hover:underline">
                  View all
                </Link>
              }
            />
            <CardContent className="p-0">
              {applications.length > 0 ? (
                <ul className="divide-y divide-border-subtle">
                  {applications.map((application, index) => (
                    <li key={application.id || index} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium truncate">{application.name}</p>
                        <p className="text-meta text-muted-foreground truncate">
                          Applied for {application.job} · {application.time}
                        </p>
                      </div>
                      <StatusBadge label={application.status} />
                      <Button asChild variant="outline" size="sm" className="h-7 px-2.5 text-[12px]">
                        <Link href="/admin/applications">Review</Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-4 py-10 text-center">
                  <CheckCircle className="mx-auto h-5 w-5 text-success mb-2" />
                  <p className="text-[13px] font-medium">All caught up</p>
                  <p className="text-meta text-muted-foreground mt-0.5">
                    New applications that need a decision will appear here.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pipeline snapshot — proportional application volume per open role */}
          <Card className="shadow-card rounded-[10px] py-0 gap-0">
            <SectionHeader
              title="Open roles"
              action={
                <Link href="/admin/pipeline" className="text-[12px] font-medium text-primary hover:underline">
                  Open pipeline
                </Link>
              }
            />
            <CardContent className="p-0">
              {activeJobs.length > 0 ? (
                <ul className="divide-y divide-border-subtle">
                  {activeJobs.map((job, index) => (
                    <li key={job.id || index} className="px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150">
                      <div className="flex items-center justify-between gap-3 mb-1.5">
                        <p className="text-[13px] font-medium truncate">{job.title}</p>
                        <span className="text-meta text-muted-foreground whitespace-nowrap">
                          {job.applications} applicants · {job.progress}% of target
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(100, Math.round((job.applications / maxJobApplications) * 100))}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-4 py-10 text-center">
                  <Briefcase className="mx-auto h-5 w-5 text-faint mb-2" />
                  <p className="text-[13px] font-medium">No open roles</p>
                  <p className="text-meta text-muted-foreground mt-0.5">
                    Published job openings and their applicant volume will show here.
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-3 h-7 text-[12px]">
                    <Link href="/admin/jobs">Create job opening</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right rail — compact list rows, not cards */}
        <div className="space-y-5">
          <Card className="shadow-card rounded-[10px] py-0 gap-0">
            <SectionHeader title="Today's activity" />
            <CardContent className="p-0">
              {todaysActivity && todaysActivity.length > 0 ? (
                <ul className="divide-y divide-border-subtle">
                  {todaysActivity.map((activity, index) => (
                    <li key={index} className="flex items-start gap-2.5 px-4 py-2.5">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${activityDotClass[activity.color] || 'bg-primary'}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] leading-snug">{activity.description}</p>
                        <p className="text-meta text-faint mt-0.5">{activity.time}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-meta text-muted-foreground text-center px-4 py-8">
                  No activity yet today — events land here as they happen.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-card rounded-[10px] py-0 gap-0">
            <SectionHeader
              title="New users"
              action={
                <Link href="/admin/users" className="text-[12px] font-medium text-primary hover:underline">
                  View all
                </Link>
              }
            />
            <CardContent className="p-0">
              {newUsers.length > 0 ? (
                <ul className="divide-y divide-border-subtle">
                  {newUsers.map((user, index) => (
                    <li key={user.id || index} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium truncate">{user.name}</p>
                        <p className="text-meta text-muted-foreground truncate">{user.company}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <StatusBadge tone="neutral" label={user.role} className="capitalize" />
                        <p className="text-meta text-faint mt-1">{user.time}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-meta text-muted-foreground text-center px-4 py-8">
                  Recently registered users will appear here.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
