"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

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

// KPI strip cell borders: 2-col grid below lg, 4-col at lg+
const kpiCellClass = [
  "p-4",
  "p-4 border-l border-border-subtle",
  "p-4 border-t lg:border-t-0 lg:border-l border-border-subtle",
  "p-4 border-t lg:border-t-0 border-l border-border-subtle",
]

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
    const color = growth >= 0 ? "text-success" : "text-destructive"
    return (
      <span className={color}>
        {sign}
        {growth}%
      </span>
    )
  }

  const featureBar = (label: string, value: number) => (
    <div>
      <div className="flex justify-between text-[13px] text-foreground">
        <span>{label}</span>
        <span className="tabular-nums text-muted-foreground">{value}%</span>
      </div>
      <div className="w-full bg-surface-subtle rounded-full h-1.5 mt-1.5">
        <div className="bg-primary h-1.5 rounded-full" style={{ width: `${value}%` }}></div>
      </div>
    </div>
  )

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    )
  }

  if (!analytics) {
    return <div>Failed to load analytics data</div>
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title text-foreground">Platform analytics</h1>
          <p className="text-meta text-muted-foreground mt-0.5">
            Revenue, adoption and usage across all tenants
          </p>
        </div>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-40 h-8 text-[12.5px] rounded-md">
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
          {/* Key metrics KPI strip */}
          <div className="rounded-lg border bg-card grid grid-cols-2 lg:grid-cols-4">
            <div className={kpiCellClass[0]}>
              <p className="table-header-micro text-faint">Total revenue</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                ${analytics.overview.totalRevenue.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">
                {formatGrowth(analytics.overview.revenueGrowth)} vs last period
              </p>
            </div>
            <div className={kpiCellClass[1]}>
              <p className="table-header-micro text-faint">Tenants</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.overview.totalTenants}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">
                {formatGrowth(analytics.overview.tenantGrowth)} vs last period
              </p>
            </div>
            <div className={kpiCellClass[2]}>
              <p className="table-header-micro text-faint">Total users</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.overview.totalUsers.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">
                {formatGrowth(analytics.overview.userGrowth)} vs last period
              </p>
            </div>
            <div className={kpiCellClass[3]}>
              <p className="table-header-micro text-faint">Active users</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.overview?.activeUsers?.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">
                {formatGrowth(analytics.overview.activeUserGrowth)} vs last period
              </p>
            </div>
          </div>

          {/* Tenant metrics KPI strip */}
          <div className="rounded-lg border bg-card grid grid-cols-2 lg:grid-cols-4">
            <div className={kpiCellClass[0]}>
              <p className="table-header-micro text-faint">Avg users / tenant</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.tenantMetrics.averageUsersPerTenant}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Across active tenants</p>
            </div>
            <div className={kpiCellClass[1]}>
              <p className="table-header-micro text-faint">Avg jobs / tenant</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.tenantMetrics.averageJobsPerTenant}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Across active tenants</p>
            </div>
            <div className={kpiCellClass[2]}>
              <p className="table-header-micro text-faint">Retention rate</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.tenantMetrics.tenantRetentionRate}%
              </p>
              <p className="text-meta text-success mt-0.5">Tenants retained</p>
            </div>
            <div className={kpiCellClass[3]}>
              <p className="table-header-micro text-faint">Churn rate</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.tenantMetrics.churnRate}%
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Tenants churned</p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="usage" className="space-y-6">
          <div className="rounded-lg border bg-card grid grid-cols-2 lg:grid-cols-4">
            <div className={kpiCellClass[0]}>
              <p className="table-header-micro text-faint">Jobs posted</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.usage?.jobsPosted?.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Across all tenants</p>
            </div>
            <div className={kpiCellClass[1]}>
              <p className="table-header-micro text-faint">Tests assigned</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.usage?.testsAssigned?.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Assigned to candidates</p>
            </div>
            <div className={kpiCellClass[2]}>
              <p className="table-header-micro text-faint">Applications</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.usage?.applicationsReceived?.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Received in period</p>
            </div>
            <div className={kpiCellClass[3]}>
              <p className="table-header-micro text-faint">Interviews</p>
              <p className="text-xl font-semibold text-foreground mt-1 tabular-nums">
                {analytics.usage?.interviewsScheduled?.toLocaleString()}
              </p>
              <p className="text-meta text-muted-foreground mt-0.5">Scheduled in period</p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="features" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="rounded-lg bg-card">
              <div className="section-header border-b px-4 py-2.5 text-foreground">Feature adoption</div>
              <CardContent className="p-4 space-y-4">
                <p className="text-meta text-muted-foreground -mt-1">Percentage of tenants using each feature</p>
                {featureBar("AI Resume Matching", analytics?.featureUsage?.aiMatching ?? 0)}
                {featureBar("Video Interviews", analytics.featureUsage?.videoInterviews ?? 0)}
                {featureBar("Advanced Analytics", analytics.featureUsage?.advancedAnalytics ?? 0)}
                {featureBar("Custom Branding", analytics.featureUsage?.customBranding ?? 0)}
              </CardContent>
            </Card>

            <Card className="rounded-lg bg-card">
              <div className="section-header border-b px-4 py-2.5 text-foreground">Platform health</div>
              <CardContent className="p-4">
                <p className="text-meta text-muted-foreground mb-3">Key performance indicators</p>
                <div className="divide-y divide-border-subtle">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[13px] text-foreground">System uptime</span>
                    <span className="text-[13px] tabular-nums font-medium text-success">99.9%</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[13px] text-foreground">Average response time</span>
                    <span className="text-[13px] tabular-nums font-medium text-foreground">245ms</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[13px] text-foreground">Error rate</span>
                    <span className="text-[13px] tabular-nums font-medium text-success">0.02%</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-[13px] text-foreground">Data storage used</span>
                    <span className="text-[13px] tabular-nums font-medium text-warning">2.4TB</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
