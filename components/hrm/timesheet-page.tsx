"use client"

import React, { useState, useEffect, useRef } from 'react'
import { Calendar, Clock, FileText, Download, Plus, Eye, CheckCircle, XCircle, AlertTriangle, Search, Filter, RefreshCw, Users } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useToast } from '@/components/ui/use-toast'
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
      draft: { variant: 'secondary', text: 'Draft' },
      submitted: { variant: 'outline', text: 'Submitted', className: 'border-blue-600 text-blue-600' },
      approved: { variant: 'default', text: 'Approved', className: 'bg-green-600' },
      rejected: { variant: 'destructive', text: 'Rejected' },
      processed: { variant: 'outline', text: 'Processed', className: 'border-purple-600 text-purple-600' }
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.draft
    return (
      <Badge variant={config.variant as any} className={config.className}>
        {config.text}
      </Badge>
    )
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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Timesheets</h1>
          <p className="text-muted-foreground">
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
            size="sm"
            onClick={() => fetchTimesheetData(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={exportToCSV}
            disabled={filteredTimesheets.length === 0}
          >
            <Download className="h-4 w-4 mr-2" />
            Export ({filteredTimesheets.length})
          </Button>

          {currentUser?.role === 'admin' && (
            <Button
              size="sm"
              onClick={() => setNewPeriodDialogOpen(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              New Period
            </Button>
          )}
        </div>
      </div>

      {/* Period Selection & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Current Period</CardTitle>
          </CardHeader>
          <CardContent>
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
              <div className="mt-3 text-sm text-muted-foreground">
                <p>{new Date(currentPeriod.startDate).toLocaleDateString()} - {new Date(currentPeriod.endDate).toLocaleDateString()}</p>
                <Badge variant="outline" className="mt-1">
                  {currentPeriod.status}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="h-8 w-8 text-orange-600" />
              <div>
                <p className="text-2xl font-bold">{pendingApprovals}</p>
                <p className="text-xs text-muted-foreground">Pending Approval</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div>
                <p className="text-2xl font-bold">{approvedTimesheets}</p>
                <p className="text-xs text-muted-foreground">Approved</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <FileText className="h-8 w-8 text-blue-600" />
              <div>
                <p className="text-2xl font-bold">{totalTimesheets}</p>
                <p className="text-xs text-muted-foreground">Total Timesheets</p>
              </div>
            </div>
          </CardContent>
        </Card>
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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Regular Hours</TableHead>
                <TableHead>Overtime</TableHead>
                <TableHead>Total Pay</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTimesheets.map((timesheet) => (
                <TableRow key={timesheet.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{timesheet.employee?.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {timesheet.employee?.employeeId}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{timesheet.employee?.departmentName}</TableCell>
                  <TableCell>{formatDuration(timesheet.totalRegularHours)}</TableCell>
                  <TableCell>{formatDuration(timesheet.totalOvertimeHours)}</TableCell>
                  <TableCell>{formatCurrency(timesheet.totalGrossPay || 0)}</TableCell>
                  <TableCell>{getStatusBadge(timesheet.submissionStatus)}</TableCell>
                  <TableCell>
                    {timesheet.submittedDate 
                      ? new Date(timesheet.submittedDate).toLocaleDateString()
                      : '—'
                    }
                  </TableCell>
                  <TableCell>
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
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {filteredTimesheets.length === 0 && (
            <div className="text-center py-12">
              {timesheets.length === 0 ? (
                <div className="text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-lg font-medium mb-2">No timesheets found</h3>
                  <p>No timesheets have been created for the selected period.</p>
                  {currentUser?.role === 'admin' && (
                    <p className="text-sm mt-2">Timesheets are automatically generated when employees clock in.</p>
                  )}
                </div>
              ) : (
                <div className="text-muted-foreground">
                  <Search className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-lg font-medium mb-2">No results found</h3>
                  <p>Try adjusting your search terms or filters.</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setSearchTerm('')
                      setStatusFilter('all')
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              )}
            </div>
          )}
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