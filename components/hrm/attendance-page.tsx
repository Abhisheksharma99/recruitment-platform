"use client"

import React, { useState, useEffect, useRef } from 'react'
import { Calendar, Clock, Users, TrendingUp, Filter, Download, Search, Eye, Edit, CheckCircle, Play, Square, Coffee, Timer } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { TimeClockWidget } from './time-clock-widget'
import type { DailyTimeRecord, AttendanceStats, TimeAttendanceFilters } from '@/types/time-attendance'

interface TodaysTimeEntry {
  id: string
  employeeName: string
  entryType: string
  entryTime: string
  locationVerified: boolean
  notes?: string
}

interface AttendancePageProps {
  className?: string
}

interface DailyActivityDetails {
  employee: {
    id: string
    name: string
    email: string
    employeeNumber: string
  }
  date: string
  dailySummary: any
  timeEntries: any[]
  totalEntries: number
}

export default function AttendancePage({ className = '' }: AttendancePageProps) {
  const { toast } = useToast()
  const [attendanceRecords, setAttendanceRecords] = useState<DailyTimeRecord[]>([])
  const [todaysEntries, setTodaysEntries] = useState<TodaysTimeEntry[]>([])
  const [stats, setStats] = useState<AttendanceStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [showEmployeeView, setShowEmployeeView] = useState(true) // Admin toggle
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [selectedDayDetails, setSelectedDayDetails] = useState<DailyActivityDetails | null>(null)
  const [dayDetailsDialogOpen, setDayDetailsDialogOpen] = useState(false)
  const [selectedActivityDate, setSelectedActivityDate] = useState(new Date().toISOString().split('T')[0])
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const datePickerRef = useRef<HTMLDivElement>(null)
  const [filters, setFilters] = useState<TimeAttendanceFilters>({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    department: 'all',
    attendanceStatus: 'all'
  })
  const [selectedRecord, setSelectedRecord] = useState<DailyTimeRecord | null>(null)
  const [managerNotes, setManagerNotes] = useState('')
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [approvalAction, setApprovalAction] = useState<'approved' | 'rejected'>('approved')

  const fetchTodaysEntries = async (date?: string) => {
    try {
      const targetDate = date || selectedActivityDate

      // Fetch attendance records for the selected date
      const response = await fetch(`/api/hrm/attendance?startDate=${targetDate}&endDate=${targetDate}&limit=50`)
      if (response.ok) {
        const data = await response.json()
        const records = data.attendanceRecords || []
        const allEntries: TodaysTimeEntry[] = []

        // Extract all time entries from all employee records for the date
        records.forEach((record: any) => {
          if (record.timeEntries && record.timeEntries.length > 0) {
            const entries = record.timeEntries.map((entry: any) => ({
              id: entry.id,
              employeeName: record.employee?.name || 'Unknown',
              entryType: entry.entryType,
              entryTime: entry.entryTime,
              locationVerified: entry.locationVerified || false,
              notes: entry.notes || ''
            }))
            allEntries.push(...entries)
          }
        })

        // Sort entries by time (most recent first)
        allEntries.sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime())

        console.log(`Fetched ${allEntries.length} time entries for ${targetDate}`)
        setTodaysEntries(allEntries)
      } else {
        console.error('Failed to fetch attendance data for date:', targetDate)
        setTodaysEntries([])
      }
    } catch (error) {
      console.error('Error fetching entries for date:', error)
      setTodaysEntries([])
    }
  }

  const handleActivityDateChange = async (newDate: string) => {
    setSelectedActivityDate(newDate)
    setDatePickerOpen(false)
    await fetchTodaysEntries(newDate)
  }

  const fetchAttendanceData = async () => {
    try {
      setLoading(true)

      // First call to get user info and initial data
      const initialParams = new URLSearchParams({
        startDate: filters.startDate || '',
        endDate: filters.endDate || '',
        department: filters.department || 'all',
        status: filters.attendanceStatus || 'all',
        includeStats: 'true',
        limit: '100',
        offset: '0'
      })

      const response = await fetch(`/api/hrm/attendance?${initialParams}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch attendance data')
      }

      const data = await response.json()

      // Set current user info from API response
      if (data.currentUser) {
        setCurrentUser(data.currentUser)

        // If admin is viewing their own data, make a second call with employeeId filter
        if (data.currentUser.role === 'admin' && !showEmployeeView) {
          const personalParams = new URLSearchParams(initialParams)
          personalParams.set('employeeId', data.currentUser.id)

          const personalResponse = await fetch(`/api/hrm/attendance?${personalParams}`)
          if (personalResponse.ok) {
            const personalData = await personalResponse.json()
            setAttendanceRecords(personalData.attendanceRecords || [])
            setStats(personalData.stats)
          } else {
            // Fallback to initial data
            setAttendanceRecords(data.attendanceRecords || [])
            setStats(data.stats)
          }
        } else {
          // Use initial data for all employees view or non-admin users
          setAttendanceRecords(data.attendanceRecords || [])
          setStats(data.stats)
        }
      } else {
        // Fallback if no user data
        setAttendanceRecords(data.attendanceRecords || [])
        setStats(data.stats)
      }

      // Also fetch today's entries
      await fetchTodaysEntries()
    } catch (error: any) {
      console.error('Error fetching attendance data:', error)
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchDailyActivityDetails = async (employeeId: string, date: string) => {
    try {
      const params = new URLSearchParams({
        employeeId,
        date
      })

      const response = await fetch(`/api/hrm/attendance/daily?${params}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch daily activity')
      }

      const data = await response.json()
      if (data.success) {
        setSelectedDayDetails(data)
        setDayDetailsDialogOpen(true)
      }
    } catch (error: any) {
      console.error('Error fetching daily activity:', error)
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  useEffect(() => {
    fetchAttendanceData()
    fetchTodaysEntries()
  }, [filters, showEmployeeView])

  // Close date picker when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (datePickerRef.current && !datePickerRef.current.contains(event.target as Node)) {
        setDatePickerOpen(false)
      }
    }

    if (datePickerOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [datePickerOpen])

  // Refresh today's entries every 30 seconds to show live activity
  useEffect(() => {
    const interval = setInterval(() => {
      fetchTodaysEntries()
    }, 30000)

    return () => clearInterval(interval)
  }, [])

  const handleManagerReview = async () => {
    if (!selectedRecord) return

    try {
      const response = await fetch(`/api/hrm/attendance?id=${selectedRecord.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvalStatus: approvalAction,
          managerNotes
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to review attendance record')
      }

      toast({
        title: "Success",
        description: `Time entry ${approvalAction} successfully`
      })

      setReviewDialogOpen(false)
      setSelectedRecord(null)
      setManagerNotes('')
      setApprovalAction('approved')
      fetchAttendanceData()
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
      present: { variant: 'default', className: 'bg-green-600', text: 'Present (8h+)' },
      half_day: { variant: 'secondary', className: 'bg-blue-600', text: 'Half Day (5-8h)' },
      partial: { variant: 'secondary', className: 'bg-yellow-600', text: 'Partial (4-5h)' },
      absent: { variant: 'destructive', className: '', text: 'Absent (<4h)' },
      late: { variant: 'outline', className: 'border-orange-600 text-orange-600', text: 'Late' },
      early_departure: { variant: 'outline', className: 'border-purple-600 text-purple-600', text: 'Early' }
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.absent
    return (
      <Badge variant={config.variant as any} className={config.className}>
        {config.text}
      </Badge>
    )
  }

  const getApprovalBadge = (status: string) => {
    const statusConfig = {
      pending: { variant: 'outline', className: 'border-yellow-600 text-yellow-600', text: 'Pending' },
      approved: { variant: 'default', className: 'bg-green-600', text: 'Approved' },
      rejected: { variant: 'destructive', className: '', text: 'Rejected' }
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending
    return (
      <Badge variant={config.variant as any} className={config.className}>
        {config.text}
      </Badge>
    )
  }

  const formatTime = (timeString?: string) => {
    if (!timeString) return '—'
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }

  const formatDuration = (hours: number) => {
    const totalMinutes = Math.floor(hours * 60)
    const hrs = Math.floor(totalMinutes / 60)
    const mins = totalMinutes % 60
    return `${hrs}h ${mins}m`
  }

  const getEntryTypeIcon = (entryType: string) => {
    switch (entryType) {
      case 'clock_in':
        return <Play className="h-4 w-4 text-green-600" />
      case 'clock_out':
        return <Square className="h-4 w-4 text-red-600" />
      case 'break_start':
        return <Coffee className="h-4 w-4 text-yellow-600" />
      case 'break_end':
        return <Timer className="h-4 w-4 text-blue-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const getEntryTypeLabel = (entryType: string) => {
    const labels = {
      clock_in: 'Clock In',
      clock_out: 'Clock Out',
      break_start: 'Break Start',
      break_end: 'Break End'
    }
    return labels[entryType as keyof typeof labels] || entryType
  }

  const exportToCSV = (type: 'attendance' | 'today') => {
    try {
      let headers: string[]
      let rows: string[][]
      let filename: string

      if (type === 'today') {
        // Export today's time entries
        headers = [
          'Employee Name',
          'Entry Type',
          'Entry Time',
          'Location Verified',
          'Notes'
        ]

        rows = todaysEntries.map(entry => [
          entry.employeeName,
          getEntryTypeLabel(entry.entryType),
          formatTime(entry.entryTime),
          entry.locationVerified ? 'Yes' : 'No',
          entry.notes || ''
        ])

        filename = `todays_activity_${new Date().toISOString().split('T')[0]}.csv`
      } else {
        // Export attendance records
        headers = [
          'Employee Name',
          'Employee ID',
          'Date',
          'Entry Type',
          'Entry Time',
          'Approval Status',
          'Location Verified',
          'Notes'
        ]

        rows = attendanceRecords.map(record => [
          (record as any).employee?.name || 'Unknown',
          (record as any).employee?.employeeNumber || 'N/A',
          new Date((record as any).workDate || new Date()).toLocaleDateString(),
          getEntryTypeLabel((record as any).entryType || 'N/A'),
          (record as any).entryTime ? formatTime((record as any).entryTime) : 'N/A',
          (record as any).approvalStatus || 'Pending',
          (record as any).locationVerified ? 'Yes' : 'No',
          (record as any).notes || ''
        ])

        filename = `attendance_records_${new Date().toISOString().split('T')[0]}.csv`
      }

      // Combine headers and rows
      const csvContent = [headers, ...rows]
        .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
        .join('\n')

      // Create and download the file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)

      link.setAttribute('href', url)
      link.setAttribute('download', filename)
      link.style.visibility = 'hidden'

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      toast({
        title: "Export Successful",
        description: `${rows.length} records exported to CSV`
      })
    } catch (error) {
      console.error('Export error:', error)
      toast({
        title: "Export Failed",
        description: "Failed to export data",
        variant: "destructive"
      })
    }
  }

  const filteredRecords = attendanceRecords.filter(record =>
    record.employee?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.employee?.employeeId?.toLowerCase().includes(searchTerm.toLowerCase())
  )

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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Time & Attendance</h1>
          <p className="text-muted-foreground">
            {showEmployeeView && currentUser?.role === 'admin'
              ? 'Viewing all employee attendance records'
              : 'Track and manage attendance and working hours'
            }
          </p>
        </div>
        <div className="flex items-center space-x-4">
          {/* Admin Toggle */}
          {currentUser?.role === 'admin' && (
            <div className="flex items-center space-x-2">
              <Label htmlFor="view-toggle" className="text-sm font-medium">
                {showEmployeeView ? 'All Employees' : 'My Attendance'}
              </Label>
              <Switch
                id="view-toggle"
                checked={showEmployeeView}
                onCheckedChange={setShowEmployeeView}
              />
            </div>
          )}

          <div className="flex space-x-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                disabled={attendanceRecords.length === 0 && todaysEntries.length === 0}
              >
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onClick={() => exportToCSV('attendance')}
                disabled={attendanceRecords.length === 0}
              >
                Attendance Records ({attendanceRecords.length})
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => exportToCSV('today')}
                disabled={todaysEntries.length === 0}
              >
                Today's Activity ({todaysEntries.length})
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Stats Overview */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <Users className="h-8 w-8 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.presentToday}</p>
                  <p className="text-xs text-muted-foreground">Present Today</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <Clock className="h-8 w-8 text-green-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.averageHoursPerDay}h</p>
                  <p className="text-xs text-muted-foreground">Avg Hours/Day</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <TrendingUp className="h-8 w-8 text-purple-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.attendanceRate}%</p>
                  <p className="text-xs text-muted-foreground">Attendance Rate</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2">
                <Calendar className="h-8 w-8 text-orange-600" />
                <div>
                  <p className="text-2xl font-bold">{stats.lateToday}</p>
                  <p className="text-xs text-muted-foreground">Late Today</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="attendance" className="space-y-4">
        <TabsList>
          <TabsTrigger value="attendance">Attendance Records</TabsTrigger>
          <TabsTrigger value="clock">Time Clock</TabsTrigger>
        </TabsList>

        <TabsContent value="attendance" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div>
                  <Input
                    placeholder="Search employees..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full"
                  />
                </div>
                
                <div>
                  <Input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))}
                  />
                </div>

                <div>
                  <Input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))}
                  />
                </div>

                <div>
                  <Select 
                    value={filters.attendanceStatus} 
                    onValueChange={(value) => setFilters(prev => ({ ...prev, attendanceStatus: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="present">Present</SelectItem>
                      <SelectItem value="absent">Absent</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                      <SelectItem value="late">Late</SelectItem>
                      <SelectItem value="early_departure">Early Departure</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Select 
                    value={filters.department} 
                    onValueChange={(value) => setFilters(prev => ({ ...prev, department: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      <SelectItem value="engineering">Engineering</SelectItem>
                      <SelectItem value="sales">Sales</SelectItem>
                      <SelectItem value="marketing">Marketing</SelectItem>
                      <SelectItem value="hr">Human Resources</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Records Table */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Records</CardTitle>
              <CardDescription>
                Daily attendance records with working hours and status
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Clock Out</TableHead>
                    <TableHead>Hours Worked</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Entries</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.length > 0 ? (
                    filteredRecords.map((record, index) => (
                      <TableRow
                        key={record.id || index}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => {
                          const employeeId = showEmployeeView
                            ? (record as any).employee?.userId || (record as any).userId
                            : currentUser?.id
                          const date = (record as any).workDate
                          if (employeeId && date) {
                            fetchDailyActivityDetails(employeeId, date)
                          }
                        }}
                      >
                        <TableCell>
                          <div>
                            <div className="font-medium">{record.employee?.name || 'Unknown'}</div>
                            <div className="text-sm text-muted-foreground">
                              {record.employee?.employeeNumber || 'No ID'}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {new Date(record.workDate || new Date()).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {record.clockInTime ? formatTime(record.clockInTime) : '—'}
                        </TableCell>
                        <TableCell>
                          {record.clockOutTime ? formatTime(record.clockOutTime) : '—'}
                        </TableCell>
                        <TableCell>
                          {record.hoursWorked ? formatDuration(record.hoursWorked) : '0h 0m'}
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(record.attendanceStatus || 'absent')}
                          {record.hasLocationVerification && (
                            <div className="text-xs text-green-600 mt-1 flex items-center">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Verified
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {record.entryCount || 0} entries
                          </Badge>
                          {record.requiresApproval && (
                            <div className="text-xs text-orange-600 mt-1">Pending</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                const employeeId = showEmployeeView
                                  ? (record as any).employee?.userId || (record as any).userId
                                  : currentUser?.id
                                const date = (record as any).workDate
                                if (employeeId && date) {
                                  fetchDailyActivityDetails(employeeId, date)
                                }
                              }}
                              title="View daily activity details"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-4">
                        No attendance records found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>

              {filteredRecords.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No attendance records found for the selected criteria.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="clock" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TimeClockWidget />
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>
                      {selectedActivityDate === new Date().toISOString().split('T')[0]
                        ? "Today's Activity"
                        : `Activity for ${new Date(selectedActivityDate).toLocaleDateString()}`
                      }
                    </CardTitle>
                    <CardDescription>Recent clock in/out activity</CardDescription>
                  </div>
                  <div className="relative">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDatePickerOpen(!datePickerOpen)}
                      className="h-8 w-8 p-0"
                    >
                      <Calendar className="h-4 w-4" />
                    </Button>
                    {datePickerOpen && (
                      <div ref={datePickerRef} className="absolute right-0 top-10 z-50 bg-background border rounded-lg shadow-lg p-4">
                        <div className="space-y-2">
                          <label className="text-sm font-medium">Select Date:</label>
                          <Input
                            type="date"
                            value={selectedActivityDate}
                            onChange={(e) => handleActivityDateChange(e.target.value)}
                            className="w-40"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {todaysEntries.length > 0 ? (
                    todaysEntries.slice(0, 8).map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between p-3 border rounded-lg bg-card hover:bg-muted/50 dark:hover:bg-muted/20 transition-colors">
                        <div className="flex items-center space-x-3">
                          {getEntryTypeIcon(entry.entryType)}
                          <div>
                            <div className="font-medium text-foreground">{entry.employeeName}</div>
                            <div className="text-sm text-muted-foreground">
                              {getEntryTypeLabel(entry.entryType)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-medium text-foreground">
                            {formatTime(entry.entryTime)}
                          </div>
                          {entry.locationVerified && (
                            <div className="text-xs text-green-600 dark:text-green-400 flex items-center justify-end">
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Verified
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8">
                      <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No time entries today</p>
                      <p className="text-sm text-muted-foreground">Entries will appear here when employees clock in/out</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Manager Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manager Review</DialogTitle>
            <DialogDescription>
              Review attendance record for {selectedRecord?.employee?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <Label>Date</Label>
                <p>{selectedRecord ? new Date(selectedRecord.workDate).toLocaleDateString() : ''}</p>
              </div>
              <div>
                <Label>Entry Type</Label>
                <p className="capitalize">{selectedRecord?.entryType?.replace('_', ' ')}</p>
              </div>
              <div>
                <Label>Time</Label>
                <p>{selectedRecord ? formatTime(selectedRecord.entryTime) : ''}</p>
              </div>
              <div>
                <Label>Current Status</Label>
                <p>{getApprovalBadge(selectedRecord?.approvalStatus || 'pending')}</p>
              </div>
            </div>

            <div>
              <Label>Approval Action</Label>
              <RadioGroup value={approvalAction} onValueChange={(value) => setApprovalAction(value as 'approved' | 'rejected')}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="approved" id="approved" />
                  <Label htmlFor="approved" className="text-green-600">Approve</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="rejected" id="rejected" />
                  <Label htmlFor="rejected" className="text-red-600">Reject</Label>
                </div>
              </RadioGroup>
            </div>

            <div>
              <Label htmlFor="managerNotes">Manager Notes</Label>
              <Textarea
                id="managerNotes"
                value={managerNotes}
                onChange={(e) => setManagerNotes(e.target.value)}
                placeholder="Add notes about this time entry..."
                rows={3}
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleManagerReview}
                variant={approvalAction === 'approved' ? 'default' : 'destructive'}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                {approvalAction === 'approved' ? 'Approve' : 'Reject'} Entry
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Daily Activity Details Dialog */}
      <Dialog open={dayDetailsDialogOpen} onOpenChange={setDayDetailsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Daily Activity Details - {selectedDayDetails?.employee.name}
            </DialogTitle>
            <DialogDescription>
              {selectedDayDetails?.date && new Date(selectedDayDetails.date).toLocaleDateString()} - Time entries and activity summary
            </DialogDescription>
          </DialogHeader>

          {selectedDayDetails && (
            <div className="space-y-6">
              {/* Employee Info */}
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <Users className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">{selectedDayDetails.employee.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      Employee ID: {selectedDayDetails.employee.employeeNumber || 'N/A'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-muted-foreground">Date</div>
                  <div className="font-semibold">{new Date(selectedDayDetails.date).toLocaleDateString()}</div>
                </div>
              </div>

              {/* Daily Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center space-x-2">
                      <Play className="h-4 w-4 text-green-600" />
                      <div className="text-sm text-muted-foreground">Clock In</div>
                    </div>
                    <div className="text-lg font-semibold mt-1">
                      {selectedDayDetails.dailySummary?.actualClockInTime
                        ? formatTime(selectedDayDetails.dailySummary.actualClockInTime)
                        : '—'}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center space-x-2">
                      <Square className="h-4 w-4 text-red-600" />
                      <div className="text-sm text-muted-foreground">Clock Out</div>
                    </div>
                    <div className="text-lg font-semibold mt-1">
                      {selectedDayDetails.dailySummary?.actualClockOutTime
                        ? formatTime(selectedDayDetails.dailySummary.actualClockOutTime)
                        : '—'}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center space-x-2">
                      <Clock className="h-4 w-4 text-blue-600" />
                      <div className="text-sm text-muted-foreground">Hours Worked</div>
                    </div>
                    <div className="text-lg font-semibold mt-1">
                      {selectedDayDetails.dailySummary?.actualHoursWorked
                        ? formatDuration(selectedDayDetails.dailySummary.actualHoursWorked)
                        : '0h 0m'}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <div className="text-sm text-muted-foreground">Status</div>
                    </div>
                    <div className="mt-1">
                      {getStatusBadge(selectedDayDetails.dailySummary?.attendanceStatus || 'absent')}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Additional Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm text-muted-foreground">Total Entries</div>
                        <div className="text-2xl font-bold">{selectedDayDetails.totalEntries}</div>
                      </div>
                      <Timer className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm text-muted-foreground">Break Time</div>
                        <div className="text-2xl font-bold">
                          {selectedDayDetails.dailySummary?.actualBreakDuration
                            ? `${selectedDayDetails.dailySummary.actualBreakDuration}m`
                            : '0m'}
                        </div>
                      </div>
                      <Coffee className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm text-muted-foreground">Location Verified</div>
                        <div className="text-2xl font-bold">
                          {selectedDayDetails.timeEntries.filter(e => e.locationVerified).length}
                        </div>
                      </div>
                      <CheckCircle className="h-8 w-8 text-green-600" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Time Entries Timeline */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">Timeline ({selectedDayDetails.totalEntries} entries)</h3>
                  <Badge variant="secondary">
                    {new Date(selectedDayDetails.date).toLocaleDateString('en-US', { weekday: 'long' })}
                  </Badge>
                </div>

                {selectedDayDetails.timeEntries.length > 0 ? (
                  <div className="space-y-4">
                    {selectedDayDetails.timeEntries.map((entry, index) => (
                      <div key={entry.id || index} className="relative">
                        {/* Timeline line */}
                        {index < selectedDayDetails.timeEntries.length - 1 && (
                          <div className="absolute left-5 top-12 w-0.5 h-8 bg-border"></div>
                        )}

                        <div className="flex items-start space-x-4 p-4 border rounded-lg bg-card hover:bg-muted/50 transition-colors">
                          <div className="flex-shrink-0 mt-1">
                            {getEntryTypeIcon(entry.entryType)}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-2">
                                <span className="font-medium">{getEntryTypeLabel(entry.entryType)}</span>
                                <span className="text-lg font-mono">{formatTime(entry.entryTime)}</span>
                              </div>

                              <div className="flex items-center space-x-2">
                                {entry.locationVerified && (
                                  <div className="flex items-center text-green-600 text-xs">
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                    Location Verified
                                  </div>
                                )}
                                {entry.isManualEntry && (
                                  <Badge variant="outline" className="text-xs">Manual Entry</Badge>
                                )}
                                {entry.approvalStatus && entry.approvalStatus !== 'approved' && (
                                  <div>{getApprovalBadge(entry.approvalStatus)}</div>
                                )}
                              </div>
                            </div>

                            {entry.notes && (
                              <div className="mt-2 text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                                <strong>Note:</strong> {entry.notes}
                              </div>
                            )}

                            {/* Duration since last entry */}
                            {index > 0 && (
                              <div className="mt-2 text-xs text-muted-foreground">
                                {(() => {
                                  const prev = selectedDayDetails.timeEntries[index - 1]
                                  const current = entry
                                  const duration = new Date(current.entryTime).getTime() - new Date(prev.entryTime).getTime()
                                  const minutes = Math.round(duration / (1000 * 60))
                                  return `${minutes} minutes since last entry`
                                })()}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <h4 className="text-lg font-medium mb-2">No time entries found</h4>
                    <p>No clock in/out activities recorded for this date</p>
                  </div>
                )}
              </div>

              {/* Summary & Notes Section */}
              <div className="mt-6 p-4 bg-muted/30 rounded-lg">
                <h4 className="font-medium mb-2 flex items-center">
                  <Users className="h-4 w-4 mr-2" />
                  Daily Summary
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">First Activity:</span>
                    <span className="ml-2 font-medium">
                      {selectedDayDetails.timeEntries.length > 0
                        ? formatTime(selectedDayDetails.timeEntries[0].entryTime)
                        : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Last Activity:</span>
                    <span className="ml-2 font-medium">
                      {selectedDayDetails.timeEntries.length > 0
                        ? formatTime(selectedDayDetails.timeEntries[selectedDayDetails.timeEntries.length - 1].entryTime)
                        : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Manual Entries:</span>
                    <span className="ml-2 font-medium">
                      {selectedDayDetails.timeEntries.filter(e => e.isManualEntry).length}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Pending Approvals:</span>
                    <span className="ml-2 font-medium">
                      {selectedDayDetails.timeEntries.filter(e => e.approvalStatus === 'pending').length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}