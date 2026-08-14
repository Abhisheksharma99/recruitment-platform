"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/ui/status-badge"
import { Brain, Loader2, RefreshCw } from "lucide-react"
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

const STATUS_BAR_TONES: Record<string, string> = {
  active: "bg-success",
  paused: "bg-warning",
  closed: "bg-muted-foreground",
  draft: "bg-primary",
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
      <div className="space-y-4">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-[13px] text-destructive mb-4">{error}</p>
          <Button onClick={() => fetchAnalytics()} variant="outline" className="h-8 text-[12.5px]">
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
        <p className="text-[13px] text-muted-foreground">No analytics data available</p>
      </div>
    )
  }

  const trendMax = Math.max(1, ...analyticsData.applicationTrends.map((t) => t.applications))
  const statusTotal = Math.max(1, analyticsData.jobStatusData.reduce((sum, s) => sum + s.value, 0))
  const deptMax = Math.max(1, ...analyticsData.departmentPerformance.map((d) => d.applications))
  const timeframeLabel =
    timeframe === "7d" ? "last 7 days" : timeframe === "30d" ? "last 30 days" : timeframe === "90d" ? "last 90 days" : "last year"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <h1 className="page-title">Reports &amp; Analytics</h1>
          <p className="text-[12.5px] text-muted-foreground">
            Recruitment performance for the {timeframeLabel}
            {analyticsData && (
              <span className="ml-2 text-meta text-faint">
                Updated {new Date(analyticsData.generatedAt).toLocaleString()}
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <select
            value={timeframe}
            onChange={(e) => handleTimeframeChange(e.target.value)}
            className="h-8 px-2.5 text-[12.5px] border rounded-md bg-card text-foreground"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
          <Button onClick={() => fetchAnalytics()} variant="outline" size="icon" className="h-8 w-8">
            <RefreshCw className="h-4 w-4" />
            <span className="sr-only">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Key metrics */}
      <div className="rounded-lg border bg-card">
        <div className="grid grid-cols-2 md:grid-cols-5 divide-x divide-border-subtle">
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Applications</p>
            <p className="text-xl font-semibold text-foreground">
              {analyticsData.keyMetrics.totalApplications.toLocaleString()}
            </p>
            <p className="text-meta text-muted-foreground">{timeframeLabel}</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Candidates</p>
            <p className="text-xl font-semibold text-foreground">
              {analyticsData.keyMetrics.totalCandidates.toLocaleString()}
            </p>
            <p className="text-meta text-muted-foreground">in database</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Hires</p>
            <p className="text-xl font-semibold text-foreground">
              {analyticsData.keyMetrics.totalHires.toLocaleString()}
            </p>
            <p className="text-meta text-muted-foreground">{timeframeLabel}</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Hire rate</p>
            <p className="text-xl font-semibold text-foreground">
              {analyticsData.keyMetrics.hireRate.toFixed(1)}%
            </p>
            <p className="text-meta text-muted-foreground">applications to hires</p>
          </div>
          <div className="px-4 py-3">
            <p className="table-header-micro text-faint">Time to hire</p>
            <p className="text-xl font-semibold text-foreground">
              {analyticsData.keyMetrics.avgTimeToHire}d
            </p>
            <p className="text-meta text-muted-foreground">average</p>
          </div>
        </div>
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
                <CardTitle className="section-header">Are applications converting to hires?</CardTitle>
                <CardDescription className="text-meta">
                  {analyticsData.keyMetrics.totalHires.toLocaleString()} hires from{" "}
                  {analyticsData.keyMetrics.totalApplications.toLocaleString()} applications ·{" "}
                  {analyticsData.keyMetrics.hireRate.toFixed(1)}% conversion, {timeframeLabel}
                </CardDescription>
              </CardHeader>
              <CardContent className="px-4 py-4">
                {analyticsData.applicationTrends.length === 0 ? (
                  <p className="text-meta text-muted-foreground py-8 text-center">No trend data for this period</p>
                ) : (
                  <div className="space-y-2.5">
                    {analyticsData.applicationTrends.map((t) => (
                      <div key={t.month} className="flex items-center gap-3">
                        <span className="w-12 shrink-0 text-meta text-muted-foreground">{t.month}</span>
                        <div className="flex-1 space-y-1">
                          <div className="h-2 rounded-sm bg-surface-subtle overflow-hidden">
                            <div
                              className="h-full rounded-sm bg-primary"
                              style={{ width: `${(t.applications / trendMax) * 100}%` }}
                            />
                          </div>
                          <div className="h-2 rounded-sm bg-surface-subtle overflow-hidden">
                            <div
                              className="h-full rounded-sm bg-success"
                              style={{ width: `${(t.hired / trendMax) * 100}%` }}
                            />
                          </div>
                        </div>
                        <span className="w-20 shrink-0 text-right text-meta tabular-nums text-muted-foreground">
                          {t.applications} / {t.hired}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center gap-4 pt-1 text-meta text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-sm bg-primary" /> Applications
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-sm bg-success" /> Hired
                      </span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
                <CardTitle className="section-header">Where do our job postings stand?</CardTitle>
                <CardDescription className="text-meta">
                  {statusTotal} postings across {analyticsData.jobStatusData.length} statuses
                </CardDescription>
              </CardHeader>
              <CardContent className="px-4 py-4">
                {analyticsData.jobStatusData.length === 0 ? (
                  <p className="text-meta text-muted-foreground py-8 text-center">No job postings yet</p>
                ) : (
                  <div className="space-y-3">
                    {analyticsData.jobStatusData.map((entry) => (
                      <div key={entry.name} className="space-y-1">
                        <div className="flex items-center justify-between text-[12.5px]">
                          <span className="capitalize text-foreground">{entry.name}</span>
                          <span className="tabular-nums text-muted-foreground">
                            {entry.value} · {((entry.value / statusTotal) * 100).toFixed(0)}%
                          </span>
                        </div>
                        <div className="h-2 rounded-sm bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-sm ${STATUS_BAR_TONES[entry.name.toLowerCase()] ?? "bg-primary"}`}
                            style={{ width: `${(entry.value / statusTotal) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="applications" className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
              <CardTitle className="section-header">Is application volume growing?</CardTitle>
              <CardDescription className="text-meta">
                Applications received per month, {timeframeLabel}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 py-4">
              {analyticsData.applicationTrends.length === 0 ? (
                <p className="text-meta text-muted-foreground py-8 text-center">No application data for this period</p>
              ) : (
                <div className="space-y-2.5">
                  {analyticsData.applicationTrends.map((t) => (
                    <div key={t.month} className="flex items-center gap-3">
                      <span className="w-12 shrink-0 text-meta text-muted-foreground">{t.month}</span>
                      <div className="h-3 flex-1 rounded-sm bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full rounded-sm bg-primary transition-all duration-150"
                          style={{ width: `${(t.applications / trendMax) * 100}%` }}
                        />
                      </div>
                      <span className="w-12 shrink-0 text-right text-[12.5px] font-medium tabular-nums text-foreground">
                        {t.applications}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="departments" className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
              <CardTitle className="section-header">Which departments hire effectively?</CardTitle>
              <CardDescription className="text-meta">Applications, hires and time-to-hire by department</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {analyticsData.departmentPerformance.length > 0 ? (
                <div className="divide-y divide-border-subtle">
                  {analyticsData.departmentPerformance.map((dept, index) => (
                    <div key={index} className="px-4 py-3 hover:bg-surface-subtle transition-colors duration-150">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-foreground truncate">{dept.department}</p>
                          <p className="text-meta text-muted-foreground">
                            {dept.applications} applications · {dept.hires} hires · {dept.hireRate}% success
                            {dept.avgTimeToHire ? ` · ${dept.avgTimeToHire}d avg time to hire` : ""}
                          </p>
                        </div>
                        <span className="text-[13px] font-semibold tabular-nums text-foreground">{dept.hires}</span>
                      </div>
                      <div className="mt-2 h-2 rounded-sm bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full rounded-sm bg-primary"
                          style={{ width: `${(dept.applications / deptMax) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-meta text-muted-foreground text-center py-8">No department data available</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
              <CardTitle className="section-header">Recent activity</CardTitle>
              <CardDescription className="text-meta">Latest applications and hires in the last 7 days</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {analyticsData.recentActivity.length > 0 ? (
                <div className="divide-y divide-border-subtle">
                  {analyticsData.recentActivity.map((activity, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <StatusBadge
                          tone={activity.type === 'hire' ? 'success' : 'accent'}
                          label={activity.type === 'hire' ? 'Hire' : 'Application'}
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-foreground truncate">
                            {activity.candidate_name || 'Unknown'}
                          </p>
                          <p className="text-meta text-muted-foreground truncate">{activity.job_title}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-meta text-muted-foreground font-mono tabular-nums">
                          {new Date(activity.timestamp).toLocaleDateString()}
                        </p>
                        <p className="text-meta text-faint font-mono tabular-nums">
                          {new Date(activity.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-meta text-muted-foreground text-center py-8">No recent activity</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai-insights" className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5 space-y-0.5">
              <CardTitle className="section-header flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5 text-primary" />
                AI-powered insights
              </CardTitle>
              <CardDescription className="text-meta">
                Get intelligent insights and recommendations based on your recruitment data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 px-4 py-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Ask for insights (e.g., 'What are our recruitment bottlenecks?', 'How can we improve our hire rate?')"
                  value={insightPrompt}
                  onChange={(e) => setInsightPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && generateAiInsights()}
                  className="h-8 text-[12.5px]"
                />
                <Button
                  onClick={generateAiInsights}
                  disabled={!insightPrompt.trim() || aiLoading}
                  className="h-8"
                  size="icon"
                >
                  {aiLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Brain className="h-4 w-4" />
                  )}
                  <span className="sr-only">Generate insights</span>
                </Button>
              </div>

              {aiInsights && (
                <div className="rounded-lg border border-border-subtle bg-surface-subtle p-4">
                  <AIInsightsMarkdown content={aiInsights} />
                </div>
              )}

              {!aiInsights && !aiLoading && (
                <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
                  <Brain className="h-8 w-8 text-faint" />
                  <p className="text-[13px] font-medium text-foreground">
                    Ask a question to get AI-powered insights
                  </p>
                  <p className="text-meta text-muted-foreground">
                    Try: "What trends do you see?", "How can we improve our process?", "What are our strengths and weaknesses?"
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
