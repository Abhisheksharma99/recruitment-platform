"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Briefcase, Search, MapPin, DollarSign, Clock, Building, Heart, ExternalLink, Sparkles, TrendingUp } from "lucide-react"
import { toast } from "sonner"

interface Job {
  id: string
  title: string
  companyName: string
  location: string
  type: string
  salary: any
  description: string
  requirements: any
  requiredSkills: any
  department: string
  createdAt: string
  applicationId?: string
  applicationStatus?: string
  matchScore?: number
  matchingSkills?: string[]
}

export function CandidateJobsPage() {
  const [suggestedJobs, setSuggestedJobs] = useState<Job[]>([])
  const [searchResults, setSearchResults] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [activeTab, setActiveTab] = useState<"suggested" | "search">("suggested")
  const [savedJobs, setSavedJobs] = useState<string[]>([])
  const [candidateSkills, setCandidateSkills] = useState<string[]>([])

  useEffect(() => {
    fetchSuggestedJobs()
  }, [])

  const fetchSuggestedJobs = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/candidate/jobs?type=suggested')

      if (!response.ok) {
        throw new Error(`Failed to fetch jobs: ${response.statusText}`)
      }

      const data = await response.json()
      setSuggestedJobs(data.jobs || [])
      setCandidateSkills(data.candidateSkills || [])
    } catch (error) {
      console.error("Failed to fetch suggested jobs:", error)
      toast.error("Failed to load suggested jobs")
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      toast.error("Please enter a search term")
      return
    }

    try {
      setSearchLoading(true)
      const response = await fetch(`/api/candidate/jobs?type=all&search=${encodeURIComponent(searchTerm)}`)

      if (!response.ok) {
        throw new Error(`Failed to search jobs: ${response.statusText}`)
      }

      const data = await response.json()
      setSearchResults(data.jobs || [])
      setActiveTab("search")

      if (data.jobs.length === 0) {
        toast.info("No jobs found matching your search")
      } else {
        toast.success(`Found ${data.jobs.length} job${data.jobs.length !== 1 ? 's' : ''}`)
      }
    } catch (error) {
      console.error("Failed to search jobs:", error)
      toast.error("Failed to search jobs")
    } finally {
      setSearchLoading(false)
    }
  }

  const handleApply = async (jobId: string) => {
    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobId,
          status: 'applied',
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to submit application')
      }

      // Update both suggested and search results
      setSuggestedJobs(jobs => jobs.map(job =>
        job.id === jobId ? { ...job, applicationId: 'applied', applicationStatus: 'applied' } : job
      ))
      setSearchResults(jobs => jobs.map(job =>
        job.id === jobId ? { ...job, applicationId: 'applied', applicationStatus: 'applied' } : job
      ))

      toast.success("Application submitted successfully!")
    } catch (error) {
      console.error('Application error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to submit application')
    }
  }

  const handleSaveJob = (jobId: string) => {
    if (savedJobs.includes(jobId)) {
      setSavedJobs(savedJobs.filter((id) => id !== jobId))
      toast.info("Job removed from saved list")
    } else {
      setSavedJobs([...savedJobs, jobId])
      toast.success("Job saved for later!")
    }
  }

  const formatSalary = (salary: any): string => {
    if (!salary) return 'Competitive'

    if (typeof salary === 'object' && salary.min && salary.max) {
      const currency = salary.currency || '$'
      return `${currency}${salary.min.toLocaleString()} - ${currency}${salary.max.toLocaleString()}`
    }

    if (typeof salary === 'string') {
      return salary
    }

    return 'Competitive'
  }

  const parseSkills = (skills: any): string[] => {
    try {
      if (Array.isArray(skills)) return skills
      if (typeof skills === 'string') return JSON.parse(skills)
      return []
    } catch (e) {
      return []
    }
  }

  const renderJobCard = (job: Job) => {
    const skills = parseSkills(job.requiredSkills)
    const isApplied = !!job.applicationId

    return (
      <Card key={job.id} className="hover:shadow-md transition-shadow">
        <CardContent className="p-6">
          <div className="flex justify-between items-start mb-4">
            <div className="flex-1">
              <div className="flex items-start gap-2 mb-2">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{job.title}</h3>
                {job.matchScore && job.matchScore > 0 && (
                  <Badge variant="secondary" className="bg-green-50 text-green-700 border-green-200">
                    <Sparkles className="h-3 w-3 mr-1" />
                    {job.matchScore} skill match{job.matchScore !== 1 ? 'es' : ''}
                  </Badge>
                )}
              </div>
              <div className="flex items-center flex-wrap gap-3 text-sm text-gray-600 mt-2">
                <span className="flex items-center">
                  <Building className="h-4 w-4 mr-1" />
                  {job.companyName}
                </span>
                <span className="flex items-center">
                  <MapPin className="h-4 w-4 mr-1" />
                  {job.location}
                </span>
                <span className="flex items-center">
                  <Clock className="h-4 w-4 mr-1" />
                  {job.type}
                </span>
                <span className="flex items-center">
                  <DollarSign className="h-4 w-4 mr-1" />
                  {formatSalary(job.salary)}
                </span>
                {job.department && (
                  <Badge variant="outline">{job.department}</Badge>
                )}
              </div>
            </div>
            <div className="flex space-x-2 ml-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSaveJob(job.id)}
                className={savedJobs.includes(job.id) ? "text-red-600" : ""}
              >
                <Heart className={`h-4 w-4 ${savedJobs.includes(job.id) ? "fill-current" : ""}`} />
              </Button>
              <Button
                onClick={() => handleApply(job.id)}
                disabled={isApplied}
                size="sm"
              >
                {isApplied ? "Applied" : "Apply Now"}
              </Button>
            </div>
          </div>

          <p className="text-gray-700 dark:text-gray-300 mb-4 line-clamp-3">{job.description}</p>

          {skills.length > 0 && (
            <div className="mb-4">
              <h4 className="font-medium text-sm text-gray-900 dark:text-white mb-2">Required Skills:</h4>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, index) => {
                  const isMatching = job.matchingSkills?.some(ms =>
                    ms.toLowerCase() === skill.toLowerCase() ||
                    skill.toLowerCase().includes(ms.toLowerCase()) ||
                    ms.toLowerCase().includes(skill.toLowerCase())
                  )
                  return (
                    <Badge
                      key={index}
                      variant={isMatching ? "default" : "secondary"}
                      className={isMatching ? "bg-green-100 text-green-800 border-green-300" : ""}
                    >
                      {skill}
                    </Badge>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex justify-between items-center text-sm text-gray-500 mt-4 pt-4 border-t">
            <span>Posted {new Date(job.createdAt).toLocaleDateString()}</span>
            {isApplied && (
              <Badge className="bg-green-100 text-green-800">
                {job.applicationStatus || 'Applied'}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading jobs...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Browse Jobs</h1>
        <p className="text-gray-600 dark:text-gray-400">Find your next opportunity</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Sparkles className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Suggested Jobs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{suggestedJobs.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Heart className="h-8 w-8 text-red-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Saved Jobs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{savedJobs.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <ExternalLink className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">My Applications</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {[...suggestedJobs, ...searchResults].filter(j => j.applicationId).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Skills Badge */}
      {candidateSkills.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-gray-600">Your Skills:</span>
              {candidateSkills.map((skill, index) => (
                <Badge key={index} variant="outline">{skill}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search Bar */}
      <Card>
        <CardContent className="p-6">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search for any job (e.g., 'React Developer', 'Marketing Manager', 'Remote')"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-10"
              />
            </div>
            <Button onClick={handleSearch} disabled={searchLoading}>
              {searchLoading ? "Searching..." : "Search All Jobs"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Search across all posted jobs from all companies
          </p>
        </CardContent>
      </Card>

      {/* Tabs for Suggested vs Search Results */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "suggested" | "search")}>
        <TabsList>
          <TabsTrigger value="suggested" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Suggested for You ({suggestedJobs.length})
          </TabsTrigger>
          <TabsTrigger value="search" className="flex items-center gap-2">
            <Search className="h-4 w-4" />
            Search Results ({searchResults.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="suggested" className="space-y-4 mt-6">
          {suggestedJobs.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Sparkles className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  No Suggested Jobs Yet
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-4">
                  We couldn't find jobs matching your profile. Try updating your skills in your profile or search for specific jobs.
                </p>
                <Button onClick={() => setActiveTab("search")}>
                  Search All Jobs
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  <Sparkles className="inline h-4 w-4 mr-1" />
                  These jobs match your skills and profile. Jobs are ranked by relevance to your experience.
                </p>
              </div>
              {suggestedJobs.map(renderJobCard)}
            </>
          )}
        </TabsContent>

        <TabsContent value="search" className="space-y-4 mt-6">
          {searchResults.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                  No Search Results
                </h3>
                <p className="text-gray-600 dark:text-gray-400">
                  Use the search bar above to find specific jobs across all companies
                </p>
              </CardContent>
            </Card>
          ) : (
            searchResults.map(renderJobCard)
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
