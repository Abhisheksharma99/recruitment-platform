"use client"

import React, { useState, useEffect, useRef } from 'react'
import { Calendar, Clock, FileText, Download, Plus, Eye, CheckCircle, XCircle, AlertTriangle, Search, Filter, RefreshCw, Users } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useToast } from '@/components/ui/use-toast'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'
import { StatusBadge } from '@/components/ui/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
import type { EmployeeTimesheet, TimesheetPeriod, DailyTimeRecord } from '@/types/time-attendance'

interface TimesheetPageProps {
 className?: string
}

export default function TimesheetPage({ className = '' }: TimesheetPageProps) {
  const { toast } = useToast()
  const [timesheets, setTimesheets] = useState<EmployeeTimesheet[]>([])
  const [periods, setPeriods] = useState<TimesheetPeriod[]>([])
  const [selectedPeriod, setSelectedPeriod] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [selectedTimesheet, setSelectedTimesheet] = useState<EmployeeTimesheet | null>(null)
  const [viewDetailsOpen, setViewDetailsOpen] = useState(false)
  const [managerNotes, setManagerNotes] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [showAllEmployees, setShowAllEmployees] = useState(true)
  const [newPeriodDialogOpen, setNewPeriodDialogOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const initializeDatabase = async () => {
    try {
      console.log('Initializing timesheet database...')
      const response = await fetch('/api/admin/migrate-timesheets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      })

      if (response.ok) {
        console.log('Timesheet database initialized successfully')
      } else {
        console.log('Database initialization failed or already complete')
      }
    } catch (error) {
      console.log('Database initialization error:', error)
    }
  }

  const fetchTimesheetData = async (showRefreshToast = false) => {
    try {
      if (showRefreshToast) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      // Initialize database tables if needed
      await initializeDatabase()

      // Fetch periods
      const periodsResponse = await fetch('/api/hrm/timesheets/periods')
      if (periodsResponse.ok) {
        const periodsData = await periodsResponse.json()
        setPeriods(periodsData.periods || [])

        // Store current user info
        if (periodsData.currentUser) {
          setCurrentUser(periodsData.currentUser)
        }

        // Set current period if none selected
        if (!selectedPeriod && periodsData.periods.length > 0) {
          const currentPeriod = periodsData.periods.find((p: TimesheetPeriod) => p.status === 'open') || periodsData.periods[0]
          setSelectedPeriod(currentPeriod.id)
        }
      } else {
        const error = await periodsResponse.json()
        throw new Error(error.error || 'Failed to fetch periods')
      }

      // Fetch timesheets for selected period
      if (selectedPeriod) {
        const params = new URLSearchParams({
          periodId: selectedPeriod,
          status: statusFilter
        })

        const timesheetsResponse = await fetch(`/api/hrm/timesheets?${params}`)
        if (timesheetsResponse.ok) {
          const timesheetsData = await timesheetsResponse.json()
          setTimesheets(timesheetsData.timesheets || [])
        } else {
          const error = await timesheetsResponse.json()
          throw new Error(error.error || 'Failed to fetch timesheets')
        }
      }

      if (showRefreshToast) {
        toast({
          title: "Success",
          description: "Timesheet data refreshed successfully"
        })
      }
    } catch (error: any) {
      console.error('Error fetching timesheet data:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to load timesheet data",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchTimesheetData()
  }, [selectedPeriod, statusFilter])

  const exportToCSV = () => {
    try {
      const headers = [
        'Employee Name',
        'Employee ID',
        'Department',
        'Period',
        'Regular Hours',
        'Overtime Hours',
        'Total Hours',
        'Total Pay',
        'Status',
        'Submitted Date',
        'Approved Date'
      ]

      const rows = filteredTimesheets.map(timesheet => [
        timesheet.employee?.name || 'Unknown',
        timesheet.employee?.employeeId || 'N/A',
        timesheet.employee?.departmentName || 'N/A',
        currentPeriod?.periodName || 'N/A',
        formatDuration(timesheet.totalRegularHours),
        formatDuration(timesheet.totalOvertimeHours),
        formatDuration(timesheet.totalHoursWorked),
        formatCurrency(timesheet.totalGrossPay || 0),
        timesheet.submissionStatus,
        timesheet.submittedDate ? new Date(timesheet.submittedDate).toLocaleDateString() : 'Not submitted',
        timesheet.approvedDate ? new Date(timesheet.approvedDate).toLocaleDateString() : 'Not approved'
      ])

      const csvContent = [headers, ...rows]
        .map(row => row.map(field => `"${field}"`).join(','))
        .join('\n')

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', `timesheets_${currentPeriod?.periodName || 'export'}_${new Date().toISOString().split('T')[0]}.csv`)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      toast({
        title: "Export Successful",
        description: `${rows.length} timesheet records exported to CSV`
      })
    } catch (error) {
      console.error('Export error:', error)
      toast({
        title: "Export Failed",
        description: "Failed to export timesheet data",
        variant: "destructive"
      })
    }
  }

  const handleTimesheetAction = async (timesheetId: string, action: 'approve' | 'reject', notes?: string) => {
    try {
      const response = await fetch(`/api/hrm/timesheets/${timesheetId}/review`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          managerNotes: notes || managerNotes
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || `Failed to ${action} timesheet`)
      }

      toast({
        title: "Success",
        description: `Timesheet ${action === 'approve' ? 'approved' : 'rejected'} successfully`
      })

      setViewDetailsOpen(false)
      setSelectedTimesheet(null)
      setManagerNotes('')
      fetchTimesheetData()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: { label: 'Draft', tone: 'neutral' },
      submitted: { label: 'Submitted', tone: 'accent' },
      approved: { label: 'Approved', tone: 'success' },
      rejected: { label: 'Rejected', tone: 'danger' },
      processed: { label: 'Processed', tone: 'violet' }
    } as const

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft
    return <StatusBadge label={config.label} tone={config.tone} />
  }

  const formatDuration = (hours: number) => {
    return `${hours.toFixed(1)}h`
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount)
  }

  // Filter timesheets based on search and status
  const filteredTimesheets = timesheets.filter(timesheet => {
    const matchesSearch = timesheet.employee?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         timesheet.employee?.employeeId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         timesheet.employee?.departmentName?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus = statusFilter === 'all' || timesheet.submissionStatus === statusFilter

    return matchesSearch && matchesStatus
  })

  const currentPeriod = periods.find(p => p.id === selectedPeriod)
  const pendingApprovals = timesheets.filter(t => t.submissionStatus === 'submitted').length
  const totalTimesheets = timesheets.length
  const approvedTimesheets = timesheets.filter(t => t.submissionStatus === 'approved').length
  const draftTimesheets = timesheets.filter(t => t.submissionStatus === 'draft').length

  if (loading) {
    return (
 <div className="space-y-6">
 <div className="space-y-2">
 <Skeleton className="h-6 w-40" />
 <Skeleton className="h-4 w-64" />
        </div>
 <Skeleton className="h-24 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className={`space-y-6 ${className}`}>
      {/* Header */}
 <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
 <h1 className="page-title">Timesheets</h1>
 <p className="text-meta text-muted-foreground mt-0.5">
            {showAllEmployees && currentUser?.role === 'admin'
              ? 'Manage employee timesheets and payroll periods'
              : 'View and manage your timesheets'
            }
          </p>
        </div>
 <div className="flex flex-wrap items-center gap-2">
          {/* Admin Toggle */}
          {currentUser?.role === 'admin' && (
 <div className="flex items-center space-x-2">
 <Label htmlFor="employee-toggle" className="text-sm font-medium">
                {showAllEmployees ? 'All Employees' : 'My Timesheets'}
              </Label>
              <Switch
                id="employee-toggle"
                checked={showAllEmployees}
                onCheckedChange={setShowAllEmployees}
              />
            </div>
          )}

          <Button
            variant="outline"
 className="h-8 text-[12.5px]"
            onClick={() => fetchTimesheetData(true)}
            disabled={refreshing}
          >
 <RefreshCw className={`h-3.5 w-3.5 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
 className="h-8 text-[12.5px]"
            onClick={exportToCSV}
            disabled={filteredTimesheets.length === 0}
          >
 <Download className="h-3.5 w-3.5 mr-2" />
            Export ({filteredTimesheets.length})
          </Button>

          {currentUser?.role === 'admin' && (
            <Button
 className="h-8 text-[12.5px]"
              onClick={() => setNewPeriodDialogOpen(true)}
            >
 <Plus className="h-3.5 w-3.5 mr-2" />
              New Period
            </Button>
          )}
        </div>
      </div>

      {/* Period Selection & Stats */}
 <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
 <Card className="lg:col-span-1 rounded-lg">
 <CardHeader className="border-b px-4 py-2.5">
 <CardTitle className="section-header">Current Period</CardTitle>
          </CardHeader>
 <CardContent className="p-4">
            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger>
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                {periods.map((period) => (
                  <SelectItem key={period.id} value={period.id}>
                    {period.periodName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {currentPeriod && (
 <div className="mt-3 text-meta text-muted-foreground">
 <p className="font-mono tabular-nums">{new Date(currentPeriod.startDate).toLocaleDateString()} - {new Date(currentPeriod.endDate).toLocaleDateString()}</p>
 <div className="mt-1.5">
                  <StatusBadge label={currentPeriod.status} />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* KPI strip */}
 <div className="lg:col-span-3 rounded-lg border bg-card grid grid-cols-3 divide-x divide-border-subtle">
 <div className="px-4 py-3 flex flex-col justify-center">
 <p className="table-header-micro text-faint">Pending Approval</p>
 <p className="text-xl font-semibold mt-1">{pendingApprovals}</p>
 <p className="text-meta text-muted-foreground">Awaiting review</p>
          </div>
 <div className="px-4 py-3 flex flex-col justify-center">
 <p className="table-header-micro text-faint">Approved</p>
 <p className="text-xl font-semibold mt-1">{approvedTimesheets}</p>
 <p className="text-meta text-muted-foreground">This period</p>
          </div>
 <div className="px-4 py-3 flex flex-col justify-center">
 <p className="table-header-micro text-faint">Total Timesheets</p>
 <p className="text-xl font-semibold mt-1">{totalTimesheets}</p>
 <p className="text-meta text-muted-foreground">{draftTimesheets} in draft</p>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <Card>
 <CardContent className="pt-6">
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <div className="relative">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Search employees, IDs, or departments..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
 className="pl-10"
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
                <SelectItem value="processed">Processed</SelectItem>
              </SelectContent>
            </Select>

 <div className="text-sm text-muted-foreground flex items-center">
 <Users className="h-4 w-4 mr-2" />
              Showing {filteredTimesheets.length} of {totalTimesheets} timesheets
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Timesheets Table */}
      <Card>
        <CardHeader>
          <CardTitle>Employee Timesheets</CardTitle>
          <CardDescription>
            {filteredTimesheets.length > 0
              ? `Review and approve employee timesheets for the selected period`
              : 'No timesheets found for the current filters'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTable
            columns={createColumns<EmployeeTimesheet>([
              {
                key: 'employee',
                label: 'Employee',
                mobileOrder: 1,
                render: (timesheet) => (
                  <div>
 <div className="font-medium">{timesheet.employee?.name}</div>
 <div className="text-sm text-muted-foreground">
                      {timesheet.employee?.employeeId}
                    </div>
                  </div>
                )
              },
              {
                key: 'department',
                label: 'Department',
                mobileOrder: 2,
                render: (timesheet) => timesheet.employee?.departmentName
              },
              {
                key: 'regularHours',
                label: 'Regular Hours',
                mobileOrder: 3,
                render: (timesheet) => (
 <span className="font-mono text-[12px] tabular-nums">{formatDuration(timesheet.totalRegularHours)}</span>
                )
              },
              {
                key: 'overtime',
                label: 'Overtime',
                mobileOrder: 4,
                render: (timesheet) => (
 <span className={`font-mono text-[12px] tabular-nums ${timesheet.totalOvertimeHours > 0 ? 'text-warning' : ''}`}>
                    {formatDuration(timesheet.totalOvertimeHours)}
                  </span>
                )
              },
              {
                key: 'totalPay',
                label: 'Total Pay',
                mobileOrder: 5,
                render: (timesheet) => (
 <span className="font-mono text-[12px] tabular-nums">{formatCurrency(timesheet.totalGrossPay || 0)}</span>
                )
              },
              {
                key: 'status',
                label: 'Status',
                mobileOrder: 6,
                render: (timesheet) => getStatusBadge(timesheet.submissionStatus)
              },
              {
                key: 'submitted',
                label: 'Submitted',
                mobileOrder: 7,
                render: (timesheet) =>
                  timesheet.submittedDate
                    ? new Date(timesheet.submittedDate).toLocaleDateString()
                    : '—'
              },
              {
                key: 'actions',
                label: 'Actions',
                mobileOrder: 8,
                render: (timesheet) => (
 <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedTimesheet(timesheet)
                        setViewDetailsOpen(true)
                      }}
                    >
 <Eye className="h-4 w-4" />
                    </Button>
                    {timesheet.submissionStatus === 'submitted' && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
 className="text-green-600 border-green-600 hover:bg-green-50"
                          onClick={() => handleTimesheetAction(timesheet.id, 'approve')}
                        >
 <CheckCircle className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
 className="text-red-600 border-red-600 hover:bg-red-50"
                          onClick={() => handleTimesheetAction(timesheet.id, 'reject')}
                        >
 <XCircle className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                )
              }
            ])}
            data={filteredTimesheets}
            getRowKey={(timesheet) => timesheet.id}
            mobileCardTitle={(timesheet) => timesheet.employee?.name}
            mobileCardSubtitle={(timesheet) => timesheet.employee?.departmentName}
            emptyMessage={timesheets.length === 0 ? 'No timesheets have been created for the selected period.' : 'No results found for the current filters.'}
          />
        </CardContent>
      </Card>

      {/* Timesheet Details Dialog */}
      <Dialog open={viewDetailsOpen} onOpenChange={setViewDetailsOpen}>
 <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Timesheet Details</DialogTitle>
            <DialogDescription>
              Review detailed timesheet for {selectedTimesheet?.employee?.name}
            </DialogDescription>
          </DialogHeader>
          
          {selectedTimesheet && (
 <div className="space-y-4">
 <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <Label>Employee</Label>
 <p className="font-medium">{selectedTimesheet.employee?.name}</p>
                </div>
                <div>
                  <Label>Department</Label>
                  <p>{selectedTimesheet.employee?.departmentName}</p>
                </div>
                <div>
                  <Label>Status</Label>
                  {getStatusBadge(selectedTimesheet.submissionStatus)}
                </div>
                <div>
                  <Label>Period</Label>
                  <p>{currentPeriod?.periodName}</p>
                </div>
              </div>

 <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-muted rounded-lg">
                <div>
                  <Label>Regular Hours</Label>
 <p className="text-xl font-bold text-blue-600">
                    {formatDuration(selectedTimesheet.totalRegularHours)}
                  </p>
                </div>
                <div>
                  <Label>Overtime Hours</Label>
 <p className="text-xl font-bold text-orange-600">
                    {formatDuration(selectedTimesheet.totalOvertimeHours)}
                  </p>
                </div>
                <div>
                  <Label>Total Pay</Label>
 <p className="text-xl font-bold text-green-600">
                    {formatCurrency(selectedTimesheet.totalGrossPay || 0)}
                  </p>
                </div>
              </div>

              {selectedTimesheet.submissionStatus === 'submitted' && (
 <div className="space-y-3">
                  <Label htmlFor="managerNotes">Manager Notes</Label>
                  <Textarea
                    id="managerNotes"
                    value={managerNotes}
                    onChange={(e) => setManagerNotes(e.target.value)}
                    placeholder="Add notes about this timesheet review..."
                    rows={3}
                  />
 <div className="flex justify-end space-x-2">
                    <Button 
                      variant="outline"
 className="text-red-600 border-red-600 hover:bg-red-50"
                      onClick={() => handleTimesheetAction(selectedTimesheet.id, 'reject', managerNotes)}
                    >
 <XCircle className="h-4 w-4 mr-2" />
                      Reject
                    </Button>
                    <Button 
 className="bg-green-600 hover:bg-green-700"
                      onClick={() => handleTimesheetAction(selectedTimesheet.id, 'approve', managerNotes)}
                    >
 <CheckCircle className="h-4 w-4 mr-2" />
                      Approve
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}