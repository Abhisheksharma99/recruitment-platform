"use client"

import React, { useState, useEffect } from 'react'
import { Calendar, Clock, FileText, Download, Plus, Eye, CheckCircle, XCircle, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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

  const fetchTimesheetData = async () => {
    try {
      setLoading(true)
      
      // Fetch periods
      const periodsResponse = await fetch('/api/hrm/timesheets/periods')
      if (periodsResponse.ok) {
        const periodsData = await periodsResponse.json()
        setPeriods(periodsData.periods || [])
        
        // Set current period if none selected
        if (!selectedPeriod && periodsData.periods.length > 0) {
          const currentPeriod = periodsData.periods.find((p: TimesheetPeriod) => p.status === 'open') || periodsData.periods[0]
          setSelectedPeriod(currentPeriod.id)
        }
      }

      // Fetch timesheets for selected period
      if (selectedPeriod) {
        const timesheetsResponse = await fetch(`/api/hrm/timesheets?periodId=${selectedPeriod}`)
        if (timesheetsResponse.ok) {
          const timesheetsData = await timesheetsResponse.json()
          setTimesheets(timesheetsData.timesheets || [])
        }
      }
    } catch (error: any) {
      console.error('Error fetching timesheet data:', error)
      toast({
        title: "Error",
        description: "Failed to load timesheet data",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTimesheetData()
  }, [selectedPeriod])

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

  const currentPeriod = periods.find(p => p.id === selectedPeriod)
  const pendingApprovals = timesheets.filter(t => t.submissionStatus === 'submitted').length
  const totalTimesheets = timesheets.length
  const approvedTimesheets = timesheets.filter(t => t.submissionStatus === 'approved').length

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
          <h1 className="text-2xl font-bold">Timesheets</h1>
          <p className="text-muted-foreground">
            Manage employee timesheets and payroll periods
          </p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button size="sm">
            <Plus className="h-4 w-4 mr-2" />
            New Period
          </Button>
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

      {/* Timesheets Table */}
      <Card>
        <CardHeader>
          <CardTitle>Employee Timesheets</CardTitle>
          <CardDescription>
            Review and approve employee timesheets for the selected period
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
              {timesheets.map((timesheet) => (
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

          {timesheets.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              No timesheets found for the selected period.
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