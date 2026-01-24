"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Calendar, Search, Filter, RefreshCw, Download, Settings, AlertTriangle, Info, ChevronLeft, ChevronRight, Eye, Activity, BarChart3 } from 'lucide-react'

interface EnhancedAuditLog {
  id: string
  timestamp: string
  action: string
  byUser: string
  userName: string
  tenantId?: string
  companyName?: string
  details: Record<string, any>
  ipAddress: string
  userAgent: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  createdAt: string

  // Enhanced fields
  httpMethod?: string
  endpoint?: string
  requestBody?: any
  responseStatus?: number
  responseBody?: any
  durationMs?: number
  errorDetails?: any
  sessionId?: string
  source?: string
  geoCountry?: string
  geoCity?: string
  deviceType?: string
  browser?: string
  os?: string
  referrer?: string
  apiVersion?: string
  transactionId?: string
  tags?: string[]
}

interface FilterOptions {
  actions: string[]
  severities: string[]
  httpMethods: string[]
  sources: string[]
  users: string[]
}

interface Pagination {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

interface RotationStats {
  totalRotations: number
  totalLogsRotated: number
  totalLogsArchived: number
  lastRotationDuration: number
  errors: number
  lastRotationTime?: string
  isRunning: boolean
}

export default function EnhancedAuditLogsPage() {
  const [logs, setLogs] = useState<EnhancedAuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false
  })
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    actions: [],
    severities: [],
    httpMethods: [],
    sources: [],
    users: []
  })

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    action: 'all',
    severity: 'all',
    tenant: 'all',
    httpMethod: 'all',
    responseStatus: 'all',
    userId: 'all',
    source: 'all',
    from: '',
    to: ''
  })

  // Rotation management
  const [rotationStats, setRotationStats] = useState<RotationStats | null>(null)
  const [rotationLoading, setRotationLoading] = useState(false)

  // Selected log for detailed view
  const [selectedLog, setSelectedLog] = useState<EnhancedAuditLog | null>(null)

  // Fetch logs
  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value && value !== 'all')
        )
      })

      const response = await fetch(`/api/admin/logs?${params}`)
      if (!response.ok) {
        throw new Error('Failed to fetch logs')
      }

      const data = await response.json()
      setLogs(data.logs)
      setPagination(data.pagination)
      setFilterOptions(data.filterOptions)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [pagination.page, pagination.limit, filters])

  // Fetch rotation stats
  const fetchRotationStats = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/logs/rotation')
      if (response.ok) {
        const data = await response.json()
        setRotationStats(data.stats)
      }
    } catch (err) {
      console.error('Failed to fetch rotation stats:', err)
    }
  }, [])

  // Initial load
  useEffect(() => {
    fetchLogs()
    fetchRotationStats()
  }, [fetchLogs, fetchRotationStats])

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(fetchLogs, 30000)
    return () => clearInterval(interval)
  }, [fetchLogs])

  // Filter handlers
  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }))
    setPagination(prev => ({ ...prev, page: 1 })) // Reset to first page
  }

  const handlePageChange = (newPage: number) => {
    setPagination(prev => ({ ...prev, page: newPage }))
  }

  // Manual rotation trigger
  const triggerRotation = async (dryRun: boolean = false) => {
    try {
      setRotationLoading(true)
      const response = await fetch('/api/admin/logs/rotation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          retentionDays: 7,
          dryRun,
          archiveBeforeDeletion: true
        })
      })

      const result = await response.json()
      if (result.success) {
        alert(`${dryRun ? 'Dry run' : 'Rotation'} completed: ${result.logsRotated} logs processed`)
        fetchRotationStats()
        if (!dryRun) fetchLogs()
      } else {
        alert(`Rotation failed: ${result.error}`)
      }
    } catch (err) {
      alert('Failed to trigger rotation')
    } finally {
      setRotationLoading(false)
    }
  }

  // Export logs
  const exportLogs = async () => {
    try {
      const params = new URLSearchParams({
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value && value !== 'all')
        ),
        limit: '1000' // Export max 1000 logs
      })

      const response = await fetch(`/api/admin/logs?${params}`)
      const data = await response.json()

      // Create CSV
      const csv = convertToCSV(data.logs)
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`
      link.click()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      alert('Failed to export logs')
    }
  }

  const convertToCSV = (logs: EnhancedAuditLog[]) => {
    const headers = [
      'Timestamp', 'Action', 'User', 'HTTP Method', 'Endpoint', 'Status',
      'Duration (ms)', 'IP Address', 'User Agent', 'Severity', 'Details'
    ]

    const rows = logs.map(log => [
      log.timestamp,
      log.action,
      log.userName,
      log.httpMethod || '',
      log.endpoint || '',
      log.responseStatus || '',
      log.durationMs || '',
      log.ipAddress,
      log.userAgent,
      log.severity,
      JSON.stringify(log.details)
    ])

    return [headers, ...rows].map(row =>
      row.map(field => `"${field}"`).join(',')
    ).join('\n')
  }

  // Severity colors
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-200'
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'low': return 'bg-green-100 text-green-800 border-green-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  // Status code colors
  const getStatusColor = (status?: number) => {
    if (!status) return 'bg-gray-100 text-gray-800'
    if (status >= 200 && status < 300) return 'bg-green-100 text-green-800'
    if (status >= 300 && status < 400) return 'bg-blue-100 text-blue-800'
    if (status >= 400 && status < 500) return 'bg-yellow-100 text-yellow-800'
    if (status >= 500) return 'bg-red-100 text-red-800'
    return 'bg-gray-100 text-gray-800'
  }

  const formatDuration = (ms?: number) => {
    if (!ms) return 'N/A'
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(2)}s`
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl sm:text-3xl font-bold">Enhanced Audit Logs</h1>
        <div className="flex gap-2">
          <Button onClick={() => fetchLogs()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={exportLogs} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Rotation Stats Card */}
      {rotationStats && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Log Rotation Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="text-center">
                <div className="text-2xl font-bold">{rotationStats.totalRotations}</div>
                <div className="text-sm text-gray-600">Total Rotations</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{rotationStats.totalLogsRotated.toLocaleString()}</div>
                <div className="text-sm text-gray-600">Logs Rotated</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">{rotationStats.totalLogsArchived.toLocaleString()}</div>
                <div className="text-sm text-gray-600">Logs Archived</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">
                  {rotationStats.lastRotationTime
                    ? new Date(rotationStats.lastRotationTime).toLocaleDateString()
                    : 'Never'
                  }
                </div>
                <div className="text-sm text-gray-600">Last Rotation</div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => triggerRotation(true)}
                disabled={rotationLoading}
                variant="outline"
                size="sm"
              >
                <Eye className="h-4 w-4 mr-2" />
                Dry Run
              </Button>
              <Button
                onClick={() => triggerRotation(false)}
                disabled={rotationLoading}
                variant="destructive"
                size="sm"
              >
                <Activity className="h-4 w-4 mr-2" />
                Rotate Now
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Search</label>
              <Input
                placeholder="Search logs..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                className="w-full"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Action</label>
              <Select value={filters.action} onValueChange={(value) => handleFilterChange('action', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {filterOptions.actions.map(action => (
                    <SelectItem key={action} value={action}>{action}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Severity</label>
              <Select value={filters.severity} onValueChange={(value) => handleFilterChange('severity', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severities</SelectItem>
                  {filterOptions.severities.map(severity => (
                    <SelectItem key={severity} value={severity}>{severity}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">HTTP Method</label>
              <Select value={filters.httpMethod} onValueChange={(value) => handleFilterChange('httpMethod', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Methods</SelectItem>
                  {filterOptions.httpMethods.map(method => (
                    <SelectItem key={method} value={method}>{method}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Response Status</label>
              <Select value={filters.responseStatus} onValueChange={(value) => handleFilterChange('responseStatus', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="2xx">2xx Success</SelectItem>
                  <SelectItem value="4xx">4xx Client Error</SelectItem>
                  <SelectItem value="5xx">5xx Server Error</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Source</label>
              <Select value={filters.source} onValueChange={(value) => handleFilterChange('source', value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sources</SelectItem>
                  {filterOptions.sources.map(source => (
                    <SelectItem key={source} value={source}>{source}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">From Date</label>
              <Input
                type="datetime-local"
                value={filters.from}
                onChange={(e) => handleFilterChange('from', e.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">To Date</label>
              <Input
                type="datetime-local"
                value={filters.to}
                onChange={(e) => handleFilterChange('to', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Audit Logs ({pagination.total.toLocaleString()} total)</span>
            <Badge variant="outline">
              Page {pagination.page} of {pagination.totalPages}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading logs...</div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No logs found</div>
          ) : (
            <div className="space-y-4">
              {logs.map((log) => (
                <Card key={log.id} className="border-l-4 border-l-blue-500">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge className={getSeverityColor(log.severity)}>
                          {log.severity}
                        </Badge>
                        {log.httpMethod && (
                          <Badge variant="outline">{log.httpMethod}</Badge>
                        )}
                        {log.responseStatus && (
                          <Badge className={getStatusColor(log.responseStatus)}>
                            {log.responseStatus}
                          </Badge>
                        )}
                        {log.durationMs && (
                          <Badge variant="outline">
                            {formatDuration(log.durationMs)}
                          </Badge>
                        )}
                      </div>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" onClick={() => setSelectedLog(log)}>
                            <Eye className="h-4 w-4 mr-2" />
                            Details
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>Log Details - {log.action}</DialogTitle>
                          </DialogHeader>
                          {selectedLog && <LogDetailsView log={selectedLog} />}
                        </DialogContent>
                      </Dialog>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                      <div>
                        <strong>Timestamp:</strong>
                        <div>{new Date(log.timestamp).toLocaleString()}</div>
                      </div>
                      <div>
                        <strong>Action:</strong>
                        <div>{log.action}</div>
                      </div>
                      <div>
                        <strong>User:</strong>
                        <div>{log.userName} ({log.byUser})</div>
                      </div>
                      {log.endpoint && (
                        <div>
                          <strong>Endpoint:</strong>
                          <div className="font-mono text-xs">{log.endpoint}</div>
                        </div>
                      )}
                      <div>
                        <strong>IP Address:</strong>
                        <div>{log.ipAddress}</div>
                      </div>
                      {log.browser && (
                        <div>
                          <strong>Browser:</strong>
                          <div>{log.browser}</div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <Button
                variant="outline"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={!pagination.hasPrev}
              >
                <ChevronLeft className="h-4 w-4 mr-2" />
                Previous
              </Button>

              <span className="text-sm text-gray-600">
                Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                {pagination.total} logs
              </span>

              <Button
                variant="outline"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={!pagination.hasNext}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Log details component
function LogDetailsView({ log }: { log: EnhancedAuditLog }) {
  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="request">Request</TabsTrigger>
        <TabsTrigger value="response">Response</TabsTrigger>
        <TabsTrigger value="technical">Technical</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="font-semibold mb-2">Basic Information</h4>
            <div className="space-y-2 text-sm">
              <div><strong>ID:</strong> {log.id}</div>
              <div><strong>Timestamp:</strong> {new Date(log.timestamp).toLocaleString()}</div>
              <div><strong>Action:</strong> {log.action}</div>
              <div><strong>User:</strong> {log.userName} ({log.byUser})</div>
              <div><strong>Severity:</strong> <Badge className={getSeverityColor(log.severity)}>{log.severity}</Badge></div>
              {log.transactionId && <div><strong>Transaction ID:</strong> {log.transactionId}</div>}
            </div>
          </div>
          <div>
            <h4 className="font-semibold mb-2">Location & Device</h4>
            <div className="space-y-2 text-sm">
              <div><strong>IP Address:</strong> {log.ipAddress}</div>
              {log.geoCountry && <div><strong>Country:</strong> {log.geoCountry}</div>}
              {log.geoCity && <div><strong>City:</strong> {log.geoCity}</div>}
              {log.deviceType && <div><strong>Device:</strong> {log.deviceType}</div>}
              {log.browser && <div><strong>Browser:</strong> {log.browser}</div>}
              {log.os && <div><strong>OS:</strong> {log.os}</div>}
            </div>
          </div>
        </div>

        {log.tags && log.tags.length > 0 && (
          <div>
            <h4 className="font-semibold mb-2">Tags</h4>
            <div className="flex flex-wrap gap-2">
              {log.tags.map((tag, index) => (
                <Badge key={index} variant="outline">{tag}</Badge>
              ))}
            </div>
          </div>
        )}
      </TabsContent>

      <TabsContent value="request" className="space-y-4">
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold mb-2">Request Details</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {log.httpMethod && <div><strong>Method:</strong> {log.httpMethod}</div>}
              {log.endpoint && <div><strong>Endpoint:</strong> {log.endpoint}</div>}
              {log.source && <div><strong>Source:</strong> {log.source}</div>}
              {log.referrer && <div><strong>Referrer:</strong> {log.referrer}</div>}
            </div>
          </div>

          {log.requestBody && (
            <div>
              <h4 className="font-semibold mb-2">Request Body</h4>
              <ScrollArea className="h-64 w-full border rounded p-2">
                <pre className="text-xs">
                  {JSON.stringify(log.requestBody, null, 2)}
                </pre>
              </ScrollArea>
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="response" className="space-y-4">
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold mb-2">Response Details</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {log.responseStatus && (
                <div>
                  <strong>Status:</strong>{' '}
                  <Badge className={getStatusColor(log.responseStatus)}>
                    {log.responseStatus}
                  </Badge>
                </div>
              )}
              {log.durationMs && <div><strong>Duration:</strong> {formatDuration(log.durationMs)}</div>}
            </div>
          </div>

          {log.responseBody && (
            <div>
              <h4 className="font-semibold mb-2">Response Body</h4>
              <ScrollArea className="h-64 w-full border rounded p-2">
                <pre className="text-xs">
                  {JSON.stringify(log.responseBody, null, 2)}
                </pre>
              </ScrollArea>
            </div>
          )}

          {log.errorDetails && (
            <div>
              <h4 className="font-semibold mb-2">Error Details</h4>
              <ScrollArea className="h-64 w-full border rounded p-2">
                <pre className="text-xs text-red-600">
                  {JSON.stringify(log.errorDetails, null, 2)}
                </pre>
              </ScrollArea>
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="technical" className="space-y-4">
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold mb-2">Technical Information</h4>
            <div className="space-y-2 text-sm">
              {log.sessionId && <div><strong>Session ID:</strong> {log.sessionId}</div>}
              {log.apiVersion && <div><strong>API Version:</strong> {log.apiVersion}</div>}
              <div><strong>User Agent:</strong> {log.userAgent}</div>
              {log.tenantId && <div><strong>Tenant ID:</strong> {log.tenantId}</div>}
              {log.companyName && <div><strong>Company:</strong> {log.companyName}</div>}
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-2">Additional Details</h4>
            <ScrollArea className="h-64 w-full border rounded p-2">
              <pre className="text-xs">
                {JSON.stringify(log.details, null, 2)}
              </pre>
            </ScrollArea>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  )
}

function getSeverityColor(severity: string) {
  switch (severity) {
    case 'critical': return 'bg-red-100 text-red-800 border-red-200'
    case 'high': return 'bg-orange-100 text-orange-800 border-orange-200'
    case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
    case 'low': return 'bg-green-100 text-green-800 border-green-200'
    default: return 'bg-gray-100 text-gray-800 border-gray-200'
  }
}

function getStatusColor(status?: number) {
  if (!status) return 'bg-gray-100 text-gray-800'
  if (status >= 200 && status < 300) return 'bg-green-100 text-green-800'
  if (status >= 300 && status < 400) return 'bg-blue-100 text-blue-800'
  if (status >= 400 && status < 500) return 'bg-yellow-100 text-yellow-800'
  if (status >= 500) return 'bg-red-100 text-red-800'
  return 'bg-gray-100 text-gray-800'
}

function formatDuration(ms?: number) {
  if (!ms) return 'N/A'
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(2)}s`
}