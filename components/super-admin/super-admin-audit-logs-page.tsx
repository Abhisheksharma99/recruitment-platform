"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Activity, Search, Download, Filter, CalendarIcon } from "lucide-react"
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

  const getSeverityBadge = (severity: string) => {
    const severityMap: { [key: string]: { label: string; tone: StatusTone } } = {
      low: { label: "Low", tone: "success" },
      medium: { label: "Medium", tone: "warning" },
      high: { label: "High", tone: "danger" },
      critical: { label: "Critical", tone: "danger" },
    }
    const info = severityMap[severity] || { label: severity, tone: "neutral" as StatusTone }
    return <StatusBadge tone={info.tone} label={info.label} />
  }

  const getActionBadge = (action: string) => {
    const actionMap: { [key: string]: { label: string; tone: StatusTone } } = {
      user_created: { label: "User Created", tone: "accent" },
      user_updated: { label: "User Updated", tone: "accent" },
      user_deleted: { label: "User Deleted", tone: "danger" },
      job_posted: { label: "Job Posted", tone: "success" },
      job_updated: { label: "Job Updated", tone: "warning" },
      job_deleted: { label: "Job Deleted", tone: "danger" },
      test_assigned: { label: "Test Assigned", tone: "violet" },
      test_submitted: { label: "Test Submitted", tone: "violet" },
      test_reviewed: { label: "Test Reviewed", tone: "violet" },
      tenant_created: { label: "Tenant Created", tone: "success" },
      tenant_suspended: { label: "Tenant Suspended", tone: "danger" },
      tenant_activated: { label: "Tenant Activated", tone: "success" },
      settings_updated: { label: "Config Updated", tone: "neutral" },
    }

    const actionInfo = actionMap[action] || { label: action, tone: "neutral" as StatusTone }
    return <StatusBadge tone={actionInfo.tone} label={actionInfo.label} />
  }

  useEffect(() => {
    fetchAuditLogs()
  }, [searchTerm, actionFilter, severityFilter, tenantFilter, dateRange])

  if (loading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-14 w-full rounded-lg" />
        <div className="space-y-2">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-md" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title text-foreground">Audit logs</h1>
          <p className="text-meta text-muted-foreground mt-0.5">
            Platform-wide activity and security events across all tenants
          </p>
        </div>
        <Button onClick={exportLogs} className="h-8 text-[12.5px]">
          <Download className="h-3.5 w-3.5 mr-1.5" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="rounded-lg bg-card">
        <CardContent className="p-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint h-3.5 w-3.5" />
              <Input
                placeholder="Search logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-8 text-[12.5px] rounded-md"
              />
            </div>

            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="h-8 text-[12.5px] rounded-md">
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
              <SelectTrigger className="h-8 text-[12.5px] rounded-md">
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
              <SelectTrigger className="h-8 text-[12.5px] rounded-md">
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
                <Button variant="outline" className="justify-start text-left font-normal h-8 text-[12.5px] rounded-md">
                  <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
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
              className="h-8 text-[12.5px] rounded-md"
              onClick={() => {
                setSearchTerm("")
                setActionFilter("all")
                setSeverityFilter("all")
                setTenantFilter("all")
                setDateRange({})
              }}
            >
              <Filter className="h-3.5 w-3.5 mr-1.5" />
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Logs table */}
      <Card className="rounded-lg bg-card overflow-hidden">
        {logs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-subtle">
                  <th className="table-header-micro text-faint px-4 py-2.5 whitespace-nowrap">Time</th>
                  <th className="table-header-micro text-faint px-4 py-2.5 whitespace-nowrap">Type</th>
                  <th className="table-header-micro text-faint px-4 py-2.5">Event</th>
                  <th className="table-header-micro text-faint px-4 py-2.5 whitespace-nowrap">Actor</th>
                  <th className="table-header-micro text-faint px-4 py-2.5 whitespace-nowrap">Tenant</th>
                  <th className="table-header-micro text-faint px-4 py-2.5 whitespace-nowrap">Severity</th>
                  <th className="table-header-micro text-faint px-4 py-2.5 whitespace-nowrap">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-subtle transition-colors duration-150">
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      <div className="font-mono tabular-nums text-[12px] text-foreground">
                        {format(new Date(log.timestamp), "MMM dd, HH:mm:ss")}
                      </div>
                      <div className="font-mono tabular-nums text-meta text-faint">
                        {format(new Date(log.timestamp), "yyyy")}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">{getActionBadge(log.action)}</td>
                    <td className="px-4 py-2.5 align-top min-w-[240px]">
                      <div className="text-[13px] text-foreground">{log.details.description}</div>
                      {(log.details.jobTitle ||
                        log.details.candidateName ||
                        (log.details.oldValue && log.details.newValue)) && (
                        <div className="text-meta text-muted-foreground mt-0.5">
                          {log.details.jobTitle && <span>Job: {log.details.jobTitle}</span>}
                          {log.details.candidateName && (
                            <span>{log.details.jobTitle ? " · " : ""}Candidate: {log.details.candidateName}</span>
                          )}
                          {log.details.oldValue && log.details.newValue && (
                            <span>
                              {(log.details.jobTitle || log.details.candidateName) ? " · " : ""}
                              {log.details.oldValue} → {log.details.newValue}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 align-top whitespace-nowrap text-[13px] text-foreground">
                      {log.userName}
                    </td>
                    <td className="px-4 py-2.5 align-top whitespace-nowrap text-[13px] text-muted-foreground">
                      {log.companyName || "—"}
                    </td>
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">{getSeverityBadge(log.severity)}</td>
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      <div className="font-mono tabular-nums text-[12px] text-muted-foreground">{log.ipAddress}</div>
                      <div className="text-meta text-faint">{log.userAgent.split(" ")[0]}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <CardContent className="p-12 text-center">
            <Activity className="h-8 w-8 text-faint mx-auto mb-3" />
            <h3 className="section-header text-foreground mb-1">No audit logs found</h3>
            <p className="text-meta text-muted-foreground mb-4">
              No platform events match your current filters — try widening the date range or clearing filters.
            </p>
            <Button
              variant="outline"
              className="h-8 text-[12.5px] rounded-md"
              onClick={() => {
                setSearchTerm("")
                setActionFilter("all")
                setSeverityFilter("all")
                setTenantFilter("all")
                setDateRange({})
              }}
            >
              Clear filters
            </Button>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
