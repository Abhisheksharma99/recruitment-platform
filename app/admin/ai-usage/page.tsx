"use client"

import { useState, useEffect } from 'react'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Brain,
  Zap,
  Users,
  Activity,
  TrendingUp,
  Timer,
  CheckCircle,
  AlertCircle,
  BarChart3,
  Loader2,
  FileText,
  Clock,
  X,
  ArrowLeft,
  Download,
  RefreshCw,
  Calendar,
  Target,
  Gauge,
  Globe,
  Database,
  Link,
  ExternalLink,
  TrendingDown
} from 'lucide-react'

interface AIUsageData {
  summary: {
    timeRange: string
    totalRequests: number
    totalTokens: number
    avgSuccessRate: number
    uniqueOperations: number
  }
  operationStats: Array<{
    operation_type: string
    request_count: number
    total_tokens: number
    avg_tokens_per_request: number
    success_rate: number
    daily_data: Array<{
      date: string
      requests: number
      tokens: number
    }>
  }>
  topUsers: Array<{
    email: string
    name: string
    request_count: number
    total_tokens: number
    avg_tokens_per_request: number
    id?: string
  }>
  tenantOverview: Array<{
    tenant_name: string
    tenant_id: string
    plan: string
    ai_tokens: number
    total_requests: number
    tokens_consumed: number
    avg_tokens_per_request: number
  }>
  detailedLogs?: Array<{
    id: string
    operation_type: string
    tokens_used: number
    success: boolean
    request_timestamp: string
    processing_time_ms: number
    error_message?: string
    user_email: string
    user_name: string
    user_id: string
    tenant_name: string
  }>
}

interface HybridAnalytics {
  database: any
  langsmith: any
  combined: {
    totalTokens: number
    totalRequests: number
    totalCost: number
    successRate: number
    langsmithEnabled: boolean
    advancedMetrics?: {
      averageLatency: number
      errorRate: number
      recentErrors: Array<any>
      detailedOperationBreakdown: Record<string, number>
    }
    operationBreakdown: {
      database: Record<string, number>
      langsmith: Record<string, number>
    }
    dataSources: {
      database: boolean
      langsmith: boolean
    }
    dashboardLinks: {
      langsmith?: string
    }
  }
}

