// app/api/pipeline/move/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'move',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    console.log('=== Pipeline Move API POST Started ===')
    
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check permissions
    if (!['admin', 'recruiter', 'super_admin', 'hiring_manager'].includes(user.role)) {
      return NextResponse.json({
        error: "Unauthorized - Insufficient permissions"
      }, { status: 403 })
    }

    const { candidateId, fromStage, toStage, jobId } = await request.json()

    if (!candidateId || !toStage) {
      return NextResponse.json({
        error: "candidateId and toStage are required"
      }, { status: 400 })
    }

    console.log(`Moving candidate ${candidateId} from ${fromStage} to ${toStage}`)

    // Map stage IDs to status values
    const stageToStatus: Record<string, string> = {
      'unassigned': 'unassigned',
      'applied': 'applied',
      'screening': 'screening', 
      'technical': 'technical_interview',
      'final': 'final_interview',
      'offer': 'offered',
      'hired': 'hired',
      'rejected': 'rejected'
    }

    const newStatus = stageToStatus[toStage]
    if (!newStatus) {
      return NextResponse.json({
        error: `Invalid stage: ${toStage}`
      }, { status: 400 })
    }

    // Special handling for moving from unassigned stage
    if (fromStage === 'unassigned' && toStage !== 'unassigned') {
      if (!jobId) {
        return NextResponse.json({
          error: "jobId is required when moving candidates from unassigned stage"
        }, { status: 400 })
      }
    }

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

    // Determine the user ID to use for the application
    // The applications.candidate_id foreign key references users.id, not candidates.id
    let userIdForApplication = candidate.user_id

    // If the candidate doesn't have a linked user account, create one
    if (!userIdForApplication) {
      const userId = `user_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`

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

    // Check if candidate has any applications
    const existingApplicationQuery = `
      SELECT a.id, a.job_id, a.status, j.title as job_title
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      WHERE a.candidate_id = $1
      ORDER BY a.updated_at DESC
      LIMIT 1
    `

    const applicationResult = await executeQuery(existingApplicationQuery, [userIdForApplication])

    let applicationId: string
    let targetJobId: string

    if (applicationResult.rows.length > 0) {
      // Update existing application
      const existingApp = applicationResult.rows[0]
      applicationId = existingApp.id
      targetJobId = jobId || existingApp.job_id

      // If moving to unassigned, we don't update the application status
      if (toStage === 'unassigned') {
        return NextResponse.json({
          error: "Cannot move candidates with applications to unassigned stage"
        }, { status: 400 })
      }

      const updateApplicationQuery = `
        UPDATE applications 
        SET status = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING id, status, updated_at
      `
      
      await executeQuery(updateApplicationQuery, [newStatus, applicationId])
      
      console.log(`Updated application ${applicationId} status to ${newStatus}`)

    } else {
      // No existing application - candidate is unassigned
      if (toStage === 'unassigned') {
        // Already unassigned, no application needed
        applicationId = null
        targetJobId = null
      } else {
        // Create new application when moving from unassigned to any other stage
        if (!jobId) {
          return NextResponse.json({
            error: "jobId is required when moving unassigned candidates to pipeline stages"
          }, { status: 400 })
        }

        // Verify the job exists and user has access to it
        let jobCheckQuery = `
          SELECT id, title FROM jobs WHERE id = $1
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

        // Generate unique application ID
        const applicationIdGenerated = `app_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`

        // Create new application
        const createApplicationQuery = `
          INSERT INTO applications (id, candidate_id, job_id, tenant_id, status, applied_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          RETURNING id, status, applied_at
        `

        const newAppResult = await executeQuery(createApplicationQuery, [applicationIdGenerated, userIdForApplication, jobId, candidate.tenant_id || user.tenantId, newStatus])
        applicationId = newAppResult.rows[0].id
        targetJobId = jobId

        console.log(`Created new application ${applicationId} with status ${newStatus}`)
      }
    }

    // Log the status change for audit trail
    const logQuery = `
      INSERT INTO application_status_logs (application_id, previous_status, new_status, changed_by, changed_at, notes)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5)
    `
    
    const logNotes = `Status changed from ${fromStage || 'none'} to ${toStage} via pipeline drag-and-drop`
    
    try {
      await executeQuery(logQuery, [applicationId, fromStage, newStatus, user.id, logNotes])
    } catch (logError) {
      // Log error but don't fail the main operation
      console.warn('Failed to log status change:', logError)
    }

    // Get updated candidate data to return
    const updatedCandidateQuery = `
      SELECT 
        c.id,
        c.name,
        c.email,
        c.phone,
        c.location,
        c.experience,
        c.skills,
        c.resume_url,
        a.id as application_id,
        a.status as application_status,
        a.applied_at,
        a.updated_at as status_updated_at,
        j.id as job_id,
        j.title as job_title
      FROM candidates c
      LEFT JOIN applications a ON c.id = a.candidate_id AND a.id = $2
      LEFT JOIN jobs j ON a.job_id = j.id
      WHERE c.id = $1
    `

    const updatedResult = await executeQuery(updatedCandidateQuery, [candidateId, applicationId])
    const updatedCandidate = updatedResult.rows[0]

    // Helper function to safely parse JSON
    const safeJsonParse = (value: any) => {
      if (!value) return []
      if (Array.isArray(value)) return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          return []
        }
      }
      return []
    };

    const responseData = {
      id: updatedCandidate.id,
      name: updatedCandidate.name,
      email: updatedCandidate.email,
      phone: updatedCandidate.phone || '',
      title: `${updatedCandidate.experience || 0} years experience`,
      avatar: `/api/candidates/${updatedCandidate.id}/avatar`,
      appliedDate: updatedCandidate.applied_at,
      jobTitle: updatedCandidate.job_title || 'No Job Applied',
      stage: updatedCandidate.application_status,
      rating: 3.0, // Could be calculated based on feedback
      notes: `Professional with ${updatedCandidate.experience || 0} years of experience.`,
      nextAction: "Review application", // getNextAction(updatedCandidate.application_status),
      nextActionDate: new Date().toISOString(), // getNextActionDate(updatedCandidate.status_updated_at),
      resumeUrl: updatedCandidate.resume_url,
      status: updatedCandidate.application_status,
      skills: safeJsonParse(updatedCandidate.skills),
      experience: `${updatedCandidate.experience || 0} years`,
      location: updatedCandidate.location || 'Not specified',
      applicationId: updatedCandidate.application_id,
      jobId: updatedCandidate.job_id
    }

    console.log(`Successfully moved candidate ${candidateId} to stage ${toStage}`)

    return NextResponse.json({
      success: true,
      message: `Candidate moved to ${toStage} successfully`,
      candidate: responseData,
      previousStage: fromStage,
      newStage: toStage
    });

  } catch (error) {
    console.error('=== Pipeline Move API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    // Consume tokens for failed operation
    await consumeTokens(0, {
      operationType: 'move',
      success: false
    })

    return NextResponse.json({
      error: "Failed to move candidate",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// Helper functions (same as in pipeline route)
function getNextAction(status: string): string {
  switch (status?.toLowerCase()) {
    case 'unassigned':
      return 'Assign to job position'
    case 'applied':
    case 'new':
      return 'Schedule phone screening'
    case 'screening':
    case 'phone_screening':
      return 'Schedule technical interview'
    case 'technical_interview':
    case 'technical':
      return 'Schedule final interview'
    case 'final_interview':
    case 'final':
      return 'Prepare offer letter'
    case 'offered':
    case 'offer_extended':
      return 'Follow up on offer status'
    case 'hired':
    case 'accepted':
      return 'Complete onboarding'
    default:
      return 'Review application'
  }
}

function getNextActionDate(statusUpdatedAt: string): string | null {
  if (!statusUpdatedAt) return null
  
  const updated = new Date(statusUpdatedAt)
  const nextDate = new Date(updated)
  nextDate.setDate(nextDate.getDate() + 3) // Add 3 days
  
  return nextDate.toISOString()
}