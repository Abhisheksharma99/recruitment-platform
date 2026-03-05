// app/api/hrm/attendance/route.ts - Attendance Management API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import type { DailyTimeRecord, AttendanceStats, TimeAttendanceFilters } from "@/types/time-attendance"

// GET - Fetch attendance records with comprehensive filtering
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Attendance API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching attendance for user: ${user.email} with role: ${user.role}`)

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('employeeId')
    const department = searchParams.get('department') || 'all'
    const startDate = searchParams.get('startDate') || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0] // Default 30 days
    const endDate = searchParams.get('endDate') || new Date().toISOString().split('T')[0]
    const attendanceStatus = searchParams.get('status') || 'all'
    const includeStats = searchParams.get('includeStats') === 'true'
    const limit = parseInt(searchParams.get('limit') || '100')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Build query with role-based access control - use existing time_entries table since daily_time_records might not have data
    let baseQuery = `
      SELECT DISTINCT
        te.id,
        te.employee_id as "employeeId",
        u.id as "userId",
        te.entry_date as "workDate",
        te.entry_type as "entryType",
        te.entry_time as "entryTime",
        te.notes,
        te.approval_status as "approvalStatus",
        te.location_verified as "locationVerified",
        te.is_manual_entry as "isManualEntry",

        -- Employee information
        u.name as "employeeName",
        ep.employee_id as "employeeNumber"

      FROM time_entries te
      LEFT JOIN employee_profiles ep ON te.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE te.tenant_id = $1
    `

    const queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all attendance records
      console.log('Super admin accessing all attendance records')
    } else if (user.role === "admin") {
      // Admin can see attendance in their tenant (already filtered by tenant_id)
      console.log(`Admin accessing attendance from tenant: ${user.tenantId}`)
    } else if (user.role === "recruiter") {
      // Recruiters have limited access to attendance (read-only, same tenant)
      console.log(`Recruiter accessing attendance from tenant: ${user.tenantId}`)
    } else {
      // Employees can only see their own attendance
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
      console.log(`Employee accessing own attendance: ${user.id}`)
    }

    // Apply filters
    if (employeeId && employeeId !== 'all') {
      if (user.role === 'candidate' && employeeId !== user.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(employeeId)
      paramIndex++
    }

    if (department !== 'all') {
      baseQuery += ` AND d.id = $${paramIndex}`
      queryParams.push(department)
      paramIndex++
    }

    // Date range filter
    baseQuery += ` AND te.entry_date >= $${paramIndex} AND te.entry_date <= $${paramIndex + 1}`
    queryParams.push(startDate, endDate)
    paramIndex += 2

    if (attendanceStatus !== 'all') {
      baseQuery += ` AND te.approval_status = $${paramIndex}`
      queryParams.push(attendanceStatus)
      paramIndex++
    }

    // Add ordering and pagination
    baseQuery += ` ORDER BY te.entry_date DESC, te.entry_time DESC, u.name ASC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    queryParams.push(limit, offset)

    console.log('Executing attendance query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Group time entries by employee and date to create daily attendance records
    const groupedData = new Map<string, any>()

    result.rows.forEach(row => {
      const key = `${row.employeeId}_${row.workDate}`

      if (!groupedData.has(key)) {
        groupedData.set(key, {
          id: `daily_${row.employeeId}_${row.workDate}`,
          employeeId: row.employeeId,
          userId: row.userId,
          workDate: row.workDate,
          employee: {
            name: row.employeeName,
            employeeNumber: row.employeeNumber,
            employeeId: row.employeeNumber,
            userId: row.userId
          },
          timeEntries: [],
          clockInTime: null,
          clockOutTime: null,
          totalBreakDuration: 0,
          hoursWorked: 0,
          attendanceStatus: 'absent',
          hasLocationVerification: false,
          requiresApproval: false,
          entryCount: 0
        })
      }

      const dayRecord = groupedData.get(key)
      dayRecord.timeEntries.push({
        id: row.id,
        entryType: row.entryType,
        entryTime: row.entryTime,
        notes: row.notes,
        approvalStatus: row.approvalStatus,
        locationVerified: row.locationVerified,
        isManualEntry: row.isManualEntry
      })

      // Calculate daily summary
      if (row.entryType === 'clock_in' && !dayRecord.clockInTime) {
        dayRecord.clockInTime = row.entryTime
        dayRecord.attendanceStatus = 'present'
      }
      if (row.entryType === 'clock_out') {
        dayRecord.clockOutTime = row.entryTime
      }
      if (row.locationVerified) {
        dayRecord.hasLocationVerification = true
      }
      if (row.approvalStatus === 'pending') {
        dayRecord.requiresApproval = true
      }

      dayRecord.entryCount++
    })

    // Calculate hours worked and determine attendance status for each day
    groupedData.forEach(dayRecord => {
      if (dayRecord.clockInTime && dayRecord.clockOutTime) {
        const clockIn = new Date(dayRecord.clockInTime)
        const clockOut = new Date(dayRecord.clockOutTime)
        dayRecord.hoursWorked = (clockOut.getTime() - clockIn.getTime()) / (1000 * 60 * 60)

        // Determine attendance status based on hours worked
        // Present: 8+ hours, Half Day: 5-8 hours, Partial: 4-5 hours, Absent: <4 hours
        if (dayRecord.hoursWorked >= 8) {
          dayRecord.attendanceStatus = 'present'
        } else if (dayRecord.hoursWorked >= 5) {
          dayRecord.attendanceStatus = 'half_day'
        } else if (dayRecord.hoursWorked >= 4) {
          dayRecord.attendanceStatus = 'partial'
        } else {
          dayRecord.attendanceStatus = 'absent'
        }
      } else if (dayRecord.clockInTime && !dayRecord.clockOutTime) {
        // If clocked in but not out, calculate based on current time
        const clockIn = new Date(dayRecord.clockInTime)
        const now = new Date()
        const currentHours = (now.getTime() - clockIn.getTime()) / (1000 * 60 * 60)
        dayRecord.hoursWorked = currentHours

        if (currentHours >= 4) {
          dayRecord.attendanceStatus = 'partial' // In progress
        } else {
          dayRecord.attendanceStatus = 'absent'
        }
      } else {
        // No clock in or incomplete data
        dayRecord.attendanceStatus = 'absent'
        dayRecord.hoursWorked = 0
      }

      // Sort time entries by time
      dayRecord.timeEntries.sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime())
    })

    // Convert to array and sort by date
    const attendanceRecords = Array.from(groupedData.values()).sort((a, b) =>
      new Date(b.workDate).getTime() - new Date(a.workDate).getTime()
    )

    // Get statistics if requested (only for admin/super_admin)
    let stats: AttendanceStats | undefined
    if (includeStats && (user.role === 'admin' || user.role === 'super_admin')) {
      try {
        const today = new Date().toISOString().split('T')[0]
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
        
        const statsQuery = `
          SELECT 
            -- Today's stats
            COUNT(DISTINCT ep.id) FILTER (WHERE dtr.work_date = $1) as employees_today,
            COUNT(DISTINCT dtr.employee_id) FILTER (WHERE dtr.work_date = $1 AND dtr.attendance_status = 'present') as present_today,
            COUNT(DISTINCT dtr.employee_id) FILTER (WHERE dtr.work_date = $1 AND dtr.attendance_status = 'absent') as absent_today,
            COUNT(DISTINCT dtr.employee_id) FILTER (WHERE dtr.work_date = $1 AND dtr.late_arrival_minutes > 0) as late_today,
            
            -- Monthly averages
            ROUND(AVG(dtr.actual_hours_worked) FILTER (WHERE dtr.work_date >= $2), 2) as avg_hours_per_day,
            ROUND(SUM(dtr.overtime_hours) FILTER (WHERE dtr.work_date >= $2), 2) as total_overtime_hours,
            
            -- Attendance rate (present days / total working days)
            ROUND(
              (COUNT(*) FILTER (WHERE dtr.attendance_status = 'present' AND dtr.work_date >= $2) * 100.0 / 
               NULLIF(COUNT(*) FILTER (WHERE dtr.work_date >= $2 AND NOT dtr.is_weekend AND NOT dtr.is_holiday), 0)), 2
            ) as attendance_rate,
            
            -- Punctuality rate (on-time arrivals / present days)
            ROUND(
              (COUNT(*) FILTER (WHERE dtr.attendance_status = 'present' AND dtr.late_arrival_minutes = 0 AND dtr.work_date >= $2) * 100.0 / 
               NULLIF(COUNT(*) FILTER (WHERE dtr.attendance_status = 'present' AND dtr.work_date >= $2), 0)), 2
            ) as punctuality_rate
            
          FROM employee_profiles ep
          LEFT JOIN daily_time_records dtr ON ep.id = dtr.employee_id 
            AND dtr.work_date BETWEEN $2 AND $1
          WHERE ep.employment_status = 'active'
          ${user.role === 'admin' ? 'AND ep.tenant_id = $3' : ''}
        `
        
        const statsParams = user.role === 'admin' ? [today, monthStart, user.tenantId] : [today, monthStart]
        const statsResult = await executeQuery(statsQuery, statsParams)
        
        if (statsResult.rows.length > 0) {
          const row = statsResult.rows[0]

          // Fetch monthly trends (last 6 months)
          let monthlyTrends: any[] = []
          try {
            const trendsQuery = `
              SELECT
                TO_CHAR(dtr.work_date, 'YYYY-MM') as month,
                ROUND(AVG(CASE WHEN dtr.attendance_status = 'present' THEN 1 ELSE 0 END) * 100, 1) as attendance_rate,
                ROUND(AVG(dtr.actual_hours_worked), 1) as avg_hours,
                SUM(dtr.overtime_hours) as overtime_hours
              FROM daily_time_records dtr
              JOIN employee_profiles ep ON dtr.employee_id = ep.id
              WHERE dtr.work_date >= (CURRENT_DATE - INTERVAL '6 months')
              ${user.role === 'admin' ? 'AND ep.tenant_id = $1' : ''}
              GROUP BY TO_CHAR(dtr.work_date, 'YYYY-MM')
              ORDER BY month ASC
            `
            const trendsParams = user.role === 'admin' ? [user.tenantId] : []
            const trendsResult = await executeQuery(trendsQuery, trendsParams)
            monthlyTrends = trendsResult.rows.map((r: any) => ({
              month: r.month,
              attendanceRate: parseFloat(r.attendance_rate) || 0,
              avgHours: parseFloat(r.avg_hours) || 0,
              overtimeHours: parseFloat(r.overtime_hours) || 0,
            }))
          } catch { /* trends query may fail if tables don't exist yet */ }

          // Fetch department stats
          let departmentStats: any[] = []
          try {
            const deptQuery = `
              SELECT
                ep.department,
                COUNT(DISTINCT ep.id) as total_employees,
                ROUND(AVG(CASE WHEN dtr.attendance_status = 'present' AND dtr.work_date >= $1 THEN 1 ELSE 0 END) * 100, 1) as attendance_rate
              FROM employee_profiles ep
              LEFT JOIN daily_time_records dtr ON ep.id = dtr.employee_id AND dtr.work_date >= $1
              WHERE ep.employment_status = 'active' AND ep.department IS NOT NULL
              ${user.role === 'admin' ? 'AND ep.tenant_id = $2' : ''}
              GROUP BY ep.department
              ORDER BY total_employees DESC
            `
            const deptParams = user.role === 'admin' ? [monthStart, user.tenantId] : [monthStart]
            const deptResult = await executeQuery(deptQuery, deptParams)
            departmentStats = deptResult.rows.map((r: any) => ({
              department: r.department,
              totalEmployees: parseInt(r.total_employees) || 0,
              attendanceRate: parseFloat(r.attendance_rate) || 0,
            }))
          } catch { /* department query may fail */ }

          stats = {
            totalEmployees: parseInt(row.employees_today) || 0,
            presentToday: parseInt(row.present_today) || 0,
            absentToday: parseInt(row.absent_today) || 0,
            lateToday: parseInt(row.late_today) || 0,
            averageHoursPerDay: parseFloat(row.avg_hours_per_day) || 0,
            totalOvertimeHours: parseFloat(row.total_overtime_hours) || 0,
            attendanceRate: parseFloat(row.attendance_rate) || 0,
            punctualityRate: parseFloat(row.punctuality_rate) || 0,
            monthlyTrends,
            departmentStats,
            violationsSummary: []
          }
        }
      } catch (statsError) {
        console.warn('Error fetching attendance stats:', statsError)
      }
    }

    console.log(`Successfully fetched ${attendanceRecords.length} attendance records`)

    return NextResponse.json({
      attendanceRecords,
      stats,
      pagination: {
        limit,
        offset,
        total: attendanceRecords.length,
        hasMore: attendanceRecords.length === limit
      },
      filters: {
        startDate,
        endDate,
        department,
        attendanceStatus,
        employeeId
      },
      currentUser: {
        id: user.id,
        role: user.role,
        tenantId: user.tenantId
      }
    })

  } catch (error) {
    console.error('=== Attendance API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch attendance records. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// PUT - Manager review/adjustment of attendance record
export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const recordId = searchParams.get('id')
    const updateData = await request.json()

    if (!recordId) {
      return NextResponse.json({ 
        error: "Record ID is required" 
      }, { status: 400 })
    }

    // Check if time entry exists and user has permission
    const checkResult = await executeQuery(`
      SELECT te.id, te.employee_id, u.name as employee_name, te.approval_status
      FROM time_entries te
      LEFT JOIN employee_profiles ep ON te.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE te.id = $1 ${user.role === 'admin' ? 'AND te.tenant_id = $2' : ''}
    `, user.role === 'admin' ? [recordId, user.tenantId] : [recordId])

    if (checkResult.rows.length === 0) {
      return NextResponse.json({
        error: "Time entry not found or access denied"
      }, { status: 404 })
    }

    // Update time entry with approval/rejection and notes
    const updateResult = await executeQuery(`
      UPDATE time_entries
      SET
        approved_by = $1,
        approved_at = CURRENT_TIMESTAMP,
        approval_status = $2,
        notes = COALESCE($3, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
      RETURNING *
    `, [
      user.id,
      updateData.approvalStatus || 'approved',
      updateData.managerNotes || null,
      recordId
    ])

    console.log(`Time entry approval updated for record: ${recordId}`)

    return NextResponse.json({
      success: true,
      message: "Time entry reviewed successfully",
      record: updateResult.rows[0]
    })

  } catch (error) {
    console.error('Attendance review error:', error)
    return NextResponse.json({ 
      error: "Failed to review attendance record",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}