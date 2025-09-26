// Time & Attendance Management Type Definitions

export interface WorkSchedule {
  id: string
  name: string
  description?: string
  scheduleType: 'standard' | 'flexible' | 'shift_work' | 'remote'
  
  // Standard schedule
  startTime?: string
  endTime?: string
  breakDuration?: number // minutes
  breakStartTime?: string
  
  // Flexible schedule
  coreHoursStart?: string
  coreHoursEnd?: string
  minHoursPerDay?: number
  maxHoursPerDay?: number
  
  // Weekly parameters
  workingDaysPerWeek?: number
  totalHoursPerWeek?: number
  
  // Overtime rules
  dailyOvertimeThreshold?: number
  weeklyOvertimeThreshold?: number
  overtimeRateMultiplier?: number
  
  tenantId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface EmployeeSchedule {
  id: string
  employeeId: string
  scheduleId: string
  effectiveDate: string
  endDate?: string
  
  scheduleOverrides?: Record<string, { start: string; end: string }>
  allowedLocations?: string[] // IP addresses or GPS coordinates
  requireLocationVerification: boolean
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  schedule?: WorkSchedule
  employee?: {
    name: string
    employeeId?: string
  }
}

export interface TimeEntry {
  id: string
  employeeId: string
  entryDate: string
  entryType: 'clock_in' | 'clock_out' | 'break_start' | 'break_end'
  entryTime: string
  
  // Location and device
  ipAddress?: string
  userAgent?: string
  deviceInfo?: Record<string, any>
  gpsLocation?: { x: number; y: number }
  locationVerified: boolean
  
  // Adjustments
  originalEntryTime?: string
  adjustedBy?: string
  adjustmentReason?: string
  adjustmentDate?: string
  
  // Approval
  isManualEntry: boolean
  requiresApproval: boolean
  approvedBy?: string
  approvedDate?: string
  approvalStatus: 'pending' | 'approved' | 'rejected'
  
  // Flags
  notes?: string
  isOvertime: boolean
  isHoliday: boolean
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  employee?: {
    name: string
    employeeId?: string
  }
  adjuster?: {
    name: string
  }
  approver?: {
    name: string
  }
}

export interface DailyTimeRecord {
  id: string
  employeeId: string
  workDate: string

  // Scheduled
  scheduledStartTime?: string
  scheduledEndTime?: string
  scheduledHours?: number
  scheduledBreakDuration?: number

  // Actual - API returns both formats
  actualClockInTime?: string
  actualClockOutTime?: string
  clockInTime?: string  // Alternative format returned by API
  clockOutTime?: string // Alternative format returned by API
  actualHoursWorked?: number
  hoursWorked?: number  // Alternative format returned by API
  actualBreakDuration?: number
  
  // Calculated
  lateArrivalMinutes: number
  earlyDepartureMinutes: number
  overtimeHours: number
  breakViolations: number
  
  // Status
  attendanceStatus: 'present' | 'absent' | 'partial' | 'late' | 'early_departure'
  isHoliday: boolean
  isWeekend: boolean
  isLeaveDay: boolean
  
  leaveRequestId?: string
  
  // Manager review
  requiresManagerReview: boolean
  managerReviewedBy?: string
  managerReviewDate?: string
  managerNotes?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    employeeNumber?: string
    userId?: string
    departmentName?: string
  }
  timeEntries?: TimeEntry[]

  // Additional fields returned by API
  hasLocationVerification?: boolean
  requiresApproval?: boolean
  entryCount?: number
  totalBreakDuration?: number
}

export interface TimesheetPeriod {
  id: string
  periodName: string
  periodType: 'weekly' | 'bi_weekly' | 'monthly'
  startDate: string
  endDate: string
  
  status: 'open' | 'submitted' | 'approved' | 'processed'
  dueDate?: string
  
  processedBy?: string
  processedDate?: string
  payrollBatchId?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  totalEmployees?: number
  submittedTimesheets?: number
  approvedTimesheets?: number
  pendingTimesheets?: number
}

export interface EmployeeTimesheet {
  id: string
  employeeId: string
  periodId: string
  
  // Totals
  totalHoursWorked: number
  totalOvertimeHours: number
  totalBreakTime: number // minutes
  totalRegularHours: number
  
  // Pay calculations
  regularPay?: number
  overtimePay?: number
  totalGrossPay?: number
  
  // Status
  submissionStatus: 'draft' | 'submitted' | 'approved' | 'rejected' | 'processed'
  submittedDate?: string
  submittedBy?: string
  
  // Approval
  approvedBy?: string
  approvedDate?: string
  rejectionReason?: string
  managerNotes?: string
  
