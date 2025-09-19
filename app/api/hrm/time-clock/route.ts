// app/api/hrm/time-clock/route.ts - Time Clock (Punch In/Out) API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging } from "@/lib/audit-middleware"
import type { ClockInOutRequest, TimeEntry, ClockWidgetData } from "@/types/time-attendance"

// Helper function to ensure tables exist
async function ensureTablesExist(): Promise<void> {
  try {
    // Check if time_entries table exists
    const tableCheck = await executeQuery(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'time_entries'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      console.log('Creating time clock tables...');

      // Create time_entries table
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS time_entries (
          id VARCHAR(255) PRIMARY KEY,
          employee_id VARCHAR(255) NOT NULL,
          entry_date DATE NOT NULL,
          entry_type VARCHAR(50) NOT NULL,
          entry_time TIMESTAMP WITH TIME ZONE NOT NULL,
          ip_address VARCHAR(45),
          user_agent TEXT,
          device_info JSONB,
          gps_location JSONB,
          location_verified BOOLEAN DEFAULT false,
          is_manual_entry BOOLEAN DEFAULT false,
          requires_approval BOOLEAN DEFAULT false,
          approval_status VARCHAR(20) DEFAULT 'approved',
          approved_by VARCHAR(255),
          approved_at TIMESTAMP WITH TIME ZONE,
          notes TEXT,
          is_overtime BOOLEAN DEFAULT false,
          is_holiday BOOLEAN DEFAULT false,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `);


      // Create daily_time_records table
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS daily_time_records (
          id VARCHAR(255) PRIMARY KEY,
          employee_id VARCHAR(255) NOT NULL,
          work_date DATE NOT NULL,
          scheduled_hours NUMERIC(4,2) DEFAULT 8.00,
          actual_clock_in_time TIMESTAMP WITH TIME ZONE,
          actual_clock_out_time TIMESTAMP WITH TIME ZONE,
          actual_hours_worked NUMERIC(4,2) DEFAULT 0.00,
          actual_break_duration INTEGER DEFAULT 0,
          overtime_hours NUMERIC(4,2) DEFAULT 0.00,
          attendance_status VARCHAR(20) DEFAULT 'absent',
          is_holiday BOOLEAN DEFAULT false,
          is_weekend BOOLEAN DEFAULT false,
          leave_type VARCHAR(50),
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(employee_id, work_date)
        )
      `);

      // Create other necessary tables
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS work_schedules (
          id VARCHAR(255) PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          schedule_type VARCHAR(50) DEFAULT 'fixed',
          start_time TIME,
          end_time TIME,
          break_duration INTEGER DEFAULT 60,
          days_of_week VARCHAR(20) DEFAULT 'mon,tue,wed,thu,fri',
          is_active BOOLEAN DEFAULT true,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await executeQuery(`
        CREATE TABLE IF NOT EXISTS employee_schedules (
          id VARCHAR(255) PRIMARY KEY,
          employee_id VARCHAR(255) NOT NULL,
          schedule_id VARCHAR(255) NOT NULL,
          effective_date DATE NOT NULL,
          end_date DATE,
          is_active BOOLEAN DEFAULT true,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `);

      console.log('Time clock tables created successfully');
    }

    // Fix existing table if gps_location column has wrong type
    try {
      await executeQuery(`
        ALTER TABLE time_entries
        ALTER COLUMN gps_location TYPE JSONB USING gps_location::text::jsonb
      `);
      console.log('Fixed gps_location column type to JSONB');
    } catch (error) {
      console.log('gps_location column already correct or migration not needed');
    }

  } catch (error) {
    console.error('Error ensuring tables exist:', error);
    // Don't throw here - let the API continue and handle missing tables gracefully
  }
}

// GET - Get current clock status and today's summary for employee
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Time Clock API GET Started ===')

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Ensure database tables exist
    await ensureTablesExist()

    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('employeeId') || user.id

    // Role-based access control
    if (user.role !== 'admin' && user.role !== 'super_admin' && employeeId !== user.id) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    console.log(`Fetching time clock data for employee: ${employeeId}`)

    // Get user/employee info - check both users table and employee_profiles
    const employeeCheck = await executeQuery(`
      SELECT
        u.id as user_id,
        u.name,
        u.email,
        u.role,
        u.tenant_id,
        ep.id as employee_profile_id,
        COALESCE(ep.employment_status, 'active') as employment_status
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      WHERE u.id = $1 AND u.tenant_id = $2
    `, [employeeId, user.tenantId])

    if (employeeCheck.rows.length === 0) {
      return NextResponse.json({
        error: "User not found in your organization"
      }, { status: 404 })
    }

    const employee = employeeCheck.rows[0]

    // Use either employee profile ID or user ID for time tracking
    const employeeRecordId = employee.employee_profile_id || employee.user_id
    const today = new Date().toISOString().split('T')[0]

    // Get today's time entries
    const todayEntriesResult = await executeQuery(`
      SELECT 
        id, entry_type as "entryType", entry_time as "entryTime",
        ip_address as "ipAddress", location_verified as "locationVerified",
        notes, is_overtime as "isOvertime"
      FROM time_entries 
      WHERE employee_id = $1 AND entry_date = $2
      ORDER BY entry_time ASC
    `, [employeeRecordId, today])

    const todayEntries = todayEntriesResult.rows

    // Determine current status
    let currentStatus: 'clocked_out' | 'clocked_in' | 'on_break' = 'clocked_out'
    let lastAction: any = null

    if (todayEntries.length > 0) {
      const lastEntry = todayEntries[todayEntries.length - 1]
      lastAction = {
        type: lastEntry.entryType,
        timestamp: lastEntry.entryTime,
        location: lastEntry.locationVerified ? 'Verified' : 'Unverified'
      }

      // Determine status based on last entry
      switch (lastEntry.entryType) {
        case 'clock_in':
          currentStatus = 'clocked_in'
          break
        case 'clock_out':
          currentStatus = 'clocked_out'
          break
        case 'break_start':
          currentStatus = 'on_break'
          break
        case 'break_end':
          currentStatus = 'clocked_in'
          break
      }
    }

    // Calculate today's summary
    let clockInTime: string | undefined
    let clockOutTime: string | undefined
    let totalBreakTime = 0
    let hoursWorked = 0
    let inBreakMode = false

    for (let i = 0; i < todayEntries.length; i++) {
      const entry = todayEntries[i]
      
      switch (entry.entryType) {
        case 'clock_in':
          if (!clockInTime) clockInTime = entry.entryTime
          break
        case 'clock_out':
          clockOutTime = entry.entryTime
          break
        case 'break_start':
          inBreakMode = true
          break
        case 'break_end':
          inBreakMode = false
          // Calculate break duration if we have a start
          const breakStart = todayEntries.slice(0, i).reverse().find(e => e.entryType === 'break_start')
          if (breakStart) {
            const breakDuration = (new Date(entry.entryTime).getTime() - new Date(breakStart.entryTime).getTime()) / (1000 * 60)
            totalBreakTime += breakDuration
          }
          break
      }
    }

    // Calculate hours worked
    if (clockInTime) {
      const endTime = currentStatus === 'clocked_out' && clockOutTime ? clockOutTime : new Date().toISOString()
      const workDuration = (new Date(endTime).getTime() - new Date(clockInTime).getTime()) / (1000 * 60 * 60)
      hoursWorked = Math.max(0, workDuration - (totalBreakTime / 60))
    }

    // Get employee's current schedule
    const scheduleResult = await executeQuery(`
      SELECT 
        ws.name, ws.schedule_type as "scheduleType",
        ws.start_time as "startTime", ws.end_time as "endTime",
        ws.break_duration as "breakDuration"
      FROM employee_schedules es
      LEFT JOIN work_schedules ws ON es.schedule_id = ws.id
      WHERE es.employee_id = $1 
        AND es.effective_date <= CURRENT_DATE 
        AND (es.end_date IS NULL OR es.end_date >= CURRENT_DATE)
      ORDER BY es.effective_date DESC
      LIMIT 1
    `, [employeeRecordId])

    const schedule = scheduleResult.rows[0] || null

    // Get daily time record if exists
    const dailyRecordResult = await executeQuery(`
      SELECT 
        scheduled_hours as "scheduledHours",
        overtime_hours as "overtimeHours",
        attendance_status as "attendanceStatus"
      FROM daily_time_records 
      WHERE employee_id = $1 AND work_date = $2
    `, [employeeRecordId, today])

    const dailyRecord = dailyRecordResult.rows[0]

    const clockWidgetData: ClockWidgetData = {
      currentStatus,
      lastAction,
      todaysSummary: {
        clockInTime,
        hoursWorked: parseFloat(hoursWorked.toFixed(2)),
        breakTime: Math.round(totalBreakTime),
        overtimeHours: dailyRecord?.overtimeHours || 0,
        status: dailyRecord?.attendanceStatus || 'unknown'
      },
      schedule: schedule ? {
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        breakDuration: schedule.breakDuration || 0,
        isFlexible: schedule.scheduleType === 'flexible'
      } : undefined
    }

    console.log(`Successfully fetched clock data for ${employee.name}`)

    return NextResponse.json({
      success: true,
      employee: {
        id: employeeRecordId,
        name: employee.name,
        userId: employee.user_id,
        hasEmployeeProfile: !!employee.employee_profile_id
      },
      clockData: clockWidgetData,
      todayEntries
    })

  } catch (error) {
    console.error('=== Time Clock API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch time clock data. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Clock in/out, break start/end
async function clockInOutHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Clock In/Out API Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const clockData: ClockInOutRequest = await request.json()
    console.log('Processing clock action:', clockData.entryType)

    // Get user/employee info - check both users table and employee_profiles
    const employeeResult = await executeQuery(`
      SELECT
        u.id as user_id,
        u.name,
        u.email,
        u.role,
        u.tenant_id,
        ep.id as employee_profile_id,
        COALESCE(ep.employment_status, 'active') as employment_status
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      WHERE u.id = $1 AND u.tenant_id = $2
    `, [user.id, user.tenantId])

    if (employeeResult.rows.length === 0) {
      return NextResponse.json({
        error: "User not found in your organization"
      }, { status: 404 })
    }

    const employee = employeeResult.rows[0]
    const now = new Date()

    // If user doesn't have an employee profile, create one
    let employeeRecordId = employee.employee_profile_id
    if (!employeeRecordId) {
      console.log(`Creating employee profile for user ${employee.user_id}`)

      const newProfileId = `emp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      try {
        await executeQuery(`
          INSERT INTO employee_profiles (
            id, user_id, employment_status, tenant_id, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6)
        `, [
          newProfileId,
          employee.user_id,
          'active',
          user.tenantId,
          now.toISOString(),
          now.toISOString()
        ])

        employeeRecordId = newProfileId
        console.log(`Created employee profile: ${newProfileId}`)
      } catch (profileError) {
        console.error('Error creating employee profile:', profileError)
        return NextResponse.json({
          error: "Failed to create employee profile. Please contact administrator.",
          code: "PROFILE_CREATION_FAILED"
        }, { status: 500 })
      }
    }

    const today = now.toISOString().split('T')[0]

    // Get client IP and user agent
    const forwarded = request.headers.get("x-forwarded-for")
    const ip = forwarded ? forwarded.split(/, /)[0] : request.headers.get("x-real-ip") || "unknown"
    const userAgent = request.headers.get("user-agent") || "unknown"

    // Validate entry type sequence (basic validation)
    const lastEntryResult = await executeQuery(`
      SELECT entry_type as "entryType"
      FROM time_entries 
      WHERE employee_id = $1 AND entry_date = $2 
      ORDER BY entry_time DESC
      LIMIT 1
    `, [employeeRecordId, today])

    const lastEntry = lastEntryResult.rows[0]
    
    // Basic validation rules
    const validTransitions: Record<string, string[]> = {
      'none': ['clock_in'],
      'clock_in': ['clock_out', 'break_start'],
      'clock_out': ['clock_in'],
      'break_start': ['break_end'],
      'break_end': ['clock_out', 'break_start']
    }

    const currentState = lastEntry ? lastEntry.entryType : 'none'
    const allowedActions = validTransitions[currentState] || []

    if (!allowedActions.includes(clockData.entryType)) {
      return NextResponse.json({ 
        error: `Invalid action. From ${currentState}, you can only: ${allowedActions.join(', ')}`,
        code: "INVALID_SEQUENCE"
      }, { status: 400 })
    }

    // Check location verification if required (basic implementation)
    let locationVerified = true
    const gpsLocation = clockData.gpsLocation ? JSON.stringify(clockData.gpsLocation) : null

    // TODO: Add actual location verification logic here
    // For now, we'll accept all locations as verified

    // Generate entry ID
    const entryId = `time_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Insert time entry
    const insertResult = await executeQuery(`
      INSERT INTO time_entries (
        id, employee_id, entry_date, entry_type, entry_time,
        ip_address, user_agent, device_info, gps_location, location_verified,
        is_manual_entry, requires_approval, approval_status, notes, 
        is_overtime, is_holiday, tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
      RETURNING *
    `, [
      entryId,
      employeeRecordId,
      today,
      clockData.entryType,
      now.toISOString(),
      ip,
      userAgent,
      JSON.stringify({ browser: userAgent, timestamp: now.toISOString() }),
      gpsLocation,
      locationVerified,
      false, // is_manual_entry
      false, // requires_approval (can be configured per policy)
      'approved', // approval_status
      clockData.notes || null,
      false, // is_overtime (will be calculated later)
      false, // is_holiday (can be determined by calendar)
      user.tenantId,
      now.toISOString(),
      now.toISOString()
    ])

    const newEntry = insertResult.rows[0]

    // Update or create daily time record
    await updateDailyTimeRecord(employeeRecordId, today)

    console.log(`Successfully processed ${clockData.entryType} for ${employee.name}`)

    return NextResponse.json({
      success: true,
      message: `Successfully ${clockData.entryType.replace('_', ' ')}`,
      entry: {
        id: newEntry.id,
        entryType: newEntry.entry_type,
        entryTime: newEntry.entry_time,
        locationVerified: newEntry.location_verified
      }
    }, { status: 201 })

  } catch (error) {
    console.error('=== Clock In/Out API Error ===')
    const dbError = error as any
    
    return NextResponse.json({ 
      error: "Failed to process clock action. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// Helper function to update daily time record
async function updateDailyTimeRecord(employeeId: string, workDate: string): Promise<void> {
  try {
    // Get all time entries for the day
    const entriesResult = await executeQuery(`
      SELECT entry_type as "entryType", entry_time as "entryTime"
      FROM time_entries 
      WHERE employee_id = $1 AND entry_date = $2 
      ORDER BY entry_time ASC
    `, [employeeId, workDate])

    const entries = entriesResult.rows

    // Calculate work hours and break time
    let clockInTime: string | null = null
    let clockOutTime: string | null = null
    let totalBreakTime = 0
    let actualHoursWorked = 0

    // Process entries to calculate times
    const breakStarts: string[] = []
    
    for (const entry of entries) {
      switch (entry.entryType) {
        case 'clock_in':
          if (!clockInTime) clockInTime = entry.entryTime
          break
        case 'clock_out':
          clockOutTime = entry.entryTime
          break
        case 'break_start':
          breakStarts.push(entry.entryTime)
          break
        case 'break_end':
          if (breakStarts.length > 0) {
            const breakStart = breakStarts.pop()!
            const breakDuration = (new Date(entry.entryTime).getTime() - new Date(breakStart).getTime()) / (1000 * 60)
            totalBreakTime += breakDuration
          }
          break
      }
    }

    // Calculate actual hours worked
    if (clockInTime) {
      const endTime = clockOutTime || new Date().toISOString()
      const workDuration = (new Date(endTime).getTime() - new Date(clockInTime).getTime()) / (1000 * 60 * 60)
      actualHoursWorked = Math.max(0, workDuration - (totalBreakTime / 60))
    }

    // Determine attendance status
    let attendanceStatus = 'absent'
    if (clockInTime) {
      if (clockOutTime) {
        attendanceStatus = 'present'
      } else {
        attendanceStatus = 'partial' // Still clocked in
      }
    }

    // Get scheduled hours for comparison (basic implementation)
    const scheduledHours = 8 // Default, should be fetched from employee schedule

    // Calculate overtime (simple rule: more than scheduled hours)
    const overtimeHours = Math.max(0, actualHoursWorked - scheduledHours)

    // Upsert daily time record
    await executeQuery(`
      INSERT INTO daily_time_records (
        id, employee_id, work_date, scheduled_hours, 
        actual_clock_in_time, actual_clock_out_time, 
        actual_hours_worked, actual_break_duration, overtime_hours,
        attendance_status, tenant_id, created_at, updated_at
      )
      VALUES (
        'daily_' || $1 || '_' || $2, $1, $2, $3, $4, $5, $6, $7, $8, $9, 
        (SELECT tenant_id FROM employee_profiles WHERE id = $1), 
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT (employee_id, work_date) 
      DO UPDATE SET
        actual_clock_in_time = EXCLUDED.actual_clock_in_time,
        actual_clock_out_time = EXCLUDED.actual_clock_out_time,
        actual_hours_worked = EXCLUDED.actual_hours_worked,
        actual_break_duration = EXCLUDED.actual_break_duration,
        overtime_hours = EXCLUDED.overtime_hours,
        attendance_status = EXCLUDED.attendance_status,
        updated_at = CURRENT_TIMESTAMP
    `, [
      employeeId,
      workDate,
      scheduledHours,
      clockInTime,
      clockOutTime,
      parseFloat(actualHoursWorked.toFixed(2)),
      Math.round(totalBreakTime),
      parseFloat(overtimeHours.toFixed(2)),
      attendanceStatus
    ])

  } catch (error) {
    console.error('Error updating daily time record:', error)
    // Don't throw - this is a background calculation
  }
}

// Export handler with audit logging
export const POST = withUserActionLogging(
  clockInOutHandler,
  "time_clock_action",
  (request) => ({
    resourceType: "time_entry",
    action: "employee_clock_action"
  })
)