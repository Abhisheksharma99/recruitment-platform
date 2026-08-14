"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Search, MapPin, DollarSign, Clock, Building, Heart, Sparkles, TrendingUp } from "lucide-react"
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
      <div key={job.id} className="rounded-lg border bg-card p-4 hover:bg-surface-subtle transition-colors duration-150">
        <div className="flex justify-between items-start gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-start flex-wrap gap-2 mb-1">
              <h3 className="text-[13.5px] font-semibold text-foreground">{job.title}</h3>
              {job.matchScore && job.matchScore > 0 && (
                <StatusBadge
                  tone="success"
                  label={`${job.matchScore} skill match${job.matchScore !== 1 ? 'es' : ''}`}
                />
              )}
            </div>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-meta text-muted-foreground">
              <span className="flex items-center">
                <Building className="h-3 w-3 mr-1" />
                {job.companyName}
              </span>
              <span className="flex items-center">
                <MapPin className="h-3 w-3 mr-1" />
                {job.location}
              </span>
              <span className="flex items-center">
                <Clock className="h-3 w-3 mr-1" />
                {job.type}
              </span>
              <span className="flex items-center font-medium text-foreground">
                <DollarSign className="h-3 w-3 mr-1" />
                {formatSalary(job.salary)}
              </span>
              {job.department && (
                <Badge variant="outline" className="rounded-[5px] text-[11px] font-normal">{job.department}</Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSaveJob(job.id)}
              className={`h-8 w-8 p-0 ${savedJobs.includes(job.id) ? "text-destructive" : ""}`}
            >
              <Heart className={`h-4 w-4 ${savedJobs.includes(job.id) ? "fill-current" : ""}`} />
            </Button>
            {isApplied ? (
              <Button asChild variant="outline" size="sm" className="h-8 text-[12.5px]">
                <Link href="/candidate/applications">View status</Link>
              </Button>
            ) : (
              <Button onClick={() => handleApply(job.id)} size="sm" className="h-8 text-[12.5px]">
                Apply Now
              </Button>
            )}
          </div>
        </div>

        <p className="text-[12.5px] text-muted-foreground mb-3 line-clamp-3">{job.description}</p>

        {skills.length > 0 && (
          <div className="mb-3">
            <h4 className="text-meta font-medium text-foreground mb-1.5">Required Skills:</h4>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((skill, index) => {
                const isMatching = job.matchingSkills?.some(ms =>
                  ms.toLowerCase() === skill.toLowerCase() ||
                  skill.toLowerCase().includes(ms.toLowerCase()) ||
                  ms.toLowerCase().includes(skill.toLowerCase())
                )
                return (
                  <span
                    key={index}
                    className={`inline-flex items-center rounded-[5px] border px-1.5 py-0.5 text-[11px] ${
                      isMatching
                        ? "bg-success-soft text-success border-success/20"
                        : "bg-surface-subtle text-muted-foreground border-border"
                    }`}
                  >
                    {skill}
                  </span>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex justify-between items-center text-meta text-faint mt-3 pt-3 border-t">
          <span>Posted {new Date(job.createdAt).toLocaleDateString()}</span>
          {isApplied && (
            <StatusBadge label={job.applicationStatus || 'Applied'} className="capitalize" />
          )}
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="page-title text-foreground">Browse Jobs</h1>
          <p className="text-[12.5px] text-muted-foreground">Find your next opportunity</p>
        </div>
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-12 rounded-lg" />
        <div className="space-y-3">
          <Skeleton className="h-36 rounded-lg" />
          <Skeleton className="h-36 rounded-lg" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title text-foreground">Browse Jobs</h1>
        <p className="text-[12.5px] text-muted-foreground">Find your next opportunity</p>
      </div>

      {/* KPI strip: one bordered container, internal border-separated cells */}
      <div className="grid grid-cols-1 md:grid-cols-3 rounded-lg border bg-card divide-y divide-border-subtle md:divide-y-0 md:divide-x">
        <div className="px-4 py-3">
          <p className="table-header-micro text-faint">Suggested jobs</p>
          <p className="text-xl font-semibold text-foreground">{suggestedJobs.length}</p>
          <p className="text-meta text-muted-foreground">matched to your skills</p>
        </div>
        <div className="px-4 py-3">
          <p className="table-header-micro text-faint">Saved jobs</p>
          <p className="text-xl font-semibold text-foreground">{savedJobs.length}</p>
          <p className="text-meta text-muted-foreground">for later</p>
        </div>
        <div className="px-4 py-3">
          <p className="table-header-micro text-faint">My applications</p>
          <p className="text-xl font-semibold text-foreground">
            {[...suggestedJobs, ...searchResults].filter(j => j.applicationId).length}
          </p>
          <p className="text-meta text-muted-foreground">from this list</p>
        </div>
      </div>

      {/* Skills pills */}
      {candidateSkills.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-meta font-medium text-muted-foreground">Your Skills:</span>
              {candidateSkills.map((skill, index) => (
                <span key={index} className="inline-flex items-center rounded-[14px] border bg-surface-subtle px-2.5 py-0.5 text-[11.5px] text-muted-foreground">
                  {skill}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search + filter row */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-faint h-4 w-4" />
              <Input
                placeholder="Search for any job (e.g., 'React Developer', 'Marketing Manager', 'Remote')"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-9 h-8 text-[12.5px] rounded-md"
              />
            </div>
            <Button variant="outline" className="h-8 text-[12.5px]" onClick={handleSearch} disabled={searchLoading}>
              {searchLoading ? "Searching..." : "Search All Jobs"}
            </Button>
          </div>
          <p className="text-meta text-faint mt-2">
            Search across all posted jobs from all companies
          </p>
        </CardContent>
      </Card>

      {/* Tabs for Suggested vs Search Results */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "suggested" | "search")}>
        <TabsList>
          <TabsTrigger value="suggested" className="flex items-center gap-2">
            <TrendingUp className="h-3.5 w-3.5" />
            Suggested for You ({suggestedJobs.length})
          </TabsTrigger>
          <TabsTrigger value="search" className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            Search Results ({searchResults.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="suggested" className="space-y-3 mt-4">
          {suggestedJobs.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center">
                <Sparkles className="h-10 w-10 text-faint mx-auto mb-3" />
                <h3 className="text-[13.5px] font-semibold text-foreground mb-1">
                  No Suggested Jobs Yet
                </h3>
                <p className="text-[12.5px] text-muted-foreground mb-4">
                  We couldn't find jobs matching your profile. Try updating your skills in your profile or search for specific jobs.
                </p>
                <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => setActiveTab("search")}>
                  Search All Jobs
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="rounded-lg border border-primary-soft-border bg-primary-soft p-3">
                <p className="text-[12.5px] text-primary">
                  <Sparkles className="inline h-3.5 w-3.5 mr-1" />
                  These jobs match your skills and profile. Jobs are ranked by relevance to your experience.
                </p>
              </div>
              {suggestedJobs.map(renderJobCard)}
            </>
          )}
        </TabsContent>

        <TabsContent value="search" className="space-y-3 mt-4">
          {searchResults.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center">
                <Search className="h-10 w-10 text-faint mx-auto mb-3" />
                <h3 className="text-[13.5px] font-semibold text-foreground mb-1">
                  No Search Results
                </h3>
                <p className="text-[12.5px] text-muted-foreground">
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
