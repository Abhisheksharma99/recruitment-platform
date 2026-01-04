// app/api/applications/[applicationId]/status/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  try {
    console.log('=== Update Application Status API PATCH Started ===')

    const { applicationId } = await params
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const body = await request.json()
    const { status } = body

    if (!status) {
      return NextResponse.json({ error: "Status is required" }, { status: 400 })
    }

    console.log(`Updating application ${applicationId} to status: ${status}`)

    // Map UI status to database status
    let dbStatus = status
    if (status === 'interview') {
      dbStatus = 'interview_scheduled'
    }

    // Verify the user has permission to update this application
    // For recruiters, they can only update applications for their jobs
    // For admins, they can update any application
    if (user.role === 'recruiter') {
      const checkResult = await executeQuery(`
        SELECT a.id
        FROM applications a
        INNER JOIN jobs j ON a.job_id = j.id
        WHERE a.id = $1
        AND (j.posted_by = $2 OR j.recruiter_id = $2)
      `, [applicationId, user.id])

      if (checkResult.rows.length === 0) {
        return NextResponse.json({ error: "Not authorized to update this application" }, { status: 403 })
      }
    }

    // Update the application status
    const updateResult = await executeQuery(`
      UPDATE applications
      SET
        status = $1,
        updated_at = NOW()
      WHERE id = $2
      RETURNING id, status, updated_at
    `, [dbStatus, applicationId])

    if (updateResult.rows.length === 0) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    console.log(`Successfully updated application ${applicationId} to status: ${dbStatus}`)

    return NextResponse.json({
      success: true,
      application: updateResult.rows[0]
    })

  } catch (error) {
    console.error('=== Update Application Status API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)

    return NextResponse.json({
      error: 'Failed to update application status'
    }, { status: 500 })
  }
}
