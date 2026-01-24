"use client"

import React, { useState, useEffect } from 'react'
import { Brain, TrendingUp, Users, Clock, DollarSign, Activity, Download, RefreshCw, Calendar, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/use-toast'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'

interface AIUsageAnalyticsProps {
  className?: string
}

interface AIUsageStats {
  totalRequests: number
  totalTokens: number
  totalCost: number
  successRate: number
  avgProcessingTime: number
  operationsBreakdown: Record<string, number>
  agentsBreakdown: Record<string, number>
}

interface AIUsageData {
  tenantStats: AIUsageStats
  userStats?: AIUsageStats
  topUsers: Array<{
    userId: string
    totalTokens: number
    totalRequests: number
    totalCost: number
  }>
  recentLogs: Array<{
    id: string
    userId: string
    operationType: string
    agentType: string
    tokensUsed: number
    success: boolean
    timestamp: string
  }>
  summary: {
    totalRequests: number
    totalTokens: number
    totalCost: number
    successRate: number
    avgProcessingTime: number
    costPerToken: number
    requestsPerDay: number
  }
}

export default function AIUsageAnalytics({ className = '' }: AIUsageAnalyticsProps) {
  const { toast } = useToast()
  const [data, setData] = useState<AIUsageData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  })

  const fetchAnalytics = async (showToast = false) => {
    try {
      if (showToast) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      const params = new URLSearchParams({
        startDate: new Date(dateRange.startDate).toISOString(),
        endDate: new Date(dateRange.endDate + 'T23:59:59').toISOString(),
        limit: '100'
      })

      const response = await fetch(`/api/admin/ai-usage-analytics?${params}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch analytics')
      }

      const result = await response.json()
      setData(result)

      if (showToast) {
        toast({
          title: "Analytics Refreshed",
          description: `Updated data for ${result.summary.totalRequests} requests`
        })
      }
    } catch (error: any) {
      console.error('Error fetching AI usage analytics:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to load AI usage analytics",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const runMaintenance = async (action: string) => {
    try {
      const response = await fetch('/api/admin/ai-usage-analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Maintenance failed')
      }

      const result = await response.json()
      toast({
        title: "Maintenance Completed",
        description: result.message
      })

      // Refresh data after maintenance
      fetchAnalytics()
    } catch (error: any) {
      toast({
        title: "Maintenance Failed",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  const exportAnalytics = () => {
    if (!data) return

    const csvData = [
      ['Metric', 'Value'],
      ['Total Requests', data.summary.totalRequests],
      ['Total Tokens', data.summary.totalTokens],
      ['Total Cost', `$${data.summary.totalCost.toFixed(4)}`],
      ['Success Rate', `${data.summary.successRate}%`],
      ['Avg Processing Time', `${data.summary.avgProcessingTime}ms`],
      ['Cost Per Token', `$${data.summary.costPerToken.toFixed(6)}`],
      ['Requests Per Day', data.summary.requestsPerDay.toFixed(1)],
    ]

    const csvContent = csvData.map(row => row.join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `ai-usage-analytics-${dateRange.startDate}-to-${dateRange.endDate}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    toast({
      title: "Export Successful",
      description: "AI usage analytics exported to CSV"
    })
  }

  useEffect(() => {
    fetchAnalytics()
  }, [dateRange])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 4
    }).format(amount)
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <AlertTriangle className="h-12 w-12 mx-auto mb-4" />
        <h3 className="text-lg font-medium mb-2">No Data Available</h3>
        <p>Failed to load AI usage analytics.</p>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">AI Usage Analytics</h1>
          <p className="text-muted-foreground">
            Monitor AI token usage, costs, and performance metrics
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exportAnalytics}
          >
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => runMaintenance('full_maintenance')}
          >
            <Activity className="h-4 w-4 mr-2" />
            Run Maintenance
          </Button>
        </div>
      </div>

      {/* Date Range Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="text-sm font-medium mb-2 block">Start Date</label>
              <Input
                type="date"
                value={dateRange.startDate}
                onChange={(e) => setDateRange(prev => ({ ...prev, startDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">End Date</label>
              <Input
                type="date"
                value={dateRange.endDate}
                onChange={(e) => setDateRange(prev => ({ ...prev, endDate: e.target.value }))}
              />
            </div>
            <div className="text-sm text-muted-foreground flex items-center">
              <Calendar className="h-4 w-4 mr-2" />
              {Math.ceil((new Date(dateRange.endDate).getTime() - new Date(dateRange.startDate).getTime()) / (24 * 60 * 60 * 1000))} days
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <Brain className="h-8 w-8 text-blue-600" />
              <div>
                <p className="text-2xl font-bold">{formatNumber(data.summary.totalTokens)}</p>
                <p className="text-xs text-muted-foreground">Total Tokens</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <DollarSign className="h-8 w-8 text-green-600" />
              <div>
                <p className="text-2xl font-bold">{formatCurrency(data.summary.totalCost)}</p>
                <p className="text-xs text-muted-foreground">Total Cost</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <TrendingUp className="h-8 w-8 text-orange-600" />
              <div>
                <p className="text-2xl font-bold">{formatNumber(data.summary.totalRequests)}</p>
                <p className="text-xs text-muted-foreground">Total Requests</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <Clock className="h-8 w-8 text-purple-600" />
              <div>
                <p className="text-2xl font-bold">{data.summary.successRate.toFixed(1)}%</p>
                <p className="text-xs text-muted-foreground">Success Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="operations">Operations</TabsTrigger>
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="users">Top Users</TabsTrigger>
          <TabsTrigger value="logs">Recent Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm">Avg Processing Time</span>
                  <span className="font-medium">{data.summary.avgProcessingTime}ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Requests/Day</span>
                  <span className="font-medium">{data.summary.requestsPerDay.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Cost/Token</span>
                  <span className="font-medium">{formatCurrency(data.summary.costPerToken)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Efficiency</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm">Tokens/Request</span>
                  <span className="font-medium">
                    {(data.summary.totalTokens / Math.max(1, data.summary.totalRequests)).toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Cost/Request</span>
                  <span className="font-medium">
                    {formatCurrency(data.summary.totalCost / Math.max(1, data.summary.totalRequests))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm">Success Rate</span>
                  <Badge variant={data.summary.successRate >= 95 ? "default" : "destructive"}>
                    {data.summary.successRate.toFixed(1)}%
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => runMaintenance('update_summaries')}
                >
                  Update Summaries
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => runMaintenance('cleanup_logs')}
                >
                  Cleanup Old Logs
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={exportAnalytics}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export Data
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="operations">
          <Card>
            <CardHeader>
              <CardTitle>Operations Breakdown</CardTitle>
              <CardDescription>AI usage by operation type</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Object.entries(data.tenantStats.operationsBreakdown).map(([operation, count]) => (
                  <div key={operation} className="flex justify-between items-center">
                    <span className="text-sm">{operation}</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-32 bg-secondary rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full"
                          style={{
                            width: `${(count / Math.max(...Object.values(data.tenantStats.operationsBreakdown))) * 100}%`
                          }}
                        ></div>
                      </div>
                      <span className="font-medium w-12 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="agents">
          <Card>
            <CardHeader>
              <CardTitle>Agents Breakdown</CardTitle>
              <CardDescription>AI usage by agent type</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Object.entries(data.tenantStats.agentsBreakdown).map(([agent, count]) => (
                  <div key={agent} className="flex justify-between items-center">
                    <span className="text-sm">{agent}</span>
                    <div className="flex items-center space-x-2">
                      <div className="w-32 bg-secondary rounded-full h-2">
                        <div
                          className="bg-orange-500 h-2 rounded-full"
                          style={{
                            width: `${(count / Math.max(...Object.values(data.tenantStats.agentsBreakdown))) * 100}%`
                          }}
                        ></div>
                      </div>
                      <span className="font-medium w-12 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>Top Users by Token Usage</CardTitle>
              <CardDescription>Users consuming the most AI tokens</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveTable
                columns={createColumns<typeof data.topUsers[number]>([
                  {
                    key: 'userId',
                    label: 'User ID',
                    mobileOrder: 1,
                    render: (user) => <span className="font-medium">{user.userId}</span>
                  },
                  {
                    key: 'tokens',
                    label: 'Tokens',
                    mobileOrder: 2,
                    render: (user) => formatNumber(user.totalTokens)
                  },
                  {
                    key: 'requests',
                    label: 'Requests',
                    mobileOrder: 3,
                    render: (user) => formatNumber(user.totalRequests)
                  },
                  {
                    key: 'cost',
                    label: 'Cost',
                    mobileOrder: 4,
                    render: (user) => formatCurrency(user.totalCost)
                  }
                ])}
                data={data.topUsers}
                getRowKey={(user) => user.userId}
                mobileCardTitle={(user) => user.userId}
                mobileCardSubtitle={(user) => formatNumber(user.totalTokens) + ' tokens'}
                emptyMessage="No user data available"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity Logs</CardTitle>
              <CardDescription>Latest AI usage events</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveTable
                columns={createColumns<typeof data.recentLogs[number]>([
                  {
                    key: 'time',
                    label: 'Time',
                    mobileOrder: 1,
                    render: (log) => (
                      <span className="text-xs">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    )
                  },
                  {
                    key: 'user',
                    label: 'User',
                    mobileOrder: 2,
                    render: (log) => <span className="text-xs">{log.userId}</span>
                  },
                  {
                    key: 'operation',
                    label: 'Operation',
                    mobileOrder: 3,
                    render: (log) => <span className="text-xs">{log.operationType}</span>
                  },
                  {
                    key: 'agent',
                    label: 'Agent',
                    mobileOrder: 4,
                    render: (log) => <span className="text-xs">{log.agentType || 'N/A'}</span>
                  },
                  {
                    key: 'tokens',
                    label: 'Tokens',
                    mobileOrder: 5,
                    render: (log) => formatNumber(log.tokensUsed)
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    mobileOrder: 6,
                    render: (log) => (
                      <Badge variant={log.success ? "default" : "destructive"}>
                        {log.success ? "Success" : "Failed"}
                      </Badge>
                    )
                  }
                ])}
                data={data.recentLogs}
                getRowKey={(log) => log.id}
                mobileCardTitle={(log) => log.operationType}
                mobileCardSubtitle={(log) => log.userId}
                emptyMessage="No activity logs available"
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}