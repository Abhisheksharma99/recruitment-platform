'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  TrendingUp,
  TrendingDown,
  Users,
  Database,
  Zap,
  Download,
  Activity,
  RefreshCw,
  Bell,
  Settings,
  BarChart3,
  PieChart,
  Calendar,
  DollarSign
} from 'lucide-react'

interface UsageMetrics {
  leads: {
    total: number
    created_this_month: number
    active: number
    qualified: number
    converted: number
  }
  campaigns: {
    total: number
    active: number
    completed: number
    success_rate: number
  }
  exports: {
    total_this_month: number
    remaining: number
  }
  ai_operations: {
    total_this_month: number
    remaining: number
    cost_estimate: number
  }
  storage: {
    total_records: number
    estimated_size_mb: number
  }
  activities: {
    total_this_month: number
    emails_sent: number
    calls_made: number
    meetings_scheduled: number
  }
}

interface UsageAlert {
  id: string
  alertType: 'quota_warning' | 'quota_exceeded' | 'performance_issue' | 'security_alert'
  category: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  title: string
  message: string
  threshold: number
  currentValue: number
  isActive: boolean
  acknowledged: boolean
  createdAt: string
}

export default function TenantUsageMonitoringDashboard() {
  const [usage, setUsage] = useState<UsageMetrics | null>(null)
  const [alerts, setAlerts] = useState<UsageAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [alertsLoading, setAlertsLoading] = useState(false)
  const [selectedTimeframe, setSelectedTimeframe] = useState('month')

  const fetchUsageData = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tenant/usage?period=${selectedTimeframe}&detailed=true`)
      if (response.ok) {
        const data = await response.json()
        setUsage(data.usage)
      } else {
        toast.error('Failed to fetch usage data')
      }
    } catch (error) {
      console.error('Error fetching usage data:', error)
      toast.error('Error loading usage metrics')
    } finally {
      setLoading(false)
    }
  }

  const fetchAlerts = async () => {
    try {
      setAlertsLoading(true)
      const response = await fetch('/api/tenant/alerts')
      if (response.ok) {
        const data = await response.json()
        setAlerts(data.alerts)
      }
    } catch (error) {
      console.error('Error fetching alerts:', error)
    } finally {
      setAlertsLoading(false)
    }
  }

  const acknowledgeAlert = async (alertId: string) => {
    try {
      const response = await fetch('/api/tenant/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'acknowledge', alertId })
      })

      if (response.ok) {
        setAlerts(prev => prev.map(alert =>
          alert.id === alertId ? { ...alert, acknowledged: true } : alert
        ))
        toast.success('Alert acknowledged')
      }
    } catch (error) {
      toast.error('Failed to acknowledge alert')
    }
  }

  useEffect(() => {
    fetchUsageData()
    fetchAlerts()
  }, [selectedTimeframe])

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive'
      case 'high': return 'destructive'
      case 'medium': return 'default'
      case 'low': return 'secondary'
      default: return 'default'
    }
  }

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'text-red-600'
    if (percentage >= 70) return 'text-yellow-600'
    return 'text-green-600'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!usage) return null

  const activeAlerts = alerts.filter(alert => alert.isActive && !alert.acknowledged)
  const criticalAlerts = activeAlerts.filter(alert => alert.severity === 'critical')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Usage Monitoring</h1>
          <p className="text-muted-foreground">
            Monitor your tenant's resource usage and performance metrics
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchUsageData}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
        </div>
      </div>

      {/* Critical Alerts Banner */}
      {criticalAlerts.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Critical Alerts ({criticalAlerts.length})</AlertTitle>
          <AlertDescription>
            You have {criticalAlerts.length} critical alerts that require immediate attention.
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="alerts" className="relative">
            Alerts
            {activeAlerts.length > 0 && (
              <Badge variant="destructive" className="ml-2 h-5 w-5 rounded-full p-0 text-xs">
                {activeAlerts.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Usage Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Leads Usage */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{usage.leads.total.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">
                  +{usage.leads.created_this_month} this month
                </p>
                <div className="mt-2">
                  <div className="flex justify-between text-xs">
                    <span>Active: {usage.leads.active}</span>
                    <span>Qualified: {usage.leads.qualified}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* AI Operations */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">AI Operations</CardTitle>
                <Zap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{usage.ai_operations.total_this_month}</div>
                <p className="text-xs text-muted-foreground">
                  {usage.ai_operations.remaining} remaining
                </p>
                <div className="mt-2">
                  <Progress value={(usage.ai_operations.total_this_month / (usage.ai_operations.total_this_month + usage.ai_operations.remaining)) * 100} />
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Est. cost: ${usage.ai_operations.cost_estimate.toFixed(2)}
                </p>
              </CardContent>
            </Card>

            {/* Storage */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Storage</CardTitle>
                <Database className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{usage.storage.total_records.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">
                  {usage.storage.estimated_size_mb} MB used
                </p>
              </CardContent>
            </Card>

            {/* Activities */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Activities</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{usage.activities.total_this_month}</div>
                <p className="text-xs text-muted-foreground">This month</p>
                <div className="mt-2 text-xs">
                  <div>Emails: {usage.activities.emails_sent}</div>
                  <div>Calls: {usage.activities.calls_made}</div>
                  <div>Meetings: {usage.activities.meetings_scheduled}</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Usage Metrics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Campaign Performance */}
            <Card>
              <CardHeader>
                <CardTitle>Campaign Performance</CardTitle>
                <CardDescription>Overview of your campaign metrics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span>Total Campaigns</span>
                  <span className="font-semibold">{usage.campaigns.total}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Active</span>
                  <span className="font-semibold text-green-600">{usage.campaigns.active}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Completed</span>
                  <span className="font-semibold">{usage.campaigns.completed}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span>Success Rate</span>
                  <Badge variant={usage.campaigns.success_rate > 15 ? "default" : "secondary"}>
                    {usage.campaigns.success_rate.toFixed(1)}%
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Export Usage */}
            <Card>
              <CardHeader>
                <CardTitle>Export Usage</CardTitle>
                <CardDescription>Monthly export quota and usage</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span>Used This Month</span>
                  <span className="font-semibold">{usage.exports.total_this_month}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Remaining</span>
                  <span className={`font-semibold ${usage.exports.remaining < 10 ? 'text-red-600' : 'text-green-600'}`}>
                    {usage.exports.remaining}
                  </span>
                </div>
                <Progress
                  value={(usage.exports.total_this_month / (usage.exports.total_this_month + usage.exports.remaining)) * 100}
                  className="mt-2"
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="alerts" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Active Alerts</h3>
            <Button variant="outline" onClick={fetchAlerts} disabled={alertsLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${alertsLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>

          {activeAlerts.length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <div className="text-center">
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold">No Active Alerts</h3>
                  <p className="text-muted-foreground">All systems are operating normally</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {activeAlerts.map((alert) => (
                <Alert key={alert.id} variant={alert.severity === 'critical' || alert.severity === 'high' ? 'destructive' : 'default'}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      {alert.severity === 'critical' ? (
                        <XCircle className="h-5 w-5 text-red-500 mt-0.5" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-yellow-500 mt-0.5" />
                      )}
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <AlertTitle className="text-sm font-semibold">{alert.title}</AlertTitle>
                          <Badge variant={getSeverityColor(alert.severity) as any}>
                            {alert.severity}
                          </Badge>
                        </div>
                        <AlertDescription className="text-sm">
                          {alert.message}
                        </AlertDescription>
                        <p className="text-xs text-muted-foreground">
                          {new Date(alert.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => acknowledgeAlert(alert.id)}
                    >
                      Acknowledge
                    </Button>
                  </div>
                </Alert>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Detailed Analytics</CardTitle>
              <CardDescription>Coming soon - Advanced analytics and insights</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-center py-8">
              <div className="text-center">
                <BarChart3 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold">Advanced Analytics</h3>
                <p className="text-muted-foreground mb-4">
                  Detailed charts and insights will be available here
                </p>
                <Button variant="outline">
                  <PieChart className="h-4 w-4 mr-2" />
                  View Full Analytics
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}