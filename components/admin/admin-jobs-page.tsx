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
import { Briefcase, Search, Users, Calendar, Edit, Trash2, Eye, BarChart3, Clock, Plus, Sparkles, Loader2, AlertTriangle, Zap, TrendingDown } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { toast } from "sonner"

interface Job {
  id: string
  title: string
  department: string
  location: string
  type: string
  status: string
  createdAt: string
  application_count: number
  view_count: number
  salary: string
  description: string
  requirements: string[]
  tenantId: string
  companyId: string
  companyName?: string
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
  const [isAddJobOpen, setIsAddJobOpen] = useState(false)
  const [newJob, setNewJob] = useState({
    title: "",
    department: "",
    location: "",
    type: "full-time",
    status: "draft",
    salary: "",
    description: "",
    requirements: [""],
    requiredSkills: [""]
  })
  const [isGeneratingAI, setIsGeneratingAI] = useState(false)
  const [tokenInfo, setTokenInfo] = useState<{
    remainingTokens: number
    usedThisMonth: number
    monthlyLimit: number
    resetDate: string
  } | null>(null)
  const [showTokenWarning, setShowTokenWarning] = useState(false)

  useEffect(() => {
    fetchJobs()
    fetchTokenInfo()
  }, [])
  
  const fetchTokenInfo = async () => {
    try {
      const response = await fetch('/api/ai/job-description')
      if (response.ok) {
        const data = await response.json()
        setTokenInfo(data.tokenInfo)
        setShowTokenWarning(data.tokenInfo.remainingTokens < 5000)
      }
    } catch (error) {
      console.error('Failed to fetch token info:', error)
    }
  }

  const fetchJobs = async () => {
    try {
      const response = await fetch("/api/jobs")
      const data = await response.json()
      
      if (response.ok) {
        // API returns { jobs: [...], total: number, currentUser: {...} }
        setJobs(data.jobs || [])
      } else {
        console.error("API Error:", data.error)
        toast.error(data.error || "Failed to load jobs")
        setJobs([])
      }
    } catch (error) {
      console.error("Failed to fetch jobs:", error)
      toast.error("Failed to load jobs")
      setJobs([])
    } finally {
      setLoading(false)
    }
  }

  const filteredJobs = Array.isArray(jobs) ? jobs.filter((job) => {
    const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || job.status === statusFilter
    const matchesDepartment = departmentFilter === "all" || job.department === departmentFilter
    return matchesSearch && matchesStatus && matchesDepartment
  }) : []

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

  const handleDeleteJob = async () => {
    if (!selectedJob) return
    
    try {
      const response = await fetch(`/api/jobs/${selectedJob.id}`, {
        method: "DELETE"
      })
      
      if (response.ok) {
        setJobs(Array.isArray(jobs) ? jobs.filter((job) => job.id !== selectedJob.id) : [])
        toast.success("Job deleted successfully")
        setIsDeleteDialogOpen(false)
        setSelectedJob(null)
      } else {
        const data = await response.json()
        toast.error(data.error || "Failed to delete job")
      }
    } catch (error) {
      console.error("Failed to delete job:", error)
      toast.error("Failed to delete job")
    }
  }
  
