"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { TrendingUp, Users, Briefcase, Clock, Target, Calendar, Award, Brain, Loader2, RefreshCw } from "lucide-react"
import { AIInsightsMarkdown } from "@/components/ui/markdown-renderer"

interface AnalyticsData {
  keyMetrics: {
    totalApplications: number
    totalCandidates: number
    totalHires: number
    hireRate: number
    avgTimeToHire: number
  }
  applicationTrends: Array<{
    month: string
    applications: number
    hired: number
  }>
  jobStatusData: Array<{
    name: string
    value: number
    color: string
  }>
  departmentPerformance: Array<{
    department: string
    applications: number
    hires: number
    hireRate: string
    avgTimeToHire: number | null
  }>
  recentActivity: Array<{
    type: string
    timestamp: string
    candidate_name: string
    job_title: string
  }>
  timeframe: string
  generatedAt: string
}

export function AdminAnalyticsPage() {
  const [loading, setLoading] = useState(true)
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null)
  const [timeframe, setTimeframe] = useState("30d")
  const [aiInsights, setAiInsights] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [insightPrompt, setInsightPrompt] = useState("")
  const [error, setError] = useState<string | null>(null)

  const fetchAnalytics = async (selectedTimeframe: string = timeframe) => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/admin/analytics?timeframe=${selectedTimeframe}`)
      if (!response.ok) {
        throw new Error('Failed to fetch analytics')
      }
      const data = await response.json()
      setAnalyticsData(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics')
      console.error('Analytics fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const generateAiInsights = async () => {
    if (!insightPrompt.trim()) return
    
    try {
      setAiLoading(true)
      const response = await fetch('/api/admin/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ai_insights',
          prompt: insightPrompt
        })
      })
      
      if (!response.ok) {
        throw new Error('Failed to generate AI insights')
      }
      
      const result = await response.json()
      setAiInsights(result.insights)
    } catch (err) {
      console.error('AI insights error:', err)
      setAiInsights('Failed to generate insights. Please try again.')
    } finally {
      setAiLoading(false)
    }
  }

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const handleTimeframeChange = (newTimeframe: string) => {
    setTimeframe(newTimeframe)
    fetchAnalytics(newTimeframe)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading analytics data...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={() => fetchAnalytics()} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  if (!analyticsData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-600">No analytics data available</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Analytics Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Comprehensive insights into recruitment performance
            {analyticsData && (
              <span className="ml-2 text-sm">
                (Last updated: {new Date(analyticsData.generatedAt).toLocaleString()})
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <select 
            value={timeframe} 
            onChange={(e) => handleTimeframeChange(e.target.value)}
            className="px-3 py-2 border rounded-md bg-white dark:bg-gray-800"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
          <Button onClick={() => fetchAnalytics()} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Applications</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {analyticsData.keyMetrics.totalApplications.toLocaleString()}
                </p>
                <p className="text-xs text-blue-600">{timeframe} period</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-indigo-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Candidates</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {analyticsData.keyMetrics.totalCandidates.toLocaleString()}
                </p>
                <p className="text-xs text-indigo-600">In database</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Award className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Successful Hires</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {analyticsData.keyMetrics.totalHires.toLocaleString()}
                </p>
                <p className="text-xs text-green-600">{timeframe} period</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Target className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Hire Rate</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {analyticsData.keyMetrics.hireRate.toFixed(1)}%
                </p>
                <p className="text-xs text-purple-600">Conversion rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Clock className="h-8 w-8 text-orange-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Avg. Time to Hire</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {analyticsData.keyMetrics.avgTimeToHire} days
                </p>
                <p className="text-xs text-orange-600">Average duration</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="applications">Applications</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
          <TabsTrigger value="ai-insights">AI Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Applications vs Hires</CardTitle>
                <CardDescription>Monthly comparison of applications received and successful hires</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    applications: { label: "Applications", color: "hsl(var(--chart-1))" },
                    hired: { label: "Hired", color: "hsl(var(--chart-2))" },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsData.applicationTrends}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="applications" fill="var(--color-applications)" />
                      <Bar dataKey="hired" fill="var(--color-hired)" />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Job Status Distribution</CardTitle>
                <CardDescription>Current status of all job postings</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    active: { label: "Active", color: "#10b981" },
                    paused: { label: "Paused", color: "#f59e0b" },
                    closed: { label: "Closed", color: "#6b7280" },
                    draft: { label: "Draft", color: "#3b82f6" },
                  }}
                  className="h-[300px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analyticsData.jobStatusData}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        dataKey="value"
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {analyticsData.jobStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="applications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Application Trends</CardTitle>
              <CardDescription>Track application volume over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  applications: { label: "Applications", color: "hsl(var(--chart-1))" },
                }}
                className="h-[400px]"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analyticsData.applicationTrends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line type="monotone" dataKey="applications" stroke="var(--color-applications)" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Department Performance</CardTitle>
              <CardDescription>Performance metrics by department</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analyticsData.departmentPerformance.length > 0 ? (
                  analyticsData.departmentPerformance.map((dept, index) => (
                    <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h3 className="font-medium">{dept.department}</h3>
                        <p className="text-sm text-gray-600">{dept.applications} applications</p>
                      </div>
                      <div className="flex gap-4 items-center">
                        <div className="text-right">
                          <p className="text-lg font-bold text-green-600">{dept.hires} hires</p>
                          <p className="text-sm text-gray-600">{dept.hireRate}% success rate</p>
                        </div>
                        {dept.avgTimeToHire && (
                          <div className="text-right">
                            <p className="text-lg font-bold text-blue-600">{dept.avgTimeToHire}d</p>
                            <p className="text-sm text-gray-600">avg. time to hire</p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-600 text-center py-8">No department data available</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest applications and hires in the last 7 days</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analyticsData.recentActivity.length > 0 ? (
                  analyticsData.recentActivity.map((activity, index) => (
                    <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Badge 
                          variant={activity.type === 'hire' ? 'default' : 'secondary'}
                          className={activity.type === 'hire' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}
                        >
                          {activity.type === 'hire' ? 'Hire' : 'Application'}
                        </Badge>
                        <div>
                          <h3 className="font-medium">{activity.candidate_name || 'Unknown'}</h3>
                          <p className="text-sm text-gray-600">{activity.job_title}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">
                          {new Date(activity.timestamp).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(activity.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-600 text-center py-8">No recent activity</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai-insights" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                AI-Powered Insights
              </CardTitle>
              <CardDescription>
                Get intelligent insights and recommendations based on your recruitment data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Ask for insights (e.g., 'What are our recruitment bottlenecks?', 'How can we improve our hire rate?')"
                  value={insightPrompt}
                  onChange={(e) => setInsightPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && generateAiInsights()}
                />
                <Button 
                  onClick={generateAiInsights}
                  disabled={!insightPrompt.trim() || aiLoading}
                >
                  {aiLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Brain className="h-4 w-4" />
                  )}
                </Button>
              </div>
              
              {aiInsights && (
                <Card>
                  <CardContent className="p-4">
                    <AIInsightsMarkdown content={aiInsights} />
                  </CardContent>
                </Card>
              )}
              
              {!aiInsights && !aiLoading && (
                <div className="text-center py-8 text-gray-600">
                  <Brain className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                  <p>Ask a question to get AI-powered insights about your recruitment data</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Try questions like: "What trends do you see?", "How can we improve our process?", "What are our strengths and weaknesses?"
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
