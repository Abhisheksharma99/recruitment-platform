"use client"

import React, { useState, useEffect } from 'react'
import { Clock, MapPin, Coffee, LogOut, LogIn, Pause, Play, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import type { ClockWidgetData, ClockInOutRequest } from '@/types/time-attendance'

interface TimeClockWidgetProps {
  employeeId?: string
  compact?: boolean
  className?: string
}

export default function TimeClockWidget({ 
  employeeId, 
  compact = false, 
  className = '' 
}: TimeClockWidgetProps) {
  const { toast } = useToast()
  const [clockData, setClockData] = useState<ClockWidgetData | null>(null)
  const [employee, setEmployee] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState(new Date())
  const [showNotesDialog, setShowNotesDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<'clock_in' | 'clock_out' | 'break_start' | 'break_end' | null>(null)
  const [actionNotes, setActionNotes] = useState('')

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Fetch clock data
  const fetchClockData = async () => {
    try {
      setLoading(true)
      const params = employeeId ? `?employeeId=${employeeId}` : ''
      const response = await fetch(`/api/hrm/time-clock${params}`)
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to fetch clock data')
      }
      
      const data = await response.json()
      setClockData(data.clockData)
      setEmployee(data.employee)
    } catch (error: any) {
      console.error('Error fetching clock data:', error)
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
    fetchClockData()
    // Refresh data every 30 seconds
    const interval = setInterval(fetchClockData, 30000)
    return () => clearInterval(interval)
  }, [employeeId])

  // Handle clock actions
  const handleClockAction = async (action: 'clock_in' | 'clock_out' | 'break_start' | 'break_end', notes?: string) => {
    try {
      setActionLoading(true)

      // Get GPS location if available
      let gpsLocation: { latitude: number; longitude: number } | undefined

      if (navigator.geolocation) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 })
          })
          gpsLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          }
        } catch (geoError) {
          console.warn('Could not get GPS location:', geoError)
        }
      }

      const clockRequest: ClockInOutRequest = {
        entryType: action,
        gpsLocation,
        notes: notes || actionNotes || undefined
      }

      const response = await fetch('/api/hrm/time-clock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clockRequest)
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to process clock action')
      }

      const result = await response.json()
      
      toast({
        title: "Success",
        description: result.message
      })

      // Reset form state
      setActionNotes('')
      setShowNotesDialog(false)
      setPendingAction(null)

      // Refresh data
      await fetchClockData()

    } catch (error: any) {
      toast({
        title: "Error", 
        description: error.message,
        variant: "destructive"
      })
    } finally {
      setActionLoading(false)
    }
  }

  const getActionButton = () => {
    if (!clockData) return null

    const { currentStatus } = clockData

    switch (currentStatus) {
      case 'clocked_out':
        return (
          <Button 
            onClick={() => handleClockAction('clock_in')}
            disabled={actionLoading}
            className="w-full bg-green-600 hover:bg-green-700"
            size={compact ? "sm" : "default"}
          >
            <LogIn className="mr-2 h-4 w-4" />
            Clock In
          </Button>
        )
      
      case 'clocked_in':
        return (
          <div className="space-y-2">
            <Button 
              onClick={() => handleClockAction('break_start')}
              disabled={actionLoading}
              variant="outline"
              className="w-full"
              size={compact ? "sm" : "default"}
            >
              <Coffee className="mr-2 h-4 w-4" />
              Start Break
            </Button>
            <Button 
              onClick={() => {
                setPendingAction('clock_out')
                setShowNotesDialog(true)
              }}
              disabled={actionLoading}
              className="w-full bg-red-600 hover:bg-red-700"
              size={compact ? "sm" : "default"}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Clock Out
            </Button>
          </div>
        )
      
      case 'on_break':
        return (
          <Button 
            onClick={() => handleClockAction('break_end')}
            disabled={actionLoading}
            className="w-full bg-blue-600 hover:bg-blue-700"
            size={compact ? "sm" : "default"}
          >
            <Play className="mr-2 h-4 w-4" />
            End Break
          </Button>
        )
      
      default:
        return null
    }
  }

  const getStatusBadge = () => {
    if (!clockData) return null

    const { currentStatus } = clockData

    switch (currentStatus) {
      case 'clocked_out':
        return <Badge variant="secondary">Clocked Out</Badge>
      case 'clocked_in':
        return <Badge variant="default" className="bg-green-600">Clocked In</Badge>
      case 'on_break':
        return <Badge variant="outline" className="border-blue-600 text-blue-600">On Break</Badge>
      default:
        return <Badge variant="secondary">Unknown</Badge>
    }
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour12: true,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const formatDuration = (hours: number) => {
    const totalMinutes = Math.floor(hours * 60)
    const hrs = Math.floor(totalMinutes / 60)
    const mins = totalMinutes % 60
    return `${hrs}h ${mins}m`
  }

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!clockData) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">
            <AlertCircle className="h-8 w-8 mx-auto mb-2" />
            <p>Unable to load time clock data</p>
            <Button variant="outline" size="sm" onClick={fetchClockData} className="mt-2">
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (compact) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Clock className="h-5 w-5 text-muted-foreground" />
              <div>
                <div className="font-medium text-sm">{formatTime(currentTime)}</div>
                {getStatusBadge()}
              </div>
            </div>
            <div className="text-right text-sm">
              <div className="font-medium">{formatDuration(clockData.todaysSummary.hoursWorked)}</div>
              <div className="text-muted-foreground">Today</div>
            </div>
          </div>
          <div className="mt-3">
            {getActionButton()}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card className={className}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Time Clock
            </CardTitle>
            {getStatusBadge()}
          </div>
          {employee && (
            <CardDescription>
              {employee.name} • {formatTime(currentTime)}
            </CardDescription>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Current Status */}
          {clockData.lastAction && (
            <div className="text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Last Action:</span>
                <span className="font-medium">
                  {clockData.lastAction.type.replace('_', ' ')} at{' '}
                  {new Date(clockData.lastAction.timestamp).toLocaleTimeString('en-US', { 
                    hour12: true, hour: 'numeric', minute: '2-digit' 
                  })}
                </span>
              </div>
              {clockData.lastAction.location && (
                <div className="flex justify-between items-center mt-1">
                  <span className="text-muted-foreground">Location:</span>
                  <span className="text-sm flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {clockData.lastAction.location}
                  </span>
                </div>
              )}
            </div>
          )}

          <Separator />

          {/* Today's Summary */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-muted-foreground">Clock In</div>
              <div className="font-medium">
                {clockData.todaysSummary.clockInTime 
                  ? new Date(clockData.todaysSummary.clockInTime).toLocaleTimeString('en-US', { 
                      hour12: true, hour: 'numeric', minute: '2-digit' 
                    })
                  : '—'
                }
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Hours Worked</div>
              <div className="font-medium">{formatDuration(clockData.todaysSummary.hoursWorked)}</div>
            </div>
            <div>
              <div className="text-muted-foreground">Break Time</div>
              <div className="font-medium">{clockData.todaysSummary.breakTime}m</div>
            </div>
            <div>
              <div className="text-muted-foreground">Overtime</div>
              <div className="font-medium">
                {clockData.todaysSummary.overtimeHours > 0 
                  ? formatDuration(clockData.todaysSummary.overtimeHours)
                  : '—'
                }
              </div>
            </div>
          </div>

          {/* Schedule Info */}
          {clockData.schedule && (
            <>
              <Separator />
              <div className="text-sm">
                <div className="text-muted-foreground mb-1">Today's Schedule</div>
                <div className="flex justify-between">
                  <span>
                    {clockData.schedule.startTime} - {clockData.schedule.endTime}
                  </span>
                  <span className="text-muted-foreground">
                    {clockData.schedule.breakDuration}m break
                  </span>
                </div>
                {clockData.schedule.isFlexible && (
                  <div className="text-xs text-blue-600 mt-1">Flexible Schedule</div>
                )}
              </div>
            </>
          )}

          <Separator />

          {/* Action Button */}
          <div>
            {getActionButton()}
          </div>
        </CardContent>
      </Card>

      {/* Notes Dialog */}
      <Dialog open={showNotesDialog} onOpenChange={setShowNotesDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Notes (Optional)</DialogTitle>
            <DialogDescription>
              You can add notes for your {pendingAction?.replace('_', ' ')} action.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder="Optional notes about this clock action..."
                rows={3}
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => {
                  setShowNotesDialog(false)
                  setPendingAction(null)
                  setActionNotes('')
                }}
              >
                Cancel
              </Button>
              <Button 
                onClick={() => pendingAction && handleClockAction(pendingAction, actionNotes)}
                disabled={actionLoading}
              >
                {pendingAction?.replace('_', ' ').toUpperCase()}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}