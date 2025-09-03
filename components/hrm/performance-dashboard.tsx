"use client"

import React, { useState, useEffect } from 'react'
import { Target, TrendingUp, Users, Calendar, Award, AlertTriangle, Plus, Eye, Edit, CheckCircle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/use-toast'
import type { PerformanceGoal, PerformanceReview, PerformanceStats, PerformanceDashboardData } from '@/types/performance'

interface PerformanceDashboardProps {
  className?: string
}

export default function PerformanceDashboard({ className = '' }: PerformanceDashboardProps) {
  const { toast } = useToast()
  const [goals, setGoals] = useState<PerformanceGoal[]>([])
  const [reviews, setReviews] = useState<PerformanceReview[]>([])
  const [stats, setStats] = useState<PerformanceStats | null>(null)
  const [dashboardData, setDashboardData] = useState<PerformanceDashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      
      // Fetch goals with stats
      const goalsResponse = await fetch('/api/hrm/performance/goals?includeStats=true&limit=10')
      if (goalsResponse.ok) {
        const goalsData = await goalsResponse.json()
        setGoals(goalsData.goals || [])
      }

      // Fetch reviews with stats
      const reviewsResponse = await fetch('/api/hrm/performance/reviews?includeStats=true&limit=10')
      if (reviewsResponse.ok) {
        const reviewsData = await reviewsResponse.json()
        setReviews(reviewsData.reviews || [])
        setStats(reviewsData.stats)
      }

      // Mock dashboard data (would come from API in real implementation)
      setDashboardData({
        upcomingDeadlines: [
          {
            type: 'goal_deadline',
            title: 'Q4 Sales Target Review',
            dueDate: '2024-12-31',
            priority: 'high',
            employeeName: 'John Doe'
          },
          {
            type: 'review_due',
            title: 'Annual Performance Review',
            dueDate: '2024-12-15',
            priority: 'medium',
            employeeName: 'Jane Smith'
          }
        ],
        recentActivity: [
          {
            type: 'goal_completed',
            description: 'Completed Customer Satisfaction Goal',
            timestamp: new Date().toISOString(),
            employeeName: 'Alice Johnson'
          }
        ],
        performanceAlerts: [
          {
            type: 'overdue_review',
            message: 'Performance review overdue by 5 days',
            severity: 'warning',
            employeeName: 'Bob Wilson',
            actionRequired: true
          }
        ]
      })
      
    } catch (error: any) {
      console.error('Error fetching dashboard data:', error)
      toast({
        title: "Error",
        description: "Failed to load performance dashboard data",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { variant: 'default', text: 'Active', className: 'bg-blue-600' },
      completed: { variant: 'default', text: 'Completed', className: 'bg-green-600' },
      on_hold: { variant: 'secondary', text: 'On Hold' },
      cancelled: { variant: 'destructive', text: 'Cancelled' },
      draft: { variant: 'outline', text: 'Draft' }
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft
    return (
      <Badge variant={config.variant as any} className={config.className}>
        {config.text}
      </Badge>
    )
  }

  const getCompletionStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600'
      case 'exceeded': return 'text-green-700'
      case 'in_progress': return 'text-blue-600'
      case 'failed': return 'text-red-600'
      default: return 'text-gray-600'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600'
      case 'critical': return 'text-red-700'
      case 'medium': return 'text-yellow-600'
      case 'low': return 'text-green-600'
      default: return 'text-gray-600'
    }
  }

  const getRatingColor = (rating: number) => {
    if (rating >= 4.0) return 'text-green-600'
    if (rating >= 3.0) return 'text-yellow-600'
    return 'text-red-600'
  }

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
          <h1 className="text-2xl font-bold">Performance Management</h1>
          <p className="text-muted-foreground">
            Track goals, conduct reviews, and drive employee development
          </p>
        </div>
        <div className="flex space-x-2">
          <Button size="sm">
            <Plus className="h-4 w-4 mr-2" />
            New Goal
          </Button>
          <Button size="sm" variant="outline">
            <Calendar className="h-4 w-4 mr-2" />
            Start Review Cycle
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <Users className="h-8 w-8 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.totalEmployees}</p>
                  <p className="text-xs text-muted-foreground">Total Employees</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <CheckCircle className="h-8 w-8 text-green-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.reviewsCompleted}</p>
                  <p className="text-xs text-muted-foreground">Reviews Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <TrendingUp className="h-8 w-8 text-purple-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.averageRating.toFixed(1)}</p>
                  <p className="text-xs text-muted-foreground">Average Rating</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <Award className="h-8 w-8 text-orange-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.highPerformers}</p>
                  <p className="text-xs text-muted-foreground">High Performers</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="goals" className="space-y-4">
        <TabsList>
          <TabsTrigger value="goals">Active Goals</TabsTrigger>
          <TabsTrigger value="reviews">Recent Reviews</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="goals" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active Performance Goals</CardTitle>
              <CardDescription>
                Current goals and their progress status
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {goals.slice(0, 5).map((goal) => (
                  <div key={goal.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium">{goal.title}</h3>
                        <div className="flex items-center space-x-2">
                          {getStatusBadge(goal.status)}
                          <span className={`text-sm font-medium ${getPriorityColor(goal.priority)}`}>
                            {goal.priority.toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3">{goal.description}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex-1 mr-4">
                          <div className="flex justify-between text-sm mb-1">
                            <span>Progress</span>
                            <span>{goal.progressPercentage.toFixed(0)}%</span>
                          </div>
                          <Progress value={goal.progressPercentage} className="h-2" />
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-muted-foreground">Due</div>
                          <div className="text-sm font-medium">
                            {goal.endDate ? new Date(goal.endDate).toLocaleDateString() : '—'}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="ml-4">
                      <Button variant="outline" size="sm">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                
                {goals.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No active goals found. Start by creating performance goals for your team.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reviews" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Performance Reviews</CardTitle>
              <CardDescription>
                Latest performance review activities and ratings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {reviews.slice(0, 5).map((review) => (
                  <div key={review.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <h3 className="font-medium">{review.employee?.name}</h3>
                          <p className="text-sm text-muted-foreground">{review.employee?.departmentName}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          {getStatusBadge(review.status)}
                          {review.overallRating && (
                            <div className={`text-lg font-bold ${getRatingColor(review.overallRating)}`}>
                              {review.overallRating.toFixed(1)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-sm text-muted-foreground">Review Period: </span>
                          <span className="text-sm">
                            {new Date(review.reviewPeriodStart).toLocaleDateString()} - {new Date(review.reviewPeriodEnd).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {review.reviewType.replace('_', ' ').toUpperCase()}
                        </div>
                      </div>
                    </div>
                    <div className="ml-4">
                      <Button variant="outline" size="sm">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                
                {reviews.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    No recent reviews found. Start a review cycle to begin performance evaluations.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upcoming Deadlines */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Calendar className="h-5 w-5 mr-2" />
                  Upcoming Deadlines
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {dashboardData?.upcomingDeadlines.map((deadline, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <div className="font-medium">{deadline.title}</div>
                        <div className="text-sm text-muted-foreground">
                          {deadline.employeeName} • Due {new Date(deadline.dueDate).toLocaleDateString()}
                        </div>
                      </div>
                      <Badge variant={deadline.priority === 'high' ? 'destructive' : 'outline'}>
                        {deadline.priority}
                      </Badge>
                    </div>
                  )) || (
                    <div className="text-center py-4 text-muted-foreground">
                      No upcoming deadlines
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Performance Alerts */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <AlertTriangle className="h-5 w-5 mr-2" />
                  Performance Alerts
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {dashboardData?.performanceAlerts.map((alert, index) => (
                    <div key={index} className="flex items-start justify-between p-3 border rounded-lg">
                      <div>
                        <div className="font-medium text-sm">{alert.message}</div>
                        <div className="text-sm text-muted-foreground">{alert.employeeName}</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant={alert.severity === 'error' ? 'destructive' : 'secondary'}>
                          {alert.severity}
                        </Badge>
                        {alert.actionRequired && (
                          <Button variant="outline" size="sm">
                            <Edit className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )) || (
                    <div className="text-center py-4 text-muted-foreground">
                      No active alerts
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}