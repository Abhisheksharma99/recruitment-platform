"use client"

import React, { useState, useEffect } from 'react'
import { Target, Calendar, AlertTriangle, Plus, Eye, Edit, FileText } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { StatusBadge } from '@/components/ui/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/use-toast'
import type { PerformanceGoal, PerformanceReview, PerformanceStats, PerformanceDashboardData } from '@/types/performance'

const AVATAR_TINTS = ['bg-primary-soft text-primary', 'bg-violet-soft text-violet', 'bg-success-soft text-success', 'bg-warning-soft text-warning']
const avatarTint = (name: string) => AVATAR_TINTS[(name?.charCodeAt(0) || 0) % AVATAR_TINTS.length]
const initials = (name?: string) => (name || '?').split(' ').map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()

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

      // Derive dashboard data from real goals and reviews
      const goalsData = goals.length > 0 ? goals : (await goalsResponse?.json?.())?.goals || []
      const reviewsData = reviews.length > 0 ? reviews : (await reviewsResponse?.json?.())?.reviews || []

      // Build upcoming deadlines from goals with due dates
      const upcomingDeadlines = goalsData
        .filter((g: any) => g.dueDate && g.status !== 'completed' && new Date(g.dueDate) > new Date())
        .slice(0, 5)
        .map((g: any) => ({
          type: 'goal_deadline',
          title: g.title || g.name || 'Goal',
          dueDate: g.dueDate || g.due_date,
          priority: g.priority || 'medium',
          employeeName: g.employeeName || g.employee_name || '',
        }))

      // Build recent activity from completed goals
      const recentActivity = goalsData
        .filter((g: any) => g.status === 'completed')
        .slice(0, 5)
        .map((g: any) => ({
          type: 'goal_completed',
          description: `Completed: ${g.title || g.name || 'Goal'}`,
          timestamp: g.updatedAt || g.updated_at || new Date().toISOString(),
          employeeName: g.employeeName || g.employee_name || '',
        }))

      // Build alerts from overdue reviews
      const performanceAlerts = reviewsData
        .filter((r: any) => r.status === 'overdue' || (r.dueDate && new Date(r.dueDate) < new Date() && r.status !== 'completed'))
        .slice(0, 5)
        .map((r: any) => ({
          type: 'overdue_review',
          message: `Performance review ${r.status === 'overdue' ? 'overdue' : 'pending'}: ${r.title || r.reviewType || 'Review'}`,
          severity: 'warning',
          employeeName: r.employeeName || r.employee_name || '',
          actionRequired: true,
        }))

      setDashboardData({
        upcomingDeadlines,
        recentActivity,
        performanceAlerts,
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
    const statusConfig: Record<string, { label: string; tone?: 'neutral' | 'danger' }> = {
      active: { label: 'Active' },
      completed: { label: 'Completed' },
      on_hold: { label: 'On hold', tone: 'neutral' },
      cancelled: { label: 'Cancelled', tone: 'danger' },
      draft: { label: 'Draft' }
    }

    const config = statusConfig[status] || statusConfig.draft
    return <StatusBadge label={config.label} tone={config.tone} />
  }

  const getCompletionStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-success'
      case 'exceeded': return 'text-success'
      case 'in_progress': return 'text-primary'
      case 'failed': return 'text-destructive'
      default: return 'text-muted-foreground'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-destructive'
      case 'critical': return 'text-destructive'
      case 'medium': return 'text-warning'
      case 'low': return 'text-success'
      default: return 'text-muted-foreground'
    }
  }

  const getRatingColor = (rating: number) => {
    if (rating >= 4.0) return 'text-success'
    if (rating >= 3.0) return 'text-warning'
    return 'text-destructive'
  }

  if (loading) {
    return (
 <div className={`space-y-6 ${className}`}>
 <Skeleton className="h-10 w-64" />
 <Skeleton className="h-20 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className={`space-y-6 ${className}`}>
      {/* Header */}
 <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
 <h1 className="page-title">Performance Management</h1>
 <p className="text-meta text-muted-foreground">
            Track goals, conduct reviews, and drive employee development
          </p>
        </div>
 <div className="flex gap-2">
 <Button size="sm" className="h-8 text-[12.5px]">
 <Plus className="h-4 w-4 mr-2" />
            New Goal
          </Button>
 <Button size="sm" variant="outline" className="h-8 text-[12.5px]">
 <Calendar className="h-4 w-4 mr-2" />
            Start Review Cycle
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      {stats && (
 <div className="rounded-lg border bg-card">
 <div className="flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-border-subtle">
 <div className="flex-1 px-4 py-3">
 <div className="table-header-micro text-faint">Total employees</div>
 <div className="mt-1 text-xl font-semibold tabular-nums">{stats.totalEmployees}</div>
            </div>
 <div className="flex-1 px-4 py-3">
 <div className="table-header-micro text-faint">Reviews completed</div>
 <div className="mt-1 text-xl font-semibold tabular-nums">{stats.reviewsCompleted}</div>
            </div>
 <div className="flex-1 px-4 py-3">
 <div className="table-header-micro text-faint">Average rating</div>
 <div className="mt-1 text-xl font-semibold tabular-nums">{stats.averageRating.toFixed(1)}</div>
 <div className="text-meta text-muted-foreground">out of 5</div>
            </div>
 <div className="flex-1 px-4 py-3">
 <div className="table-header-micro text-faint">High performers</div>
 <div className="mt-1 text-xl font-semibold tabular-nums">{stats.highPerformers}</div>
 <div className="text-meta text-muted-foreground">rated 4.0+</div>
            </div>
          </div>
        </div>
      )}
      {/* TODO(design): rating-distribution histogram — per-rating counts are not in the fetched stats payload */}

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