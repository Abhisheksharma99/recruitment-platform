"use client"

import React, { useState, useEffect } from 'react'
import { Target, Plus, Search, Filter, Eye, Edit, Check, X, Calendar, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'
import type { PerformanceGoal, CreateGoalData } from '@/types/performance'

interface GoalsPageProps {
  className?: string
}

export default function GoalsPage({ className = '' }: GoalsPageProps) {
  const { toast } = useToast()
  const [goals, setGoals] = useState<PerformanceGoal[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [selectedGoal, setSelectedGoal] = useState<PerformanceGoal | null>(null)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [updateProgressOpen, setUpdateProgressOpen] = useState(false)
  const [progressUpdate, setProgressUpdate] = useState({ currentValue: 0, comments: '' })

  const [newGoal, setNewGoal] = useState<CreateGoalData>({
    title: '',
    description: '',
    goalCategory: 'individual',
    goalType: 'objective',
    targetValue: undefined,
    unitOfMeasure: '',
    startDate: '',
    endDate: '',
    priority: 'medium',
    weightPercentage: 25
  })

  const fetchGoals = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        status: statusFilter !== 'all' ? statusFilter : '',
        type: typeFilter !== 'all' ? typeFilter : '',
        includeStats: 'true',
        limit: '50'
      })

      const response = await fetch(`/api/hrm/performance/goals?${params}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch goals')
      }

      const data = await response.json()
      setGoals(data.goals || [])
    } catch (error: any) {
      console.error('Error fetching goals:', error)
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchGoals()
  }, [statusFilter, typeFilter])

  const handleCreateGoal = async () => {
    try {
      if (!newGoal.title || !newGoal.goalType) {
        toast({
          title: "Error",
          description: "Title and goal type are required",
          variant: "destructive"
        })
        return
      }

      const response = await fetch('/api/hrm/performance/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newGoal)
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create goal')
      }

      toast({
        title: "Success",
        description: "Goal created successfully"
      })

      setCreateDialogOpen(false)
      setNewGoal({
        title: '',
        description: '',
        goalCategory: 'individual',
        goalType: 'objective',
        targetValue: undefined,
        unitOfMeasure: '',
        startDate: '',
        endDate: '',
        priority: 'medium',
        weightPercentage: 25
      })
      fetchGoals()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  const handleUpdateProgress = async () => {
    if (!selectedGoal) return

    try {
      const response = await fetch(`/api/hrm/performance/goals/${selectedGoal.id}/progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentValue: progressUpdate.currentValue,
          employeeComments: progressUpdate.comments
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update progress')
      }

      toast({
        title: "Success",
        description: "Goal progress updated successfully"
      })

      setUpdateProgressOpen(false)
      setProgressUpdate({ currentValue: 0, comments: '' })
      fetchGoals()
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

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600'
      case 'critical': return 'text-red-700'
      case 'medium': return 'text-yellow-600'
      case 'low': return 'text-green-600'
      default: return 'text-gray-600'
    }
  }

  const filteredGoals = goals.filter(goal =>
    goal.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    goal.description?.toLowerCase().includes(searchTerm.toLowerCase())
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
          <h1 className="text-2xl font-bold">Performance Goals</h1>
          <p className="text-muted-foreground">
            Set, track, and achieve SMART performance objectives
          </p>
        </div>
        <div className="flex space-x-2">
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Goal
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Input
                placeholder="Search goals..."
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
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="on_hold">On Hold</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="objective">Objective</SelectItem>
                  <SelectItem value="key_result">Key Result</SelectItem>
                  <SelectItem value="kpi">KPI</SelectItem>
                  <SelectItem value="project">Project</SelectItem>
                  <SelectItem value="skill_development">Skill Development</SelectItem>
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

      {/* Goals Table */}
      <Card>
        <CardHeader>
          <CardTitle>Goals Overview</CardTitle>
          <CardDescription>
            Track progress and manage your performance goals
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTable
            columns={createColumns<PerformanceGoal>([
              {
                key: 'goal',
                label: 'Goal',
                mobileOrder: 1,
                render: (goal) => (
                  <div>
                    <div className="font-medium">{goal.title}</div>
                    <div className="text-sm text-muted-foreground line-clamp-2">
                      {goal.description}
                    </div>
                  </div>
                )
              },
              {
                key: 'type',
                label: 'Type',
                mobileOrder: 2,
                render: (goal) => (
                  <Badge variant="outline">
                    {goal.goalType.replace('_', ' ')}
                  </Badge>
                )
              },
              {
                key: 'progress',
                label: 'Progress',
                mobileOrder: 3,
                render: (goal) => (
                  <div className="w-24">
                    <div className="flex justify-between text-sm mb-1">
                      <span>{goal.progressPercentage.toFixed(0)}%</span>
                    </div>
                    <Progress value={goal.progressPercentage} className="h-2" />
                  </div>
                )
              },
              {
                key: 'priority',
                label: 'Priority',
                mobileOrder: 4,
                render: (goal) => (
                  <span className={`text-sm font-medium ${getPriorityColor(goal.priority)}`}>
                    {goal.priority.toUpperCase()}
                  </span>
                )
              },
              {
                key: 'dueDate',
                label: 'Due Date',
                mobileOrder: 5,
                render: (goal) => goal.endDate ? new Date(goal.endDate).toLocaleDateString() : '—'
              },
              {
                key: 'status',
                label: 'Status',
                mobileOrder: 6,
                render: (goal) => getStatusBadge(goal.status)
              },
              {
                key: 'actions',
                label: 'Actions',
                mobileOrder: 7,
                render: (goal) => (
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedGoal(goal)
                        setViewDialogOpen(true)
                      }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {goal.status === 'active' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedGoal(goal)
                          setProgressUpdate({
                            currentValue: goal.currentValue || 0,
                            comments: ''
                          })
                          setUpdateProgressOpen(true)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                )
              }
            ])}
            data={filteredGoals}
            getRowKey={(goal) => goal.id}
            mobileCardTitle={(goal) => goal.title}
            mobileCardSubtitle={(goal) => goal.goalType.replace('_', ' ')}
            emptyMessage="No goals found matching your search criteria."
          />
        </CardContent>
      </Card>

      {/* Create Goal Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Goal</DialogTitle>
            <DialogDescription>
              Set up a new performance goal with SMART criteria
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="title">Goal Title *</Label>
                <Input
                  id="title"
                  value={newGoal.title}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter goal title"
                />
              </div>
              <div>
                <Label htmlFor="goalType">Goal Type *</Label>
                <Select
                  value={newGoal.goalType}
                  onValueChange={(value) => setNewGoal(prev => ({ ...prev, goalType: value as any }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="objective">Objective</SelectItem>
                    <SelectItem value="key_result">Key Result</SelectItem>
                    <SelectItem value="kpi">KPI</SelectItem>
                    <SelectItem value="project">Project</SelectItem>
                    <SelectItem value="skill_development">Skill Development</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={newGoal.description}
                onChange={(e) => setNewGoal(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Describe the goal in detail"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="targetValue">Target Value</Label>
                <Input
                  id="targetValue"
                  type="number"
                  value={newGoal.targetValue || ''}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, targetValue: parseFloat(e.target.value) || undefined }))}
                  placeholder="100"
                />
              </div>
              <div>
                <Label htmlFor="unitOfMeasure">Unit of Measure</Label>
                <Input
                  id="unitOfMeasure"
                  value={newGoal.unitOfMeasure}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, unitOfMeasure: e.target.value }))}
                  placeholder="%, $, hours, etc."
                />
              </div>
              <div>
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={newGoal.priority}
                  onValueChange={(value) => setNewGoal(prev => ({ ...prev, priority: value as any }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={newGoal.startDate}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={newGoal.endDate}
                  onChange={(e) => setNewGoal(prev => ({ ...prev, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateGoal}>
                <Target className="h-4 w-4 mr-2" />
                Create Goal
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Goal Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedGoal?.title}</DialogTitle>
            <DialogDescription>
              Goal details and progress tracking
            </DialogDescription>
          </DialogHeader>
          
          {selectedGoal && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Status</Label>
                  {getStatusBadge(selectedGoal.status)}
                </div>
                <div>
                  <Label>Priority</Label>
                  <span className={`font-medium ${getPriorityColor(selectedGoal.priority)}`}>
                    {selectedGoal.priority.toUpperCase()}
                  </span>
                </div>
              </div>

              <div>
                <Label>Description</Label>
                <p className="text-sm">{selectedGoal.description || 'No description provided'}</p>
              </div>

              <div>
                <Label>Progress</Label>
                <div className="mt-2">
                  <div className="flex justify-between text-sm mb-1">
                    <span>Current: {selectedGoal.currentValue || 0} {selectedGoal.unitOfMeasure}</span>
                    <span>Target: {selectedGoal.targetValue || 'Not set'} {selectedGoal.unitOfMeasure}</span>
                  </div>
                  <Progress value={selectedGoal.progressPercentage} className="h-3" />
                  <div className="text-center text-sm mt-1">{selectedGoal.progressPercentage.toFixed(1)}% Complete</div>
                </div>
              </div>

              {selectedGoal.employeeComments && (
                <div>
                  <Label>Latest Comments</Label>
                  <p className="text-sm bg-muted p-3 rounded-lg">{selectedGoal.employeeComments}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Update Progress Dialog */}
      <Dialog open={updateProgressOpen} onOpenChange={setUpdateProgressOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Progress</DialogTitle>
            <DialogDescription>
              Update the current progress for "{selectedGoal?.title}"
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="currentValue">Current Value</Label>
              <Input
                id="currentValue"
                type="number"
                value={progressUpdate.currentValue}
                onChange={(e) => setProgressUpdate(prev => ({ ...prev, currentValue: parseFloat(e.target.value) || 0 }))}
                placeholder="Enter current progress"
              />
              {selectedGoal?.unitOfMeasure && (
                <p className="text-sm text-muted-foreground mt-1">Unit: {selectedGoal.unitOfMeasure}</p>
              )}
            </div>

            <div>
              <Label htmlFor="comments">Progress Notes</Label>
              <Textarea
                id="comments"
                value={progressUpdate.comments}
                onChange={(e) => setProgressUpdate(prev => ({ ...prev, comments: e.target.value }))}
                placeholder="Add notes about your progress..."
                rows={3}
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setUpdateProgressOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleUpdateProgress}>
                <TrendingUp className="h-4 w-4 mr-2" />
                Update Progress
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}