"use client"

import { useState, useEffect } from "react"
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { MoreHorizontal, User, Brain, Target, Clock, TrendingUp, AlertTriangle, CheckCircle, Zap, Users, Plus } from "lucide-react"
import { motion } from "framer-motion"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"
import { toast } from "sonner"

interface Application {
  id: string
  candidateId: string
  jobId: string
  status: string
  appliedAt: string
  pipeline: {
    stage: string
    notes: string
  }
  candidateName?: string
  candidateEmail?: string
  candidateTitle?: string
  aiMatchScore?: number
  cultureFitScore?: number
}

interface PipelineBoardProps {
  applications: Application[]
}

const stages = [
  { id: "applied", title: "Applied", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  { id: "screening", title: "Screening", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
  { id: "interview", title: "Interview", color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
  { id: "offer", title: "Offer", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  { id: "rejected", title: "Rejected", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
]

export function PipelineBoard({ applications }: PipelineBoardProps) {
  const [items, setItems] = useState(() => {
    const grouped: { [key: string]: Application[] } = {}
    stages.forEach((stage) => {
      grouped[stage.id] = applications.filter((app) => app.pipeline?.stage === stage.id || app.status === stage.id)
    })
    return grouped
  })
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null)
  const [aiInsights, setAiInsights] = useState<any>(null)
  const [loadingInsights, setLoadingInsights] = useState(false)
  const [showAiPanel, setShowAiPanel] = useState(false)

  const handleDragEnd = (result: any) => {
    if (!result.destination) return

    const { source, destination } = result

    if (source.droppableId !== destination.droppableId) {
      const sourceItems = [...items[source.droppableId]]
      const destItems = [...items[destination.droppableId]]
      const [removed] = sourceItems.splice(source.index, 1)

      // Update the application stage
      removed.pipeline.stage = destination.droppableId
      removed.status = destination.droppableId

      destItems.splice(destination.index, 0, removed)

      setItems({
        ...items,
        [source.droppableId]: sourceItems,
        [destination.droppableId]: destItems,
      })

      // Update the backend
      updateApplicationStage(removed.id, destination.droppableId)
    } else {
      const stageItems = [...items[source.droppableId]]
      const [removed] = stageItems.splice(source.index, 1)
      stageItems.splice(destination.index, 0, removed)

      setItems({
        ...items,
        [source.droppableId]: stageItems,
      })
    }
  }

  const updateApplicationStage = async (applicationId: string, newStage: string) => {
    try {
      const response = await fetch(`/api/applications/${applicationId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStage,
          pipeline: { stage: newStage, notes: '' }
        })
      })

      if (!response.ok) {
        throw new Error('Failed to update application')
      }

      toast.success(`Application moved to ${newStage}`)
    } catch (error) {
      console.error('Failed to update application:', error)
      toast.error('Failed to update application stage')
    }
  }

  const generateAiInsights = async (application: Application) => {
    if (!application) return

    setLoadingInsights(true)
    try {
      const response = await fetch('/api/ai/pipeline-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicationId: application.id,
          candidateId: application.candidateId,
          jobId: application.jobId
        })
      })

      const data = await response.json()

      if (response.ok) {
        setAiInsights(data.insights)
        setShowAiPanel(true)
        toast.success('AI insights generated successfully!')
      } else {
        toast.error(data.error || 'Failed to generate AI insights')
      }
    } catch (error) {
      console.error('Failed to generate AI insights:', error)
      toast.error('Failed to generate AI insights')
    } finally {
      setLoadingInsights(false)
    }
  }

  const getMatchScoreColor = (score?: number) => {
    if (!score) return "bg-gray-100 text-gray-800"
    if (score >= 0.8) return "bg-green-100 text-green-800"
    if (score >= 0.6) return "bg-yellow-100 text-yellow-800"
    return "bg-red-100 text-red-800"
  }

  const getMatchScoreLabel = (score?: number) => {
    if (!score) return "No Score"
    if (score >= 0.8) return "Excellent"
    if (score >= 0.6) return "Good"
    return "Needs Review"
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-6 overflow-x-auto pb-4">
        {stages.map((stage) => (
          <div key={stage.id} className="flex-shrink-0 w-80">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">{stage.title}</h3>
              <Badge variant="secondary" className={stage.color}>
                {items[stage.id]?.length || 0}
              </Badge>
            </div>

            <Droppable droppableId={stage.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={`min-h-[200px] p-2 rounded-lg border-2 border-dashed transition-colors ${
                    snapshot.isDraggingOver ? "border-primary bg-primary/5" : "border-gray-200 dark:border-gray-700"
                  }`}
                >
                  <div className="space-y-3">
                    {items[stage.id]?.map((application, index) => (
                      <Draggable key={application.id} draggableId={application.id} index={index}>
                        {(provided, snapshot) => (
                          <motion.div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`${snapshot.isDragging ? "rotate-2 shadow-lg" : ""}`}
                          >
                            <Card className="cursor-move hover:shadow-md transition-shadow">
                              <CardHeader className="pb-2">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Avatar className="h-8 w-8">
                                      <AvatarImage src="/placeholder.svg" />
                                      <AvatarFallback>
                                        {application.candidateName?.split(' ').map(n => n[0]).join('') || 'U'}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <CardTitle className="text-sm">
                                        {application.candidateName || 'Unknown Candidate'}
                                      </CardTitle>
                                      <p className="text-xs text-gray-600 dark:text-gray-400">
                                        {application.candidateTitle || 'No title'}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        generateAiInsights(application)
                                      }}
                                      disabled={loadingInsights}
                                    >
                                      <Brain className="h-3 w-3 text-purple-600" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-6 w-6">
                                      <MoreHorizontal className="h-3 w-3" />
                                    </Button>
                                  </div>
                                </div>
                              </CardHeader>
                              <CardContent className="pt-0 space-y-2">
                                <div className="text-xs text-gray-500">
                                  Applied {new Date(application.appliedAt).toLocaleDateString()}
                                </div>

                                {/* AI Match Score */}
                                {application.aiMatchScore && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-600 dark:text-gray-400">AI Match</span>
                                    <Badge className={`text-xs ${getMatchScoreColor(application.aiMatchScore)}`}>
                                      {getMatchScoreLabel(application.aiMatchScore)}
                                    </Badge>
                                  </div>
                                )}

                                {/* Culture Fit Score */}
                                {application.cultureFitScore && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-gray-600">Culture Fit</span>
                                    <div className="flex items-center gap-1">
                                      <Progress
                                        value={application.cultureFitScore * 100}
                                        className="w-12 h-1"
                                      />
                                      <span className="text-xs text-gray-500">
                                        {Math.round(application.cultureFitScore * 100)}%
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {application.pipeline?.notes && (
                                  <div className="mt-2 text-xs text-gray-600 bg-gray-50 dark:bg-gray-800 p-2 rounded">
                                    {application.pipeline.notes}
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          </motion.div>
                        )}
                      </Draggable>
                    ))}
                  </div>
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </div>
        ))}
      </div>

      {/* AI Insights Panel */}
      <ResponsiveModal open={showAiPanel} onOpenChange={setShowAiPanel}>
        <ResponsiveModalContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-purple-600" />
              AI Pipeline Insights
            </ResponsiveModalTitle>
          </ResponsiveModalHeader>

          {aiInsights && (
            <Tabs defaultValue="match" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="match">Match Analysis</TabsTrigger>
                <TabsTrigger value="prediction">Predictions</TabsTrigger>
                <TabsTrigger value="similar">Similar Candidates</TabsTrigger>
                <TabsTrigger value="actions">Recommendations</TabsTrigger>
              </TabsList>

              <TabsContent value="match" className="space-y-4">
                {aiInsights.candidateMatch && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm flex items-center gap-2">
                          <Target className="h-4 w-4" />
                          Overall Match Score
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl sm:text-3xl font-bold text-center">
                          {Math.round(aiInsights.candidateMatch.overallScore * 100)}%
                        </div>
                        <Progress value={aiInsights.candidateMatch.overallScore * 100} className="mt-2" />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Skills Breakdown</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>Skill Match</span>
                          <span>{Math.round(aiInsights.candidateMatch.skillMatch.score * 100)}%</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Experience</span>
                          <span>{Math.round(aiInsights.candidateMatch.experienceRelevance.score * 100)}%</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>Location</span>
                          <span>{Math.round(aiInsights.candidateMatch.locationCompatibility.score * 100)}%</span>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="md:col-span-2">
                      <CardHeader>
                        <CardTitle className="text-sm">Strengths & Concerns</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <h4 className="text-sm font-medium text-green-700 mb-2">Strengths</h4>
                            <ul className="text-sm space-y-1">
                              {aiInsights.candidateMatch.strengths?.map((strength: string, i: number) => (
                                <li key={i} className="flex items-center gap-2">
                                  <CheckCircle className="h-3 w-3 text-green-600" />
                                  {strength}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <h4 className="text-sm font-medium text-orange-700 mb-2">Concerns</h4>
                            <ul className="text-sm space-y-1">
                              {aiInsights.candidateMatch.concerns?.map((concern: string, i: number) => (
                                <li key={i} className="flex items-center gap-2">
                                  <AlertTriangle className="h-3 w-3 text-orange-600" />
                                  {concern}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="prediction" className="space-y-4">
                {aiInsights.stagePrediction && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm flex items-center gap-2">
                          <TrendingUp className="h-4 w-4" />
                          Next Stage Prediction
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-lg font-semibold">
                          {aiInsights.stagePrediction.recommendedNext?.next}
                        </div>
                        <div className="text-sm text-gray-600">
                          {aiInsights.stagePrediction.recommendedNext?.probability * 100}% probability
                        </div>
                        <div className="text-sm text-gray-500 mt-2">
                          Estimated time: {aiInsights.stagePrediction.recommendedNext?.timeEstimate}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          Timeline Estimate
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-lg font-semibold">
                          {aiInsights.timelineEstimate?.totalEstimate}
                        </div>
                        <div className="text-sm text-gray-600">
                          Total hiring time
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="similar" className="space-y-4">
                {aiInsights.similarCandidates && aiInsights.similarCandidates.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Similar Candidates
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {aiInsights.similarCandidates.map((candidate: any, i: number) => (
                          <div key={i} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded">
                            <div>
                              <div className="font-medium text-sm">{candidate.name}</div>
                              <div className="text-xs text-gray-600">{candidate.title}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium">{Math.round(candidate.matchScore * 100)}%</div>
                              <div className="text-xs text-gray-500">{candidate.status}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="actions" className="space-y-4">
                {aiInsights.recommendedActions && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Zap className="h-4 w-4" />
                        Recommended Actions
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {aiInsights.recommendedActions.map((action: any, i: number) => (
                          <div key={i} className="border rounded-lg p-3">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="font-medium text-sm">{action.action}</h4>
                              <Badge variant={action.priority === 'high' ? 'destructive' : action.priority === 'medium' ? 'default' : 'secondary'}>
                                {action.priority}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600">{action.description}</p>
                            <div className="text-xs text-gray-500 mt-1">
                              Estimated time: {action.timeEstimate}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>
    </DragDropContext>
  )
}
