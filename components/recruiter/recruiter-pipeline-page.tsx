"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Users, Calendar, MessageSquare, Eye, ChevronRight, Plus, Filter } from "lucide-react"
import { toast } from "sonner"

interface Candidate {
  id: string
  name: string
  email: string
  title: string
  avatar?: string
  appliedDate: string
  jobTitle: string
  stage: string
  rating: number
  notes: string
  nextAction: string
  nextActionDate?: string
}

interface PipelineStage {
  id: string
  name: string
  candidates: Candidate[]
  color: string
}

export function RecruiterPipelinePage() {
  const [pipeline, setPipeline] = useState<PipelineStage[]>([])
  const [selectedJob, setSelectedJob] = useState("all")
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchPipelineData()
  }, [selectedJob])

  const fetchPipelineData = async () => {
    try {
      // In a real app, this would be an API call
      const mockPipeline: PipelineStage[] = [
        {
          id: "applied",
          name: "Applied",
          color: "bg-blue-100 border-blue-200",
          candidates: [
            {
              id: "1",
              name: "John Doe",
              email: "john.doe@example.com",
              title: "Senior Frontend Developer",
              appliedDate: "2024-01-15T10:00:00Z",
              jobTitle: "Senior Frontend Developer",
              stage: "applied",
              rating: 0,
              notes: "Strong React background, good portfolio",
              nextAction: "Schedule phone screening",
            },
            {
              id: "2",
              name: "Sarah Wilson",
              email: "sarah.wilson@example.com",
              title: "UX Designer",
              appliedDate: "2024-01-14T14:30:00Z",
              jobTitle: "Senior UX Designer",
              stage: "applied",
              rating: 0,
              notes: "Impressive design portfolio, 5+ years experience",
              nextAction: "Review portfolio in detail",
            },
          ],
        },
        {
          id: "screening",
          name: "Phone Screening",
          color: "bg-yellow-100 border-yellow-200",
          candidates: [
            {
              id: "3",
              name: "Michael Chen",
              email: "michael.chen@example.com",
              title: "Backend Developer",
              appliedDate: "2024-01-12T09:15:00Z",
              jobTitle: "Senior Backend Developer",
              stage: "screening",
              rating: 4.2,
              notes: "Good technical knowledge, clear communication",
              nextAction: "Schedule technical interview",
              nextActionDate: "2024-01-18T15:00:00Z",
            },
            {
              id: "4",
              name: "Emily Rodriguez",
              email: "emily.rodriguez@example.com",
              title: "Product Manager",
              appliedDate: "2024-01-10T11:45:00Z",
              jobTitle: "Senior Product Manager",
              stage: "screening",
              rating: 4.5,
              notes: "Strong product sense, great leadership experience",
              nextAction: "Schedule case study presentation",
              nextActionDate: "2024-01-19T10:00:00Z",
            },
          ],
        },
        {
          id: "technical",
          name: "Technical Interview",
          color: "bg-purple-100 border-purple-200",
          candidates: [
            {
              id: "5",
              name: "David Kim",
              email: "david.kim@example.com",
              title: "DevOps Engineer",
              appliedDate: "2024-01-08T16:20:00Z",
              jobTitle: "Senior DevOps Engineer",
              stage: "technical",
              rating: 4.8,
              notes: "Excellent technical skills, great problem-solving approach",
              nextAction: "Schedule final interview with team lead",
              nextActionDate: "2024-01-20T14:00:00Z",
            },
          ],
        },
        {
          id: "final",
          name: "Final Interview",
          color: "bg-orange-100 border-orange-200",
          candidates: [
            {
              id: "6",
              name: "Lisa Zhang",
              email: "lisa.zhang@example.com",
              title: "Data Scientist",
              appliedDate: "2024-01-05T13:10:00Z",
              jobTitle: "Senior Data Scientist",
              stage: "final",
              rating: 4.9,
              notes: "Outstanding candidate, perfect culture fit",
              nextAction: "Prepare offer letter",
              nextActionDate: "2024-01-17T16:00:00Z",
            },
          ],
        },
        {
          id: "offer",
          name: "Offer Extended",
          color: "bg-green-100 border-green-200",
          candidates: [
            {
              id: "7",
              name: "Alex Johnson",
              email: "alex.johnson@example.com",
              title: "Full Stack Developer",
              appliedDate: "2024-01-02T08:30:00Z",
              jobTitle: "Senior Full Stack Developer",
              stage: "offer",
              rating: 4.7,
              notes: "Offer extended, awaiting response",
              nextAction: "Follow up on offer status",
              nextActionDate: "2024-01-18T12:00:00Z",
            },
          ],
        },
      ]
      setPipeline(mockPipeline)
    } catch (error) {
      console.error("Failed to fetch pipeline data:", error)
      toast.error("Failed to load pipeline data")
    } finally {
      setLoading(false)
    }
  }

  const handleCandidateClick = (candidate: Candidate) => {
    setSelectedCandidate(candidate)
    setIsDetailsDialogOpen(true)
  }

  const handleMoveCandidate = (candidateId: string, fromStage: string, toStage: string) => {
    setPipeline((prevPipeline) => {
      const newPipeline = prevPipeline.map((stage) => ({
        ...stage,
        candidates: stage.candidates.filter((c) => c.id !== candidateId),
      }))

      const candidate = prevPipeline
        .find((stage) => stage.id === fromStage)
        ?.candidates.find((c) => c.id === candidateId)

      if (candidate) {
        const targetStage = newPipeline.find((stage) => stage.id === toStage)
        if (targetStage) {
          targetStage.candidates.push({ ...candidate, stage: toStage })
        }
      }

      return newPipeline
    })
    toast.success("Candidate moved successfully")
  }

  const getTotalCandidates = () => {
    return pipeline.reduce((total, stage) => total + stage.candidates.length, 0)
  }

  const getAverageRating = () => {
    const allCandidates = pipeline.flatMap((stage) => stage.candidates)
    const ratedCandidates = allCandidates.filter((c) => c.rating > 0)
    if (ratedCandidates.length === 0) return 0
    return (ratedCandidates.reduce((sum, c) => sum + c.rating, 0) / ratedCandidates.length).toFixed(1)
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
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Recruitment Pipeline</h1>
          <p className="text-gray-600 dark:text-gray-400">Track candidates through your hiring process</p>
        </div>
        <div className="flex items-center space-x-3">
          <Select value={selectedJob} onValueChange={setSelectedJob}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Filter by job" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Jobs</SelectItem>
              <SelectItem value="frontend">Senior Frontend Developer</SelectItem>
              <SelectItem value="backend">Senior Backend Developer</SelectItem>
              <SelectItem value="ux">Senior UX Designer</SelectItem>
              <SelectItem value="pm">Senior Product Manager</SelectItem>
              <SelectItem value="devops">Senior DevOps Engineer</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Filter className="h-4 w-4 mr-2" />
            Filters
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Candidates</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{getTotalCandidates()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">In Process</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {pipeline.slice(1, -1).reduce((total, stage) => total + stage.candidates.length, 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <ChevronRight className="h-8 w-8 text-orange-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Offers Extended</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {pipeline.find((stage) => stage.id === "offer")?.candidates.length || 0}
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
                <p className="text-sm font-medium text-gray-600">Avg Rating</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{getAverageRating()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {pipeline.map((stage) => (
          <Card key={stage.id} className={`${stage.color} border-2`}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center justify-between">
                {stage.name}
                <Badge variant="secondary">{stage.candidates.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                <div className="space-y-3 p-4">
                  {stage.candidates.map((candidate) => (
                    <Card
                      key={candidate.id}
                      className="cursor-pointer hover:shadow-md transition-shadow bg-white dark:bg-gray-800"
                      onClick={() => handleCandidateClick(candidate)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start space-x-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={candidate.avatar || "/placeholder.svg"} />
                            <AvatarFallback>
                              {candidate.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-sm truncate">{candidate.name}</h3>
                            <p className="text-xs text-gray-600 truncate">{candidate.title}</p>
                            <p className="text-xs text-blue-600 font-medium truncate">{candidate.jobTitle}</p>
                            {candidate.rating > 0 && (
                              <div className="flex items-center mt-1">
                                <span className="text-xs text-yellow-600">★ {candidate.rating}</span>
                              </div>
                            )}
                            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{candidate.notes}</p>
                            {candidate.nextActionDate && (
                              <div className="flex items-center mt-2 text-xs text-orange-600">
                                <Calendar className="h-3 w-3 mr-1" />
                                <span>{new Date(candidate.nextActionDate).toLocaleDateString()}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="mt-3 flex justify-between items-center">
                          <span className="text-xs text-gray-500">
                            Applied {new Date(candidate.appliedDate).toLocaleDateString()}
                          </span>
                          <div className="flex space-x-1">
                            <Button variant="ghost" size="icon" className="h-6 w-6">
                              <Eye className="h-3 w-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6">
                              <MessageSquare className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  <Button variant="dashed" className="w-full" size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Candidate
                  </Button>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Candidate Details Dialog */}
      <Dialog open={isDetailsDialogOpen} onOpenChange={setIsDetailsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Candidate Details</DialogTitle>
            <DialogDescription>Manage candidate progress through the pipeline</DialogDescription>
          </DialogHeader>
          {selectedCandidate && (
            <div className="space-y-6">
              <div className="flex items-start space-x-4">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={selectedCandidate.avatar || "/placeholder.svg"} />
                  <AvatarFallback>
                    {selectedCandidate.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h2 className="text-xl font-bold">{selectedCandidate.name}</h2>
                  <p className="text-gray-600">{selectedCandidate.title}</p>
                  <p className="text-sm text-blue-600 font-medium">{selectedCandidate.jobTitle}</p>
                  <p className="text-sm text-gray-500">
                    Applied on {new Date(selectedCandidate.appliedDate).toLocaleDateString()}
                  </p>
                  {selectedCandidate.rating > 0 && (
                    <div className="flex items-center mt-2">
                      <span className="text-yellow-600">★ {selectedCandidate.rating}</span>
                      <span className="text-sm text-gray-500 ml-2">Overall Rating</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-2">Current Stage</h3>
                <Badge className="capitalize">{selectedCandidate.stage}</Badge>
              </div>

              <div>
                <h3 className="font-medium mb-2">Notes</h3>
                <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded">{selectedCandidate.notes}</p>
              </div>

              <div>
                <h3 className="font-medium mb-2">Next Action</h3>
                <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 p-3 rounded">
                  <span>{selectedCandidate.nextAction}</span>
                  {selectedCandidate.nextActionDate && (
                    <span className="text-sm text-gray-500">
                      Due: {new Date(selectedCandidate.nextActionDate).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-medium mb-2">Move to Stage</h3>
                <div className="flex flex-wrap gap-2">
                  {pipeline.map((stage) => (
                    <Button
                      key={stage.id}
                      variant={stage.id === selectedCandidate.stage ? "default" : "outline"}
                      size="sm"
                      disabled={stage.id === selectedCandidate.stage}
                      onClick={() => {
                        handleMoveCandidate(selectedCandidate.id, selectedCandidate.stage, stage.id)
                        setIsDetailsDialogOpen(false)
                      }}
                    >
                      {stage.name}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <Button variant="outline">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Send Message
                </Button>
                <Button variant="outline">
                  <Calendar className="h-4 w-4 mr-2" />
                  Schedule Interview
                </Button>
                <Button>Update Notes</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
