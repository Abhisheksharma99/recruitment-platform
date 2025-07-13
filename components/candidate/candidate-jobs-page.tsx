"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Briefcase, Search, MapPin, DollarSign, Clock, Building, Heart, ExternalLink } from "lucide-react"
import { toast } from "sonner"

interface Job {
  id: string
  title: string
  company: string
  location: string
  type: string
  salary: string
  description: string
  requirements: string[]
  benefits: string[]
  postedDate: string
  applied?: boolean
}

export function CandidateJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [locationFilter, setLocationFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [savedJobs, setSavedJobs] = useState<string[]>([])

  useEffect(() => {
    fetchJobs()
  }, [])

  const fetchJobs = async () => {
    try {
      const mockJobs: Job[] = [
        {
          id: "1",
          title: "Senior Frontend Developer",
          company: "TechCorp Inc.",
          location: "New York, NY",
          type: "Full-time",
          salary: "$120,000 - $150,000",
          description:
            "We are looking for a senior frontend developer to join our growing team. You'll work on cutting-edge web applications using React, TypeScript, and modern development tools.",
          requirements: [
            "5+ years React experience",
            "TypeScript proficiency",
            "Modern CSS frameworks",
            "Git workflow",
          ],
          benefits: ["Health insurance", "401k matching", "Flexible hours", "Remote work options"],
          postedDate: "2024-01-10T10:00:00Z",
        },
        {
          id: "2",
          title: "Backend Developer",
          company: "StartupXYZ",
          location: "Remote",
          type: "Full-time",
          salary: "$100,000 - $130,000",
          description:
            "Join our backend team to build scalable systems that power our platform. Work with Node.js, Python, and cloud technologies.",
          requirements: ["3+ years backend experience", "Node.js or Python", "Database design", "API development"],
          benefits: ["Equity package", "Health insurance", "Learning budget", "Flexible PTO"],
          postedDate: "2024-01-12T14:30:00Z",
        },
        {
          id: "3",
          title: "UX Designer",
          company: "Design Studio",
          location: "San Francisco, CA",
          type: "Full-time",
          salary: "$90,000 - $120,000",
          description:
            "Create amazing user experiences for our digital products. Work closely with product managers and developers to bring designs to life.",
          requirements: ["3+ years UX design", "Figma proficiency", "User research skills", "Portfolio required"],
          benefits: ["Creative environment", "Design tools budget", "Conference attendance", "Health insurance"],
          postedDate: "2024-01-08T09:15:00Z",
        },
        {
          id: "4",
          title: "Data Scientist",
          company: "Analytics Pro",
          location: "Boston, MA",
          type: "Contract",
          salary: "$80 - $120/hour",
          description:
            "Analyze large datasets to drive business decisions. Work with machine learning models and statistical analysis.",
          requirements: ["Python/R proficiency", "Machine learning", "Statistics background", "SQL skills"],
          benefits: ["Flexible schedule", "High hourly rate", "Interesting projects", "Remote friendly"],
          postedDate: "2024-01-05T16:45:00Z",
        },
        {
          id: "5",
          title: "Product Manager",
          company: "InnovateCorp",
          location: "Austin, TX",
          type: "Full-time",
          salary: "$110,000 - $140,000",
          description:
            "Lead product development from conception to launch. Work with cross-functional teams to deliver exceptional products.",
          requirements: [
            "5+ years product management",
            "Agile methodology",
            "Data-driven decisions",
            "Leadership skills",
          ],
          benefits: ["Stock options", "Health insurance", "Professional development", "Team retreats"],
          postedDate: "2024-01-15T11:20:00Z",
        },
      ]
      setJobs(mockJobs)
    } catch (error) {
      console.error("Failed to fetch jobs:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleApply = (jobId: string) => {
    setJobs(jobs.map((job) => (job.id === jobId ? { ...job, applied: true } : job)))
    toast.success("Application submitted successfully!")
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

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.company.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesLocation =
      locationFilter === "all" || job.location.toLowerCase().includes(locationFilter.toLowerCase())
    const matchesType = typeFilter === "all" || job.type === typeFilter
    return matchesSearch && matchesLocation && matchesType
  })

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
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Browse Jobs</h1>
        <p className="text-gray-600 dark:text-gray-400">Find your next opportunity</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Briefcase className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Available Jobs</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{jobs.length}</p>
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
              <ExternalLink className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Applications</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {jobs.filter((j) => j.applied).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Job Search</CardTitle>
          <CardDescription>Find jobs that match your skills and interests</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search jobs or companies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={locationFilter} onValueChange={setLocationFilter}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="new york">New York</SelectItem>
                <SelectItem value="san francisco">San Francisco</SelectItem>
                <SelectItem value="boston">Boston</SelectItem>
                <SelectItem value="austin">Austin</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Job Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="Full-time">Full-time</SelectItem>
                <SelectItem value="Part-time">Part-time</SelectItem>
                <SelectItem value="Contract">Contract</SelectItem>
                <SelectItem value="Internship">Internship</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-6">
            {filteredJobs.map((job) => (
              <Card key={job.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">{job.title}</h3>
                      <div className="flex items-center space-x-4 text-sm text-gray-600 mt-2">
                        <span className="flex items-center">
                          <Building className="h-4 w-4 mr-1" />
                          {job.company}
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
                          {job.salary}
                        </span>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSaveJob(job.id)}
                        className={savedJobs.includes(job.id) ? "text-red-600" : ""}
                      >
                        <Heart className={`h-4 w-4 ${savedJobs.includes(job.id) ? "fill-current" : ""}`} />
                      </Button>
                      <Button onClick={() => handleApply(job.id)} disabled={job.applied} size="sm">
                        {job.applied ? "Applied" : "Apply Now"}
                      </Button>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 mb-4">{job.description}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <h4 className="font-medium text-sm text-gray-900 dark:text-white mb-2">Requirements:</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        {job.requirements.map((req, index) => (
                          <li key={index} className="flex items-center">
                            <span className="w-1 h-1 bg-gray-400 rounded-full mr-2"></span>
                            {req}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-gray-900 dark:text-white mb-2">Benefits:</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        {job.benefits.map((benefit, index) => (
                          <li key={index} className="flex items-center">
                            <span className="w-1 h-1 bg-green-400 rounded-full mr-2"></span>
                            {benefit}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-sm text-gray-500">
                    <span>Posted {new Date(job.postedDate).toLocaleDateString()}</span>
                    {job.applied && <Badge className="bg-green-100 text-green-800">Applied</Badge>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
