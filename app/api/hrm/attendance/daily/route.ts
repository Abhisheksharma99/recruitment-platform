// app/api/hrm/attendance/daily/route.ts - Daily Attendance Details API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// GET - Fetch daily attendance details for a specific employee and date
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Daily Attendance API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('employeeId')
    const dateParam = searchParams.get('date')

    if (!employeeId) {
      return NextResponse.json({ error: "employeeId is required" }, { status: 400 })
    }

    if (!dateParam) {
      return NextResponse.json({ error: "date is required" }, { status: 400 })
    }

    // Parse the date - handle ISO format
    const date = new Date(dateParam).toISOString().split('T')[0]

    console.log(`Fetching daily attendance for employee: ${employeeId}, date: ${date}`)

    // Role-based access control
    if (user.role !== 'admin' && user.role !== 'super_admin' && user.role !== 'recruiter') {
      // Employees can only see their own attendance
      if (employeeId !== user.id) {
        return NextResponse.json({ error: "Unauthorized to view this employee's attendance" }, { status: 403 })
      }
    }

    // Fetch all time entries for the employee on the specified date
    const entriesQuery = `
      SELECT
        te.id,
        te.employee_id as "employeeId",
        te.entry_date as "entryDate",
        te.entry_type as "entryType",
        te.entry_time as "entryTime",
        te.notes,
        te.approval_status as "approvalStatus",
        te.location_verified as "locationVerified",
        te.is_manual_entry as "isManualEntry",
        te.created_at as "createdAt",
        u.name as "employeeName",
        u.email as "employeeEmail",
        ep.employee_id as "employeeNumber",
        ep.job_title as "jobTitle",
        d.name as "departmentName"
      FROM time_entries te
      LEFT JOIN employee_profiles ep ON te.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      LEFT JOIN departments d ON ep.department_id = d.id
      WHERE te.tenant_id = $1
        AND (ep.user_id = $2 OR ep.id = $2 OR u.id = $2)
        AND te.entry_date = $3
      ORDER BY te.entry_time ASC
    `

    const entriesResult = await executeQuery(entriesQuery, [user.tenantId, employeeId, date])

    // Calculate summary statistics
    let clockInTime: string | null = null
    let clockOutTime: string | null = null
    let breakStartTime: string | null = null
    let breakEndTime: string | null = null
    let totalBreakMinutes = 0
    let totalWorkMinutes = 0

    const entries = entriesResult.rows

    // Process entries to find clock in/out and break times
    for (const entry of entries) {
      switch (entry.entryType) {
        case 'clock_in':
          if (!clockInTime) clockInTime = entry.entryTime
          break
        case 'clock_out':
          clockOutTime = entry.entryTime
          break
        case 'break_start':
          breakStartTime = entry.entryTime
          break
        case 'break_end':
          if (breakStartTime) {
            const breakStart = new Date(`1970-01-01T${breakStartTime}`)
            const breakEnd = new Date(`1970-01-01T${entry.entryTime}`)
            totalBreakMinutes += (breakEnd.getTime() - breakStart.getTime()) / (1000 * 60)
            breakStartTime = null
          }
          breakEndTime = entry.entryTime
          break
      }
    }

    // Calculate total work time
    if (clockInTime && clockOutTime) {
      const clockIn = new Date(`1970-01-01T${clockInTime}`)
      const clockOut = new Date(`1970-01-01T${clockOutTime}`)
      totalWorkMinutes = (clockOut.getTime() - clockIn.getTime()) / (1000 * 60) - totalBreakMinutes
    }

    // Format times for display
    const formatDuration = (minutes: number) => {
      const hours = Math.floor(minutes / 60)
      const mins = Math.round(minutes % 60)
      return `${hours}h ${mins}m`
    }

    // Get employee info from first entry or fetch separately
    let employeeInfo = null
    if (entries.length > 0) {
      const firstEntry = entries[0]
      employeeInfo = {
        name: firstEntry.employeeName,
        email: firstEntry.employeeEmail,
        employeeNumber: firstEntry.employeeNumber,
        jobTitle: firstEntry.jobTitle,
        departmentName: firstEntry.departmentName
      }
    } else {
      // Fetch employee info even if no entries
      const employeeQuery = `
        SELECT
          u.name,
          u.email,
          ep.employee_id as "employeeNumber",
          ep.job_title as "jobTitle",
          d.name as "departmentName"
        FROM users u
        LEFT JOIN employee_profiles ep ON u.id = ep.user_id
        LEFT JOIN departments d ON ep.department_id = d.id
        WHERE (u.id = $1 OR ep.id = $1)
          AND (ep.tenant_id = $2 OR u.tenant_id = $2)
        LIMIT 1
      `
      const employeeResult = await executeQuery(employeeQuery, [employeeId, user.tenantId])
      if (employeeResult.rows.length > 0) {
        employeeInfo = employeeResult.rows[0]
      }
    }

    // Determine attendance status
    let status = 'absent'
    if (clockInTime) {
      status = 'present'
      // Check if late (after 9 AM)
      const clockInDate = new Date(`1970-01-01T${clockInTime}`)
      if (clockInDate.getHours() >= 9 && clockInDate.getMinutes() > 15) {
        status = 'late'
      }
    }

    const dailyDetails = {
      date,
      employeeId,
      employee: employeeInfo,
      status,
      entries: entries.map(entry => ({
        id: entry.id,
        type: entry.entryType,
        time: entry.entryTime,
        notes: entry.notes,
        approvalStatus: entry.approvalStatus,
        locationVerified: entry.locationVerified,
        isManualEntry: entry.isManualEntry,
        createdAt: entry.createdAt
      })),
      summary: {
        clockIn: clockInTime,
        clockOut: clockOutTime,
        totalWorkTime: formatDuration(totalWorkMinutes),
        totalWorkMinutes,
        totalBreakTime: formatDuration(totalBreakMinutes),
        totalBreakMinutes,
        netWorkTime: formatDuration(totalWorkMinutes),
        netWorkMinutes: totalWorkMinutes
      }
    }

    console.log(`Successfully fetched daily attendance details for ${employeeId} on ${date}`)

    return NextResponse.json({
      success: true,
      data: dailyDetails
    })

  } catch (error) {
    console.error('=== Daily Attendance API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: "Failed to fetch daily attendance details",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
