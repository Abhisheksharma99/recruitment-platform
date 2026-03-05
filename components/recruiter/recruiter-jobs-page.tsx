"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Briefcase, Plus, Search, MapPin, DollarSign, Clock, Users, Eye, Edit, Trash2 } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { toast } from "sonner"

interface Job {
  id: string
  title: string
  department: string
  location: string
  type: string
  salary: string
  status: string
  applications: number
  postedDate: string
  description: string
}

export function RecruiterJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [isCreateJobOpen, setIsCreateJobOpen] = useState(false)
  const [newJob, setNewJob] = useState({
    title: "",
    department: "",
    location: "",
    type: "",
    salary: "",
    description: "",
  })

  useEffect(() => {
    fetchJobs()
  }, [])

  const fetchJobs = async () => {
    try {
      const response = await fetch('/api/jobs', {
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error(`Failed to fetch jobs: ${response.statusText}`)
      }

      const data = await response.json()
      const apiJobs: Job[] = (data.jobs || []).map((j: any) => ({
        id: j.id,
        title: j.title || 'Untitled',
        department: j.department || 'General',
        location: j.location || 'Not specified',
        type: j.type || 'Full-time',
        salary: j.salary || 'Competitive',
        status: j.status || 'active',
        applications: j.applicants || j.application_count || 0,
        postedDate: j.createdAt || new Date().toISOString(),
        description: j.description || '',
      }))
      setJobs(apiJobs)
    } catch (error) {
      console.error("Failed to fetch jobs:", error)
      toast.error("Failed to load jobs")
    } finally {
      setLoading(false)
    }
  }

  const handleCreateJob = async () => {
    if (!newJob.title || !newJob.description) {
      toast.error("Title and description are required")
      return
    }

    try {
      const response = await fetch('/api/jobs', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newJob.title,
          description: newJob.description,
          department: newJob.department,
          location: newJob.location,
          type: newJob.type.toLowerCase() || 'full-time',
          salary: newJob.salary,
          status: 'active',
        }),
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || 'Failed to create job')
      }

      setNewJob({ title: "", department: "", location: "", type: "", salary: "", description: "" })
      setIsCreateJobOpen(false)
      toast.success("Job posted successfully!")
      fetchJobs()
    } catch (error) {
      console.error("Failed to create job:", error)
      toast.error(error instanceof Error ? error.message : "Failed to post job")
    }
  }

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.department.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || job.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800"
      case "paused":
        return "bg-yellow-100 text-yellow-800"
      case "closed":
        return "bg-muted text-foreground"
      default:
        return "bg-muted text-foreground"
    }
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
 <div className="flex items-center justify-between">
        <div>
 <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Job Management</h1>
 <p className="text-muted-foreground">Create and manage job postings</p>
        </div>
        <ResponsiveModal open={isCreateJobOpen} onOpenChange={setIsCreateJobOpen}>
          <ResponsiveModalTrigger asChild>
            <Button>
 <Plus className="h-4 w-4 mr-2" />
              Post New Job
            </Button>
          </ResponsiveModalTrigger>
 <ResponsiveModalContent className="max-w-2xl">
            <ResponsiveModalHeader>
              <ResponsiveModalTitle>Post New Job</ResponsiveModalTitle>
            </ResponsiveModalHeader>
 <div className="space-y-4">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="title">Job Title</Label>
                  <Input
                    id="title"
                    value={newJob.title}
                    onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                    placeholder="e.g. Senior Frontend Developer"
                  />
                </div>
                <div>
                  <Label htmlFor="department">Department</Label>
                  <Select
                    value={newJob.department}
                    onValueChange={(value) => setNewJob({ ...newJob, department: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Engineering">Engineering</SelectItem>
                      <SelectItem value="Design">Design</SelectItem>
                      <SelectItem value="Marketing">Marketing</SelectItem>
                      <SelectItem value="Sales">Sales</SelectItem>
                      <SelectItem value="HR">HR</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={newJob.location}
                    onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                    placeholder="e.g. New York, NY or Remote"
                  />
                </div>
                <div>
                  <Label htmlFor="type">Job Type</Label>
                  <Select value={newJob.type} onValueChange={(value) => setNewJob({ ...newJob, type: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Full-time">Full-time</SelectItem>
                      <SelectItem value="Part-time">Part-time</SelectItem>
                      <SelectItem value="Contract">Contract</SelectItem>
                      <SelectItem value="Internship">Internship</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="salary">Salary Range</Label>
                <Input
                  id="salary"
                  value={newJob.salary}
                  onChange={(e) => setNewJob({ ...newJob, salary: e.target.value })}
                  placeholder="e.g. $100,000 - $130,000"
                />
              </div>
              <div>
                <Label htmlFor="description">Job Description</Label>
                <Textarea
                  id="description"
                  value={newJob.description}
                  onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                  placeholder="Describe the role, responsibilities, and requirements..."
                  rows={4}
                />
              </div>
 <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsCreateJobOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateJob}>Post Job</Button>
              </div>
            </div>
          </ResponsiveModalContent>
        </ResponsiveModal>
      </div>

 <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
 <CardContent className="p-6">
 <div className="flex items-center">
 <Briefcase className="h-8 w-8 text-blue-600" />
 <div className="ml-4">
 <p className="text-sm font-medium text-muted-foreground">Total Jobs</p>
 <p className="text-2xl font-bold text-foreground">{jobs.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
 <CardContent className="p-6">
 <div className="flex items-center">
 <Users className="h-8 w-8 text-green-600" />
 <div className="ml-4">
 <p className="text-sm font-medium text-muted-foreground">Active Jobs</p>
 <p className="text-2xl font-bold text-foreground">
                  {jobs.filter((j) => j.status === "active").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
 <CardContent className="p-6">
 <div className="flex items-center">
 <Clock className="h-8 w-8 text-yellow-600" />
 <div className="ml-4">
 <p className="text-sm font-medium text-muted-foreground">Paused Jobs</p>
 <p className="text-2xl font-bold text-foreground">
                  {jobs.filter((j) => j.status === "paused").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
 <CardContent className="p-6">
 <div className="flex items-center">
 <Users className="h-8 w-8 text-purple-600" />
 <div className="ml-4">
 <p className="text-sm font-medium text-muted-foreground">Total Applications</p>
 <p className="text-2xl font-bold text-foreground">
                  {jobs.reduce((sum, job) => sum + job.applications, 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Listings</CardTitle>
          <CardDescription>Manage your job postings and track applications</CardDescription>
        </CardHeader>
        <CardContent>
 <div className="flex items-center space-x-4 mb-6">
 <div className="relative flex-1">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search jobs..."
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
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

 <div className="space-y-4">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
 className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted dark:hover:bg-card"
              >
 <div className="flex-1">
 <div className="flex items-center space-x-4">
                    <div>
 <h3 className="font-medium text-lg">{job.title}</h3>
 <div className="flex items-center space-x-4 text-sm text-muted-foreground mt-1">
 <span className="flex items-center">
 <Briefcase className="h-3 w-3 mr-1" />
                          {job.department}
                        </span>
 <span className="flex items-center">
 <MapPin className="h-3 w-3 mr-1" />
                          {job.location}
                        </span>
 <span className="flex items-center">
 <DollarSign className="h-3 w-3 mr-1" />
                          {job.salary}
                        </span>
 <span className="flex items-center">
 <Clock className="h-3 w-3 mr-1" />
                          {job.type}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
 <div className="flex items-center space-x-4">
 <div className="text-center">
 <p className="text-sm font-medium">{job.applications}</p>
 <p className="text-xs text-muted-foreground">Applications</p>
                  </div>
 <Badge className={getStatusBadgeColor(job.status)}>{job.status}</Badge>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
 <Eye className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem>
 <Eye className="h-4 w-4 mr-2" />
                        View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem>
 <Edit className="h-4 w-4 mr-2" />
                        Edit Job
                      </DropdownMenuItem>
 <DropdownMenuItem className="text-red-600">
 <Trash2 className="h-4 w-4 mr-2" />
                        Delete Job
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
