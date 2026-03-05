import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { executeQuery } from "@/lib/db";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: timesheetId } = await params;
    const { action, managerNotes } = await request.json();

    if (!action || !['approve', 'reject'].includes(action)) {
      return NextResponse.json(
        { error: "Invalid action. Must be 'approve' or 'reject'" },
        { status: 400 }
      );
    }

    // Check if timesheet exists and user has permission
    const checkResult = await executeQuery(
      `SELECT et.id, et.tenant_id, et.submission_status
       FROM employee_timesheets et
       WHERE et.id = $1 AND et.tenant_id = $2`,
      [timesheetId, user.tenantId]
    );

    if (checkResult.rows.length === 0) {
      return NextResponse.json(
        { error: "Timesheet not found" },
        { status: 404 }
      );
    }

    const timesheet = checkResult.rows[0];

    if (timesheet.submission_status !== 'submitted') {
      return NextResponse.json(
        { error: "Timesheet must be submitted before it can be reviewed" },
        { status: 400 }
      );
    }

    // Update timesheet with review action
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    const updateResult = await executeQuery(
      `UPDATE employee_timesheets
       SET submission_status = $1,
           approved_by = $2,
           approved_date = NOW(),
           manager_notes = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [newStatus, user.id, managerNotes, timesheetId]
    );

    return NextResponse.json({
      success: true,
      message: `Timesheet ${action}d successfully`,
      timesheet: updateResult.rows[0]
    });

  } catch (error) {
    console.error("Error updating timesheet:", error);
    return NextResponse.json(
      { error: "Failed to update timesheet" },
      { status: 500 }
    );
  }
}