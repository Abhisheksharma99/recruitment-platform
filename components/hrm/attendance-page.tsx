"use client"

import React, { useState, useEffect } from 'react'
import { Calendar, Clock, Users, TrendingUp, Filter, Download, Search, Eye, Edit, CheckCircle, Play, Square, Coffee, Timer } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { TimeClockWidget } from './time-clock-widget'
import type { DailyTimeRecord, AttendanceStats, TimeAttendanceFilters } from '@/types/time-attendance'

interface AttendancePageProps {
  className?: string
}

export default function AttendancePage({ className = '' }: AttendancePageProps) {
  const { toast } = useToast()
  const [attendanceRecords, setAttendanceRecords] = useState<DailyTimeRecord[]>([])
  const [stats, setStats] = useState<AttendanceStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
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

  const fetchAttendanceData = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        startDate: filters.startDate || '',
        endDate: filters.endDate || '',
        department: filters.department || 'all',
        status: filters.attendanceStatus || 'all',
        includeStats: 'true',
        limit: '100',
        offset: '0'
      })

      const response = await fetch(`/api/hrm/attendance?${params}`)
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch attendance data')
      }

      const data = await response.json()
      setAttendanceRecords(data.attendanceRecords || [])
      setStats(data.stats)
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

  useEffect(() => {
    fetchAttendanceData()
  }, [filters])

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
      present: { variant: 'default', className: 'bg-green-600', text: 'Present' },
      absent: { variant: 'destructive', className: '', text: 'Absent' },
      partial: { variant: 'secondary', className: 'bg-yellow-600', text: 'Partial' },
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
            Track and manage employee attendance and working hours
          </p>
        </div>
        <div className="flex space-x-2">
          <Button
            variant="outline"
            size="sm"
            data-action="data_export"
            data-export-type="csv"
            data-source="attendance"
            data-description="Export attendance data to CSV"
          >
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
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
                    <TableHead>Entry Type</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Approval Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{record.employee?.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {record.employee?.employeeNumber}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {new Date(record.workDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          {record.entryType === 'clock_in' && <Play className="h-3 w-3 text-green-600" />}
                          {record.entryType === 'clock_out' && <Square className="h-3 w-3 text-red-600" />}
                          {record.entryType === 'break_start' && <Coffee className="h-3 w-3 text-yellow-600" />}
                          {record.entryType === 'break_end' && <Timer className="h-3 w-3 text-blue-600" />}
                          <span className="capitalize">{record.entryType?.replace('_', ' ')}</span>
                        </div>
                      </TableCell>
                      <TableCell>{formatTime(record.entryTime)}</TableCell>
                      <TableCell>{getApprovalBadge(record.approvalStatus || 'pending')}</TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          {(record.approvalStatus === 'pending' || record.requiresApproval) && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedRecord(record)
                                setReviewDialogOpen(true)
                              }}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          )}
                          <Button variant="outline" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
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
                <CardTitle>Today's Activity</CardTitle>
                <CardDescription>Recent clock in/out activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {attendanceRecords.slice(0, 5).map((record) => (
                    <div key={record.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <div className="font-medium">{record.employee?.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatTime(record.actualClockInTime)} - {formatTime(record.actualClockOutTime)}
                        </div>
                      </div>
                      <div className="text-right">
                        {getStatusBadge(record.attendanceStatus)}
                        <div className="text-sm text-muted-foreground mt-1">
                          {formatDuration(record.actualHoursWorked || 0)}
                        </div>
                      </div>
                    </div>
                  ))}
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
    </div>
  )
}