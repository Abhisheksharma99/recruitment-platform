"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, Search, Users, Calendar, Edit, Trash2, Eye, BarChart3, Clock } from "lucide-react"
import { toast } from "sonner"

interface Job {
  id: string
  title: string
  department: string
  location: string
  type: string
  status: string
  postedDate: string
  applications: number
  views: number
  salary: string
  description: string
  requirements: string[]
  tenantId: string
}

export function AdminJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [departmentFilter, setDepartmentFilter] = useState("all")
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)

  useEffect(() => {
    fetchJobs()
  }, [])

  const fetchJobs = async () => {
    try {
      // In a real app, this would be an API call
      const mockJobs: Job[] = [
        {
          id: "1",
          title: "Senior Frontend Developer",
          department: "Engineering",
          location: "Remote",
          type: "Full-time",
          status: "active",
          postedDate: "2024-01-05T10:00:00Z",
          applications: 24,
          views: 342,
          salary: "$120,000 - $150,000",
          description: "We're looking for a Senior Frontend Developer to join our team...",
          requirements: ["5+ years of React experience", "TypeScript proficiency", "UI/UX sensibility"],
          tenantId: "tech-solutions",
        },
        {
          id: "2",
          title: "Product Manager",
          department: "Product",
          location: "New York, NY",
          type: "Full-time",
          status: "active",
          postedDate: "2024-01-10T14:30:00Z",
          applications: 18,
          views: 256,
          salary: "$130,000 - $160,000",
          description: "We're seeking an experienced Product Manager to drive our product vision...",
          requirements: [
            "3+ years in product management",
            "Experience with agile methodologies",
            "Data-driven approach",
          ],
          tenantId: "tech-solutions",
        },
        {
          id: "3",
          title: "DevOps Engineer",
          department: "Engineering",
          location: "Remote",
          type: "Contract",
          status: "draft",
          postedDate: "2024-01-12T09:15:00Z",
          applications: 0,
          views: 0,
          salary: "$100,000 - $130,000",
          description: "We're looking for a DevOps Engineer to help us build and maintain our infrastructure...",
          requirements: ["AWS expertise", "Terraform experience", "CI/CD pipeline knowledge"],
          tenantId: "acme-corp",
        },
        {
          id: "4",
          title: "UX Designer",
          department: "Design",
          location: "San Francisco, CA",
          type: "Full-time",
          status: "closed",
          postedDate: "2023-12-15T11:00:00Z",
          applications: 32,
          views: 520,
          salary: "$110,000 - $140,000",
          description: "We're looking for a talented UX Designer to create amazing user experiences...",
          requirements: ["Portfolio showcasing UX work", "Figma proficiency", "User research experience"],
          tenantId: "tech-solutions",
        },
      ]
      setJobs(mockJobs)
    } catch (error) {
      console.error("Failed to fetch jobs:", error)
      toast.error("Failed to load jobs")
    } finally {
      setLoading(false)
    }
  }

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || job.status === statusFilter
    const matchesDepartment = departmentFilter === "all" || job.department === departmentFilter
    return matchesSearch && matchesStatus && matchesDepartment
  })

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-green-100 text-green-800"
      case "draft":
        return "bg-yellow-100 text-yellow-800"
      case "closed":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-blue-100 text-blue-800"
    }
  }

  const handleViewJob = (job: Job) => {
    setSelectedJob(job)
    setIsViewDialogOpen(true)
  }

  const handleDeleteConfirmation = (job: Job) => {
    setSelectedJob(job)
    setIsDeleteDialogOpen(true)
  }

  const handleDeleteJob = () => {
    if (selectedJob) {
      setJobs(jobs.filter((job) => job.id !== selectedJob.id))
      toast.success("Job deleted successfully")
      setIsDeleteDialogOpen(false)
    }
  }

  const departments = [...new Set(jobs.map((job) => job.department))]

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
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Jobs Management</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage all job postings across tenants</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Briefcase className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Jobs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{jobs.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Applications</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {jobs.reduce((sum, job) => sum + job.applications, 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Eye className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Views</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {jobs.reduce((sum, job) => sum + job.views, 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <BarChart3 className="h-8 w-8 text-orange-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Conversion Rate</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {jobs.reduce((sum, job) => sum + job.views, 0) > 0
                    ? (
                        (jobs.reduce((sum, job) => sum + job.applications, 0) /
                          jobs.reduce((sum, job) => sum + job.views, 0)) *
                        100
                      ).toFixed(1) + "%"
                    : "0%"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Jobs</CardTitle>
          <CardDescription>Manage job postings across all tenants</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search jobs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button>
              <Briefcase className="h-4 w-4 mr-2" />
              Add New Job
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Job Title</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Department</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Location</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Posted</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Applications</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-600">Tenant</th>
                  <th className="text-right py-3 px-4 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="border-b hover:bg-gray-50 dark:hover:bg-gray-800">
                    <td className="py-3 px-4">
                      <div className="font-medium">{job.title}</div>
                    </td>
                    <td className="py-3 px-4">{job.department}</td>
                    <td className="py-3 px-4">{job.location}</td>
                    <td className="py-3 px-4">{job.type}</td>
                    <td className="py-3 px-4">
                      <Badge className={getStatusBadgeColor(job.status)}>{job.status}</Badge>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center">
                        <Calendar className="h-3 w-3 mr-1 text-gray-500" />
                        {new Date(job.postedDate).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center">
                        <Users className="h-3 w-3 mr-1 text-gray-500" />
                        {job.applications}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline">{job.tenantId}</Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end space-x-2">
                        <Button variant="ghost" size="icon" onClick={() => handleViewJob(job)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteConfirmation(job)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* View Job Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedJob?.title}</DialogTitle>
            <DialogDescription>
              {selectedJob?.department} • {selectedJob?.location} • {selectedJob?.type}
            </DialogDescription>
          </DialogHeader>
          <Tabs defaultValue="details">
            <TabsList>
              <TabsTrigger value="details">Details</TabsTrigger>
              <TabsTrigger value="applications">Applications</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
            </TabsList>
            <TabsContent value="details" className="space-y-4 mt-4">
              <div>
                <h3 className="text-lg font-medium">Description</h3>
                <p className="text-gray-600 mt-2">{selectedJob?.description}</p>
              </div>
              <div>
                <h3 className="text-lg font-medium">Requirements</h3>
                <ul className="list-disc pl-5 mt-2 space-y-1">
                  {selectedJob?.requirements.map((req, index) => (
                    <li key={index} className="text-gray-600">
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-medium">Salary Range</h3>
                <p className="text-gray-600 mt-2">{selectedJob?.salary}</p>
              </div>
              <div className="flex items-center space-x-4 text-sm text-gray-500">
                <div className="flex items-center">
                  <Clock className="h-4 w-4 mr-1" />
                  Posted {new Date(selectedJob?.postedDate || "").toLocaleDateString()}
                </div>
                <div className="flex items-center">
                  <Users className="h-4 w-4 mr-1" />
                  {selectedJob?.applications} applications
                </div>
                <div className="flex items-center">
                  <Eye className="h-4 w-4 mr-1" />
                  {selectedJob?.views} views
                </div>
              </div>
            </TabsContent>
            <TabsContent value="applications">
              <div className="py-4">
                <p className="text-gray-600">{selectedJob?.applications} applications received for this position.</p>
                {/* In a real app, you would display a list of applications here */}
              </div>
            </TabsContent>
            <TabsContent value="analytics">
              <div className="py-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-sm font-medium text-gray-500">Views</div>
                      <div className="text-2xl font-bold">{selectedJob?.views}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-sm font-medium text-gray-500">Applications</div>
                      <div className="text-2xl font-bold">{selectedJob?.applications}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-sm font-medium text-gray-500">Conversion Rate</div>
                      <div className="text-2xl font-bold">
                        {selectedJob && selectedJob.views > 0
                          ? ((selectedJob.applications / selectedJob.views) * 100).toFixed(1) + "%"
                          : "0%"}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the job "{selectedJob?.title}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteJob}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
