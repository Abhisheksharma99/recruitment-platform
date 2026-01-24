"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Activity,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  Monitor,
  Search,
  Shield,
  User,
  Clock,
  AlertCircle
} from "lucide-react"
import { format } from "date-fns"

interface Activity {
  id: string
  action: string
  description: string
  severity: "low" | "medium" | "high" | "critical"
  ipAddress: string
  userAgent: string
  metadata?: any
  createdAt: string
  tenantId?: string
}

interface LoginAttempt {
  timestamp: string
  ipAddress: string
  userAgent: string
  success: boolean
  failureReason?: string
}

interface ActivitySummary {
  action: string
  count: number
  lastOccurrence: string
}

interface UserInfo {
  id: string
  email: string
  name: string
  role: string
  createdAt: string
  lastLoginAt?: string
  isActive: boolean
  tenantId?: string
}

interface UserActivityTimelineProps {
  userId: string
  showUserInfo?: boolean
}

export function UserActivityTimeline({ userId, showUserInfo = true }: UserActivityTimelineProps) {
  const [user, setUser] = useState<UserInfo | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [loginHistory, setLoginHistory] = useState<LoginAttempt[]>([])
  const [summary, setSummary] = useState<ActivitySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalActivities, setTotalActivities] = useState(0)
  const [hasMore, setHasMore] = useState(false)

  // Filters
  const [actionFilter, setActionFilter] = useState("")
  const [severityFilter, setSeverityFilter] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const limit = 50

  useEffect(() => {
    fetchActivityData()
  }, [userId, currentPage, actionFilter, severityFilter, dateFrom, dateTo])

  const fetchActivityData = async () => {
    setLoading(true)
    try {
      const offset = (currentPage - 1) * limit
      const params = new URLSearchParams({
        limit: limit.toString(),
        offset: offset.toString()
      })

      if (actionFilter) params.append("action", actionFilter)
      if (severityFilter) params.append("severity", severityFilter)
      if (dateFrom) params.append("dateFrom", dateFrom)
      if (dateTo) params.append("dateTo", dateTo)

      const response = await fetch(`/api/super-admin/users/${userId}/activity?${params}`, {
        credentials: 'include'
      })
      const data = await response.json()

      setUser(data.user)
      setActivities(data.activities)
      setLoginHistory(data.loginHistory)
      setSummary(data.summary)
      setTotalActivities(data.totalActivities)
      setHasMore(data.hasMore)
    } catch (error) {
      console.error("Failed to fetch activity data:", error)
    } finally {
      setLoading(false)
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
      case "high":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200"
      case "medium":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
      default:
        return "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
    }
  }

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "critical":
      case "high":
        return <AlertCircle className="h-4 w-4" />
      default:
        return <Activity className="h-4 w-4" />
    }
  }

  const filteredActivities = activities.filter(activity =>
    activity.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    activity.action.toLowerCase().includes(searchQuery.toLowerCase())
  )

  if (loading && currentPage === 1) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* User Info Card */}
      {showUserInfo && user && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle>{user.name}</CardTitle>
                  <CardDescription>{user.email}</CardDescription>
                </div>
              </div>
              <div className="text-right">
                <Badge variant={user.isActive ? "default" : "destructive"}>
                  {user.isActive ? "Active" : "Inactive"}
                </Badge>
                <Badge className="ml-2">{user.role}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-gray-600 dark:text-gray-400">Account Created</p>
                <p className="font-medium">{format(new Date(user.createdAt), "PPP")}</p>
              </div>
              {user.lastLoginAt && (
                <div>
                  <p className="text-gray-600 dark:text-gray-400">Last Login</p>
                  <p className="font-medium">{format(new Date(user.lastLoginAt), "PPp")}</p>
                </div>
              )}
              <div>
                <p className="text-gray-600 dark:text-gray-400">Total Activities</p>
                <p className="font-medium">{totalActivities.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList>
          <TabsTrigger value="timeline">Activity Timeline</TabsTrigger>
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="logins">Login History</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Filter className="h-5 w-5 mr-2" />
                Filters
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search activities..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">Action</label>
                  <Input
                    placeholder="Action filter..."
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">Severity</label>
                  <Select value={severityFilter || "all"} onValueChange={(value) => setSeverityFilter(value === "all" ? "" : value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="All severities" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">Date Range</label>
                  <div className="flex space-x-2">
                    <Input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                    />
                    <Input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center mt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("")
                    setActionFilter("")
                    setSeverityFilter("")
                    setDateFrom("")
                    setDateTo("")
                    setCurrentPage(1)
                  }}
                >
                  Clear Filters
                </Button>
                <Button onClick={() => { setCurrentPage(1); fetchActivityData() }}>
                  Apply Filters
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Activity List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Activity Log ({totalActivities} total)</span>
                <Button variant="outline" size="sm" onClick={fetchActivityData}>
                  <Activity className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {filteredActivities.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No activities found
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-3 flex-1">
                          <div className={`p-2 rounded-full ${getSeverityColor(activity.severity)}`}>
                            {getSeverityIcon(activity.severity)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center space-x-2 mb-1">
                              <Badge variant="outline" className="font-mono text-xs">
                                {activity.action}
                              </Badge>
                              <Badge className={getSeverityColor(activity.severity)}>
                                {activity.severity}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-900 dark:text-white mb-2">
                              {activity.description}
                            </p>
                            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 dark:text-gray-400">
                              <div className="flex items-center">
                                <Clock className="h-3 w-3 mr-1" />
                                {format(new Date(activity.createdAt), "PPp")}
                              </div>
                              <div className="flex items-center">
                                <MapPin className="h-3 w-3 mr-1" />
                                {activity.ipAddress}
                              </div>
                              <div className="flex items-center">
                                <Monitor className="h-3 w-3 mr-1" />
                                {activity.userAgent.substring(0, 50)}...
                              </div>
                            </div>
                            {activity.metadata && Object.keys(activity.metadata).length > 0 && (
                              <details className="mt-2">
                                <summary className="text-xs text-blue-600 cursor-pointer">
                                  Show metadata
                                </summary>
                                <pre className="mt-2 text-xs bg-gray-100 dark:bg-gray-900 p-2 rounded overflow-x-auto">
                                  {JSON.stringify(activity.metadata, null, 2)}
                                </pre>
                              </details>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalActivities > limit && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <div className="text-sm text-gray-600">
                    Showing {(currentPage - 1) * limit + 1} to{" "}
                    {Math.min(currentPage * limit, totalActivities)} of {totalActivities}
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" />
                      Previous
                    </Button>
                    <span className="text-sm text-gray-600">
                      Page {currentPage} of {Math.ceil(totalActivities / limit)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage((p) => p + 1)}
                      disabled={!hasMore}
                    >
                      Next
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="summary" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Activity Summary</CardTitle>
              <CardDescription>Top 10 most frequent actions</CardDescription>
            </CardHeader>
            <CardContent>
              {summary.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No activity summary available
                </div>
              ) : (
                <div className="space-y-3">
                  {summary.map((item, index) => (
                    <div
                      key={item.action}
                      className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        <span className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-full text-sm font-medium">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-medium text-sm">{item.action}</p>
                          <p className="text-xs text-gray-600 dark:text-gray-400">
                            Last: {format(new Date(item.lastOccurrence), "PPp")}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary">{item.count} times</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logins" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Login History</CardTitle>
              <CardDescription>Last 20 login attempts</CardDescription>
            </CardHeader>
            <CardContent>
              {loginHistory.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No login history available
                </div>
              ) : (
                <div className="space-y-3">
                  {loginHistory.map((login, index) => (
                    <div
                      key={index}
                      className={`flex items-center justify-between p-3 border rounded-lg ${
                        login.success
                          ? "border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-900/10"
                          : "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-900/10"
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`p-2 rounded-full ${
                            login.success
                              ? "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-200"
                              : "bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-200"
                          }`}
                        >
                          <Shield className="h-4 w-4" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <Badge variant={login.success ? "default" : "destructive"}>
                              {login.success ? "Success" : "Failed"}
                            </Badge>
                            {login.failureReason && (
                              <span className="text-xs text-red-600">
                                {login.failureReason}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 dark:text-gray-400">
                            <div className="flex items-center">
                              <Clock className="h-3 w-3 mr-1" />
                              {format(new Date(login.timestamp), "PPp")}
                            </div>
                            <div className="flex items-center">
                              <MapPin className="h-3 w-3 mr-1" />
                              {login.ipAddress}
                            </div>
                            <div className="flex items-center">
                              <Monitor className="h-3 w-3 mr-1" />
                              {login.userAgent.substring(0, 50)}...
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
