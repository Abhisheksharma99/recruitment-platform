"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Activity,
  Search,
  Download,
  Filter,
  CalendarIcon,
  User,
  Building2,
  Briefcase,
  FileText,
  Settings,
} from "lucide-react"
import { format } from "date-fns"

interface AuditLog {
  id: string
  timestamp: string
  action: string
  byUser: string
  userName: string
  tenantId?: string
  companyName?: string
  details: {
    description: string
    jobTitle?: string
    candidateName?: string
    testName?: string
    oldValue?: string
    newValue?: string
  }
  ipAddress: string
  userAgent: string
  severity: "low" | "medium" | "high" | "critical"
}

export function SuperAdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [actionFilter, setActionFilter] = useState("all")
  const [severityFilter, setSeverityFilter] = useState("all")
  const [tenantFilter, setTenantFilter] = useState("all")
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({})
  const [tenants, setTenants] = useState<{ id: string; name: string }[]>([])

  useEffect(() => {
    fetchAuditLogs()
    fetchTenants()
  }, [])

  const fetchAuditLogs = async () => {
    try {
      const params = new URLSearchParams()
      if (searchTerm) params.append("search", searchTerm)
      if (actionFilter !== "all") params.append("action", actionFilter)
      if (severityFilter !== "all") params.append("severity", severityFilter)
      if (tenantFilter !== "all") params.append("tenant", tenantFilter)
      if (dateRange.from) params.append("from", dateRange.from.toISOString())
      if (dateRange.to) params.append("to", dateRange.to.toISOString())

      const response = await fetch(`/api/super-admin/audit-logs?${params}`, {
        credentials: 'include'
      })
      const data = await response.json()
      setLogs(data.logs || [])
    } catch (error) {
      console.error("Failed to fetch audit logs:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchTenants = async () => {
    try {
      const response = await fetch("/api/super-admin/tenants", {
        credentials: 'include'
      })
      const data = await response.json()
      setTenants(data.tenants?.map((t: any) => ({ id: t.id, name: t.companyName })) || [])
    } catch (error) {
      console.error("Failed to fetch tenants:", error)
    }
  }

  const exportLogs = async () => {
    try {
      const response = await fetch("/api/super-admin/audit-logs/export", {
        credentials: 'include',
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters: { searchTerm, actionFilter, severityFilter, tenantFilter, dateRange } }),
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (error) {
      console.error("Failed to export logs:", error)
    }
  }

  const getActionIcon = (action: string) => {
    switch (action) {
      case "user_created":
      case "user_updated":
      case "user_deleted":
        return <User className="h-4 w-4" />
      case "job_posted":
      case "job_updated":
      case "job_deleted":
        return <Briefcase className="h-4 w-4" />
      case "test_assigned":
      case "test_submitted":
      case "test_reviewed":
        return <FileText className="h-4 w-4" />
      case "tenant_created":
      case "tenant_suspended":
      case "tenant_activated":
        return <Building2 className="h-4 w-4" />
      case "settings_updated":
        return <Settings className="h-4 w-4" />
      default:
        return <Activity className="h-4 w-4" />
    }
  }

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case "low":
        return <Badge className="bg-green-100 text-green-800">Low</Badge>
      case "medium":
        return <Badge className="bg-yellow-100 text-yellow-800">Medium</Badge>
      case "high":
        return <Badge className="bg-orange-100 text-orange-800">High</Badge>
      case "critical":
        return <Badge className="bg-red-100 text-red-800">Critical</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{severity}</Badge>
    }
  }

  const getActionBadge = (action: string) => {
    const actionMap: { [key: string]: { label: string; color: string } } = {
      user_created: { label: "User Created", color: "bg-blue-100 text-blue-800" },
      user_updated: { label: "User Updated", color: "bg-blue-100 text-blue-800" },
      user_deleted: { label: "User Deleted", color: "bg-red-100 text-red-800" },
      job_posted: { label: "Job Posted", color: "bg-green-100 text-green-800" },
      job_updated: { label: "Job Updated", color: "bg-yellow-100 text-yellow-800" },
      job_deleted: { label: "Job Deleted", color: "bg-red-100 text-red-800" },
      test_assigned: { label: "Test Assigned", color: "bg-purple-100 text-purple-800" },
      test_submitted: { label: "Test Submitted", color: "bg-purple-100 text-purple-800" },
      tenant_suspended: { label: "Tenant Suspended", color: "bg-red-100 text-red-800" },
      tenant_activated: { label: "Tenant Activated", color: "bg-green-100 text-green-800" },
    }

    const actionInfo = actionMap[action] || { label: action, color: "bg-gray-100 text-gray-800" }
    return <Badge className={actionInfo.color}>{actionInfo.label}</Badge>
  }

  useEffect(() => {
    fetchAuditLogs()
  }, [searchTerm, actionFilter, severityFilter, tenantFilter, dateRange])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Audit Logs</h1>
          <p className="text-gray-600 dark:text-gray-400">Monitor all platform activity and security events</p>
        </div>
        <Button onClick={exportLogs}>
          <Download className="h-4 w-4 mr-2" />
          Export Logs
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="user_created">User Created</SelectItem>
                <SelectItem value="user_updated">User Updated</SelectItem>
                <SelectItem value="user_deleted">User Deleted</SelectItem>
                <SelectItem value="job_posted">Job Posted</SelectItem>
                <SelectItem value="test_assigned">Test Assigned</SelectItem>
                <SelectItem value="tenant_suspended">Tenant Suspended</SelectItem>
              </SelectContent>
            </Select>

            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severity</SelectItem>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>

            <Select value={tenantFilter} onValueChange={setTenantFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All Tenants" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tenants</SelectItem>
                {tenants.map((tenant) => (
                  <SelectItem key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="justify-start text-left font-normal">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dateRange.from ? (
                    dateRange.to ? (
                      <>
                        {format(dateRange.from, "LLL dd, y")} - {format(dateRange.to, "LLL dd, y")}
                      </>
                    ) : (
                      format(dateRange.from, "LLL dd, y")
                    )
                  ) : (
                    <span>Pick a date range</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  initialFocus
                  mode="range"
                  defaultMonth={dateRange.from}
                  selected={dateRange}
                  onSelect={setDateRange}
                  numberOfMonths={2}
                />
              </PopoverContent>
            </Popover>

            <Button
              variant="outline"
              onClick={() => {
                setSearchTerm("")
                setActionFilter("all")
                setSeverityFilter("all")
                setTenantFilter("all")
                setDateRange({})
              }}
            >
              <Filter className="h-4 w-4 mr-2" />
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Logs List */}
      <div className="space-y-4">
        {logs.map((log) => (
          <Card key={log.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-4">
                  <div className="p-2 bg-gray-100 rounded-lg">{getActionIcon(log.action)}</div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      {getActionBadge(log.action)}
                      {getSeverityBadge(log.severity)}
                      {log.companyName && (
                        <Badge variant="outline" className="text-xs">
                          {log.companyName}
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-medium text-gray-900 dark:text-white">{log.details.description}</h3>
                    <div className="mt-2 text-sm text-gray-600 space-y-1">
                      <div className="flex items-center space-x-4">
                        <span>By: {log.userName}</span>
                        <span>•</span>
                        <span>{format(new Date(log.timestamp), "MMM dd, yyyy 'at' HH:mm")}</span>
                        <span>•</span>
                        <span>IP: {log.ipAddress}</span>
                      </div>
                      {log.details.jobTitle && (
                        <div>
                          <span className="font-medium">Job:</span> {log.details.jobTitle}
                        </div>
                      )}
                      {log.details.candidateName && (
                        <div>
                          <span className="font-medium">Candidate:</span> {log.details.candidateName}
                        </div>
                      )}
                      {log.details.oldValue && log.details.newValue && (
                        <div>
                          <span className="font-medium">Changed from:</span> {log.details.oldValue}{" "}
                          <span className="font-medium">to:</span> {log.details.newValue}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right text-xs text-gray-500">
                  <div>{format(new Date(log.timestamp), "HH:mm:ss")}</div>
                  <div className="mt-1">{log.userAgent.split(" ")[0]}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {logs.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No audit logs found</h3>
            <p className="text-gray-600">No logs match your current filters.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
