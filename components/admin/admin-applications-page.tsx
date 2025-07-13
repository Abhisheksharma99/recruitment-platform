"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { FileText, Search, User, Briefcase, TrendingUp } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Application {
  id: string
  candidateName: string
  candidateEmail: string
  jobTitle: string
  status: string
  appliedDate: string
  recruiterName: string
  stage: string
  score?: number
}

export function AdminApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  useEffect(() => {
    fetchApplications()
  }, [])

  const fetchApplications = async () => {
    try {
      // Mock data - replace with actual API call
      const mockApplications: Application[] = [
        {
          id: "1",
          candidateName: "Jane Doe",
          candidateEmail: "jane.doe@email.com",
          jobTitle: "Senior Frontend Developer",
          status: "interview",
          appliedDate: "2024-01-10T10:00:00Z",
          recruiterName: "Sarah Recruiter",
          stage: "technical_interview",
          score: 85,
        },
        {
          id: "2",
          candidateName: "John Smith",
          candidateEmail: "john.smith@email.com",
          jobTitle: "Backend Developer",
          status: "screening",
          appliedDate: "2024-01-12T14:30:00Z",
          recruiterName: "Sarah Recruiter",
          stage: "phone_screening",
          score: 78,
        },
        {
          id: "3",
          candidateName: "Alice Johnson",
          candidateEmail: "alice.johnson@email.com",
          jobTitle: "UX Designer",
          status: "offer",
          appliedDate: "2024-01-08T09:15:00Z",
          recruiterName: "Mike Johnson",
          stage: "offer_extended",
          score: 92,
        },
        {
          id: "4",
          candidateName: "Bob Wilson",
          candidateEmail: "bob.wilson@email.com",
          jobTitle: "Data Scientist",
          status: "rejected",
          appliedDate: "2024-01-05T16:45:00Z",
          recruiterName: "Sarah Recruiter",
          stage: "final_interview",
          score: 65,
        },
      ]
      setApplications(mockApplications)
    } catch (error) {
      console.error("Failed to fetch applications:", error)
    } finally {
      setLoading(false)
    }
  }

  const filteredApplications = applications.filter((app) => {
    const matchesSearch =
      app.candidateName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      app.jobTitle.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || app.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "screening":
        return "bg-yellow-100 text-yellow-800"
      case "interview":
        return "bg-blue-100 text-blue-800"
      case "offer":
        return "bg-green-100 text-green-800"
      case "rejected":
        return "bg-red-100 text-red-800"
      case "hired":
        return "bg-purple-100 text-purple-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getStageDisplay = (stage: string) => {
    return stage.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
  }

  const stats = {
    total: applications.length,
    screening: applications.filter((a) => a.status === "screening").length,
    interview: applications.filter((a) => a.status === "interview").length,
    offer: applications.filter((a) => a.status === "offer").length,
    hired: applications.filter((a) => a.status === "hired").length,
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Applications Management</h1>
        <p className="text-gray-600 dark:text-gray-400">Monitor and manage all job applications</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <FileText className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Applications</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Search className="h-8 w-8 text-yellow-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Screening</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.screening}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <User className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Interview</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.interview}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <TrendingUp className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Offers</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.offer}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Briefcase className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Hired</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.hired}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Applications</CardTitle>
          <CardDescription>View and manage job applications across all positions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search applications..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="screening">Screening</SelectItem>
                <SelectItem value="interview">Interview</SelectItem>
                <SelectItem value="offer">Offer</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-4">
            {filteredApplications.map((application) => (
              <div
                key={application.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <div className="flex items-center space-x-4">
                  <Avatar>
                    <AvatarFallback>{application.candidateName.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-medium">{application.candidateName}</h3>
                    <p className="text-sm text-gray-600">{application.candidateEmail}</p>
                    <p className="text-sm font-medium text-blue-600">{application.jobTitle}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <p className="text-sm font-medium">{getStageDisplay(application.stage)}</p>
                    <p className="text-xs text-gray-500">
                      Applied {new Date(application.appliedDate).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-500">Recruiter: {application.recruiterName}</p>
                  </div>
                  {application.score && (
                    <div className="text-center">
                      <p className="text-sm font-medium">Score</p>
                      <p className="text-lg font-bold text-blue-600">{application.score}%</p>
                    </div>
                  )}
                  <Badge className={getStatusBadgeColor(application.status)}>{application.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
