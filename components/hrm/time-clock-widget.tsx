"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Clock, Play, Square, Coffee, Timer, MapPin, Calendar } from "lucide-react"
import { toast } from "sonner"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"

interface ClockData {
  currentStatus: 'clocked_out' | 'clocked_in' | 'on_break'
  lastAction?: {
    type: string
    timestamp: string
    location: string
  }
  todaysSummary: {
    clockInTime?: string
    hoursWorked: number
    breakTime: number
    overtimeHours: number
    status: string
  }
  schedule?: {
    startTime: string
    endTime: string
    breakDuration: number
    isFlexible: boolean
  }
}

interface TimeEntry {
  id: string
  entryType: 'clock_in' | 'clock_out' | 'break_start' | 'break_end'
  entryTime: string
  ipAddress?: string
  locationVerified: boolean
  notes?: string
  isOvertime: boolean
}

interface Employee {
  id: string
  name: string
  userId: string
  hasEmployeeProfile: boolean
}

export function TimeClockWidget() {
  const [clockData, setClockData] = useState<ClockData | null>(null)
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [todayEntries, setTodayEntries] = useState<TimeEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState(new Date())
  const [notes, setNotes] = useState("")

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Fetch initial clock data
  useEffect(() => {
    fetchClockData()
  }, [])

  const fetchClockData = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/hrm/time-clock')
      const data = await response.json()

      if (response.ok && data.success) {
        setClockData(data.clockData)
        setEmployee(data.employee)
        setTodayEntries(data.todayEntries || [])
      } else {
        toast.error(data.error || 'Failed to fetch time clock data')
      }
    } catch (error) {
      console.error('Error fetching clock data:', error)
      toast.error('Failed to load time clock data')
    } finally {
      setLoading(false)
    }
  }

  const handleClockAction = async (entryType: 'clock_in' | 'clock_out' | 'break_start' | 'break_end') => {
    try {
      setActionLoading(true)

      const response = await fetch('/api/hrm/time-clock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryType,
          notes: notes.trim(),
          gpsLocation: await getCurrentLocation()
        })
      })

      const data = await response.json()

      if (response.ok && data.success) {
        toast.success(data.message)
        setNotes("")
        await fetchClockData() // Refresh data
      } else {
        toast.error(data.error || 'Clock action failed')
      }
    } catch (error) {
      console.error('Clock action error:', error)
      toast.error('Failed to process clock action')
    } finally {
      setActionLoading(false)
    }
  }

  const getCurrentLocation = async (): Promise<{latitude: number, longitude: number} | null> => {
    return new Promise((resolve) => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude
            })
          },
          () => resolve(null),
          { timeout: 5000 }
        )
      } else {
        resolve(null)
      }
    })
  }

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    })
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const formatDuration = (hours: number) => {
    const totalMinutes = Math.round(hours * 60)
    const hrs = Math.floor(totalMinutes / 60)
    const mins = totalMinutes % 60
    return `${hrs}h ${mins}m`
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'clocked_in': return 'bg-green-100 text-green-800'
      case 'clocked_out': return 'bg-gray-100 text-gray-800'
      case 'on_break': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-blue-100 text-blue-800'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'clocked_in': return <Play className="h-4 w-4" />
      case 'clocked_out': return <Square className="h-4 w-4" />
      case 'on_break': return <Coffee className="h-4 w-4" />
      default: return <Clock className="h-4 w-4" />
    }
  }

  const getAvailableActions = () => {
    if (!clockData) return []

    switch (clockData.currentStatus) {
      case 'clocked_out':
        return [{ type: 'clock_in', label: 'Clock In', icon: Play, variant: 'default' as const }]
      case 'clocked_in':
        return [
          { type: 'clock_out', label: 'Clock Out', icon: Square, variant: 'destructive' as const },
          { type: 'break_start', label: 'Start Break', icon: Coffee, variant: 'outline' as const }
        ]
      case 'on_break':
        return [{ type: 'break_end', label: 'End Break', icon: Timer, variant: 'default' as const }]
      default:
        return []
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

  const getEntryTypeIcon = (entryType: string) => {
    switch (entryType) {
      case 'clock_in':
        return <Play className="h-3 w-3 text-green-600" />
      case 'clock_out':
        return <Square className="h-3 w-3 text-red-600" />
      case 'break_start':
        return <Coffee className="h-3 w-3 text-yellow-600" />
      case 'break_end':
        return <Timer className="h-3 w-3 text-blue-600" />
      default:
        return <Clock className="h-3 w-3" />
    }
  }

  if (loading) {
    return (
      <Card className="w-full max-w-md">
        <CardContent className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    )
  }

  if (!clockData || !employee) {
    return (
      <Card className="w-full max-w-md">
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">Unable to load time clock</p>
            <Button onClick={fetchClockData} className="mt-4">
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  const availableActions = getAvailableActions()

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <Clock className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Time Clock</CardTitle>
        </div>
        <CardDescription>Welcome, {employee.name}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Current Time */}
        <div className="text-center">
          <div className="text-3xl font-bold text-primary">{formatTime(currentTime)}</div>
          <div className="text-sm text-muted-foreground">{formatDate(currentTime)}</div>
        </div>

        <Separator />

        {/* Current Status */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Status:</span>
          <Badge className={getStatusColor(clockData.currentStatus)}>
            <div className="flex items-center space-x-1">
              {getStatusIcon(clockData.currentStatus)}
              <span className="capitalize">{clockData.currentStatus.replace('_', ' ')}</span>
            </div>
          </Badge>
        </div>

        {/* Last Action */}
        {clockData.lastAction && (
          <div className="text-sm text-muted-foreground">
            <div className="flex items-center space-x-1">
              <MapPin className="h-3 w-3" />
              <span>Last: {clockData.lastAction.type.replace('_', ' ')} at {new Date(clockData.lastAction.timestamp).toLocaleTimeString()}</span>
            </div>
          </div>
        )}

        <Separator />

        {/* Today's Summary */}
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Today's Summary</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Hours Worked:</span>
              <div className="font-medium">{formatDuration(clockData.todaysSummary.hoursWorked)}</div>
            </div>
            <div>
              <span className="text-muted-foreground">Break Time:</span>
              <div className="font-medium">{clockData.todaysSummary.breakTime}m</div>
            </div>
          </div>

          {clockData.todaysSummary.clockInTime && (
            <div className="text-sm">
              <span className="text-muted-foreground">Started at:</span>
              <span className="font-medium ml-1">
                {new Date(clockData.todaysSummary.clockInTime).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            </div>
          )}

          {clockData.todaysSummary.overtimeHours > 0 && (
            <div className="text-sm">
              <span className="text-muted-foreground">Overtime:</span>
              <span className="font-medium ml-1 text-orange-600">
                {formatDuration(clockData.todaysSummary.overtimeHours)}
              </span>
            </div>
          )}
        </div>

        {/* Schedule Info */}
        {clockData.schedule && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Schedule</h4>
              <div className="text-sm text-muted-foreground">
                {clockData.schedule.startTime} - {clockData.schedule.endTime}
                {clockData.schedule.isFlexible && (
                  <Badge variant="outline" className="ml-2 text-xs">Flexible</Badge>
                )}
              </div>
            </div>
          </>
        )}

        {/* Today's Activity */}
        {todayEntries.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Today's Activity</h4>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {todayEntries.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between text-xs p-2 bg-gray-50 rounded">
                    <div className="flex items-center space-x-2">
                      {getEntryTypeIcon(entry.entryType)}
                      <span className="font-medium">{getEntryTypeLabel(entry.entryType)}</span>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">
                        {new Date(entry.entryTime).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                      {entry.locationVerified && (
                        <div className="text-green-600 flex items-center">
                          <MapPin className="h-2 w-2 mr-1" />
                          <span className="text-xs">Verified</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        <Separator />

        {/* Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes" className="text-sm font-medium">
            Notes (optional)
          </Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add a note for this clock action..."
            rows={2}
            className="resize-none text-sm"
          />
        </div>

        {/* Action Buttons */}
        <div className="space-y-2">
          {availableActions.map((action) => {
            const Icon = action.icon
            return (
              <Button
                key={action.type}
                onClick={() => handleClockAction(action.type as any)}
                disabled={actionLoading}
                variant={action.variant}
                className="w-full"
                size="lg"
              >
                {actionLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                ) : (
                  <Icon className="h-4 w-4 mr-2" />
                )}
                {action.label}
              </Button>
            )
          })}
        </div>

        {/* Refresh Button */}
        <Button
          onClick={fetchClockData}
          variant="ghost"
          size="sm"
          className="w-full"
        >
          <Calendar className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </CardContent>
    </Card>
  )
}