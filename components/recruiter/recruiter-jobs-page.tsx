"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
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
import { Briefcase, Plus, Search, MapPin, Eye, Edit, Trash2, MoreHorizontal } from "lucide-react"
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

  if (loading) {
    return (
 <div className="space-y-4">
 <Skeleton className="h-6 w-48" />
 <Skeleton className="h-20 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className="space-y-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
 <h1 className="page-title">Job openings</h1>
 <p className="text-[12.5px] text-muted-foreground">Create and manage job postings</p>
        </div>
        <ResponsiveModal open={isCreateJobOpen} onOpenChange={setIsCreateJobOpen}>
          <ResponsiveModalTrigger asChild>
 <Button className="h-8 text-[12.5px]">
 <Plus className="h-4 w-4 mr-2" />
              Post new job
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

 <div className="rounded-lg border bg-card">
 <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-border-subtle">
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Total jobs</p>
 <p className="text-xl font-semibold text-foreground">{jobs.length}</p>
 <p className="text-meta text-muted-foreground">all postings</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Active</p>
 <p className="text-xl font-semibold text-foreground">
              {jobs.filter((j) => j.status === "active").length}
            </p>
 <p className="text-meta text-muted-foreground">accepting applicants</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Paused</p>
 <p className="text-xl font-semibold text-foreground">
              {jobs.filter((j) => j.status === "paused").length}
            </p>
 <p className="text-meta text-muted-foreground">on hold</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Applications</p>
 <p className="text-xl font-semibold text-foreground">
              {jobs.reduce((sum, job) => sum + job.applications, 0)}
            </p>
 <p className="text-meta text-muted-foreground">across all roles</p>
          </div>
        </div>
      </div>

 <Card className="rounded-lg">
 <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
 <CardTitle className="section-header">Job listings</CardTitle>
 <CardDescription className="text-meta">Manage your job postings and track applications</CardDescription>
        </CardHeader>
 <CardContent className="p-0">
 <div className="flex flex-col md:flex-row items-center gap-3 border-b border-border-subtle px-4 py-3">
 <div className="relative flex-1 w-full">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search jobs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
 className="pl-10 h-8 text-[12.5px]"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
 <SelectTrigger className="w-40 h-8 text-[12.5px]">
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

          {filteredJobs.length === 0 ? (
 <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
 <Briefcase className="h-8 w-8 text-faint" />
 <p className="text-[13px] font-medium text-foreground">No jobs found</p>
 <p className="text-meta text-muted-foreground">
                {searchTerm || statusFilter !== "all"
                  ? "No postings match your current search or filter."
                  : "You haven't posted any jobs yet."}
              </p>
 <Button variant="outline" className="mt-2 h-8 text-[12.5px]" onClick={() => setIsCreateJobOpen(true)}>
 <Plus className="h-4 w-4 mr-2" />
                Post a job
              </Button>
            </div>
          ) : (
 <div className="overflow-x-auto">
 <table className="w-full border-collapse text-[13px]">
                <thead>
 <tr className="bg-surface-subtle">
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Role</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Location</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Type</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Salary</th>
 <th className="table-header-micro text-faint text-right py-2.5 px-4">Applicants</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Status</th>
 <th className="table-header-micro text-faint text-right py-2.5 px-4"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
 <tbody className="divide-y divide-border-subtle">
                  {filteredJobs.map((job) => (
 <tr key={job.id} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="py-2.5 px-4">
 <div className="font-medium text-foreground">{job.title}</div>
 <div className="text-meta text-muted-foreground">{job.department}</div>
                      </td>
 <td className="py-2.5 px-4 text-muted-foreground">
 <span className="inline-flex items-center gap-1">
 <MapPin className="h-3 w-3 text-faint" />
                          {job.location}
                        </span>
                      </td>
 <td className="py-2.5 px-4 text-muted-foreground">{job.type}</td>
 <td className="py-2.5 px-4 text-muted-foreground">{job.salary}</td>
 <td className="py-2.5 px-4 text-right font-medium tabular-nums">{job.applications}</td>
 <td className="py-2.5 px-4">
                        <StatusBadge label={job.status} />
                      </td>
 <td className="py-2.5 px-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
 <Button variant="ghost" size="icon" className="h-8 w-8">
 <MoreHorizontal className="h-4 w-4" />
 <span className="sr-only">Open job menu</span>
                            </Button>
                          </DropdownMenuTrigger>
 <DropdownMenuContent align="end">
                            <DropdownMenuItem>
 <Eye className="h-4 w-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem>
 <Edit className="h-4 w-4 mr-2" />
                              Edit Job
                            </DropdownMenuItem>
 <DropdownMenuItem className="text-destructive focus:text-destructive">
 <Trash2 className="h-4 w-4 mr-2" />
                              Delete Job
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