  const handleGenerateJobDescription = async () => {
    if (!newJob.title.trim() || !newJob.department.trim()) {
      toast.error("Please provide job title and department first")
      return
    }
    
    if (tokenInfo && tokenInfo.remainingTokens < 100) {
      toast.error("Insufficient tokens to generate job description")
      return
    }
    
    setIsGeneratingAI(true)
    
    try {
      const response = await fetch('/api/ai/job-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newJob.title,
          department: newJob.department,
          location: newJob.location,
          type: newJob.type,
          salary: newJob.salary,
          companyInfo: "Dynamic growing company",
          additionalRequirements: ""
        })
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setNewJob(prev => ({
          ...prev,
          description: data.data.jobDescription,
          requirements: data.data.requirements
        }))
        
        // Update token info
        setTokenInfo(data.tokenInfo)
        setShowTokenWarning(data.tokenInfo.remainingTokens < 5000)
        
        toast.success(`Job description generated! Used ${data.tokensUsed.toLocaleString()} tokens in ${(data.processingTime / 1000).toFixed(1)}s`)
      } else {
        toast.error(data.error || "Failed to generate job description")
      }
    } catch (error) {
      console.error('Failed to generate job description:', error)
      toast.error('Failed to generate job description')
    } finally {
      setIsGeneratingAI(false)
    }
  }

  const handleCreateJob = async () => {
    try {
      // Validate required fields
      if (!newJob.title.trim() || !newJob.description.trim() || !newJob.department.trim()) {
        toast.error("Please fill in all required fields")
        return
      }
      
      const jobData = {
        ...newJob,
        requirements: newJob.requirements.filter(req => req.trim() !== ""),
        requiredSkills: newJob.requiredSkills.filter(skill => skill.trim() !== "")
      }
      
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jobData)
      })
      
      const data = await response.json()
      
      if (response.ok) {
        // Add new job to the list
        const newJobData = data.job
        setJobs([newJobData, ...(Array.isArray(jobs) ? jobs : [])])
        setIsAddJobOpen(false)
        setNewJob({
          title: "",
          department: "",
          location: "",
          type: "full-time",
          status: "draft",
          salary: "",
          description: "",
          requirements: [""]
        })
        toast.success(data.message || "Job created successfully")
      } else {
        toast.error(data.error || "Failed to create job")
      }
    } catch (error) {
      console.error("Failed to create job:", error)
      toast.error("Failed to create job")
    }
  }
  
  const addRequirement = () => {
    setNewJob(prev => ({
      ...prev,
      requirements: [...prev.requirements, ""]
    }))
  }
  
  const updateRequirement = (index: number, value: string) => {
    setNewJob(prev => ({
      ...prev,
      requirements: prev.requirements.map((req, i) => i === index ? value : req)
    }))
  }
  
  const removeRequirement = (index: number) => {
    if (newJob.requirements.length > 1) {
      setNewJob(prev => ({
        ...prev,
        requirements: prev.requirements.filter((_, i) => i !== index)
      }))
    }
  }

  const departments = Array.isArray(jobs) ? [...new Set(jobs.map((job) => job.department))] : []

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Token Warning Banner */}
      {showTokenWarning && tokenInfo && (
        <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800 dark:text-amber-200">
            <div className="flex items-center justify-between">
              <div>
                <strong>Low AI Token Warning:</strong> Only {tokenInfo.remainingTokens.toLocaleString()} tokens remaining out of {tokenInfo.monthlyLimit.toLocaleString()}.
                AI features may be limited.
              </div>
              <div className="flex items-center gap-2 text-sm">
                <TrendingDown className="h-4 w-4" />
                {tokenInfo.usedThisMonth.toLocaleString()} used this month
              </div>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Jobs Management</h1>
        <div className="flex items-center justify-between">
          <p className="text-gray-600 dark:text-gray-400">Manage job postings for your organization</p>
          {tokenInfo && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Zap className="h-4 w-4" />
              <span>{tokenInfo.remainingTokens.toLocaleString()} tokens remaining</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Briefcase className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Jobs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{Array.isArray(jobs) ? jobs.length : 0}</p>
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
                  {Array.isArray(jobs) ? jobs.reduce((sum, job) => sum + (job.application_count || 0), 0) : 0}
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
                  {Array.isArray(jobs) ? jobs.reduce((sum, job) => sum + (job.view_count || 0), 0) : 0}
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
                  {(() => {
                    if (!Array.isArray(jobs)) return "0%"
                    const totalViews = jobs.reduce((sum, job) => sum + (job.view_count || 0), 0)
                    const totalApplications = jobs.reduce((sum, job) => sum + (job.application_count || 0), 0)
                    return totalViews > 0 ? ((totalApplications / totalViews) * 100).toFixed(1) + "%" : "0%"
                  })()}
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
            <Button onClick={() => setIsAddJobOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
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
                        {new Date(job.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center">
                        <Users className="h-3 w-3 mr-1 text-gray-500" />
                        {job.application_count || 0}
                      </div>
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
                <p className="text-gray-600">{selectedJob?.application_count || 0} applications received for this position.</p>
                {/* In a real app, you would display a list of applications here */}
              </div>
            </TabsContent>
            <TabsContent value="analytics">
              <div className="py-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-sm font-medium text-gray-500">Views</div>
                      <div className="text-2xl font-bold">{selectedJob?.view_count || 0}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-sm font-medium text-gray-500">Applications</div>
                      <div className="text-2xl font-bold">{selectedJob?.application_count || 0}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-sm font-medium text-gray-500">Conversion Rate</div>
                      <div className="text-2xl font-bold">
                        {selectedJob && (selectedJob.view_count || 0) > 0
                          ? (((selectedJob.application_count || 0) / (selectedJob.view_count || 0)) * 100).toFixed(1) + "%"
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

      {/* Add Job Dialog */}
      <Dialog open={isAddJobOpen} onOpenChange={setIsAddJobOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Job</DialogTitle>
            <DialogDescription>
              Create a new job posting for your organization
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="title">Job Title *</Label>
                <Input
                  id="title"
                  value={newJob.title}
                  onChange={(e) => setNewJob(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Senior Frontend Developer"
                />
              </div>
              <div>
                <Label htmlFor="department">Department *</Label>
                <Input
                  id="department"
                  value={newJob.department}
                  onChange={(e) => setNewJob(prev => ({ ...prev, department: e.target.value }))}
                  placeholder="e.g. Engineering"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={newJob.location}
                  onChange={(e) => setNewJob(prev => ({ ...prev, location: e.target.value }))}
                  placeholder="e.g. Remote, New York, NY"
                />
              </div>
              <div>
                <Label htmlFor="type">Job Type</Label>
                <Select value={newJob.type} onValueChange={(value) => setNewJob(prev => ({ ...prev, type: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full-time">Full-time</SelectItem>
                    <SelectItem value="part-time">Part-time</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                    <SelectItem value="internship">Internship</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="salary">Salary Range</Label>
                <Input
                  id="salary"
                  value={newJob.salary}
                  onChange={(e) => setNewJob(prev => ({ ...prev, salary: e.target.value }))}
                  placeholder="e.g. $80,000 - $120,000"
                />
              </div>
              <div>
                <Label htmlFor="status">Status</Label>
                <Select value={newJob.status} onValueChange={(value) => setNewJob(prev => ({ ...prev, status: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="description">Job Description *</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateJobDescription}
                  disabled={isGeneratingAI || !newJob.title.trim() || !newJob.department.trim()}
                  className="bg-gradient-to-r from-purple-50 to-blue-50 hover:from-purple-100 hover:to-blue-100 border-purple-200 text-purple-700 hover:text-purple-800"
                >
                  {isGeneratingAI ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Generate with AI
                    </>
                  )}
                </Button>
              </div>
              <Textarea
                id="description"
                value={newJob.description}
                onChange={(e) => setNewJob(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe the role, responsibilities, and what you're looking for... or click 'Generate with AI' to create automatically"
                rows={6}
                disabled={isGeneratingAI}
              />
              {tokenInfo && (
                <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                  <div className="flex items-center gap-1">
                    <Zap className="h-3 w-3" />
                    <span>{tokenInfo.remainingTokens.toLocaleString()} tokens available</span>
                  </div>
                  <div className="text-gray-400">•</div>
                  <div>AI generation uses ~100-300 tokens</div>
                </div>
              )}
            </div>
            
            <div>
              <Label>Requirements</Label>
              {newJob.requirements.map((req, index) => (
                <div key={index} className="flex gap-2 mt-2">
                  <Input
                    value={req}
                    onChange={(e) => updateRequirement(index, e.target.value)}
                    placeholder="e.g. 5+ years of React experience"
                  />
                  {newJob.requirements.length > 1 && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={() => removeRequirement(index)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              <Button 
                type="button" 
                variant="outline" 
                size="sm" 
                onClick={addRequirement}
                className="mt-2"
              >
                Add Requirement
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddJobOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateJob}>
              Create Job
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
