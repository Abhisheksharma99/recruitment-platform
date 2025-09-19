"use client"

import { useState, useEffect, useRef } from "react"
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
import { Briefcase, Search, Users, Calendar, Edit, Trash2, Eye, BarChart3, Clock, Plus, Sparkles, Loader2, AlertTriangle, Zap, TrendingDown, CheckCircle, Building2 } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { toast } from "sonner"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"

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
  requiredSkills: string[]
  tenantId: string
  companyId: string
  companyName?: string
  postedDate?: string
  applications?: number
  views?: number
}

interface Company {
  id: string
  name: string
  location: string
  industry: string
  tenantId?: string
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
  const [isEditJobOpen, setIsEditJobOpen] = useState(false)
  const [companies, setCompanies] = useState<Company[]>([])
  const [companySearchOpen, setCompanySearchOpen] = useState(false)
  const [companySearchValue, setCompanySearchValue] = useState("")
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false)
  const [jobInsights, setJobInsights] = useState<any>(null)
  const [showInsights, setShowInsights] = useState(false)
  const companyDropdownRef = useRef<HTMLDivElement>(null)
  const [newJob, setNewJob] = useState({
    title: "",
    department: "",
    location: "",
    type: "full-time",
    status: "draft",
    salary: "",
    description: "",
    requirements: [""],
    requiredSkills: [""],
    companyId: ""
  })
  const [editJob, setEditJob] = useState<Job | null>(null)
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
    fetchCompanies()
  }, [])

  // Close company dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (companyDropdownRef.current && !companyDropdownRef.current.contains(event.target as Node)) {
        setCompanySearchOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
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

  const fetchCompanies = async () => {
    try {
      const response = await fetch("/api/companies")
      const data = await response.json()
      
      if (response.ok) {
        setCompanies(data.companies || [])
      } else {
        console.error("Failed to fetch companies:", data.error)
      }
    } catch (error) {
      console.error("Failed to fetch companies:", error)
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
      case "paused":
        return "bg-orange-100 text-orange-800"
      case "closed":
        return "bg-red-100 text-red-800"
      case "archived":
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
    if (!newJob.title.trim()) {
      toast.error("Please provide job title first")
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
          department: newJob.department || "General",
          location: newJob.location,
          type: newJob.type,
          salary: newJob.salary,
          companyInfo: "Dynamic growing company",
          additionalRequirements: ""
        })
      })

      if (!response.ok) {
        throw new Error('Failed to generate job description')
      }

      // Handle streaming response
      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No response body')
      }

      let finalResult = null

      while (true) {
        const { done, value } = await reader.read()

        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))

              if (data.type === 'error') {
                throw new Error(data.message)
              } else if (data.type === 'result') {
                finalResult = data.data
              }
            } catch (parseError) {
              // Skip invalid JSON lines
              continue
            }
          }
        }
      }

      if (finalResult && finalResult.success) {
        setNewJob(prev => ({
          ...prev,
          description: finalResult.data.jobDescription,
          requirements: finalResult.data.requirements || []
        }))

        // Update token info
        if (finalResult.tokenInfo) {
          setTokenInfo(finalResult.tokenInfo)
          setShowTokenWarning(finalResult.tokenInfo.remainingTokens < 5000)
        }

        toast.success(`Job description generated! Used ${finalResult.tokensUsed?.toLocaleString() || '~200'} tokens in ${((finalResult.processingTime || 3000) / 1000).toFixed(1)}s`)
      } else {
        throw new Error('No valid result received')
      }
    } catch (error) {
      console.error('Failed to generate job description:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to generate job description')
    } finally {
      setIsGeneratingAI(false)
    }
  }

  const handleGenerateInsights = async () => {
    if (!newJob.title.trim()) {
      toast.error("Please provide job title first")
      return
    }

    // For insights, we can work with either existing description or generate basic insights from title alone
    const description = newJob.description.trim() || `${newJob.title} position at our company`
    
    setIsGeneratingInsights(true)
    
    try {
      const response = await fetch('/api/ai/job-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobDescription: description,
          jobTitle: newJob.title,
          department: newJob.department || "General",
          requirements: newJob.requirements.filter(req => req.trim() !== "")
        })
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setJobInsights(data.insights)
        setShowInsights(true)
        toast.success("AI insights generated successfully!")
      } else {
        toast.error(data.error || "Failed to generate insights")
      }
    } catch (error) {
      console.error('Failed to generate insights:', error)
      toast.error('Failed to generate insights')
    } finally {
      setIsGeneratingInsights(false)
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
        resetNewJobForm()
        toast.success(data.message || "Job created successfully")
        fetchJobs() // Refresh to get updated data with company names
      } else {
        toast.error(data.error || "Failed to create job")
      }
    } catch (error) {
      console.error("Failed to create job:", error)
      toast.error("Failed to create job")
    }
  }

  const resetNewJobForm = () => {
    setNewJob({
      title: "",
      department: "",
      location: "",
      type: "full-time",
      status: "draft",
      salary: "",
      description: "",
      requirements: [""],
      requiredSkills: [""],
      companyId: ""
    })
  }

  const handleEditJob = (job: Job) => {
    // Ensure all string fields are properly handled (convert null to empty string)
    const sanitizedJob = {
      ...job,
      title: job.title || "",
      department: job.department || "",
      location: job.location || "",
      type: job.type || "full-time",
      salary: job.salary || "",
      description: job.description || "",
      status: job.status || "draft",
      requirements: Array.isArray(job.requirements) ? job.requirements : [],
      requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills : []
    }
    setEditJob(sanitizedJob)
    setIsEditJobOpen(true)
  }

  const handleUpdateJob = async () => {
    if (!editJob) return

    try {
      // Validate required fields
      if (!editJob.title.trim() || !editJob.description.trim() || !editJob.department.trim()) {
        toast.error("Please fill in all required fields")
        return
      }
      
      const jobData = {
        ...editJob,
        requirements: editJob.requirements.filter(req => req.trim() !== ""),
        requiredSkills: editJob.requiredSkills.filter(skill => skill.trim() !== "")
      }
      
      const response = await fetch(`/api/jobs/${editJob.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jobData)
      })
      
      const data = await response.json()
      
      if (response.ok) {
        // Update job in the list
        setJobs(jobs.map(job => job.id === editJob.id ? { ...data.job, companyName: editJob.companyName } : job))
        setIsEditJobOpen(false)
        setEditJob(null)
        toast.success(data.message || "Job updated successfully")
        fetchJobs() // Refresh to get updated data
      } else {
        toast.error(data.error || "Failed to update job")
      }
    } catch (error) {
      console.error("Failed to update job:", error)
      toast.error("Failed to update job")
    }
  }

  const handlePublishJob = async (job: Job) => {
    try {
      const response = await fetch(`/api/jobs/${job.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...job, status: "active" })
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setJobs(jobs.map(j => j.id === job.id ? { ...j, status: "active" } : j))
        toast.success("Job published successfully!")
      } else {
        toast.error(data.error || "Failed to publish job")
      }
    } catch (error) {
      console.error("Failed to publish job:", error)
      toast.error("Failed to publish job")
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
                <SelectItem value="paused">Paused</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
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
                        <Button variant="ghost" size="icon" onClick={() => handleViewJob(job)} title="View Details">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleEditJob(job)} title="Edit Job">
                          <Edit className="h-4 w-4" />
                        </Button>
                        {job.status === "draft" && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => handlePublishJob(job)}
                            title="Publish Job"
                            className="text-green-600 hover:text-green-700"
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                        )}
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDeleteConfirmation(job)}
                          title="Delete Job"
                          className="text-red-600 hover:text-red-700"
                        >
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
                  Posted {new Date(selectedJob?.createdAt || "").toLocaleDateString()}
                </div>
                <div className="flex items-center">
                  <Users className="h-4 w-4 mr-1" />
                  {selectedJob?.application_count || 0} applications
                </div>
                <div className="flex items-center">
                  <Eye className="h-4 w-4 mr-1" />
                  {selectedJob?.view_count || 0} views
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

            {/* Company Selection */}
            <div>
              <Label>Company</Label>
              <div className="space-y-2" ref={companyDropdownRef}>
                <Input
                  placeholder="Search and select company..."
                  value={companySearchValue}
                  onChange={(e) => {
                    setCompanySearchValue(e.target.value)
                    setCompanySearchOpen(true)
                  }}
                  onFocus={() => setCompanySearchOpen(true)}
                  className="w-full"
                />
                {companySearchOpen && (
                  <div className="relative">
                    <div className="absolute top-0 left-0 right-0 z-50 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-y-auto">
                      {companies
                        .filter((company) =>
                          companySearchValue === "" ||
                          company.name.toLowerCase().includes(companySearchValue.toLowerCase()) ||
                          company.industry.toLowerCase().includes(companySearchValue.toLowerCase())
                        )
                        .map((company) => (
                          <div
                            key={company.id}
                            className="flex items-center gap-2 px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer border-b border-gray-100 dark:border-gray-700 last:border-b-0"
                            onClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setNewJob(prev => ({ ...prev, companyId: company.id }))
                              setCompanySearchValue(company.name)
                              setCompanySearchOpen(false)
                            }}
                          >
                            <Building2 className="h-4 w-4 text-gray-400" />
                            <div className="flex flex-col flex-1">
                              <div className="font-medium text-sm">{company.name}</div>
                              <div className="text-xs text-gray-500">
                                {company.industry} • {company.location}
                              </div>
                            </div>
                            {newJob.companyId === company.id && (
                              <Check className="h-4 w-4 text-green-600" />
                            )}
                          </div>
                        ))}
                      {companies.filter((company) =>
                        companySearchValue === "" ||
                        company.name.toLowerCase().includes(companySearchValue.toLowerCase()) ||
                        company.industry.toLowerCase().includes(companySearchValue.toLowerCase())
                      ).length === 0 && (
                        <div className="p-4 text-center text-sm text-gray-500">
                          No companies found.
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {newJob.companyId && !companySearchOpen && (
                  <div className="text-sm text-green-600 dark:text-green-400">
                    ✓ Selected: {companies.find(c => c.id === newJob.companyId)?.name}
                  </div>
                )}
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
                    <SelectItem value="paused">Paused</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="description">Job Description *</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault()
                      handleGenerateJobDescription()
                    }}
                    disabled={isGeneratingAI || !newJob.title.trim()}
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault()
                      handleGenerateInsights()
                    }}
                    disabled={isGeneratingInsights || !newJob.title.trim()}
                    className="bg-gradient-to-r from-blue-50 to-teal-50 hover:from-blue-100 hover:to-teal-100 border-blue-200 text-blue-700 hover:text-blue-800"
                  >
                    {isGeneratingInsights ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <BarChart3 className="h-4 w-4 mr-2" />
                        AI Insights
                      </>
                    )}
                  </Button>
                </div>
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

            {/* AI Insights Display */}
            {showInsights && jobInsights && (
              <div className="bg-gradient-to-r from-blue-50 to-teal-50 dark:from-blue-900/20 dark:to-teal-900/20 rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-200">AI Job Insights</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowInsights(false)}
                    className="text-blue-600 hover:text-blue-700"
                  >
                    ✕
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Difficulty Assessment */}
                  <div className="bg-white/70 dark:bg-gray-800/70 rounded-md p-3">
                    <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">Difficulty Level</h4>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={
                        jobInsights.difficultyLevel.level === 'Lead' ? 'border-red-500 text-red-700' :
                        jobInsights.difficultyLevel.level === 'Senior' ? 'border-orange-500 text-orange-700' :
                        jobInsights.difficultyLevel.level === 'Mid' ? 'border-yellow-500 text-yellow-700' :
                        'border-green-500 text-green-700'
                      }>
                        {jobInsights.difficultyLevel.level}
                      </Badge>
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Score: {jobInsights.difficultyLevel.score}/10
                      </span>
                    </div>
                  </div>

                  {/* Market Demand */}
                  <div className="bg-white/70 dark:bg-gray-800/70 rounded-md p-3">
                    <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">Market Demand</h4>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={
                        jobInsights.marketDemand.demand === 'High' ? 'border-green-500 text-green-700' :
                        jobInsights.marketDemand.demand === 'Medium' ? 'border-yellow-500 text-yellow-700' :
                        'border-red-500 text-red-700'
                      }>
                        {jobInsights.marketDemand.demand}
                      </Badge>
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        {jobInsights.marketDemand.trend}
                      </span>
                    </div>
                  </div>

                  {/* Salary Recommendation */}
                  <div className="bg-white/70 dark:bg-gray-800/70 rounded-md p-3">
                    <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">Salary Range</h4>
                    <div className="text-sm">
                      <div className="font-medium text-green-700 dark:text-green-300">
                        {jobInsights.salaryRecommendation.range}
                      </div>
                      <div className="text-gray-600 dark:text-gray-400">
                        Confidence: {Math.round(jobInsights.salaryRecommendation.confidence * 100)}%
                      </div>
                    </div>
                  </div>

                  {/* Skills Extracted */}
                  <div className="bg-white/70 dark:bg-gray-800/70 rounded-md p-3">
                    <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">Skills Detected</h4>
                    <div className="flex flex-wrap gap-1">
                      {jobInsights.skillsExtracted.slice(0, 6).map((skill: string, index: number) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {skill}
                        </Badge>
                      ))}
                      {jobInsights.skillsExtracted.length > 6 && (
                        <Badge variant="secondary" className="text-xs">
                          +{jobInsights.skillsExtracted.length - 6} more
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Generated Tags */}
                {jobInsights.tagsGenerated && jobInsights.tagsGenerated.length > 0 && (
                  <div className="bg-white/70 dark:bg-gray-800/70 rounded-md p-3">
                    <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">Suggested Tags</h4>
                    <div className="flex flex-wrap gap-1">
                      {jobInsights.tagsGenerated.map((tag: string, index: number) => (
                        <Badge key={index} variant="outline" className="text-xs border-blue-300 text-blue-700">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Optimization Suggestions */}
                {jobInsights.optimizationSuggestions && jobInsights.optimizationSuggestions.length > 0 && (
                  <div className="bg-white/70 dark:bg-gray-800/70 rounded-md p-3">
                    <h4 className="font-medium text-gray-800 dark:text-gray-200 mb-2">Optimization Tips</h4>
                    <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                      {jobInsights.optimizationSuggestions.map((suggestion: string, index: number) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="text-blue-500 mt-0.5">•</span>
                          {suggestion}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsAddJobOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={handleCreateJob}>
              Create Job
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Job Dialog */}
      <Dialog open={isEditJobOpen} onOpenChange={setIsEditJobOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Job</DialogTitle>
            <DialogDescription>
              Update job posting details
            </DialogDescription>
          </DialogHeader>
          {editJob && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-title">Job Title *</Label>
                  <Input
                    id="edit-title"
                    value={editJob.title}
                    onChange={(e) => setEditJob(prev => prev ? ({ ...prev, title: e.target.value }) : null)}
                    placeholder="e.g. Senior Frontend Developer"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-department">Department *</Label>
                  <Input
                    id="edit-department"
                    value={editJob.department}
                    onChange={(e) => setEditJob(prev => prev ? ({ ...prev, department: e.target.value }) : null)}
                    placeholder="e.g. Engineering"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-location">Location</Label>
                  <Input
                    id="edit-location"
                    value={editJob.location || ""}
                    onChange={(e) => setEditJob(prev => prev ? ({ ...prev, location: e.target.value }) : null)}
                    placeholder="e.g. Remote, New York, NY"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-type">Job Type</Label>
                  <Select value={editJob.type} onValueChange={(value) => setEditJob(prev => prev ? ({ ...prev, type: value }) : null)}>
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
                  <Label htmlFor="edit-salary">Salary Range</Label>
                  <Input
                    id="edit-salary"
                    value={editJob.salary || ""}
                    onChange={(e) => setEditJob(prev => prev ? ({ ...prev, salary: e.target.value }) : null)}
                    placeholder="e.g. $80,000 - $120,000"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-status">Status</Label>
                  <Select value={editJob.status} onValueChange={(value) => setEditJob(prev => prev ? ({ ...prev, status: value }) : null)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="paused">Paused</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div>
                <Label htmlFor="edit-description">Job Description *</Label>
                <Textarea
                  id="edit-description"
                  value={editJob.description || ""}
                  onChange={(e) => setEditJob(prev => prev ? ({ ...prev, description: e.target.value }) : null)}
                  placeholder="Describe the role, responsibilities, and what you're looking for..."
                  rows={6}
                />
              </div>
              
              <div>
                <Label>Requirements</Label>
                {editJob.requirements && editJob.requirements.map((req, index) => (
                  <div key={index} className="flex gap-2 mt-2">
                    <Input
                      value={req}
                      onChange={(e) => {
                        const newReqs = [...(editJob.requirements || [])]
                        newReqs[index] = e.target.value
                        setEditJob(prev => prev ? ({ ...prev, requirements: newReqs }) : null)
                      }}
                      placeholder="e.g. 5+ years of React experience"
                    />
                    {editJob.requirements.length > 1 && (
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          const newReqs = editJob.requirements.filter((_, i) => i !== index)
                          setEditJob(prev => prev ? ({ ...prev, requirements: newReqs }) : null)
                        }}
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
                  onClick={() => {
                    const newReqs = [...(editJob.requirements || []), ""]
                    setEditJob(prev => prev ? ({ ...prev, requirements: newReqs }) : null)
                  }}
                  className="mt-2"
                >
                  Add Requirement
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => {
              setIsEditJobOpen(false)
              setEditJob(null)
            }}>
              Cancel
            </Button>
            <Button type="button" onClick={handleUpdateJob}>
              Update Job
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
