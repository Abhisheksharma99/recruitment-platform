// app/api/hrm/timesheets/route.ts - Employee Timesheets Management API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import type { EmployeeTimesheet } from "@/types/time-attendance"

// GET - Fetch employee timesheets
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Timesheets API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const periodId = searchParams.get('periodId')
    const employeeId = searchParams.get('employeeId')
    const status = searchParams.get('status') || 'all'

    console.log(`Fetching timesheets for user: ${user.email}, periodId: ${periodId}`)

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        et.id, et.employee_id as "employeeId", et.period_id as "periodId",
        et.total_hours_worked as "totalHoursWorked",
        et.total_overtime_hours as "totalOvertimeHours", 
        et.total_break_time as "totalBreakTime",
        et.total_regular_hours as "totalRegularHours",
        et.regular_pay as "regularPay", et.overtime_pay as "overtimePay",
        et.total_gross_pay as "totalGrossPay",
        et.submission_status as "submissionStatus",
        et.submitted_date as "submittedDate", et.submitted_by as "submittedBy",
        et.approved_by as "approvedBy", et.approved_date as "approvedDate",
        et.rejection_reason as "rejectionReason", et.manager_notes as "managerNotes",
        et.employee_acknowledged as "employeeAcknowledged",
        et.acknowledged_date as "acknowledgedDate",
        et.tenant_id as "tenantId", et.created_at as "createdAt", et.updated_at as "updatedAt",
        
        -- Employee information
        u.name as "employeeName", ep.employee_id as "employeeNumber",
        d.name as "departmentName",
        
        -- Period information
        tp.period_name as "periodName"
        
      FROM employee_timesheets et
      LEFT JOIN employee_profiles ep ON et.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN timesheet_periods tp ON et.period_id = tp.id
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all timesheets
      console.log('Super admin accessing all timesheets')
    } else if (user.role === "admin" || user.role === "recruiter") {
      // Admin/Recruiter can see timesheets in their tenant
      baseQuery += ` AND et.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin/Recruiter accessing timesheets from tenant: ${user.tenantId}`)
    } else {
      // Employees can only see their own timesheets
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
      console.log(`Employee accessing own timesheets: ${user.id}`)
    }

    // Apply filters
    if (periodId && periodId !== 'all') {
      baseQuery += ` AND et.period_id = $${paramIndex}`
      queryParams.push(periodId)
      paramIndex++
    }

    if (employeeId && employeeId !== 'all') {
      if (user.role === 'candidate' && employeeId !== user.id) {
        return NextResponse.json({ error: "Access denied" }, { status: 403 })
      }
      baseQuery += ` AND ep.user_id = $${paramIndex}`
      queryParams.push(employeeId)
      paramIndex++
    }

    if (status !== 'all') {
      baseQuery += ` AND et.submission_status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    // Add ordering
    baseQuery += ` ORDER BY et.created_at DESC LIMIT 100`

    console.log('Executing timesheets query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const timesheets: EmployeeTimesheet[] = result.rows.map(row => ({
      id: row.id,
      employeeId: row.employeeId,
      periodId: row.periodId,
      totalHoursWorked: parseFloat(row.totalHoursWorked) || 0,
      totalOvertimeHours: parseFloat(row.totalOvertimeHours) || 0,
      totalBreakTime: row.totalBreakTime || 0,
      totalRegularHours: parseFloat(row.totalRegularHours) || 0,
      regularPay: parseFloat(row.regularPay) || 0,
      overtimePay: parseFloat(row.overtimePay) || 0,
      totalGrossPay: parseFloat(row.totalGrossPay) || 0,
      submissionStatus: row.submissionStatus,
      submittedDate: row.submittedDate,
      submittedBy: row.submittedBy,
      approvedBy: row.approvedBy,
      approvedDate: row.approvedDate,
      rejectionReason: row.rejectionReason,
      managerNotes: row.managerNotes,
      employeeAcknowledged: row.employeeAcknowledged || false,
      acknowledgedDate: row.acknowledgedDate,
      tenantId: row.tenantId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      
      // Related data
      employee: {
        name: row.employeeName,
        employeeId: row.employeeNumber,
        departmentName: row.departmentName
      }
    }))

    console.log(`Successfully fetched ${timesheets.length} timesheets`)

    return NextResponse.json({
      timesheets,
      count: timesheets.length
    })

  } catch (error) {
    console.error('=== Timesheets API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch timesheets. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}