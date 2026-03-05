"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Users,
  Briefcase,
  FileText,
  TrendingUp,
  DollarSign,
  Clock,
  CheckCircle,
  Brain,
  Building,
  Zap,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { PageTransition, StaggerChild } from "@/components/ui/page-transition"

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

  // Calculate percentage changes (mock data for now since we don't have historical data)
  const getStatCards = (stats: DashboardStats) => [
    {
      title: "Total Users",
      value: stats.totalUsers.toLocaleString(),
      icon: Users,
      gradient: "from-primary to-primary/80",
      iconBg: "bg-blue-100 dark:bg-blue-900/30",
      iconColor: "text-blue-600 dark:text-blue-400",
    },
    {
      title: "Active Jobs",
      value: stats.activeJobs.toString(),
      icon: Briefcase,
      gradient: "from-emerald-500 to-emerald-600",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/30",
      iconColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      title: "Applications",
      value: stats.totalApplications.toLocaleString(),
      icon: FileText,
      gradient: "from-chart-4 to-chart-4/80",
      iconBg: "bg-purple-100 dark:bg-purple-900/30",
      iconColor: "text-purple-600 dark:text-purple-400",
    },
    {
      title: "Hired This Month",
      value: stats.hiredThisMonth.toString(),
      icon: CheckCircle,
      gradient: "from-green-500 to-green-600",
      iconBg: "bg-green-100 dark:bg-green-900/30",
      iconColor: "text-green-600 dark:text-green-400",
    },
    {
      title: "Revenue",
      value: stats.revenue > 0 ? `$${(stats.revenue / 1000).toFixed(0)}K` : "$0",
      icon: DollarSign,
      gradient: "from-amber-500 to-amber-600",
      iconBg: "bg-amber-100 dark:bg-amber-900/30",
      iconColor: "text-amber-600 dark:text-amber-400",
    },
    {
      title: "Avg. Time to Hire",
      value: stats.avgTimeToHire > 0 ? `${stats.avgTimeToHire} days` : "N/A",
      icon: Clock,
      gradient: "from-rose-500 to-rose-600",
      iconBg: "bg-rose-100 dark:bg-rose-900/30",
      iconColor: "text-rose-600 dark:text-rose-400",
    },
  ]

  const quickActions = [
    {
      title: "AI Resume Matching",
      description: "Match candidates to jobs using AI",
      icon: Brain,
      href: "/ai/resume-matching",
      color: "bg-primary",
    },
    {
      title: "Skill Gap Analysis",
      description: "Analyze team skill gaps",
      icon: TrendingUp,
      href: "/hrm/skill-gap-analysis",
      color: "bg-emerald-500",
    },
    {
      title: "Org Chart Builder",
      description: "Build visual organization charts",
      icon: Building,
      href: "/ai/org-chart-builder",
      color: "bg-chart-4",
    },
    {
      title: "Smart Scheduler",
      description: "AI-powered interview scheduling",
      icon: Zap,
      href: "/scheduling/smart-scheduler",
      color: "bg-amber-500",
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-8 bg-muted rounded-lg w-48 animate-shimmer mb-2" />
          <div className="h-4 bg-muted rounded w-72 animate-shimmer" />
        </div>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="h-4 bg-muted rounded-md w-24 animate-shimmer" style={{ animationDelay: `${i * 100}ms` }} />
                <div className="h-8 w-8 bg-muted rounded-lg animate-shimmer" style={{ animationDelay: `${i * 100 + 50}ms` }} />
              </CardHeader>
              <CardContent>
                <div className="h-7 bg-muted rounded-md w-20 animate-shimmer mb-2" style={{ animationDelay: `${i * 100 + 100}ms` }} />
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
 <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Admin Dashboard</h1>
 <p className="text-muted-foreground">
            Welcome back! Here's what's happening with your recruitment platform.
          </p>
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
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back! Here&apos;s what&apos;s happening with your recruitment platform.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat, index) => (
          <StaggerChild key={index} index={index}>
            <Card className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-border card-interactive h-full">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
                <div className={`p-2.5 rounded-xl ${stat.iconBg} group-hover:scale-110 transition-transform duration-300`}>
                  <stat.icon className={`h-4 w-4 ${stat.iconColor}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{stat.value}</div>
              </CardContent>
            </Card>
          </StaggerChild>
        ))}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Access your most-used AI and HRM tools</CardDescription>
        </CardHeader>
        <CardContent>
 <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {quickActions.map((action, index) => (
              <StaggerChild key={index} index={index + 6}>
                <Link href={action.href}>
                  <Card className="hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 h-full">
                    <CardContent className="p-4">
                      <div className="flex items-center space-x-3">
                        <div className={`p-2.5 rounded-xl ${action.color} shadow-sm`}>
                          <action.icon className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <h3 className="font-medium text-sm">{action.title}</h3>
                          <p className="text-xs text-muted-foreground">{action.description}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </StaggerChild>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Dashboard Grid Layout */}
 <div className="grid gap-6 md:grid-cols-3">
        {/* Main Content - 2/3 */}
 <div className="md:col-span-2">
 <Tabs defaultValue="applications" className="space-y-4">
            <TabsList>
              <TabsTrigger value="applications">Recent Applications</TabsTrigger>
              <TabsTrigger value="jobs">Active Jobs</TabsTrigger>
              <TabsTrigger value="users">New Users</TabsTrigger>
            </TabsList>

 <TabsContent value="applications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Applications</CardTitle>
              <CardDescription>Latest job applications received</CardDescription>
            </CardHeader>
            <CardContent>
 <div className="space-y-4">
                {dashboardData.recentData.applications.length > 0 ? (
                  dashboardData.recentData.applications.map((application, index) => (
 <div key={application.id || index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
 <p className="font-medium">{application.name}</p>
 <p className="text-sm text-muted-foreground">{application.job}</p>
                      </div>
 <div className="text-right">
                        <Badge variant={application.status === "Interview Scheduled" ? "default" : "secondary"}>
                          {application.status}
                        </Badge>
 <p className="text-xs text-muted-foreground mt-1">{application.time}</p>
                      </div>
                    </div>
                  ))
                ) : (
 <p className="text-muted-foreground text-center py-4">No recent applications</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

 <TabsContent value="jobs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Job Postings</CardTitle>
              <CardDescription>Currently open positions</CardDescription>
            </CardHeader>
            <CardContent>
 <div className="space-y-4">
                {dashboardData.recentData.activeJobs.length > 0 ? (
                  dashboardData.recentData.activeJobs.map((job, index) => (
 <div key={job.id || index} className="p-3 border rounded-lg">
 <div className="flex justify-between items-center mb-2">
 <h3 className="font-medium">{job.title}</h3>
 <span className="text-sm text-muted-foreground">{job.applications} applications</span>
                      </div>
 <Progress value={job.progress} className="h-2" />
 <p className="text-xs text-muted-foreground mt-1">{job.progress}% of target reached</p>
                    </div>
                  ))
                ) : (
 <p className="text-muted-foreground text-center py-4">No active jobs</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

 <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>New Users</CardTitle>
              <CardDescription>Recently registered users</CardDescription>
            </CardHeader>
            <CardContent>
 <div className="space-y-4">
                {dashboardData.recentData.newUsers.length > 0 ? (
                  dashboardData.recentData.newUsers.map((user, index) => (
 <div key={user.id || index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
 <p className="font-medium">{user.name}</p>
 <p className="text-sm text-muted-foreground">{user.company}</p>
                      </div>
 <div className="text-right">
 <Badge variant="outline" className="capitalize">{user.role}</Badge>
 <p className="text-xs text-muted-foreground mt-1">{user.time}</p>
                      </div>
                    </div>
                  ))
                ) : (
 <p className="text-muted-foreground text-center py-4">No new users</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
          </Tabs>
        </div>

        {/* Today's Activity Sidebar - 1/3 */}
 <div className="space-y-4">
          <Card>
            <CardHeader>
 <CardTitle className="flex items-center gap-2">
 <Clock className="h-5 w-5" />
                Today's Activity
              </CardTitle>
              <CardDescription>Recent system activities</CardDescription>
            </CardHeader>
            <CardContent>
 <div className="space-y-3">
                {dashboardData.recentData.todaysActivity && dashboardData.recentData.todaysActivity.length > 0 ? (
                  dashboardData.recentData.todaysActivity.map((activity, index) => {
                    const colorMap: Record<string, string> = {
                      green: 'bg-green-500',
                      red: 'bg-red-500',
                      yellow: 'bg-yellow-500',
                      blue: 'bg-blue-500',
                      purple: 'bg-purple-500',
                      orange: 'bg-orange-500',
                    }
                    const dotColor = colorMap[activity.color] || 'bg-blue-500'
                    return (
 <div key={index} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50 dark:bg-muted/20 hover:bg-muted/80 transition-colors">
 <div className="flex items-center space-x-2.5">
 <div className={`h-2 w-2 ${dotColor} rounded-full flex-shrink-0`}></div>
 <span className="text-sm text-foreground">{activity.description}</span>
                        </div>
 <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">{activity.time}</span>
                      </div>
                    )
                  })
                ) : (
 <p className="text-muted-foreground text-center py-4">No recent activity today</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
    </PageTransition>
  )
}