export default function AIUsagePage() {
  const [data, setData] = useState<AIUsageData | null>(null)
  const [hybridAnalytics, setHybridAnalytics] = useState<HybridAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [hybridLoading, setHybridLoading] = useState(false)
  const [timeRange, setTimeRange] = useState('7d')
  const [error, setError] = useState<string | null>(null)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [showDetails, setShowDetails] = useState(false)

  const fetchUsageData = async () => {
    setLoading(true)
    setError(null)

    try {
      let url = `/api/admin/ai-usage?timeRange=${timeRange}`
      if (selectedUserId) {
        url += `&userId=${selectedUserId}`
      }
      if (showDetails) {
        url += `&details=true`
      }

      const response = await fetch(url)
      if (!response.ok) {
        throw new Error('Failed to fetch AI usage data')
      }

      const result = await response.json()
      setData(result)
    } catch (err) {
      console.error('Error fetching AI usage:', err)
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  const fetchHybridAnalytics = async () => {
    setHybridLoading(true)
    try {
      const response = await fetch(`/api/admin/hybrid-analytics?timeRange=${timeRange}&tenantId=global`)
      if (!response.ok) {
        throw new Error('Failed to fetch hybrid analytics')
      }

      const result = await response.json()
      if (result.success) {
        setHybridAnalytics(result.analytics)
      } else {
        throw new Error(result.error)
      }
    } catch (err) {
      console.error('Error fetching hybrid analytics:', err)
      setHybridAnalytics(null)
    } finally {
      setHybridLoading(false)
    }
  }

  useEffect(() => {
    fetchUsageData()
    fetchHybridAnalytics()
  }, [timeRange, selectedUserId, showDetails])

  const handleUserClick = (userId: string, userName: string) => {
    console.log(`🎯 User clicked - ID: ${userId}, Name: ${userName}`)
    setSelectedUserId(userId)
    setShowDetails(true)
  }

  const handleClearUserFilter = () => {
    setSelectedUserId(null)
    setShowDetails(false)
  }

  const formatNumber = (num: number | null | undefined) => {
    if (num == null || isNaN(num)) return '0'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  const getOperationDisplayName = (operation: string) => {
    const names: Record<string, string> = {
      'agent_chat': 'AI Agent Chat',
      'resume_parsing': 'Resume Parsing',
      'resume_matching': 'Resume Matching',
      'job_description': 'Job Description',
      'culture_fit': 'Culture Fit Analysis',
      'skill_clusters': 'Skill Clustering',
      'org_chart': 'Org Chart Recommendations',
      'test_generation': 'Test Generation',
      'test_review': 'Test Review',
      'next_best_actions': 'Next Best Actions',
      'job_insights': 'Job Insights'
    }
    return names[operation] || operation.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Error Loading AI Usage Data</h3>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={fetchUsageData}>Try Again</Button>
        </div>
      </div>
    )
  }

  if (!data) return null

  return (
    <DashboardLayout>
      <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center gap-2">
            {selectedUserId && (
              <Button variant="ghost" size="sm" onClick={handleClearUserFilter}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold">AI Usage Analytics</h1>
          </div>
          <p className="text-muted-foreground">
            {selectedUserId ?
              `Viewing detailed logs for selected user` :
              'Monitor AI token consumption and usage patterns'
            }
          </p>
        </div>

        <div className="flex items-center gap-4">
          {selectedUserId && (
            <Badge variant="outline" className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              User Filter Active
              <Button variant="ghost" size="sm" className="h-auto p-0 ml-1" onClick={handleClearUserFilter}>
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={fetchUsageData}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const csvData = [
                ['Metric', 'Value'],
                ['Total Requests', data.summary?.totalRequests || 0],
                ['Total Tokens', data.summary?.totalTokens || 0],
                ['Success Rate', `${data.summary?.avgSuccessRate || 0}%`],
                ['Unique Operations', data.summary?.uniqueOperations || 0]
              ]
              const csvContent = csvData.map(row => row.join(',')).join('\n')
              const blob = new Blob([csvContent], { type: 'text/csv' })
              const link = document.createElement('a')
              link.href = URL.createObjectURL(blob)
              link.download = `ai-usage-${timeRange}-${new Date().toISOString().split('T')[0]}.csv`
              document.body.appendChild(link)
              link.click()
              document.body.removeChild(link)
            }}
          >
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1d">1 Day</SelectItem>
              <SelectItem value="7d">7 Days</SelectItem>
              <SelectItem value="30d">30 Days</SelectItem>
              <SelectItem value="90d">90 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Enhanced Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.summary?.totalRequests)}</div>
            <p className="text-xs text-muted-foreground">
              Across {data.summary?.uniqueOperations || 0} operation types
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tokens</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.summary?.totalTokens)}</div>
            <p className="text-xs text-muted-foreground">
              Consumed in last {timeRange}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary?.avgSuccessRate || 0}%</div>
            <p className="text-xs text-muted-foreground">
              Average across all operations
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Tokens/Request</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {(data.summary?.totalRequests || 0) > 0
                ? Math.round((data.summary?.totalTokens || 0) / (data.summary?.totalRequests || 1))
                : 0}
            </div>
            <p className="text-xs text-muted-foreground">
              Tokens per request
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Performance Score</CardTitle>
            <Gauge className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {Math.round(data.summary?.avgSuccessRate || 0)}%
            </div>
            <p className="text-xs text-muted-foreground">
              Overall efficiency
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Insights */}
      {!selectedUserId && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Performance Insights
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Token Efficiency</span>
                <Badge variant={data.summary?.avgSuccessRate > 90 ? "default" : "secondary"}>
                  {data.summary?.avgSuccessRate > 90 ? "Excellent" : data.summary?.avgSuccessRate > 70 ? "Good" : "Needs Improvement"}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Most Used Operation</span>
                <span className="text-sm font-medium">
                  {data.operationStats?.[0]?.operation_type ? getOperationDisplayName(data.operationStats[0].operation_type) : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Active Users</span>
                <span className="text-sm font-medium">{data.topUsers?.length || 0}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="h-5 w-5 text-blue-600" />
                Usage Trends
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Requests/Day</span>
                <span className="text-sm font-medium">
                  {Math.round((data.summary?.totalRequests || 0) / (timeRange === '1d' ? 1 : timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90))}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Tokens/Day</span>
                <span className="text-sm font-medium">
                  {formatNumber(Math.round((data.summary?.totalTokens || 0) / (timeRange === '1d' ? 1 : timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90)))}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Peak Operation</span>
                <span className="text-sm font-medium">
                  {data.operationStats?.[0] ? `${Math.round(data.operationStats[0].success_rate * 100)}% success` : 'N/A'}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-purple-600" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => setTimeRange('1d')}
              >
                <Calendar className="h-4 w-4 mr-2" />
                View Today's Activity
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => setShowDetails(true)}
              >
                <FileText className="h-4 w-4 mr-2" />
                Show All Logs
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={fetchUsageData}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh Data
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Hybrid Analytics Status */}
      {hybridAnalytics && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-blue-600" />
              Hybrid Tracking Status
            </CardTitle>
            <CardDescription>
              Real-time status of database and LangSmith tracking systems
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${hybridAnalytics.combined.dataSources.database ? 'bg-green-500' : 'bg-red-500'}`} />
                <div>
                  <div className="font-medium flex items-center gap-2">
                    <Database className="h-4 w-4" />
                    Database Tracking
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {hybridAnalytics.combined.dataSources.database ? 'Active' : 'Inactive'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${hybridAnalytics.combined.langsmithEnabled ? 'bg-green-500' : 'bg-yellow-500'}`} />
                <div>
                  <div className="font-medium flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    LangSmith Tracking
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {hybridAnalytics.combined.langsmithEnabled ? 'Active' : 'Disabled'}
                  </div>
                </div>
              </div>

              {hybridAnalytics.combined.dashboardLinks.langsmith && (
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open(hybridAnalytics.combined.dashboardLinks.langsmith, '_blank')}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open LangSmith Dashboard
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detailed Analytics */}
      <Tabs defaultValue={selectedUserId ? "logs" : "operations"} className="space-y-4">
        <TabsList>
          <TabsTrigger value="operations">Operations</TabsTrigger>
          <TabsTrigger value="users">Top Users</TabsTrigger>
          <TabsTrigger value="tenants">Tenant Overview</TabsTrigger>
          <TabsTrigger value="logs">Request Logs</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="hybrid">Hybrid Dashboard</TabsTrigger>
        </TabsList>

        <TabsContent value="operations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>AI Operations Breakdown</CardTitle>
              <CardDescription>
                Token consumption and usage by operation type
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {(data.operationStats || []).map((operation) => (
                  <div
                    key={operation.operation_type}
                    className="flex items-center justify-between p-4 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <Brain className="h-5 w-5 text-primary" />
                      <div>
                        <h4 className="font-medium">{getOperationDisplayName(operation.operation_type)}</h4>
                        <p className="text-sm text-muted-foreground">
                          {operation.request_count} requests • {Math.round(operation.success_rate * 100)}% success rate
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold">{formatNumber(operation?.total_tokens)}</div>
                      <div className="text-sm text-muted-foreground">
                        ~{Math.round(operation?.avg_tokens_per_request || 0)} avg
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Top AI Users</CardTitle>
              <CardDescription>
                Users with highest token consumption
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {(data.topUsers || []).map((user, index) => (
                  <div
                    key={user.email}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 cursor-pointer transition-colors"
                    onClick={() => {
                      console.log('User object:', user)
                      handleUserClick(user.id || user.email, user.name || user.email)
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="w-8 h-8 rounded-full p-0 flex items-center justify-center">
                        {index + 1}
                      </Badge>
                      <div>
                        <h4 className="font-medium">{user.name || user.email}</h4>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                        <p className="text-xs text-blue-600">Click to view detailed requests</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold">{formatNumber(user?.total_tokens)}</div>
                      <div className="text-sm text-muted-foreground">
                        {user?.request_count || 0} requests
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tenants" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tenant Overview</CardTitle>
              <CardDescription>
                Token consumption by tenant organization
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {(data.tenantOverview || []).map((tenant) => (
                  <div
                    key={tenant.tenant_id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <Users className="h-5 w-5 text-primary" />
                      <div>
                        <h4 className="font-medium">{tenant.tenant_name}</h4>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{tenant.plan}</Badge>
                          <span className="text-sm text-muted-foreground">
                            {tenant.total_requests} requests
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold">{formatNumber(tenant?.tokens_consumed)}</div>
                      <div className="text-sm text-muted-foreground">
                        of {formatNumber(tenant?.ai_tokens)} total
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Detailed Request Logs</CardTitle>
              <CardDescription>
                {selectedUserId ?
                  'Individual AI requests for the selected user' :
                  'All AI requests with detailed information'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {!showDetails ? (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Request Logs</h3>
                    <p className="text-muted-foreground mb-4">
                      Click on a user from the "Top Users" tab to view their detailed request logs,
                      or enable detailed view to see all requests.
                    </p>
                    <Button
                      onClick={() => setShowDetails(true)}
                      variant="outline"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Show All Request Logs
                    </Button>
                  </div>
                ) : data.detailedLogs && data.detailedLogs.length > 0 ? (
                  data.detailedLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-3 h-3 rounded-full ${log.success ? 'bg-green-500' : 'bg-red-500'}`} />
                        <div>
                          <h4 className="font-medium">{getOperationDisplayName(log.operation_type)}</h4>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {log.user_name || log.user_email}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {new Date(log.request_timestamp).toLocaleString()}
                            </span>
                            {log.processing_time_ms && (
                              <span className="flex items-center gap-1">
                                <Timer className="h-3 w-3" />
                                {log.processing_time_ms}ms
                              </span>
                            )}
                          </div>
                          {log.error_message && (
                            <p className="text-sm text-red-600 mt-1">{log.error_message}</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-semibold">{formatNumber(log.tokens_used)}</div>
                        <div className="text-sm text-muted-foreground">tokens</div>
                        <Badge variant={log.success ? "default" : "destructive"} className="mt-1">
                          {log.success ? "Success" : "Failed"}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8">
                    <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No Request Logs Found</h3>
                    <p className="text-muted-foreground">
                      {selectedUserId ?
                        'This user has no AI requests in the selected time range.' :
                        'No AI requests found in the selected time range.'
                      }
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Token Distribution</CardTitle>
                <CardDescription>Token usage across different AI operations</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {(data.operationStats || []).slice(0, 5).map((operation, index) => {
                    const percentage = data.summary?.totalTokens ?
                      (operation.total_tokens / data.summary.totalTokens) * 100 : 0
                    return (
                      <div key={operation.operation_type} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{getOperationDisplayName(operation.operation_type)}</span>
                          <span className="text-muted-foreground">{percentage.toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div
                            className="bg-primary h-2 rounded-full transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{formatNumber(operation.total_tokens)} tokens</span>
                          <span>{operation.request_count} requests</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Success Rate Analysis</CardTitle>
                <CardDescription>Performance metrics by operation type</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {(data.operationStats || []).slice(0, 5).map((operation) => {
                    const successRate = Math.round(operation.success_rate * 100)
                    return (
                      <div key={operation.operation_type} className="flex items-center justify-between p-3 border rounded">
                        <div>
                          <div className="font-medium text-sm">{getOperationDisplayName(operation.operation_type)}</div>
                          <div className="text-xs text-muted-foreground">
                            {operation.request_count} requests • avg {Math.round(operation.avg_tokens_per_request)} tokens
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant={successRate >= 95 ? "default" : successRate >= 80 ? "secondary" : "destructive"}>
                            {successRate}%
                          </Badge>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>User Activity Heatmap</CardTitle>
                <CardDescription>Top users by activity level</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(data.topUsers || []).slice(0, 8).map((user, index) => {
                    const activityLevel = data.topUsers ?
                      (user.total_tokens / data.topUsers[0]?.total_tokens) * 100 : 0
                    return (
                      <div key={user.email} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="w-6 h-6 rounded-full p-0 flex items-center justify-center text-xs">
                              {index + 1}
                            </Badge>
                            <span className="font-medium truncate">{user.name || user.email}</span>
                          </div>
                          <span className="text-muted-foreground">{formatNumber(user.total_tokens)}</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5">
                          <div
                            className="bg-gradient-to-r from-blue-500 to-purple-500 h-1.5 rounded-full transition-all"
                            style={{ width: `${activityLevel}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cost Analysis</CardTitle>
                <CardDescription>Estimated costs and efficiency metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-muted/50 rounded">
                      <div className="text-2xl font-bold text-green-600">
                        ${((data.summary?.totalTokens || 0) * 0.0001).toFixed(4)}
                      </div>
                      <div className="text-xs text-muted-foreground">Estimated Cost</div>
                    </div>
                    <div className="text-center p-3 bg-muted/50 rounded">
                      <div className="text-2xl font-bold text-blue-600">
                        ${(((data.summary?.totalTokens || 0) * 0.0001) / Math.max(data.summary?.totalRequests || 1, 1)).toFixed(6)}
                      </div>
                      <div className="text-xs text-muted-foreground">Cost per Request</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Efficiency Score</span>
                      <Badge variant="default">
                        {data.summary?.avgSuccessRate && data.summary.avgSuccessRate > 90 ? 'Excellent' :
                         data.summary?.avgSuccessRate && data.summary.avgSuccessRate > 75 ? 'Good' : 'Fair'}
                      </Badge>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Peak Usage Operation</span>
                      <span className="font-medium">
                        {data.operationStats?.[0] ? getOperationDisplayName(data.operationStats[0].operation_type) : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Average Processing</span>
                      <span className="font-medium">~2.5s</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="hybrid" className="space-y-4">
          {hybridLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : hybridAnalytics ? (
            <div className="space-y-6">
              {/* Hybrid Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Combined Metrics</CardTitle>
                    <Link className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{formatNumber(hybridAnalytics.combined.totalTokens)}</div>
                    <p className="text-xs text-muted-foreground">
                      Total tokens across systems
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Database Analytics</CardTitle>
                    <Database className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {hybridAnalytics.database ? formatNumber(hybridAnalytics.database.totalTokens) : '0'}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Database tracked tokens
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">LangSmith Analytics</CardTitle>
                    <Globe className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {hybridAnalytics.langsmith ? formatNumber(hybridAnalytics.langsmith.totalTokens) : '0'}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      LangSmith tracked tokens
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Advanced Metrics</CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {hybridAnalytics.combined.advancedMetrics ?
                        `${Math.round(hybridAnalytics.combined.advancedMetrics.averageLatency)}ms` :
                        'N/A'
                      }
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Average latency
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* System Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Database className="h-5 w-5 text-green-600" />
                      Database System
                    </CardTitle>
                    <CardDescription>Local database tracking metrics</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {hybridAnalytics.database ? (
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Total Requests</span>
                          <span className="font-medium">{hybridAnalytics.database.totalRequests}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Success Rate</span>
                          <span className="font-medium">{hybridAnalytics.database.successRate}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Total Cost</span>
                          <span className="font-medium">${hybridAnalytics.database.totalCost?.toFixed(4) || '0.0000'}</span>
                        </div>
                        <div className="mt-4">
                          <div className="text-sm font-medium mb-2">Operation Breakdown</div>
                          {Object.entries(hybridAnalytics.combined.operationBreakdown.database).slice(0, 3).map(([op, count]) => (
                            <div key={op} className="flex justify-between text-xs">
                              <span>{getOperationDisplayName(op)}</span>
                              <span>{count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground">
                        No database analytics available
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Globe className="h-5 w-5 text-blue-600" />
                      LangSmith System
                    </CardTitle>
                    <CardDescription>External LangSmith tracking metrics</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {hybridAnalytics.combined.langsmithEnabled && hybridAnalytics.langsmith ? (
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Total Runs</span>
                          <span className="font-medium">{hybridAnalytics.langsmith.totalRuns}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Success Rate</span>
                          <span className="font-medium">{hybridAnalytics.langsmith.successRate?.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Avg Latency</span>
                          <span className="font-medium">{Math.round(hybridAnalytics.langsmith.averageLatency)}ms</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-muted-foreground">Error Rate</span>
                          <span className="font-medium">{hybridAnalytics.langsmith.errorRate?.toFixed(1)}%</span>
                        </div>
                        {hybridAnalytics.combined.dashboardLinks.langsmith && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full mt-4"
                            onClick={() => window.open(hybridAnalytics.combined.dashboardLinks.langsmith, '_blank')}
                          >
                            <ExternalLink className="h-4 w-4 mr-2" />
                            View Full Dashboard
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground space-y-2">
                        <div>LangSmith tracking not enabled</div>
                        <div className="text-xs">
                          {hybridAnalytics.combined.langsmithEnabled ?
                            'No data available for selected time range' :
                            'Configure LANGSMITH_API_KEY to enable advanced tracking'
                          }
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Advanced Analytics (LangSmith Only) */}
              {hybridAnalytics.combined.advancedMetrics && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-purple-600" />
                      Advanced Analytics
                    </CardTitle>
                    <CardDescription>Enhanced metrics available through LangSmith integration</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-medium mb-3">Performance Metrics</h4>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Average Latency</span>
                            <span className="font-medium">{Math.round(hybridAnalytics.combined.advancedMetrics.averageLatency)}ms</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-muted-foreground">Error Rate</span>
                            <span className="font-medium">{hybridAnalytics.combined.advancedMetrics.errorRate.toFixed(2)}%</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <h4 className="font-medium mb-3">Recent Errors</h4>
                        {hybridAnalytics.combined.advancedMetrics.recentErrors.length > 0 ? (
                          <div className="space-y-2 max-h-32 overflow-y-auto">
                            {hybridAnalytics.combined.advancedMetrics.recentErrors.slice(0, 3).map((error, index) => (
                              <div key={index} className="text-xs p-2 bg-red-50 border border-red-200 rounded">
                                <div className="font-medium">{error.operation}</div>
                                <div className="text-red-600 truncate">{error.error}</div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-green-600">No recent errors</div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Refresh Button */}
              <div className="flex justify-center">
                <Button
                  onClick={fetchHybridAnalytics}
                  disabled={hybridLoading}
                  variant="outline"
                >
                  {hybridLoading ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Refresh Hybrid Analytics
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Hybrid Analytics Unavailable</h3>
              <p className="text-muted-foreground mb-4">
                Failed to load hybrid analytics data. Please check your configuration.
              </p>
              <Button onClick={fetchHybridAnalytics} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
      </div>
    </DashboardLayout>
  )
}