  // Employee acknowledgment
  employeeAcknowledged: boolean
  acknowledgedDate?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
    managerName?: string
  }
  period?: TimesheetPeriod
  dailyRecords?: DailyTimeRecord[]
}

export interface AttendancePolicy {
  id: string
  name: string
  description?: string
  
  // Late policies
  lateThresholdMinutes: number
  lateWarningThreshold: number
  lateDisciplinaryThreshold: number
  
  // Early departure
  earlyDepartureThresholdMinutes: number
  earlyDepartureWarningThreshold: number
  
  // Absence policies
  consecutiveAbsenceThreshold: number
  monthlyAbsenceThreshold: number
  
  // Break policies
  maxBreakDuration: number
  maxBreaksPerDay: number
  
  // Overtime policies
  maxDailyOvertime: number
  maxWeeklyOvertime: number
  overtimeApprovalRequired: boolean
  
  // Grace periods
  clockInGracePeriod: number
  clockOutGracePeriod: number
  
  tenantId: string
  isActive: boolean
  effectiveDate: string
  createdAt: string
  updatedAt: string
}

export interface AttendanceViolation {
  id: string
  employeeId: string
  violationDate: string
  violationType: string
  
  severity: 'minor' | 'major' | 'severe'
  description?: string
  
  // Metrics
  minutesLate?: number
  minutesEarly?: number
  breakMinutesExceeded?: number
  
  // Resolution
  resolutionStatus: 'open' | 'warned' | 'resolved' | 'escalated'
  disciplinaryAction?: string
  actionTakenBy?: string
  actionDate?: string
  actionNotes?: string
  
  // Employee response
  employeeAcknowledgment: boolean
  employeeResponse?: string
  employeeResponseDate?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
    managerName?: string
  }
}

// API Request/Response Types
export interface CreateWorkScheduleData {
  name: string
  description?: string
  scheduleType: string
  startTime?: string
  endTime?: string
  breakDuration?: number
  breakStartTime?: string
  coreHoursStart?: string
  coreHoursEnd?: string
  minHoursPerDay?: number
  maxHoursPerDay?: number
  workingDaysPerWeek?: number
  totalHoursPerWeek?: number
  dailyOvertimeThreshold?: number
  weeklyOvertimeThreshold?: number
  overtimeRateMultiplier?: number
}

export interface ClockInOutRequest {
  entryType: 'clock_in' | 'clock_out' | 'break_start' | 'break_end'
  gpsLocation?: { latitude: number; longitude: number }
  notes?: string
}

export interface TimesheetSubmissionData {
  periodId: string
  employeeNotes?: string
  managerNotes?: string
}

export interface TimeEntryAdjustmentData {
  entryTime: string
  adjustmentReason: string
  notes?: string
}

// Filter and Query Types
export interface TimeAttendanceFilters {
  employeeId?: string
  department?: string
  startDate?: string
  endDate?: string
  attendanceStatus?: string
  violationType?: string
  submissionStatus?: string
}

export interface AttendanceReportFilters {
  dateRange: {
    startDate: string
    endDate: string
  }
  departments?: string[]
  employees?: string[]
  includeViolations?: boolean
  includeOvertime?: boolean
  reportType: 'summary' | 'detailed' | 'violations' | 'overtime'
}

// Statistics and Analytics Types
export interface AttendanceStats {
  totalEmployees: number
  presentToday: number
  absentToday: number
  lateToday: number
  averageHoursPerDay: number
  totalOvertimeHours: number
  attendanceRate: number // percentage
  punctualityRate: number // percentage
  
  monthlyTrends: Array<{
    month: string
    attendanceRate: number
    averageHours: number
    overtimeHours: number
    violations: number
  }>
  
  departmentStats: Array<{
    departmentName: string
    employeeCount: number
    attendanceRate: number
    averageHours: number
    violations: number
  }>
  
  violationsSummary: Array<{
    violationType: string
    count: number
    trend: 'increasing' | 'decreasing' | 'stable'
  }>
}

export interface LiveAttendanceData {
  totalScheduled: number
  currentlyClocked: number
  notYetClocked: number
  onBreak: number
  clockedOut: number
  
  recentActivity: Array<{
    employeeName: string
    action: string
    timestamp: string
    location?: string
  }>
  
  upcomingDeadlines: Array<{
    type: 'timesheet_due' | 'schedule_change' | 'policy_update'
    description: string
    dueDate: string
    priority: 'low' | 'medium' | 'high'
  }>
}

// Clock Widget Data
export interface ClockWidgetData {
  currentStatus: 'clocked_out' | 'clocked_in' | 'on_break'
  lastAction?: {
    type: string
    timestamp: string
    location?: string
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