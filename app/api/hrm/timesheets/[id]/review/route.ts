// app/api/hrm/timesheets/[id]/review/route.ts - Timesheet Review API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

interface RouteParams {
  params: {
    id: string
  }
}

// PUT - Approve or reject timesheet
export async function PUT(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const timesheetId = params.id
    const reviewData = await request.json()
    const { action, managerNotes } = reviewData

    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json({ 
        error: "Invalid action. Must be 'approve' or 'reject'" 
      }, { status: 400 })
    }

    // Check if timesheet exists and user has permission
    const checkResult = await executeQuery(`
      SELECT et.id, et.employee_id, u.name as employee_name
      FROM employee_timesheets et
      LEFT JOIN employee_profiles ep ON et.employee_id = ep.id
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE et.id = $1 ${user.role === 'admin' ? 'AND et.tenant_id = $2' : ''}
    `, user.role === 'admin' ? [timesheetId, user.tenantId] : [timesheetId])
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Timesheet not found or access denied" 
      }, { status: 404 })
    }

    // Update timesheet with manager review
    const newStatus = action === 'approve' ? 'approved' : 'rejected'
    const updateResult = await executeQuery(`
      UPDATE employee_timesheets 
      SET 
        submission_status = $1,
        approved_by = $2,
        approved_date = CURRENT_TIMESTAMP,
        manager_notes = $3,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
      RETURNING *
    `, [newStatus, user.id, managerNotes || null, timesheetId])

    console.log(`Timesheet ${action}d: ${timesheetId}`)
    
    return NextResponse.json({
      success: true,
      message: `Timesheet ${action}d successfully`,
      timesheet: updateResult.rows[0]
    })

  } catch (error) {
    console.error('Timesheet review error:', error)
    return NextResponse.json({ 
      error: "Failed to review timesheet",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}