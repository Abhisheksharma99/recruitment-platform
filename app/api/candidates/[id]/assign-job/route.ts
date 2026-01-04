// app/api/candidates/[id]/assign-job/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: candidateId } = await params
    console.log(`=== Assign Job API POST Started for candidate: ${candidateId} ===`)

    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check permissions
    if (!['admin', 'recruiter', 'super_admin', 'hiring_manager'].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { jobId, initialStatus = 'applied' } = await request.json()

    if (!jobId) {
      return NextResponse.json({
        error: "jobId is required"
      }, { status: 400 })
    }

    console.log(`Assigning candidate ${candidateId} to job ${jobId} with status ${initialStatus}`)

    // First, verify the candidate exists and user has access
    let candidateCheckQuery = `
      SELECT c.id, c.name, c.email, c.tenant_id, c.user_id
      FROM candidates c
      WHERE c.id = $1
    `
    const candidateCheckParams = [candidateId]

    // Role-based access control
    if (user.role === "recruiter") {
      candidateCheckQuery += ` AND (
        c.tenant_id = $2 OR 
        EXISTS (
          SELECT 1 FROM applications a 
          LEFT JOIN jobs j ON a.job_id = j.id 
          WHERE a.candidate_id = c.id 
          AND (j.posted_by = $3 OR j.recruiter_id = $3)
        )
      )`
      candidateCheckParams.push(user.tenantId, user.id)
    } else if (user.role === "admin" || user.role === "hiring_manager") {
      candidateCheckQuery += ` AND c.tenant_id = $2`
      candidateCheckParams.push(user.tenantId)
    }

    const candidateResult = await executeQuery(candidateCheckQuery, candidateCheckParams)
    
    if (candidateResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Candidate not found or access denied" 
      }, { status: 404 })
    }

    const candidate = candidateResult.rows[0]

    // Verify the job exists and user has access to it
    let jobCheckQuery = `
      SELECT id, title, description FROM jobs WHERE id = $1
    `
    const jobCheckParams = [jobId]

    if (user.role === "recruiter") {
      jobCheckQuery += ` AND (posted_by = $2 OR recruiter_id = $2)`
      jobCheckParams.push(user.id)
    } else if (user.role === "admin" || user.role === "hiring_manager") {
      jobCheckQuery += ` AND tenant_id = $2`
      jobCheckParams.push(user.tenantId)
    }

    const jobResult = await executeQuery(jobCheckQuery, jobCheckParams)
    
    if (jobResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Job not found or access denied" 
      }, { status: 404 })
    }

    const job = jobResult.rows[0]

    // Determine the user ID to use for the application (needed for duplicate check)
    // The applications.candidate_id foreign key references users.id, not candidates.id
    let userIdForApplication = candidate.user_id

    // If the candidate doesn't have a linked user account, create one
    if (!userIdForApplication) {
      const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      try {
        await executeQuery(`
          INSERT INTO users (id, name, email, role, tenant_id, created_at, updated_at)
          VALUES ($1, $2, $3, 'candidate', $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `, [userId, candidate.name, candidate.email, candidate.tenant_id])

        // Update the candidate record to link to the new user
        await executeQuery(`
          UPDATE candidates SET user_id = $1 WHERE id = $2
        `, [userId, candidateId])

        userIdForApplication = userId
        console.log(`Created user account ${userId} for candidate ${candidateId}`)
      } catch (userCreationError) {
        console.error('Failed to create user account for candidate:', userCreationError)
        return NextResponse.json({
          error: "Failed to create user account for candidate"
        }, { status: 500 })
      }
    }

    // Check if candidate already has an application for this job (using the correct user_id)
    const existingApplicationQuery = `
      SELECT id FROM applications
      WHERE candidate_id = $1 AND job_id = $2
    `

    const existingAppResult = await executeQuery(existingApplicationQuery, [userIdForApplication, jobId])
    
    if (existingAppResult.rows.length > 0) {
      return NextResponse.json({ 
        error: "Candidate is already assigned to this job" 
      }, { status: 409 })
    }

    // Generate unique application ID
    const applicationId = `app_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Create new application
    const createApplicationQuery = `
      INSERT INTO applications (id, candidate_id, job_id, tenant_id, status, applied_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING id, status, applied_at, updated_at
    `

    const newAppResult = await executeQuery(createApplicationQuery, [applicationId, userIdForApplication, jobId, candidate.tenant_id || user.tenantId, initialStatus])
    const newApplication = newAppResult.rows[0]

    // Log the assignment for audit trail
    const logQuery = `
      INSERT INTO application_status_logs (application_id, previous_status, new_status, changed_by, changed_at, notes)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5)
    `
    
    const logNotes = `Candidate assigned to job "${job.title}" by ${user.name || user.email}`
    
    try {
      await executeQuery(logQuery, [newApplication.id, null, initialStatus, user.id, logNotes])
    } catch (logError) {
      // Log error but don't fail the main operation
      console.warn('Failed to log job assignment:', logError)
    }

    console.log(`Successfully assigned candidate ${candidateId} to job ${jobId}`)

    return NextResponse.json({
      success: true,
      message: `Candidate assigned to "${job.title}" successfully`,
      assignment: {
        applicationId: newApplication.id,
        candidateId,
        jobId,
        jobTitle: job.title,
        status: newApplication.status,
        assignedAt: newApplication.applied_at
      }
    })

  } catch (error) {
    console.error('=== Assign Job API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    return NextResponse.json({ 
      error: "Failed to assign candidate to job",
      code: "INTERNAL_ERROR", 
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}