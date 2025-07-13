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

export function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    activeJobs: 0,
    totalApplications: 0,
    hiredThisMonth: 0,
    revenue: 0,
    avgTimeToHire: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setStats({
        totalUsers: 1247,
        activeJobs: 89,
        totalApplications: 3456,
        hiredThisMonth: 23,
        revenue: 125000,
        avgTimeToHire: 18,
      })
      setLoading(false)
    }, 1000)
  }, [])

  const statCards = [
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
      value: `${stats.avgTimeToHire} days`,
      icon: Clock,
      change: "-3 days",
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Welcome back! Here's what's happening with your recruitment platform.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((action, index) => (
              <Link key={index} href={action.href}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer">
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

      {/* Recent Activity */}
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
                {[
                  { name: "Sarah Johnson", job: "Senior Developer", status: "Under Review", time: "2 hours ago" },
                  { name: "Mike Chen", job: "Product Manager", status: "Interview Scheduled", time: "4 hours ago" },
                  { name: "Emily Davis", job: "UX Designer", status: "Shortlisted", time: "6 hours ago" },
                  { name: "David Wilson", job: "Data Scientist", status: "Under Review", time: "8 hours ago" },
                ].map((application, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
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
                ))}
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
                {[
                  { title: "Senior Full Stack Developer", applications: 45, progress: 75 },
                  { title: "Product Manager", applications: 32, progress: 60 },
                  { title: "UX/UI Designer", applications: 28, progress: 85 },
                  { title: "Data Scientist", applications: 19, progress: 40 },
                ].map((job, index) => (
                  <div key={index} className="p-3 border rounded-lg">
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="font-medium">{job.title}</h3>
                      <span className="text-sm text-gray-500">{job.applications} applications</span>
                    </div>
                    <Progress value={job.progress} className="h-2" />
                    <p className="text-xs text-gray-500 mt-1">{job.progress}% of target reached</p>
                  </div>
                ))}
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
                {[
                  { name: "Alex Thompson", role: "Recruiter", company: "TechCorp", time: "1 hour ago" },
                  { name: "Lisa Rodriguez", role: "Candidate", company: "Freelancer", time: "3 hours ago" },
                  { name: "James Park", role: "Admin", company: "StartupXYZ", time: "5 hours ago" },
                  { name: "Maria Garcia", role: "Recruiter", company: "BigTech Inc", time: "7 hours ago" },
                ].map((user, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{user.name}</p>
                      <p className="text-sm text-gray-500">{user.company}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline">{user.role}</Badge>
                      <p className="text-xs text-gray-500 mt-1">{user.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
