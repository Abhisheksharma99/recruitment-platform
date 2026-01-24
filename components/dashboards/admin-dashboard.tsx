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
      change: "+12%",
      changeType: "positive" as const,
    },
    {
      title: "Active Jobs",
      value: stats.activeJobs.toString(),
      icon: Briefcase,
      change: "+5%",
      changeType: "positive" as const,
    },
    {
      title: "Applications",
      value: stats.totalApplications.toLocaleString(),
      icon: FileText,
      change: "+18%",
      changeType: "positive" as const,
    },
    {
      title: "Hired This Month",
      value: stats.hiredThisMonth.toString(),
      icon: CheckCircle,
      change: "+8%",
      changeType: "positive" as const,
    },
    {
      title: "Revenue",
      value: `$${(stats.revenue / 1000).toFixed(0)}K`,
      icon: DollarSign,
      change: "+15%",
      changeType: "positive" as const,
    },
    {
      title: "Avg. Time to Hire",
      value: stats.avgTimeToHire > 0 ? `${stats.avgTimeToHire} days` : "No data",
      icon: Clock,
      change: stats.avgTimeToHire > 0 ? "-3 days" : "N/A",
      changeType: "positive" as const,
    },
  ]

  const quickActions = [
    {
      title: "AI Resume Matching",
      description: "Match candidates to jobs using AI",
      icon: Brain,
      href: "/ai/resume-matching",
      color: "bg-blue-500",
    },
    {
      title: "Skill Gap Analysis",
      description: "Analyze team skill gaps",
      icon: TrendingUp,
      href: "/hrm/skill-gap-analysis",
      color: "bg-green-500",
    },
    {
      title: "Org Chart Builder",
      description: "Build visual organization charts",
      icon: Building,
      href: "/ai/org-chart-builder",
      color: "bg-purple-500",
    },
    {
      title: "Smart Scheduler",
      description: "AI-powered interview scheduling",
      icon: Zap,
      href: "/scheduling/smart-scheduler",
      color: "bg-orange-500",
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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Welcome back! Here's what's happening with your recruitment platform.
          </p>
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
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Welcome back! Here's what's happening with your recruitment platform.
        </p>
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
              <p className="text-xs text-muted-foreground">
                <span className={stat.changeType === "positive" ? "text-green-600" : "text-red-600"}>
                  {stat.change}
                </span>{" "}
                from last month
              </p>
            </CardContent>
          </Card>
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
              <Link key={index} href={action.href}>
                <Card
                  className="hover:shadow-md transition-shadow cursor-pointer"
                  data-action="navigate"
                  data-route={action.href}
                  data-description={`Navigate to ${action.title}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-lg ${action.color}`}>
                        <action.icon className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <h3 className="font-medium text-sm">{action.title}</h3>
                        <p className="text-xs text-gray-500">{action.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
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
                        <p className="text-sm text-gray-500">{application.job}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant={application.status === "Interview Scheduled" ? "default" : "secondary"}>
                          {application.status}
                        </Badge>
                        <p className="text-xs text-gray-500 mt-1">{application.time}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No recent applications</p>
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
                        <span className="text-sm text-gray-500">{job.applications} applications</span>
                      </div>
                      <Progress value={job.progress} className="h-2" />
                      <p className="text-xs text-gray-500 mt-1">{job.progress}% of target reached</p>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No active jobs</p>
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
                        <p className="text-sm text-gray-500">{user.company}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="capitalize">{user.role}</Badge>
                        <p className="text-xs text-gray-500 mt-1">{user.time}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No new users</p>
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
                  dashboardData.recentData.todaysActivity.map((activity, index) => (
                    <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-muted/50 dark:bg-muted/20">
                      <div className="flex items-center space-x-2">
                        <div className={`h-2 w-2 bg-${activity.color}-500 rounded-full`}></div>
                        <span className="text-sm text-foreground">{activity.description}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{activity.time}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-muted-foreground text-center py-4">No recent activity today</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}