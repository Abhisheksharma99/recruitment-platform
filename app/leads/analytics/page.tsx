'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/ui/status-badge'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart
} from 'recharts'
import {
  Calendar,
  Award,
  Activity,
  BarChart3,
  Clock,
  Download,
  RefreshCw
} from 'lucide-react'

interface LeadAnalytics {
  overview: {
    totalLeads: number
    newLeadsThisMonth: number
    totalValue: number
    avgQualityScore: number
    avgLeadScore: number
    avgEngagementScore: number
    conversionRate: number
    responseRate: number
    totalHiringPosts: number
  }
  pipeline: {
    new: number
    qualified: number
    contacted: number
    interested: number
    proposalSent: number
    closedWon: number
    closedLost: number
  }
  trends: {
    date: string
    newLeads: number
    qualifiedLeads: number
    wonDeals: number
    totalValue: number
    hiringPosts: number
  }[]
  sources: {
    source: string
    leads: number
    conversionRate: number
    avgQualityScore: number
    avgLeadScore: number
    hiringPosts: number
    platforms: string[]
  }[]
  platforms: {
    platform: string
    leads: number
    hiringPosts: number
    avgConfidence: number
    avgEngagement: number
  }[]
  urgency: {
    urgent: number
    high: number
    medium: number
    low: number
  }
  techStack: {
    technology: string
    occurrences: number
    avgLeadScore: number
  }[]
  industries: {
    industry: string
    leads: number
    avgValue: number
    winRate: number
  }[]
  performance: {
    avgTimeToContact: number
    avgTimeToClose: number
    topPerformer: string
    totalActivities: number
  }
  forecast: {
    predictedWins: number
    predictedValue: number
    confidenceLevel: number
  }
}

const chartAxisTick = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' }

function KpiCell({ label, value, context }: { label: string; value: React.ReactNode; context?: React.ReactNode }) {
  return (
    <div className="-ml-px -mt-px border-l border-t border-border-subtle px-4 py-3">
      <div className="table-header-micro text-faint">{label}</div>
      <div className="mt-0.5 text-xl font-semibold">{value}</div>
      {context && <div className="text-meta text-muted-foreground">{context}</div>}
    </div>
  )
}

