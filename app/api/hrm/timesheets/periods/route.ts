// app/api/hrm/timesheets/periods/route.ts - Timesheet Periods Management API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import type { TimesheetPeriod } from "@/types/time-attendance"

// GET - Fetch timesheet periods
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Timesheet Periods API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching timesheet periods for user: ${user.email} with role: ${user.role}`)

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        id, period_name as "periodName", period_type as "periodType",
        start_date as "startDate", end_date as "endDate", status,
        due_date as "dueDate", processed_by as "processedBy",
        processed_date as "processedDate", payroll_batch_id as "payrollBatchId",
        tenant_id as "tenantId", created_at as "createdAt", updated_at as "updatedAt"
      FROM timesheet_periods
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all periods
      console.log('Super admin accessing all timesheet periods')
    } else if (user.role === "admin" || user.role === "recruiter") {
      // Admin/Recruiter can see periods in their tenant
      baseQuery += ` AND tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin/Recruiter accessing periods from tenant: ${user.tenantId}`)
    } else {
      return NextResponse.json({ error: "Access denied" }, { status: 403 })
    }

    // Add ordering
    baseQuery += ` ORDER BY start_date DESC LIMIT 50`

    console.log('Executing timesheet periods query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const periods: TimesheetPeriod[] = result.rows.map(row => ({
      id: row.id,
      periodName: row.periodName,
      periodType: row.periodType,
      startDate: row.startDate,
      endDate: row.endDate,
      status: row.status,
      dueDate: row.dueDate,
      processedBy: row.processedBy,
      processedDate: row.processedDate,
      payrollBatchId: row.payrollBatchId,
      tenantId: row.tenantId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    }))

    console.log(`Successfully fetched ${periods.length} timesheet periods`)

    return NextResponse.json({
      periods,
      count: periods.length
    })

  } catch (error) {
    console.error('=== Timesheet Periods API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch timesheet periods. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new timesheet period
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const periodData = await request.json()
    const periodId = `period_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    const insertResult = await executeQuery(`
      INSERT INTO timesheet_periods (
        id, period_name, period_type, start_date, end_date, 
        status, due_date, tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [
      periodId,
      periodData.periodName,
      periodData.periodType,
      periodData.startDate,
      periodData.endDate,
      periodData.status || 'open',
      periodData.dueDate,
      user.tenantId,
      new Date().toISOString(),
      new Date().toISOString()
    ])

    console.log(`Created new timesheet period: ${periodId}`)
    
    return NextResponse.json({
      success: true,
      message: "Timesheet period created successfully",
      period: insertResult.rows[0]
    }, { status: 201 })

  } catch (error) {
    console.error('Timesheet period creation error:', error)
    return NextResponse.json({ 
      error: "Failed to create timesheet period",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}