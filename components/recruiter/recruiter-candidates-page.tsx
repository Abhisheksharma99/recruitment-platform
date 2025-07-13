"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Users,
  Search,
  Star,
  MessageSquare,
  Eye,
  Filter,
  Download,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
} from "lucide-react"
import { toast } from "sonner"

interface Candidate {
  id: string
  name: string
  email: string
  phone: string
  location: string
  title: string
  experience: string
  skills: string[]
  education: string
  appliedJobs: string[]
  status: string
  rating: number
  lastActive: string
  resumeUrl?: string
  profilePicture?: string
  summary: string
  availability: string
  salaryExpectation: string
  starred: boolean
}

export function RecruiterCandidatesPage() {
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [skillFilter, setSkillFilter] = useState("all")
  const [locationFilter, setLocationFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("all")

  useEffect(() => {
    fetchCandidates()
  }, [])

  const fetchCandidates = async () => {
    try {
      // In a real app, this would be an API call
      const mockCandidates: Candidate[] = [
        {
          id: "1",
          name: "John Doe",
          email: "john.doe@example.com",
          phone: "+1 (555) 123-4567",
          location: "San Francisco, CA",
          title: "Senior Frontend Developer",
          experience: "7+ years",
          skills: ["React", "TypeScript", "JavaScript", "Node.js", "GraphQL"],
          education: "M.S. Computer Science - Stanford University",
          appliedJobs: ["Senior Frontend Developer", "Lead React Developer"],
          status: "active",
          rating: 4.8,
          lastActive: "2024-01-16T10:30:00Z",
          resumeUrl: "/resumes/john-doe.pdf",
          summary: "Experienced frontend developer with expertise in React and modern web technologies.",
          availability: "2 weeks notice",
          salaryExpectation: "$120,000 - $150,000",
          starred: true,
        },
        {
          id: "2",
          name: "Sarah Wilson",
          email: "sarah.wilson@example.com",
          phone: "+1 (555) 234-5678",
          location: "New York, NY",
          title: "UX Designer",
          experience: "5+ years",
          skills: ["Figma", "Sketch", "Adobe XD", "User Research", "Prototyping"],
          education: "B.A. Design - Parsons School of Design",
          appliedJobs: ["Senior UX Designer", "Product Designer"],
          status: "interviewing",
          rating: 4.6,
          lastActive: "2024-01-15T14:20:00Z",
          summary: "Creative UX designer with a passion for user-centered design and accessibility.",
          availability: "Immediate",
          salaryExpectation: "$90,000 - $120,000",
          starred: false,
        },
        {
          id: "3",
          name: "Michael Chen",
          email: "michael.chen@example.com",
          phone: "+1 (555) 345-6789",
          location: "Seattle, WA",
          title: "Backend Developer",
          experience: "6+ years",
          skills: ["Python", "Django", "PostgreSQL", "AWS", "Docker"],
          education: "B.S. Computer Science - University of Washington",
          appliedJobs: ["Senior Backend Developer", "Full Stack Developer"],
          status: "offered",
          rating: 4.9,
          lastActive: "2024-01-14T16:45:00Z",
          summary: "Backend specialist with expertise in Python and cloud infrastructure.",
          availability: "1 month notice",
          salaryExpectation: "$110,000 - $140,000",
          starred: true,
        },
        {
          id: "4",
          name: "Emily Rodriguez",
          email: "emily.rodriguez@example.com",
          phone: "+1 (555) 456-7890",
          location: "Austin, TX",
          title: "Product Manager",
          experience: "4+ years",
          skills: ["Product Strategy", "Agile", "Analytics", "User Research", "Roadmapping"],
          education: "MBA - University of Texas at Austin",
          appliedJobs: ["Senior Product Manager"],
          status: "new",
          rating: 4.4,
          lastActive: "2024-01-16T09:15:00Z",
          summary: "Strategic product manager with experience in B2B SaaS products.",
          availability: "3 weeks notice",
          salaryExpectation: "$130,000 - $160,000",
          starred: false,
        },
        {
          id: "5",
          name: "David Kim",
          email: "david.kim@example.com",
          phone: "+1 (555) 567-8901",
          location: "Remote",
          title: "DevOps Engineer",
          experience: "8+ years",
          skills: ["Kubernetes", "Terraform", "AWS", "CI/CD", "Monitoring"],
          education: "B.S. Computer Engineering - UC Berkeley",
          appliedJobs: ["Senior DevOps Engineer", "Platform Engineer"],
          status: "rejected",
          rating: 4.7,
          lastActive: "2024-01-10T11:30:00Z",
          summary: "DevOps expert with extensive experience in cloud infrastructure and automation.",
          availability: "Immediate",
          salaryExpectation: "$140,000 - $170,000",
          starred: false,
        },
      ]
      setCandidates(mockCandidates)
    } catch (error) {
      console.error("Failed to fetch candidates:", error)
      toast.error("Failed to load candidates")
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "new":
        return "bg-blue-100 text-blue-800"
      case "active":
        return "bg-green-100 text-green-800"
      case "interviewing":
        return "bg-yellow-100 text-yellow-800"
      case "offered":
        return "bg-purple-100 text-purple-800"
      case "hired":
        return "bg-emerald-100 text-emerald-800"
      case "rejected":
        return "bg-red-100 text-red-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const handleStarCandidate = (candidateId: string) => {
    setCandidates(
      candidates.map((candidate) =>
        candidate.id === candidateId ? { ...candidate, starred: !candidate.starred } : candidate,
      ),
    )
    toast.success("Candidate updated")
  }

  const handleViewProfile = (candidate: Candidate) => {
    setSelectedCandidate(candidate)
    setIsProfileDialogOpen(true)
  }

  const filteredCandidates = candidates.filter((candidate) => {
    const matchesSearch =
      candidate.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      candidate.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      candidate.title.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesSkill =
      skillFilter === "all" || candidate.skills.some((skill) => skill.toLowerCase().includes(skillFilter.toLowerCase()))
    const matchesLocation =
      locationFilter === "all" || candidate.location.toLowerCase().includes(locationFilter.toLowerCase())
    const matchesStatus = statusFilter === "all" || candidate.status === statusFilter
    const matchesTab =
      activeTab === "all" || (activeTab === "starred" && candidate.starred) || candidate.status === activeTab

    return matchesSearch && matchesSkill && matchesLocation && matchesStatus && matchesTab
  })

  const allSkills = [...new Set(candidates.flatMap((candidate) => candidate.skills))]
  const allLocations = [...new Set(candidates.map((candidate) => candidate.location))]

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
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Candidates</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage and review candidate profiles</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Candidates</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{candidates.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Star className="h-8 w-8 text-yellow-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Starred</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {candidates.filter((c) => c.starred).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Interviewing</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {candidates.filter((c) => c.status === "interviewing").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Briefcase className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Offers Made</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {candidates.filter((c) => c.status === "offered").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Candidate Database</CardTitle>
          <CardDescription>Search and filter through your candidate pool</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
            <TabsList>
              <TabsTrigger value="all">All ({candidates.length})</TabsTrigger>
              <TabsTrigger value="starred">Starred ({candidates.filter((c) => c.starred).length})</TabsTrigger>
              <TabsTrigger value="new">New ({candidates.filter((c) => c.status === "new").length})</TabsTrigger>
              <TabsTrigger value="interviewing">
                Interviewing ({candidates.filter((c) => c.status === "interviewing").length})
              </TabsTrigger>
              <TabsTrigger value="offered">
                Offered ({candidates.filter((c) => c.status === "offered").length})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search candidates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={skillFilter} onValueChange={setSkillFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Skills" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Skills</SelectItem>
                {allSkills.map((skill) => (
                  <SelectItem key={skill} value={skill}>
                    {skill}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={locationFilter} onValueChange={setLocationFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {allLocations.map((location) => (
                  <SelectItem key={location} value={location}>
                    {location}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="interviewing">Interviewing</SelectItem>
                <SelectItem value="offered">Offered</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline">
              <Filter className="h-4 w-4 mr-2" />
              More Filters
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCandidates.map((candidate) => (
              <Card key={candidate.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={candidate.profilePicture || "/placeholder.svg"} />
                        <AvatarFallback>
                          {candidate.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-medium text-lg">{candidate.name}</h3>
                        <p className="text-sm text-gray-600">{candidate.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="ghost" size="icon" onClick={() => handleStarCandidate(candidate.id)}>
                        <Star
                          className={`h-4 w-4 ${candidate.starred ? "text-yellow-500 fill-current" : "text-gray-400"}`}
                        />
                      </Button>
                      <Badge className={getStatusBadgeColor(candidate.status)}>{candidate.status}</Badge>
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-600">
                      <MapPin className="h-3 w-3 mr-2" />
                      <span>{candidate.location}</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Briefcase className="h-3 w-3 mr-2" />
                      <span>{candidate.experience} experience</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Calendar className="h-3 w-3 mr-2" />
                      <span>Last active {new Date(candidate.lastActive).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-sm text-gray-600 line-clamp-2">{candidate.summary}</p>
                  </div>

                  <div className="mb-4">
                    <div className="flex flex-wrap gap-1">
                      {candidate.skills.slice(0, 3).map((skill) => (
                        <Badge key={skill} variant="secondary" className="text-xs">
                          {skill}
                        </Badge>
                      ))}
                      {candidate.skills.length > 3 && (
                        <Badge variant="secondary" className="text-xs">
                          +{candidate.skills.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center text-sm text-gray-600">
                      <Star className="h-3 w-3 mr-1 text-yellow-500 fill-current" />
                      <span>{candidate.rating}</span>
                    </div>
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="icon" onClick={() => handleViewProfile(candidate)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon">
                        <MessageSquare className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon">
                        <Mail className="h-4 w-4" />
                      </Button>
                      {candidate.resumeUrl && (
                        <Button variant="ghost" size="icon">
                          <Download className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredCandidates.length === 0 && (
            <div className="text-center py-10">
              <Users className="h-12 w-12 mx-auto text-gray-400" />
              <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No candidates found</h3>
              <p className="mt-1 text-gray-600">Try adjusting your search criteria or filters.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Candidate Profile Dialog */}
      <Dialog open={isProfileDialogOpen} onOpenChange={setIsProfileDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Candidate Profile</DialogTitle>
            <DialogDescription>Detailed information about the candidate</DialogDescription>
          </DialogHeader>
          {selectedCandidate && (
            <div className="space-y-6">
              <div className="flex items-start space-x-6">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={selectedCandidate.profilePicture || "/placeholder.svg"} />
                  <AvatarFallback>
                    {selectedCandidate.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold">{selectedCandidate.name}</h2>
                      <p className="text-lg text-gray-600">{selectedCandidate.title}</p>
                    </div>
                    <Badge className={getStatusBadgeColor(selectedCandidate.status)}>{selectedCandidate.status}</Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="flex items-center text-sm">
                      <Mail className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.email}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Phone className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.phone}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <MapPin className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.location}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Briefcase className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.experience} experience</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Summary</h3>
                <p className="text-gray-600">{selectedCandidate.summary}</p>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedCandidate.skills.map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Education</h3>
                <p className="text-gray-600">{selectedCandidate.education}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-medium mb-2">Availability</h3>
                  <p className="text-gray-600">{selectedCandidate.availability}</p>
                </div>
                <div>
                  <h3 className="text-lg font-medium mb-2">Salary Expectation</h3>
                  <p className="text-gray-600">{selectedCandidate.salaryExpectation}</p>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Applied Jobs</h3>
                <div className="space-y-2">
                  {selectedCandidate.appliedJobs.map((job, index) => (
                    <div key={index} className="p-2 bg-gray-50 dark:bg-gray-800 rounded">
                      {job}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <Button variant="outline">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Send Message
                </Button>
                <Button variant="outline">
                  <Mail className="h-4 w-4 mr-2" />
                  Send Email
                </Button>
                {selectedCandidate.resumeUrl && (
                  <Button variant="outline">
                    <Download className="h-4 w-4 mr-2" />
                    Download Resume
                  </Button>
                )}
                <Button>Schedule Interview</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
