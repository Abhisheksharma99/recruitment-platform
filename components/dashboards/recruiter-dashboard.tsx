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

export function RecruiterDashboard() {
  const [stats, setStats] = useState<RecruiterStats>({
    activeJobs: 0,
    totalApplications: 0,
    interviewsScheduled: 0,
    candidatesHired: 0,
    avgTimeToHire: 0,
    responseRate: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setStats({
        activeJobs: 12,
        totalApplications: 156,
        interviewsScheduled: 8,
        candidatesHired: 5,
        avgTimeToHire: 15,
        responseRate: 78,
      })
      setLoading(false)
    }, 1000)
  }, [])

  const statCards = [
    {
      title: "Active Jobs",
      value: stats.activeJobs.toString(),
      icon: Briefcase,
      change: "+2 this week",
      changeType: "positive" as const,
    },
    {
      title: "Applications",
      value: stats.totalApplications.toString(),
      icon: FileText,
      change: "+23 this week",
      changeType: "positive" as const,
    },
    {
      title: "Interviews Scheduled",
      value: stats.interviewsScheduled.toString(),
      icon: Calendar,
      change: "3 today",
      changeType: "neutral" as const,
    },
    {
      title: "Hired This Month",
      value: stats.candidatesHired.toString(),
      icon: CheckCircle,
      change: "+2 from last month",
      changeType: "positive" as const,
    },
    {
      title: "Avg. Time to Hire",
      value: `${stats.avgTimeToHire} days`,
      icon: Clock,
      change: "-2 days",
      changeType: "positive" as const,
    },
    {
      title: "Response Rate",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      change: "+5%",
      changeType: "positive" as const,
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Recruiter Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your recruitment pipeline and track your progress.</p>
        </div>
        <Button asChild>
          <Link href="/recruiter/jobs/new">
            <Plus className="mr-2 h-4 w-4" />
            Post New Job
          </Link>
        </Button>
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
                <span
                  className={
                    stat.changeType === "positive"
                      ? "text-green-600"
                      : stat.changeType === "negative"
                        ? "text-red-600"
                        : "text-gray-600"
                  }
                >
                  {stat.change}
                </span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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

        <Link href="/ai/bias-detector">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-lg bg-orange-500">
                  <Eye className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">Bias Detector</h3>
                  <p className="text-xs text-gray-500">Check job posts</p>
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
                {[
                  {
                    job: "Senior Frontend Developer",
                    candidates: { applied: 45, screening: 12, interview: 5, offer: 2 },
                  },
                  {
                    job: "Product Manager",
                    candidates: { applied: 32, screening: 8, interview: 3, offer: 1 },
                  },
                  {
                    job: "UX Designer",
                    candidates: { applied: 28, screening: 6, interview: 2, offer: 0 },
                  },
                ].map((job, index) => (
                  <div key={index} className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-3">{job.job}</h3>
                    <div className="grid grid-cols-4 gap-4 text-center">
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
                ))}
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
                {[
                  {
                    candidate: "Sarah Johnson",
                    job: "Senior Developer",
                    time: "Today, 2:00 PM",
                    type: "Technical Interview",
                    status: "confirmed",
                  },
                  {
                    candidate: "Mike Chen",
                    job: "Product Manager",
                    time: "Tomorrow, 10:00 AM",
                    type: "Final Interview",
                    status: "confirmed",
                  },
                  {
                    candidate: "Emily Davis",
                    job: "UX Designer",
                    time: "Friday, 3:00 PM",
                    type: "Portfolio Review",
                    status: "pending",
                  },
                ].map((interview, index) => (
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
                ))}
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
                {[
                  {
                    title: "Senior Frontend Developer",
                    status: "Active",
                    applications: 45,
                    posted: "2 weeks ago",
                    expires: "in 2 weeks",
                  },
                  {
                    title: "Product Manager",
                    status: "Active",
                    applications: 32,
                    posted: "1 week ago",
                    expires: "in 3 weeks",
                  },
                  {
                    title: "UX Designer",
                    status: "Draft",
                    applications: 0,
                    posted: "Draft",
                    expires: "Not published",
                  },
                ].map((job, index) => (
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
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
