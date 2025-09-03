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
    if (!user) {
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

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        dtr.id,
        dtr.employee_id as "employeeId",
        dtr.work_date as "workDate",
        dtr.scheduled_start_time as "scheduledStartTime",
        dtr.scheduled_end_time as "scheduledEndTime", 
        dtr.scheduled_hours as "scheduledHours",
        dtr.scheduled_break_duration as "scheduledBreakDuration",
        dtr.actual_clock_in_time as "actualClockInTime",
        dtr.actual_clock_out_time as "actualClockOutTime",
        dtr.actual_hours_worked as "actualHoursWorked",
        dtr.actual_break_duration as "actualBreakDuration",
        dtr.late_arrival_minutes as "lateArrivalMinutes",
        dtr.early_departure_minutes as "earlyDepartureMinutes",
        dtr.overtime_hours as "overtimeHours",
        dtr.break_violations as "breakViolations",
        dtr.attendance_status as "attendanceStatus",
        dtr.is_holiday as "isHoliday",
        dtr.is_weekend as "isWeekend",
        dtr.is_leave_day as "isLeaveDay",
        dtr.leave_request_id as "leaveRequestId",
        dtr.requires_manager_review as "requiresManagerReview",
        dtr.manager_reviewed_by as "managerReviewedBy",
        dtr.manager_review_date as "managerReviewDate",
        dtr.manager_notes as "managerNotes",
        dtr.created_at as "createdAt",
        dtr.updated_at as "updatedAt",
        
        -- Employee information
        u.name as "employeeName",
        ep.employee_id as "employeeNumber",
        d.name as "departmentName",
        
        -- Manager information
        mu.name as "managerName"
        
      FROM daily_time_records dtr
      LEFT JOIN employee_profiles ep ON dtr.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN users mu ON dtr.manager_reviewed_by = mu.id
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all attendance records
      console.log('Super admin accessing all attendance records')
    } else if (user.role === "admin") {
      // Admin can see attendance in their tenant
      baseQuery += ` AND dtr.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin accessing attendance from tenant: ${user.tenantId}`)
    } else if (user.role === "recruiter") {
      // Recruiters have limited access to attendance (read-only, same tenant)
      baseQuery += ` AND dtr.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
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
        return NextResponse.json({ error: "Access denied" }, { status: 403 })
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
    baseQuery += ` AND dtr.work_date >= $${paramIndex} AND dtr.work_date <= $${paramIndex + 1}`
    queryParams.push(startDate, endDate)
    paramIndex += 2

    if (attendanceStatus !== 'all') {
      baseQuery += ` AND dtr.attendance_status = $${paramIndex}`
      queryParams.push(attendanceStatus)
      paramIndex++
    }

    // Add ordering and pagination
    baseQuery += ` ORDER BY dtr.work_date DESC, u.name ASC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    queryParams.push(limit, offset)

    console.log('Executing attendance query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const attendanceRecords: DailyTimeRecord[] = result.rows.map(row => ({
      id: row.id,
      employeeId: row.employeeId,
      workDate: row.workDate,
      scheduledStartTime: row.scheduledStartTime,
      scheduledEndTime: row.scheduledEndTime,
      scheduledHours: parseFloat(row.scheduledHours) || 0,
      scheduledBreakDuration: row.scheduledBreakDuration || 0,
      actualClockInTime: row.actualClockInTime,
      actualClockOutTime: row.actualClockOutTime,
      actualHoursWorked: parseFloat(row.actualHoursWorked) || 0,
      actualBreakDuration: row.actualBreakDuration || 0,
      lateArrivalMinutes: row.lateArrivalMinutes || 0,
      earlyDepartureMinutes: row.earlyDepartureMinutes || 0,
      overtimeHours: parseFloat(row.overtimeHours) || 0,
      breakViolations: row.breakViolations || 0,
      attendanceStatus: row.attendanceStatus,
      isHoliday: row.isHoliday || false,
      isWeekend: row.isWeekend || false,
      isLeaveDay: row.isLeaveDay || false,
      leaveRequestId: row.leaveRequestId,
      requiresManagerReview: row.requiresManagerReview || false,
      managerReviewedBy: row.managerReviewedBy,
      managerReviewDate: row.managerReviewDate,
      managerNotes: row.managerNotes,
      tenantId: user.tenantId || '',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      
      // Related data
      employee: {
        name: row.employeeName,
        employeeId: row.employeeNumber,
        departmentName: row.departmentName
      }
    }))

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
          stats = {
            totalEmployees: parseInt(row.employees_today) || 0,
            presentToday: parseInt(row.present_today) || 0,
            absentToday: parseInt(row.absent_today) || 0,
            lateToday: parseInt(row.late_today) || 0,
            averageHoursPerDay: parseFloat(row.avg_hours_per_day) || 0,
            totalOvertimeHours: parseFloat(row.total_overtime_hours) || 0,
            attendanceRate: parseFloat(row.attendance_rate) || 0,
            punctualityRate: parseFloat(row.punctuality_rate) || 0,
            monthlyTrends: [], // TODO: Implement monthly trends calculation
            departmentStats: [], // TODO: Implement department stats
            violationsSummary: [] // TODO: Implement violations summary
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
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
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

    // Check if record exists and user has permission
    const checkResult = await executeQuery(`
      SELECT dtr.id, dtr.employee_id, u.name as employee_name
      FROM daily_time_records dtr
      LEFT JOIN employee_profiles ep ON dtr.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE dtr.id = $1 ${user.role === 'admin' ? 'AND dtr.tenant_id = $2' : ''}
    `, user.role === 'admin' ? [recordId, user.tenantId] : [recordId])
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Attendance record not found or access denied" 
      }, { status: 404 })
    }

    // Update attendance record with manager review
    const updateResult = await executeQuery(`
      UPDATE daily_time_records 
      SET 
        manager_reviewed_by = $1,
        manager_review_date = CURRENT_TIMESTAMP,
        manager_notes = $2,
        requires_manager_review = false,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `, [user.id, updateData.managerNotes || null, recordId])

    console.log(`Manager review completed for record: ${recordId}`)
    
    return NextResponse.json({
      success: true,
      message: "Attendance record reviewed successfully",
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