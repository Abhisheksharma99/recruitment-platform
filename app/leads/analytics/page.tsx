'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Area,
  AreaChart
} from 'recharts'
import {
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  Target,
  Mail,
  Calendar,
  Award,
  Activity,
  BarChart3,
  Clock,
  Zap,
  Filter,
  Download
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
    { name: 'New', value: analytics.pipeline.new, color: '#8884d8' },
    { name: 'Qualified', value: analytics.pipeline.qualified, color: '#82ca9d' },
    { name: 'Contacted', value: analytics.pipeline.contacted, color: '#ffc658' },
    { name: 'Interested', value: analytics.pipeline.interested, color: '#ff7300' },
    { name: 'Proposal', value: analytics.pipeline.proposalSent, color: '#00ff00' },
    { name: 'Won', value: analytics.pipeline.closedWon, color: '#0088fe' },
    { name: 'Lost', value: analytics.pipeline.closedLost, color: '#ff0000' }
  ] : []

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D', '#FFC658']

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-96 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center py-12">
          <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-lg font-medium">No analytics data available</p>
          <p className="text-muted-foreground">Start generating leads to see analytics</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Lead Analytics</h1>
          <p className="text-muted-foreground">Comprehensive insights into your lead generation performance</p>
        </div>
        <div className="flex gap-2">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[180px]">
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
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-6 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.overview.totalLeads.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+{analytics.overview.newLeadsThisMonth}</span> this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pipeline Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(analytics.overview.totalValue)}</div>
            <p className="text-xs text-muted-foreground">
              Total estimated value
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercentage(analytics.overview.conversionRate)}</div>
            <Progress value={analytics.overview.conversionRate} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quality Score</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(analytics.overview.avgQualityScore)}</div>
            <Progress value={analytics.overview.avgQualityScore} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lead Score</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(analytics.overview.avgLeadScore * 100)}</div>
            <Progress value={analytics.overview.avgLeadScore * 100} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hiring Posts</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.overview.totalHiringPosts}</div>
            <p className="text-xs text-muted-foreground">
              Total posts found
            </p>
          </CardContent>
        </Card>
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

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Pipeline Distribution</CardTitle>
                <CardDescription>Current status of all leads</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={pipelineData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {pipelineData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Key Metrics</CardTitle>
                <CardDescription>Performance indicators for {getDateRangeLabel(dateRange)}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm">Response Rate</span>
                  <div className="text-right">
                    <div className="text-lg font-semibold">{formatPercentage(analytics.overview.responseRate)}</div>
                    <Progress value={analytics.overview.responseRate} className="w-20 h-2" />
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sm">Avg. Time to Contact</span>
                  <div className="text-right">
                    <div className="text-lg font-semibold">{analytics.performance.avgTimeToContact.toFixed(1)}h</div>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sm">Avg. Time to Close</span>
                  <div className="text-right">
                    <div className="text-lg font-semibold">{analytics.performance.avgTimeToClose.toFixed(1)}d</div>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sm">Total Activities</span>
                  <div className="text-right">
                    <div className="text-lg font-semibold">{analytics.performance.totalActivities}</div>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-sm">Top Performer</span>
                  <div className="text-right">
                    <Badge variant="secondary">{analytics.performance.topPerformer}</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="pipeline" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Stages</CardTitle>
              <CardDescription>Detailed breakdown of leads by stage</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={pipelineData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Lead Generation Trends</CardTitle>
              <CardDescription>Daily trends over the selected period</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={analytics.trends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Area type="monotone" dataKey="newLeads" stackId="1" stroke="#8884d8" fill="#8884d8" />
                  <Area type="monotone" dataKey="qualifiedLeads" stackId="1" stroke="#82ca9d" fill="#82ca9d" />
                  <Area type="monotone" dataKey="wonDeals" stackId="1" stroke="#ffc658" fill="#ffc658" />
                  <Area type="monotone" dataKey="hiringPosts" stackId="2" stroke="#ff7300" fill="#ff7300" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sources" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Source Performance</CardTitle>
                <CardDescription>Leads by source</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.sources}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="source" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="leads" fill="#8884d8" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Source Quality</CardTitle>
                <CardDescription>Conversion rates by source</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics.sources.map((source, index) => (
                    <div key={source.source} className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">{source.source}</span>
                        <span className="text-sm text-muted-foreground">
                          {formatPercentage(source.conversionRate)}
                        </span>
                      </div>
                      <Progress value={source.conversionRate} className="h-2" />
                      <div className="text-xs text-muted-foreground">
                        {source.leads} leads • Quality: {source.avgQualityScore.toFixed(1)} • Posts: {source.hiringPosts}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="platforms" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Platform Performance</CardTitle>
                <CardDescription>Leads and posts by platform</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.platforms}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="platform" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="leads" fill="#8884d8" name="Leads" />
                    <Bar dataKey="hiringPosts" fill="#82ca9d" name="Hiring Posts" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Platform Quality</CardTitle>
                <CardDescription>Engagement and confidence scores</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics.platforms?.map((platform, index) => (
                    <div key={platform.platform} className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">{platform.platform}</span>
                        <span className="text-sm text-muted-foreground">
                          Eng: {Math.round(platform.avgEngagement)} | Conf: {Math.round(platform.avgConfidence * 100)}%
                        </span>
                      </div>
                      <Progress value={platform.avgEngagement} className="h-2" />
                      <div className="text-xs text-muted-foreground">
                        {platform.leads} leads • {platform.hiringPosts} posts
                      </div>
                    </div>
                  )) || []}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Industry Performance</CardTitle>
                <CardDescription>Win rates by industry</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics.industries.map((industry) => (
                    <div key={industry.industry} className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">{industry.industry}</span>
                        <span className="text-sm text-muted-foreground">
                          {formatPercentage(industry.winRate)}
                        </span>
                      </div>
                      <Progress value={industry.winRate} className="h-2" />
                      <div className="text-xs text-muted-foreground">
                        {industry.leads} leads • Avg. Value: {formatCurrency(industry.avgValue)}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
                <CardDescription>Key performance indicators</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Avg. Time to Contact</span>
                  </div>
                  <span className="text-lg font-semibold">{analytics.performance.avgTimeToContact.toFixed(1)}h</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Avg. Time to Close</span>
                  </div>
                  <span className="text-lg font-semibold">{analytics.performance.avgTimeToClose.toFixed(1)}d</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Activity className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Total Activities</span>
                  </div>
                  <span className="text-lg font-semibold">{analytics.performance.totalActivities}</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Award className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Top Performer</span>
                  </div>
                  <Badge variant="secondary">{analytics.performance.topPerformer}</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="urgency" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Hiring Urgency Distribution</CardTitle>
                <CardDescription>Leads categorized by hiring urgency</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Urgent', value: analytics.urgency?.urgent || 0, color: '#ef4444' },
                        { name: 'High', value: analytics.urgency?.high || 0, color: '#f97316' },
                        { name: 'Medium', value: analytics.urgency?.medium || 0, color: '#eab308' },
                        { name: 'Low', value: analytics.urgency?.low || 0, color: '#22c55e' }
                      ]}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value }) => `${name}: ${value}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {[
                        { name: 'Urgent', value: analytics.urgency?.urgent || 0, color: '#ef4444' },
                        { name: 'High', value: analytics.urgency?.high || 0, color: '#f97316' },
                        { name: 'Medium', value: analytics.urgency?.medium || 0, color: '#eab308' },
                        { name: 'Low', value: analytics.urgency?.low || 0, color: '#22c55e' }
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Urgency Insights</CardTitle>
                <CardDescription>Action recommendations by urgency level</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-3 bg-red-50 rounded-lg border border-red-200">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-red-900">Urgent ({analytics.urgency?.urgent || 0})</span>
                    <Badge variant="destructive">Act Now</Badge>
                  </div>
                  <p className="text-xs text-red-700">Contact immediately - these companies need quick responses</p>
                </div>

                <div className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-orange-900">High ({analytics.urgency?.high || 0})</span>
                    <Badge variant="secondary">Priority</Badge>
                  </div>
                  <p className="text-xs text-orange-700">Follow up within 24-48 hours for best results</p>
                </div>

                <div className="p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-yellow-900">Medium ({analytics.urgency?.medium || 0})</span>
                    <Badge variant="outline">Schedule</Badge>
                  </div>
                  <p className="text-xs text-yellow-700">Include in regular outreach cycle</p>
                </div>

                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-green-900">Low ({analytics.urgency?.low || 0})</span>
                    <Badge variant="secondary">Nurture</Badge>
                  </div>
                  <p className="text-xs text-green-700">Long-term relationship building opportunities</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tech" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Technology Stack Analysis</CardTitle>
                <CardDescription>Most common technologies in leads</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.techStack?.slice(0, 10) || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="technology" angle={-45} textAnchor="end" height={100} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="occurrences" fill="#8884d8" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tech Stack Quality</CardTitle>
                <CardDescription>Lead scores by technology</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(analytics.techStack?.slice(0, 8) || []).map((tech, index) => (
                    <div key={tech.technology} className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium">{tech.technology}</span>
                        <span className="text-sm text-muted-foreground">
                          Score: {Math.round(tech.avgLeadScore * 100)}
                        </span>
                      </div>
                      <Progress value={tech.avgLeadScore * 100} className="h-2" />
                      <div className="text-xs text-muted-foreground">
                        Found in {tech.occurrences} companies
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="forecast" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Predicted Wins</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analytics.forecast.predictedWins}</div>
                <p className="text-xs text-muted-foreground">
                  Based on current pipeline
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Predicted Value</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(analytics.forecast.predictedValue)}</div>
                <p className="text-xs text-muted-foreground">
                  Expected revenue
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Confidence Level</CardTitle>
                <Zap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{analytics.forecast.confidenceLevel}%</div>
                <Progress value={analytics.forecast.confidenceLevel} className="h-2 mt-2" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>AI Forecast Insights</CardTitle>
              <CardDescription>Predictive analytics based on historical data and current pipeline</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2">Revenue Forecast</h4>
                  <p className="text-sm text-blue-700">
                    Based on your current pipeline and historical conversion rates, we predict {analytics.forecast.predictedWins} deals
                    worth {formatCurrency(analytics.forecast.predictedValue)} will close in the next 30 days with {analytics.forecast.confidenceLevel}% confidence.
                  </p>
                </div>

                <div className="p-4 bg-green-50 rounded-lg">
                  <h4 className="font-medium text-green-900 mb-2">Recommendations</h4>
                  <ul className="text-sm text-green-700 space-y-1">
                    <li>• Focus on high-quality leads with scores above 70</li>
                    <li>• Increase follow-up frequency for interested prospects</li>
                    <li>• Optimize source allocation based on conversion rates</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}