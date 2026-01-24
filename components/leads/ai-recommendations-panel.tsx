'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Brain,
  TrendingUp,
  Target,
  Zap,
  Clock,
  CheckCircle,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  RefreshCw,
  Star,
  Users,
  Activity,
  BarChart3,
  ThumbsUp,
  Calendar
} from 'lucide-react'

interface Recommendation {
  type: 'action' | 'optimization' | 'priority' | 'insight'
  priority: 'low' | 'medium' | 'high' | 'critical'
  title: string
  description: string
  impact: 'low' | 'medium' | 'high'
  effort: 'low' | 'medium' | 'high'
  category: string
  actionItems: string[]
  expectedOutcome: string
  timeframe: string
  confidence: number
}

interface LeadRecommendations {
  leadId: string
  companyName: string
  overallScore: number
  recommendations: Recommendation[]
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent'
  nextBestAction: string
  estimatedConversionProbability: number
}

interface AIRecommendationsPanelProps {
  selectedLeadIds?: string[]
  onRecommendationAction?: (leadId: string, action: string) => void
}

export default function AIRecommendationsPanel({ selectedLeadIds = [], onRecommendationAction }: AIRecommendationsPanelProps) {
  const [recommendations, setRecommendations] = useState<LeadRecommendations[]>([])
  const [overallRecommendations, setOverallRecommendations] = useState<Recommendation[]>([])
  const [loading, setLoading] = useState(false)
  const [summary, setSummary] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<'individual' | 'overview' | 'insights'>('overview')

  const fetchRecommendations = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/leads/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: selectedLeadIds.length > 0 ? selectedLeadIds : undefined,
          analysisDepth: 'advanced',
          recommendationType: 'all',
          contextData: {
            currentCampaigns: [],
            recentActivities: []
          }
        })
      })

      if (response.ok) {
        const data = await response.json()
        setRecommendations(data.leadRecommendations || [])
        setOverallRecommendations(data.overallRecommendations || [])
        setSummary(data.summary)
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to fetch recommendations')
      }
    } catch (error) {
      console.error('Error fetching recommendations:', error)
      toast.error('Error loading recommendations')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRecommendations()
  }, [selectedLeadIds])

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'destructive'
      case 'high': return 'default'
      case 'medium': return 'secondary'
      case 'low': return 'outline'
      default: return 'outline'
    }
  }

  const getImpactIcon = (impact: string) => {
    switch (impact) {
      case 'high': return <TrendingUp className="h-4 w-4 text-green-600" />
      case 'medium': return <Target className="h-4 w-4 text-yellow-600" />
      case 'low': return <Activity className="h-4 w-4 text-gray-600" />
      default: return <Activity className="h-4 w-4 text-gray-600" />
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'action': return <Zap className="h-4 w-4 text-blue-600" />
      case 'optimization': return <BarChart3 className="h-4 w-4 text-green-600" />
      case 'priority': return <Star className="h-4 w-4 text-yellow-600" />
      case 'insight': return <Lightbulb className="h-4 w-4 text-purple-600" />
      default: return <Brain className="h-4 w-4 text-gray-600" />
    }
  }

  const handleActionImplement = (leadId: string, action: string) => {
    if (onRecommendationAction) {
      onRecommendationAction(leadId, action)
    }
    toast.success(`Action queued: ${action}`)
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="flex items-center space-x-2">
            <RefreshCw className="h-6 w-6 animate-spin text-primary" />
            <span>Generating AI recommendations...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Brain className="h-6 w-6 text-primary" />
            AI Recommendations
          </h2>
          <p className="text-muted-foreground">
            Intelligent insights and next-best-action suggestions for your leads
          </p>
        </div>
        <Button variant="outline" onClick={fetchRecommendations} disabled={loading}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Users className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-sm font-medium">Leads Analyzed</p>
                  <p className="text-2xl font-bold">{summary.totalLeads}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                <div>
                  <p className="text-sm font-medium">High Priority</p>
                  <p className="text-2xl font-bold">{summary.highPriorityActions}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-sm font-medium">Avg Conversion</p>
                  <p className="text-2xl font-bold">{summary.averageConversionProbability}%</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Star className="h-5 w-5 text-yellow-600" />
                <div>
                  <p className="text-sm font-medium">Impact Level</p>
                  <Badge variant={summary.estimatedImpact === 'very_high' ? 'default' : 'secondary'}>
                    {summary.estimatedImpact?.replace('_', ' ').toUpperCase()}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={(value: any) => setActiveTab(value)} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="individual">Individual Leads</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {overallRecommendations.length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <div className="text-center">
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">All Systems Optimized</h3>
                  <p className="text-muted-foreground">No immediate workflow optimizations needed</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {overallRecommendations.map((rec, index) => (
                <Alert key={index} variant={rec.priority === 'critical' ? 'destructive' : 'default'}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      {getTypeIcon(rec.type)}
                      <div className="space-y-2">
                        <div className="flex items-center space-x-2">
                          <AlertTitle className="text-sm font-semibold">{rec.title}</AlertTitle>
                          <Badge variant={getPriorityColor(rec.priority) as any}>
                            {rec.priority}
                          </Badge>
                          {getImpactIcon(rec.impact)}
                        </div>
                        <AlertDescription className="text-sm">
                          {rec.description}
                        </AlertDescription>
                        <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                          <span>Expected: {rec.expectedOutcome}</span>
                          <span>•</span>
                          <span>Timeframe: {rec.timeframe}</span>
                          <span>•</span>
                          <span>Confidence: {Math.round(rec.confidence * 100)}%</span>
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline">
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </Alert>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="individual" className="space-y-4">
          {recommendations.length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <div className="text-center">
                  <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Individual Recommendations</h3>
                  <p className="text-muted-foreground">Select leads to get personalized recommendations</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              {recommendations.map((leadRec) => (
                <Card key={leadRec.leadId}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="flex items-center space-x-2">
                          <span>{leadRec.companyName}</span>
                          <Badge variant={leadRec.priorityLevel === 'urgent' ? 'destructive' : 'default'}>
                            {leadRec.priorityLevel}
                          </Badge>
                        </CardTitle>
                        <CardDescription>
                          Overall Score: {leadRec.overallScore}/100 •
                          Conversion Probability: {leadRec.estimatedConversionProbability}%
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-primary">Next Best Action</p>
                        <p className="text-xs text-muted-foreground">{leadRec.nextBestAction}</p>
                      </div>
                    </div>
                    <Progress value={leadRec.overallScore} className="mt-2" />
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {leadRec.recommendations.map((rec, recIndex) => (
                        <div key={recIndex} className="border rounded-lg p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              {getTypeIcon(rec.type)}
                              <h4 className="font-medium">{rec.title}</h4>
                              <Badge variant={getPriorityColor(rec.priority) as any} className="text-xs">
                                {rec.priority}
                              </Badge>
                            </div>
                            <div className="flex items-center space-x-2">
                              {getImpactIcon(rec.impact)}
                              <span className="text-xs text-muted-foreground">
                                {rec.effort} effort
                              </span>
                            </div>
                          </div>

                          <p className="text-sm text-muted-foreground">{rec.description}</p>

                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                            <div>
                              <p className="font-medium mb-1">Action Items:</p>
                              <ul className="space-y-1">
                                {rec.actionItems.map((item, itemIndex) => (
                                  <li key={itemIndex} className="flex items-start space-x-1">
                                    <span className="text-muted-foreground">•</span>
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="font-medium mb-1">Expected Outcome:</p>
                              <p className="text-muted-foreground">{rec.expectedOutcome}</p>
                              <div className="flex items-center space-x-2 mt-2">
                                <Clock className="h-3 w-3" />
                                <span>{rec.timeframe}</span>
                                <span>•</span>
                                <span>{Math.round(rec.confidence * 100)}% confidence</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-end space-x-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button size="sm" variant="outline">
                                  View Details
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>{rec.title}</DialogTitle>
                                  <DialogDescription>{rec.description}</DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div>
                                    <h4 className="font-medium mb-2">Detailed Action Plan:</h4>
                                    <ul className="space-y-2">
                                      {rec.actionItems.map((item, itemIndex) => (
                                        <li key={itemIndex} className="flex items-start space-x-2">
                                          <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                                          <span className="text-sm">{item}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div className="flex justify-end">
                                    <Button onClick={() => handleActionImplement(leadRec.leadId, rec.title)}>
                                      <ThumbsUp className="h-4 w-4 mr-2" />
                                      Implement Action
                                    </Button>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                            <Button
                              size="sm"
                              onClick={() => handleActionImplement(leadRec.leadId, rec.title)}
                            >
                              <ArrowRight className="h-4 w-4 mr-1" />
                              Execute
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="insights" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5" />
                  <span>Lead Quality Distribution</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {recommendations.length > 0 ? (
                  <div className="space-y-3">
                    {['urgent', 'high', 'medium', 'low'].map(priority => {
                      const count = recommendations.filter(r => r.priorityLevel === priority).length
                      const percentage = (count / recommendations.length) * 100
                      return (
                        <div key={priority} className="flex justify-between items-center">
                          <span className="capitalize">{priority} Priority</span>
                          <div className="flex items-center space-x-2">
                            <Progress value={percentage} className="w-24" />
                            <span className="text-sm font-medium">{count}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No data available</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Target className="h-5 w-5" />
                  <span>Conversion Insights</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {summary && (
                  <div className="space-y-4">
                    <div className="text-center">
                      <p className="text-2xl sm:text-3xl font-bold text-primary">{summary.averageConversionProbability}%</p>
                      <p className="text-sm text-muted-foreground">Average Conversion Probability</p>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>High probability leads</span>
                        <span>{recommendations.filter(r => r.estimatedConversionProbability > 70).length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Medium probability leads</span>
                        <span>{recommendations.filter(r => r.estimatedConversionProbability > 40 && r.estimatedConversionProbability <= 70).length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Low probability leads</span>
                        <span>{recommendations.filter(r => r.estimatedConversionProbability <= 40).length}</span>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}