export default function LeadAnalytics() {
  const [analytics, setAnalytics] = useState<LeadAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [dateRange, setDateRange] = useState('30d')
  const [selectedTab, setSelectedTab] = useState('overview')

  useEffect(() => {
    fetchAnalytics()
  }, [dateRange])

  const fetchAnalytics = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({ dateRange })
      const response = await fetch(`/api/leads/analytics?${params}`)

      if (response.ok) {
        const data = await response.json()
        setAnalytics(data.analytics)
      } else {
        console.error('Failed to fetch analytics')
      }
    } catch (error) {
      console.error('Error fetching analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value)
  }

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`
  }

  const getDateRangeLabel = (range: string) => {
    switch (range) {
      case '7d': return 'Last 7 days'
      case '30d': return 'Last 30 days'
      case '90d': return 'Last 90 days'
      case '1y': return 'Last year'
      case 'all': return 'All time'
      default: return 'Last 30 days'
    }
  }

  const pipelineData = analytics ? [
    { name: 'New', value: analytics.pipeline.new },
    { name: 'Qualified', value: analytics.pipeline.qualified },
    { name: 'Contacted', value: analytics.pipeline.contacted },
    { name: 'Interested', value: analytics.pipeline.interested },
    { name: 'Proposal', value: analytics.pipeline.proposalSent },
    { name: 'Won', value: analytics.pipeline.closedWon },
    { name: 'Lost', value: analytics.pipeline.closedLost }
  ] : []

  const pipelineTotal = pipelineData.reduce((sum, s) => sum + s.value, 0)

  const urgencyData = analytics ? [
    { name: 'Urgent', value: analytics.urgency?.urgent || 0, barClass: 'bg-destructive' },
    { name: 'High', value: analytics.urgency?.high || 0, barClass: 'bg-warning' },
    { name: 'Medium', value: analytics.urgency?.medium || 0, barClass: 'bg-primary' },
    { name: 'Low', value: analytics.urgency?.low || 0, barClass: 'bg-success' }
  ] : []
  const urgencyTotal = urgencyData.reduce((sum, u) => sum + u.value, 0)

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <Skeleton className="mb-6 h-7 w-48" />
        <Skeleton className="mb-6 h-24 w-full rounded-lg" />
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-72 rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className="container mx-auto p-6">
        <div className="rounded-lg border bg-card py-12 text-center">
          <BarChart3 className="mx-auto mb-4 h-10 w-10 text-faint" />
          <p className="text-[13.5px] font-medium">No analytics data available</p>
          <p className="mb-4 text-[12.5px] text-muted-foreground">Analytics appear once leads start coming in for this workspace</p>
          <Button variant="outline" className="h-8 text-[12.5px]" onClick={fetchAnalytics}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Lead analytics</h1>
          <p className="text-[12.5px] text-muted-foreground">Lead generation performance · {getDateRangeLabel(dateRange)}</p>
        </div>
        <div className="flex gap-2">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="h-8 w-[160px] text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="h-8 text-[12.5px]">
            <Download className="mr-2 h-3.5 w-3.5" />
            Export
          </Button>
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="mb-5 grid grid-cols-2 overflow-hidden rounded-lg border bg-card md:grid-cols-3 lg:grid-cols-6">
        <KpiCell
          label="Total leads"
          value={analytics.overview.totalLeads.toLocaleString()}
          context={<><span className="text-success">+{analytics.overview.newLeadsThisMonth}</span> this month</>}
        />
        <KpiCell label="Pipeline value" value={formatCurrency(analytics.overview.totalValue)} context="Total estimated value" />
        <KpiCell label="Conversion rate" value={formatPercentage(analytics.overview.conversionRate)} context="Leads converted to wins" />
        <KpiCell label="Quality score" value={Math.round(analytics.overview.avgQualityScore)} context="Average across leads" />
        <KpiCell label="Lead score" value={Math.round(analytics.overview.avgLeadScore * 100)} context="AI-ranked average" />
        <KpiCell label="Hiring posts" value={analytics.overview.totalHiringPosts} context="Total posts found" />
      </div>

      {/* Analytics Tabs */}
      <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="sources">Sources</TabsTrigger>
          <TabsTrigger value="platforms">Platforms</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="urgency">Urgency</TabsTrigger>
          <TabsTrigger value="tech">Tech Stack</TabsTrigger>
          <TabsTrigger value="forecast">Forecast</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Where do leads sit right now?</CardTitle>
                <CardDescription className="text-meta">{pipelineTotal.toLocaleString()} leads across {pipelineData.length} stages</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {pipelineData.map((stage) => (
                    <div key={stage.name}>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[12.5px] font-medium">{stage.name}</span>
                        <span className="text-meta text-muted-foreground">
                          {stage.value.toLocaleString()}{pipelineTotal > 0 ? ` · ${((stage.value / pipelineTotal) * 100).toFixed(0)}%` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: pipelineTotal > 0 ? `${(stage.value / pipelineTotal) * 100}%` : '0%' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">How is outreach performing?</CardTitle>
                <CardDescription className="text-meta">Key indicators for {getDateRangeLabel(dateRange).toLowerCase()}</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border-subtle p-0">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-[12.5px]">Response rate</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[13px] font-semibold">{formatPercentage(analytics.overview.responseRate)}</span>
                    <Progress value={analytics.overview.responseRate} className="h-1.5 w-20" />
                  </div>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-[12.5px]">Avg. time to contact</span>
                  <span className="text-[13px] font-semibold">{analytics.performance.avgTimeToContact.toFixed(1)}h</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-[12.5px]">Avg. time to close</span>
                  <span className="text-[13px] font-semibold">{analytics.performance.avgTimeToClose.toFixed(1)}d</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-[12.5px]">Total activities</span>
                  <span className="text-[13px] font-semibold">{analytics.performance.totalActivities}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-[12.5px]">Top performer</span>
                  <StatusBadge tone="neutral" label={analytics.performance.topPerformer} />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="pipeline" className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5">
              <CardTitle className="section-header">How many leads are in each stage?</CardTitle>
              <CardDescription className="text-meta">{pipelineTotal.toLocaleString()} leads in pipeline · {getDateRangeLabel(dateRange).toLowerCase()}</CardDescription>
            </CardHeader>
            <CardContent className="p-4">
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={pipelineData}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border-subtle))" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={chartAxisTick} />
                  <YAxis tickLine={false} axisLine={false} tick={chartAxisTick} width={32} />
                  <Tooltip cursor={{ fill: 'hsl(var(--surface-subtle))' }} />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-4">
          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5">
              <CardTitle className="section-header">Is lead flow growing?</CardTitle>
              <CardDescription className="text-meta">Daily new, qualified and won leads · {getDateRangeLabel(dateRange).toLowerCase()}</CardDescription>
            </CardHeader>
            <CardContent className="p-4">
              <ResponsiveContainer width="100%" height={360}>
                <AreaChart data={analytics.trends}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border-subtle))" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tick={chartAxisTick} />
                  <YAxis tickLine={false} axisLine={false} tick={chartAxisTick} width={32} />
                  <Tooltip cursor={{ stroke: 'hsl(var(--border))' }} />
                  <Area type="monotone" dataKey="newLeads" stackId="1" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.12} />
                  <Area type="monotone" dataKey="qualifiedLeads" stackId="1" stroke="hsl(var(--success))" fill="hsl(var(--success))" fillOpacity={0.12} />
                  <Area type="monotone" dataKey="wonDeals" stackId="1" stroke="hsl(var(--violet))" fill="hsl(var(--violet))" fillOpacity={0.12} />
                  <Area type="monotone" dataKey="hiringPosts" stackId="2" stroke="hsl(var(--warning))" fill="hsl(var(--warning))" fillOpacity={0.12} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sources" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Which sources bring the most leads?</CardTitle>
                <CardDescription className="text-meta">Lead volume by source</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.sources}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border-subtle))" />
                    <XAxis dataKey="source" tickLine={false} axisLine={false} tick={chartAxisTick} />
                    <YAxis tickLine={false} axisLine={false} tick={chartAxisTick} width={32} />
                    <Tooltip cursor={{ fill: 'hsl(var(--surface-subtle))' }} />
                    <Bar dataKey="leads" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} maxBarSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Which sources convert best?</CardTitle>
                <CardDescription className="text-meta">Conversion rate and quality by source</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {analytics.sources.map((source) => (
                    <div key={source.source}>
                      <div className="mb-1 flex justify-between">
                        <span className="text-[12.5px] font-medium">{source.source}</span>
                        <span className="text-meta text-muted-foreground">{formatPercentage(source.conversionRate)}</span>
                      </div>
                      <Progress value={source.conversionRate} className="h-1.5" />
                      <div className="mt-1 text-meta text-faint">
                        {source.leads} leads · Quality: {source.avgQualityScore.toFixed(1)} · Posts: {source.hiringPosts}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="platforms" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Where are leads found?</CardTitle>
                <CardDescription className="text-meta">Leads and hiring posts by platform</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.platforms}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border-subtle))" />
                    <XAxis dataKey="platform" tickLine={false} axisLine={false} tick={chartAxisTick} />
                    <YAxis tickLine={false} axisLine={false} tick={chartAxisTick} width={32} />
                    <Tooltip cursor={{ fill: 'hsl(var(--surface-subtle))' }} />
                    <Bar dataKey="leads" fill="hsl(var(--primary))" name="Leads" radius={[3, 3, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="hiringPosts" fill="hsl(var(--violet))" name="Hiring Posts" radius={[3, 3, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">How engaged is each platform?</CardTitle>
                <CardDescription className="text-meta">Engagement and confidence scores</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {analytics.platforms?.map((platform) => (
                    <div key={platform.platform}>
                      <div className="mb-1 flex justify-between">
                        <span className="text-[12.5px] font-medium">{platform.platform}</span>
                        <span className="text-meta text-muted-foreground">
                          Eng: {Math.round(platform.avgEngagement)} · Conf: {Math.round(platform.avgConfidence * 100)}%
                        </span>
                      </div>
                      <Progress value={platform.avgEngagement} className="h-1.5" />
                      <div className="mt-1 text-meta text-faint">
                        {platform.leads} leads · {platform.hiringPosts} posts
                      </div>
                    </div>
                  )) || []}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Which industries close best?</CardTitle>
                <CardDescription className="text-meta">Win rates and deal value by industry</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {analytics.industries.map((industry) => (
                    <div key={industry.industry}>
                      <div className="mb-1 flex justify-between">
                        <span className="text-[12.5px] font-medium">{industry.industry}</span>
                        <span className="text-meta text-muted-foreground">{formatPercentage(industry.winRate)}</span>
                      </div>
                      <Progress value={industry.winRate} className="h-1.5" />
                      <div className="mt-1 text-meta text-faint">
                        {industry.leads} leads · Avg. value: {formatCurrency(industry.avgValue)}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">How fast is the team moving?</CardTitle>
                <CardDescription className="text-meta">Speed and activity indicators</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border-subtle p-0">
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-faint" />
                    <span className="text-[12.5px]">Avg. time to contact</span>
                  </div>
                  <span className="text-[13px] font-semibold">{analytics.performance.avgTimeToContact.toFixed(1)}h</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-faint" />
                    <span className="text-[12.5px]">Avg. time to close</span>
                  </div>
                  <span className="text-[13px] font-semibold">{analytics.performance.avgTimeToClose.toFixed(1)}d</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5 text-faint" />
                    <span className="text-[12.5px]">Total activities</span>
                  </div>
                  <span className="text-[13px] font-semibold">{analytics.performance.totalActivities}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Award className="h-3.5 w-3.5 text-faint" />
                    <span className="text-[12.5px]">Top performer</span>
                  </div>
                  <StatusBadge tone="neutral" label={analytics.performance.topPerformer} />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="urgency" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">How urgent are open leads?</CardTitle>
                <CardDescription className="text-meta">{urgencyTotal.toLocaleString()} leads by hiring urgency</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {urgencyData.map((level) => (
                    <div key={level.name}>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[12.5px] font-medium">{level.name}</span>
                        <span className="text-meta text-muted-foreground">
                          {level.value.toLocaleString()}{urgencyTotal > 0 ? ` · ${((level.value / urgencyTotal) * 100).toFixed(0)}%` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                        <div
                          className={`h-full rounded-full ${level.barClass}`}
                          style={{ width: urgencyTotal > 0 ? `${(level.value / urgencyTotal) * 100}%` : '0%' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">What should you do next?</CardTitle>
                <CardDescription className="text-meta">Action recommendations by urgency level</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                <div className="rounded-md border border-destructive/20 bg-destructive-soft p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[12.5px] font-medium text-destructive">Urgent ({analytics.urgency?.urgent || 0})</span>
                    <StatusBadge tone="danger" label="Act now" />
                  </div>
                  <p className="text-meta text-muted-foreground">Contact immediately — these companies need quick responses</p>
                </div>

                <div className="rounded-md border border-warning/20 bg-warning-soft p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[12.5px] font-medium text-warning">High ({analytics.urgency?.high || 0})</span>
                    <StatusBadge tone="warning" label="Priority" />
                  </div>
                  <p className="text-meta text-muted-foreground">Follow up within 24–48 hours for best results</p>
                </div>

                <div className="rounded-md border border-primary-soft-border bg-primary-soft p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[12.5px] font-medium text-primary">Medium ({analytics.urgency?.medium || 0})</span>
                    <StatusBadge tone="accent" label="Schedule" />
                  </div>
                  <p className="text-meta text-muted-foreground">Include in regular outreach cycle</p>
                </div>

                <div className="rounded-md border border-success/20 bg-success-soft p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[12.5px] font-medium text-success">Low ({analytics.urgency?.low || 0})</span>
                    <StatusBadge tone="success" label="Nurture" />
                  </div>
                  <p className="text-meta text-muted-foreground">Long-term relationship building opportunities</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tech" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Which technologies show up most?</CardTitle>
                <CardDescription className="text-meta">Most common technologies in leads</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.techStack?.slice(0, 10) || []}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border-subtle))" />
                    <XAxis dataKey="technology" angle={-45} textAnchor="end" height={80} tickLine={false} axisLine={false} tick={chartAxisTick} />
                    <YAxis tickLine={false} axisLine={false} tick={chartAxisTick} width={32} />
                    <Tooltip cursor={{ fill: 'hsl(var(--surface-subtle))' }} />
                    <Bar dataKey="occurrences" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="border-b px-4 py-2.5">
                <CardTitle className="section-header">Which stacks score highest?</CardTitle>
                <CardDescription className="text-meta">Lead scores by technology</CardDescription>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {(analytics.techStack?.slice(0, 8) || []).map((tech) => (
                    <div key={tech.technology}>
                      <div className="mb-1 flex justify-between">
                        <span className="text-[12.5px] font-medium">{tech.technology}</span>
                        <span className="text-meta text-muted-foreground">Score: {Math.round(tech.avgLeadScore * 100)}</span>
                      </div>
                      <Progress value={tech.avgLeadScore * 100} className="h-1.5" />
                      <div className="mt-1 text-meta text-faint">Found in {tech.occurrences} companies</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="forecast" className="space-y-4">
          <div className="grid grid-cols-1 overflow-hidden rounded-lg border bg-card sm:grid-cols-3">
            <KpiCell label="Predicted wins" value={analytics.forecast.predictedWins} context="Based on current pipeline" />
            <KpiCell label="Predicted value" value={formatCurrency(analytics.forecast.predictedValue)} context="Expected revenue" />
            <KpiCell label="Confidence level" value={`${analytics.forecast.confidenceLevel}%`} context="Model confidence" />
          </div>

          <Card className="rounded-lg">
            <CardHeader className="border-b px-4 py-2.5">
              <CardTitle className="section-header">What does the AI expect next?</CardTitle>
              <CardDescription className="text-meta">Predictive analytics based on historical data and current pipeline</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              <div className="rounded-md border border-primary-soft-border bg-primary-soft p-4">
                <h4 className="mb-1 text-[12.5px] font-medium text-primary">Revenue forecast</h4>
                <p className="text-[12.5px] text-muted-foreground">
                  Based on your current pipeline and historical conversion rates, we predict {analytics.forecast.predictedWins} deals
                  worth {formatCurrency(analytics.forecast.predictedValue)} will close in the next 30 days with {analytics.forecast.confidenceLevel}% confidence.
                </p>
              </div>

              <div className="rounded-md border border-success/20 bg-success-soft p-4">
                <h4 className="mb-1 text-[12.5px] font-medium text-success">Recommendations</h4>
                <ul className="space-y-1 text-[12.5px] text-muted-foreground">
                  <li>• Focus on high-quality leads with scores above 70</li>
                  <li>• Increase follow-up frequency for interested prospects</li>
                  <li>• Optimize source allocation based on conversion rates</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
