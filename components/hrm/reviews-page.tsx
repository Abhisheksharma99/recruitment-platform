"use client"

import React, { useState, useEffect } from 'react'
import { FileText, Plus, Search, Filter, Eye, Edit, CheckCircle, Clock, Star, Calendar } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'
import type { PerformanceReview, PerformanceReviewCycle, SubmitSelfAssessmentData, SubmitManagerReviewData } from '@/types/performance'

interface ReviewsPageProps {
  className?: string
}

export default function ReviewsPage({ className = '' }: ReviewsPageProps) {
  const { toast } = useToast()
  const [reviews, setReviews] = useState<PerformanceReview[]>([])
  const [cycles, setCycles] = useState<PerformanceReviewCycle[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [cycleFilter, setCycleFilter] = useState('all')
  const [selectedReview, setSelectedReview] = useState<PerformanceReview | null>(null)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [selfAssessmentOpen, setSelfAssessmentOpen] = useState(false)
  const [managerReviewOpen, setManagerReviewOpen] = useState(false)

  const [selfAssessment, setSelfAssessment] = useState<SubmitSelfAssessmentData>({
    selfAssessment: {},
    strengths: '',
    developmentAreas: '',
    careerAspirations: ''
  })

  const [managerReview, setManagerReview] = useState<SubmitManagerReviewData>({
    managerAssessment: {},
    overallRating: 3.0,
    goalAchievementScore: 0,
    competencyScore: 0,
    strengths: '',
    developmentAreas: '',
    developmentPlan: {}
  })

  const fetchReviews = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        status: statusFilter !== 'all' ? statusFilter : '',
        cycleId: cycleFilter !== 'all' ? cycleFilter : '',
        includeStats: 'true',
        limit: '50'
      })

      const response = await fetch(`/api/hrm/performance/reviews?${params}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch reviews')
      }

      const data = await response.json()
      setReviews(data.reviews || [])
    } catch (error: any) {
      console.error('Error fetching reviews:', error)
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchCycles = async () => {
    try {
      const response = await fetch('/api/hrm/performance/cycles')
      if (response.ok) {
        const data = await response.json()
        setCycles(data.cycles || [])
      }
    } catch (error: any) {
      console.warn('Error fetching cycles:', error)
    }
  }

  useEffect(() => {
    fetchReviews()
    fetchCycles()
  }, [statusFilter, cycleFilter])

  const handleSubmitSelfAssessment = async () => {
    if (!selectedReview) return

    try {
      const response = await fetch(`/api/hrm/performance/reviews/${selectedReview.id}/self-assessment`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selfAssessment)
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to submit self-assessment')
      }

      toast({
        title: "Success",
        description: "Self-assessment submitted successfully"
      })

      setSelfAssessmentOpen(false)
      fetchReviews()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  const handleSubmitManagerReview = async () => {
    if (!selectedReview) return

    try {
      const response = await fetch(`/api/hrm/performance/reviews/${selectedReview.id}/manager-review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(managerReview)
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to submit manager review')
      }

      toast({
        title: "Success",
        description: "Manager review submitted successfully"
      })

      setManagerReviewOpen(false)
      fetchReviews()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      not_started: { variant: 'outline', text: 'Not Started' },
      self_assessment: { variant: 'secondary', text: 'Self Assessment', className: 'bg-yellow-600' },
      manager_review: { variant: 'secondary', text: 'Manager Review', className: 'bg-blue-600' },
      discussion_scheduled: { variant: 'secondary', text: 'Discussion Scheduled', className: 'bg-purple-600' },
      completed: { variant: 'default', text: 'Completed', className: 'bg-green-600' },
      acknowledged: { variant: 'default', text: 'Acknowledged', className: 'bg-green-700' }
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.not_started
    return (
      <Badge variant={config.variant as any} className={config.className}>
        {config.text}
      </Badge>
    )
  }

  const getRatingColor = (rating: number) => {
    if (rating >= 4.0) return 'text-green-600'
    if (rating >= 3.0) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getRatingStars = (rating: number) => {
    const stars = []
    const fullStars = Math.floor(rating)
    const hasHalfStar = rating % 1 >= 0.5

    for (let i = 0; i < fullStars; i++) {
      stars.push(<Star key={i} className="h-4 w-4 fill-current text-yellow-500" />)
    }
    
    if (hasHalfStar) {
      stars.push(<Star key="half" className="h-4 w-4 fill-current text-yellow-300" />)
    }
    
    const remainingStars = 5 - Math.ceil(rating)
    for (let i = 0; i < remainingStars; i++) {
      stars.push(<Star key={`empty-${i}`} className="h-4 w-4 text-gray-300" />)
    }

    return stars
  }

  const filteredReviews = reviews.filter(review =>
    review.employee?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    review.employee?.departmentName?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Performance Reviews</h1>
          <p className="text-muted-foreground">
            Conduct comprehensive performance evaluations and feedback sessions
          </p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" size="sm">
            <Calendar className="h-4 w-4 mr-2" />
            New Review Cycle
          </Button>
          <Button size="sm">
            <Plus className="h-4 w-4 mr-2" />
            Create Review
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Input
                placeholder="Search employees..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full"
              />
            </div>
            
            <div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="not_started">Not Started</SelectItem>
                  <SelectItem value="self_assessment">Self Assessment</SelectItem>
                  <SelectItem value="manager_review">Manager Review</SelectItem>
                  <SelectItem value="discussion_scheduled">Discussion Scheduled</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Select value={cycleFilter} onValueChange={setCycleFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by cycle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Cycles</SelectItem>
                  {cycles.map((cycle) => (
                    <SelectItem key={cycle.id} value={cycle.id}>
                      {cycle.cycleName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Button variant="outline" className="w-full">
                <Filter className="h-4 w-4 mr-2" />
                More Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reviews Table */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Reviews</CardTitle>
          <CardDescription>
            Track and manage performance review progress
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTable
            columns={createColumns<PerformanceReview>([
              {
                key: 'employee',
                label: 'Employee',
                mobileOrder: 1,
                render: (review) => (
                  <div>
                    <div className="font-medium">{review.employee?.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {review.employee?.departmentName}
                    </div>
                  </div>
                )
              },
              {
                key: 'reviewPeriod',
                label: 'Review Period',
                mobileOrder: 2,
                render: (review) => (
                  <div className="text-sm">
                    {new Date(review.reviewPeriodStart).toLocaleDateString()} - {new Date(review.reviewPeriodEnd).toLocaleDateString()}
                  </div>
                )
              },
              {
                key: 'reviewType',
                label: 'Type',
                mobileOrder: 3,
                render: (review) => (
                  <Badge variant="outline">
                    {review.reviewType.replace('_', ' ')}
                  </Badge>
                )
              },
              {
                key: 'overallRating',
                label: 'Rating',
                mobileOrder: 4,
                render: (review) => (
                  review.overallRating ? (
                    <div className="flex items-center space-x-2">
                      <div className="flex">
                        {getRatingStars(review.overallRating)}
                      </div>
                      <span className={`font-bold ${getRatingColor(review.overallRating)}`}>
                        {review.overallRating.toFixed(1)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )
                )
              },
              {
                key: 'status',
                label: 'Status',
                mobileOrder: 5,
                render: (review) => getStatusBadge(review.status)
              },
              {
                key: 'dueDate',
                label: 'Due Date',
                mobileOrder: 6,
                render: (review) => new Date(review.reviewPeriodEnd).toLocaleDateString()
              },
              {
                key: 'actions',
                label: 'Actions',
                mobileOrder: 7,
                render: (review) => (
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedReview(review)
                        setReviewDialogOpen(true)
                      }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {review.status === 'not_started' || review.status === 'self_assessment' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedReview(review)
                          setSelfAssessmentOpen(true)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    ) : review.status === 'manager_review' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedReview(review)
                          setManagerReviewOpen(true)
                        }}
                      >
                        <CheckCircle className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                )
              }
            ])}
            data={filteredReviews}
            getRowKey={(review) => review.id}
            mobileCardTitle={(review) => review.employee?.name}
            mobileCardSubtitle={(review) => review.employee?.departmentName}
            emptyMessage="No performance reviews found matching your criteria."
          />
        </CardContent>
      </Card>

      {/* View Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Performance Review Details</DialogTitle>
            <DialogDescription>
              Review details for {selectedReview?.employee?.name}
            </DialogDescription>
          </DialogHeader>
          
          {selectedReview && (
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="assessment">Assessment</TabsTrigger>
                <TabsTrigger value="development">Development</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Employee</Label>
                    <p className="font-medium">{selectedReview.employee?.name}</p>
                    <p className="text-sm text-muted-foreground">{selectedReview.employee?.departmentName}</p>
                  </div>
                  <div>
                    <Label>Review Period</Label>
                    <p className="text-sm">{new Date(selectedReview.reviewPeriodStart).toLocaleDateString()} - {new Date(selectedReview.reviewPeriodEnd).toLocaleDateString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Status</Label>
                    {getStatusBadge(selectedReview.status)}
                  </div>
                  <div>
                    <Label>Overall Rating</Label>
                    {selectedReview.overallRating ? (
                      <div className="flex items-center space-x-2">
                        <div className="flex">
                          {getRatingStars(selectedReview.overallRating)}
                        </div>
                        <span className={`font-bold ${getRatingColor(selectedReview.overallRating)}`}>
                          {selectedReview.overallRating.toFixed(1)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Not yet rated</span>
                    )}
                  </div>
                </div>

                {selectedReview.strengths && (
                  <div>
                    <Label>Key Strengths</Label>
                    <p className="text-sm bg-muted p-3 rounded-lg">{selectedReview.strengths}</p>
                  </div>
                )}

                {selectedReview.developmentAreas && (
                  <div>
                    <Label>Development Areas</Label>
                    <p className="text-sm bg-muted p-3 rounded-lg">{selectedReview.developmentAreas}</p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="assessment" className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  {selectedReview.goalAchievementScore && (
                    <div>
                      <Label>Goal Achievement</Label>
                      <div className="text-2xl font-bold text-blue-600">{selectedReview.goalAchievementScore.toFixed(1)}%</div>
                    </div>
                  )}
                  {selectedReview.competencyScore && (
                    <div>
                      <Label>Competency Score</Label>
                      <div className="text-2xl font-bold text-purple-600">{selectedReview.competencyScore.toFixed(1)}</div>
                    </div>
                  )}
                  {selectedReview.behavioralScore && (
                    <div>
                      <Label>Behavioral Score</Label>
                      <div className="text-2xl font-bold text-green-600">{selectedReview.behavioralScore.toFixed(1)}</div>
                    </div>
                  )}
                </div>

                {selectedReview.selfAssessmentCompletedDate && (
                  <div>
                    <Label>Self-Assessment Completed</Label>
                    <p className="text-sm">{new Date(selectedReview.selfAssessmentCompletedDate).toLocaleDateString()}</p>
                  </div>
                )}

                {selectedReview.managerReviewCompletedDate && (
                  <div>
                    <Label>Manager Review Completed</Label>
                    <p className="text-sm">{new Date(selectedReview.managerReviewCompletedDate).toLocaleDateString()}</p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="development" className="space-y-4">
                {selectedReview.careerAspirations && (
                  <div>
                    <Label>Career Aspirations</Label>
                    <p className="text-sm bg-muted p-3 rounded-lg">{selectedReview.careerAspirations}</p>
                  </div>
                )}

                {selectedReview.developmentPlan && Object.keys(selectedReview.developmentPlan).length > 0 && (
                  <div>
                    <Label>Development Plan</Label>
                    <div className="text-sm bg-muted p-3 rounded-lg">
                      Development plan details available
                    </div>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      {/* Self Assessment Dialog */}
      <Dialog open={selfAssessmentOpen} onOpenChange={setSelfAssessmentOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Self Assessment</DialogTitle>
            <DialogDescription>
              Complete your self-assessment for the review period
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="strengths">Key Strengths</Label>
              <Textarea
                id="strengths"
                value={selfAssessment.strengths}
                onChange={(e) => setSelfAssessment(prev => ({ ...prev, strengths: e.target.value }))}
                placeholder="Describe your key strengths and accomplishments..."
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="developmentAreas">Areas for Development</Label>
              <Textarea
                id="developmentAreas"
                value={selfAssessment.developmentAreas}
                onChange={(e) => setSelfAssessment(prev => ({ ...prev, developmentAreas: e.target.value }))}
                placeholder="Identify areas where you'd like to grow and develop..."
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="careerAspirations">Career Aspirations</Label>
              <Textarea
                id="careerAspirations"
                value={selfAssessment.careerAspirations}
                onChange={(e) => setSelfAssessment(prev => ({ ...prev, careerAspirations: e.target.value }))}
                placeholder="Share your career goals and aspirations..."
                rows={3}
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setSelfAssessmentOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmitSelfAssessment}>
                <FileText className="h-4 w-4 mr-2" />
                Submit Assessment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manager Review Dialog */}
      <Dialog open={managerReviewOpen} onOpenChange={setManagerReviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manager Review</DialogTitle>
            <DialogDescription>
              Complete the manager review for {selectedReview?.employee?.name}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="overallRating">Overall Rating (1-5)</Label>
              <Input
                id="overallRating"
                type="number"
                min="1"
                max="5"
                step="0.1"
                value={managerReview.overallRating}
                onChange={(e) => setManagerReview(prev => ({ ...prev, overallRating: parseFloat(e.target.value) }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="goalScore">Goal Achievement (%)</Label>
                <Input
                  id="goalScore"
                  type="number"
                  min="0"
                  max="100"
                  value={managerReview.goalAchievementScore}
                  onChange={(e) => setManagerReview(prev => ({ ...prev, goalAchievementScore: parseFloat(e.target.value) }))}
                />
              </div>
              <div>
                <Label htmlFor="competencyScore">Competency Score</Label>
                <Input
                  id="competencyScore"
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={managerReview.competencyScore}
                  onChange={(e) => setManagerReview(prev => ({ ...prev, competencyScore: parseFloat(e.target.value) }))}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="managerStrengths">Employee Strengths</Label>
              <Textarea
                id="managerStrengths"
                value={managerReview.strengths}
                onChange={(e) => setManagerReview(prev => ({ ...prev, strengths: e.target.value }))}
                placeholder="Highlight the employee's key strengths..."
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="managerDevelopment">Development Areas</Label>
              <Textarea
                id="managerDevelopment"
                value={managerReview.developmentAreas}
                onChange={(e) => setManagerReview(prev => ({ ...prev, developmentAreas: e.target.value }))}
                placeholder="Identify areas for improvement and growth..."
                rows={3}
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setManagerReviewOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmitManagerReview}>
                <CheckCircle className="h-4 w-4 mr-2" />
                Submit Review
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}