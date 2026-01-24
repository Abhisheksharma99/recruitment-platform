"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { BarChart3, TrendingUp, Users, Building2, DollarSign, Activity, Calendar, Target, Globe } from "lucide-react"

interface AnalyticsData {
  overview: {
    totalRevenue: number
    revenueGrowth: number
    totalTenants: number
    tenantGrowth: number
    totalUsers: number
    userGrowth: number
    activeUsers: number
    activeUserGrowth: number
  }
  usage: {
    jobsPosted: number
    testsAssigned: number
    applicationsReceived: number
    interviewsScheduled: number
  }
  tenantMetrics: {
    averageUsersPerTenant: number
    averageJobsPerTenant: number
    tenantRetentionRate: number
    churnRate: number
  }
  featureUsage: {
    aiMatching: number
    videoInterviews: number
    advancedAnalytics: number
    customBranding: number
  }
}

export function SuperAdminAnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [timeRange, setTimeRange] = useState("30d")

  useEffect(() => {
    fetchAnalytics()
  }, [timeRange])

  const fetchAnalytics = async () => {
    try {
      // Extract number from timeRange (e.g., "30d" -> "30")
      const days = timeRange.replace(/[^0-9]/g, '')
      const response = await fetch(`/api/super-admin/analytics/realtime?timeRange=${days}`, {
        credentials: 'include'
      })
      const data = await response.json()

      // Map real-time API data to component format
      const mappedData: AnalyticsData = {
        overview: {
          totalRevenue: parseFloat(data.revenueStats.monthlyRevenue),
          revenueGrowth: data.revenueStats.growth,
          totalTenants: data.tenantStats.total,
          tenantGrowth: data.tenantStats.growth,
          totalUsers: data.userStats.total,
          userGrowth: data.userStats.growth,
          activeUsers: data.userStats.activeLast30Days,
          activeUserGrowth: data.userStats.growth
        },
        usage: {
          jobsPosted: data.jobStats.total,
          testsAssigned: data.testStats.total,
          applicationsReceived: data.applicationStats.total,
          interviewsScheduled: data.interviewStats.total
        },
        tenantMetrics: {
          averageUsersPerTenant: parseFloat(data.growthMetrics.avgUsersPerTenant),
          averageJobsPerTenant: parseFloat(data.growthMetrics.avgJobsPerTenant),
          tenantRetentionRate: parseFloat(data.growthMetrics.retentionRate),
          churnRate: parseFloat(data.growthMetrics.churnRate)
        },
        featureUsage: {
          aiMatching: data.featureAdoption[0]?.adoptionRate ? parseFloat(data.featureAdoption[0].adoptionRate) : 0,
          videoInterviews: data.featureAdoption[1]?.adoptionRate ? parseFloat(data.featureAdoption[1].adoptionRate) : 0,
          advancedAnalytics: data.featureAdoption[2]?.adoptionRate ? parseFloat(data.featureAdoption[2].adoptionRate) : 0,
          customBranding: data.featureAdoption[3]?.adoptionRate ? parseFloat(data.featureAdoption[3].adoptionRate) : 0
        }
      }

      setAnalytics(mappedData)
    } catch (error) {
      console.error("Failed to fetch analytics:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatGrowth = (growth: number) => {
    const sign = growth >= 0 ? "+" : ""
    const color = growth >= 0 ? "text-green-600" : "text-red-600"
    return (
      <span className={color}>
        {sign}
        {growth}%
      </span>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!analytics) {
    return <div>Failed to load analytics data</div>
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Platform Analytics</h1>
          <p className="text-gray-600 dark:text-gray-400">Comprehensive insights into platform performance</p>
        </div>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="1y">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <DollarSign className="h-8 w-8 text-green-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      ${analytics.overview.totalRevenue.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatGrowth(analytics.overview.revenueGrowth)} from last period
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <Building2 className="h-8 w-8 text-blue-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Tenants</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.overview.totalTenants}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatGrowth(analytics.overview.tenantGrowth)} from last period
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <Users className="h-8 w-8 text-purple-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Users</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.overview.totalUsers.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatGrowth(analytics.overview.userGrowth)} from last period
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <Activity className="h-8 w-8 text-orange-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Active Users</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.overview?.activeUsers?.toLocaleString()}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatGrowth(analytics.overview.activeUserGrowth)} from last period
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tenant Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <Target className="h-8 w-8 text-green-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Avg Users/Tenant</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.tenantMetrics.averageUsersPerTenant}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <BarChart3 className="h-8 w-8 text-blue-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Avg Jobs/Tenant</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.tenantMetrics.averageJobsPerTenant}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <TrendingUp className="h-8 w-8 text-green-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Retention Rate</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.tenantMetrics.tenantRetentionRate}%
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <Globe className="h-8 w-8 text-red-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Churn Rate</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {analytics.tenantMetrics.churnRate}%
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="usage" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <BarChart3 className="h-5 w-5 mr-2" />
                  Jobs Posted
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl sm:text-3xl font-bold">{analytics.usage?.jobsPosted?.toLocaleString()}</p>
                <p className="text-sm text-gray-600">Total jobs posted across all tenants</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Target className="h-5 w-5 mr-2" />
                  Tests Assigned
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl sm:text-3xl font-bold">{analytics.usage?.testsAssigned?.toLocaleString()}</p>
                <p className="text-sm text-gray-600">Total tests assigned to candidates</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Users className="h-5 w-5 mr-2" />
                  Applications
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl sm:text-3xl font-bold">{analytics.usage?.applicationsReceived?.toLocaleString()}</p>
                <p className="text-sm text-gray-600">Total applications received</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Calendar className="h-5 w-5 mr-2" />
                  Interviews
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl sm:text-3xl font-bold">{analytics.usage?.interviewsScheduled?.toLocaleString()}</p>
                <p className="text-sm text-gray-600">Total interviews scheduled</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="features" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Feature Adoption</CardTitle>
                <CardDescription>Percentage of tenants using each feature</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm">
                    <span>AI Resume Matching</span>
                    <span>{analytics?.featureUsage?.aiMatching}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-blue-600 h-2 rounded-full"
                      style={{ width: `${analytics.featureUsage.aiMatching}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm">
                    <span>Video Interviews</span>
                    <span>{analytics.featureUsage?.videoInterviews}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-green-600 h-2 rounded-full"
                      style={{ width: `${analytics.featureUsage?.videoInterviews}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm">
                    <span>Advanced Analytics</span>
                    <span>{analytics.featureUsage?.advancedAnalytics}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-purple-600 h-2 rounded-full"
                      style={{ width: `${analytics.featureUsage?.advancedAnalytics}%` }}
                    ></div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm">
                    <span>Custom Branding</span>
                    <span>{analytics.featureUsage?.customBranding}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                    <div
                      className="bg-orange-600 h-2 rounded-full"
                      style={{ width: `${analytics.featureUsage?.customBranding}%` }}
                    ></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Platform Health</CardTitle>
                <CardDescription>Key performance indicators</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">System Uptime</span>
                  <span className="text-sm text-green-600 font-medium">99.9%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Average Response Time</span>
                  <span className="text-sm text-blue-600 font-medium">245ms</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Error Rate</span>
                  <span className="text-sm text-green-600 font-medium">0.02%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Data Storage Used</span>
                  <span className="text-sm text-orange-600 font-medium">2.4TB</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
