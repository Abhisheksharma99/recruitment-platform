"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, User, Calendar, Search, Upload, MessageSquare, Award } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { TimeClockWidget } from "@/components/hrm/time-clock-widget"

interface CandidateStats {
  appliedJobs: number
  interviewsScheduled: number
  profileViews: number
  responseRate: number
  profileCompletion: number
}

export function CandidateDashboard() {
  const [stats, setStats] = useState<CandidateStats>({
    appliedJobs: 0,
    interviewsScheduled: 0,
    profileViews: 0,
    responseRate: 0,
    profileCompletion: 0,
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setStats({
        appliedJobs: 23,
        interviewsScheduled: 3,
        profileViews: 156,
        responseRate: 65,
        profileCompletion: 85,
      })
      setLoading(false)
    }, 1000)
  }, [])

  const statCards = [
    {
      title: "Jobs Applied",
      value: stats.appliedJobs.toString(),
      icon: Briefcase,
      change: "+5 this week",
      changeType: "positive" as const,
    },
    {
      title: "Interviews Scheduled",
      value: stats.interviewsScheduled.toString(),
      icon: Calendar,
      change: "1 today",
      changeType: "neutral" as const,
    },
    {
      title: "Profile Views",
      value: stats.profileViews.toString(),
      icon: User,
      change: "+12 this week",
      changeType: "positive" as const,
    },
    {
      title: "Response Rate",
      value: `${stats.responseRate}%`,
      icon: MessageSquare,
      change: "+8%",
      changeType: "positive" as const,
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Welcome Back!</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Track your job applications and discover new opportunities.
          </p>
        </div>

        {/* Time Clock Widget */}
        <div className="flex items-center space-x-4">
          <TimeClockWidget />
        </div>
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
            <span className="text-sm font-normal">{stats.profileCompletion}%</span>
          </CardTitle>
          <CardDescription>Complete your profile to get better job matches</CardDescription>
        </CardHeader>
        <CardContent>
          <Progress value={stats.profileCompletion} className="mb-4" />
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
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                {[
                  {
                    job: "Senior Frontend Developer",
                    company: "TechCorp Inc.",
                    status: "Interview Scheduled",
                    applied: "3 days ago",
                    statusColor: "default" as const,
                  },
                  {
                    job: "Full Stack Developer",
                    company: "StartupXYZ",
                    status: "Under Review",
                    applied: "1 week ago",
                    statusColor: "secondary" as const,
                  },
                  {
                    job: "React Developer",
                    company: "BigTech Solutions",
                    status: "Application Sent",
                    applied: "2 weeks ago",
                    statusColor: "outline" as const,
                  },
                  {
                    job: "Software Engineer",
                    company: "InnovateLab",
                    status: "Rejected",
                    applied: "3 weeks ago",
                    statusColor: "destructive" as const,
                  },
                ].map((application, index) => (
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
                ))}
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
                {[
                  {
                    job: "Senior Frontend Developer",
                    company: "TechCorp Inc.",
                    time: "Today, 2:00 PM",
                    type: "Technical Interview",
                    interviewer: "John Smith",
                  },
                  {
                    job: "Product Manager",
                    company: "GrowthCo",
                    time: "Tomorrow, 10:00 AM",
                    type: "Behavioral Interview",
                    interviewer: "Sarah Johnson",
                  },
                  {
                    job: "UX Designer",
                    company: "DesignStudio",
                    time: "Friday, 3:00 PM",
                    type: "Portfolio Review",
                    interviewer: "Mike Chen",
                  },
                ].map((interview, index) => (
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
                ))}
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
                {[
                  {
                    job: "Senior React Developer",
                    company: "TechFlow",
                    location: "Remote",
                    salary: "$120k - $150k",
                    match: 95,
                    posted: "2 days ago",
                  },
                  {
                    job: "Frontend Engineer",
                    company: "WebCraft",
                    location: "San Francisco, CA",
                    salary: "$110k - $140k",
                    match: 88,
                    posted: "4 days ago",
                  },
                  {
                    job: "Full Stack Developer",
                    company: "CodeBase",
                    location: "New York, NY",
                    salary: "$100k - $130k",
                    match: 82,
                    posted: "1 week ago",
                  },
                ].map((job, index) => (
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
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
