import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { SMTPEmailService } from "@/lib/smtp-email"
import { randomUUID } from "crypto"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { requireFeature } from "@/lib/subscription-guard"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    // Filter based on user role
    if (user.role === "candidate") {
      whereClause += ` AND ta.candidate_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
    } else if (user.role === "admin" || user.role === "recruiter") {
      // For admin/recruiter, only show assignments for candidates in their tenant
      whereClause += ` AND EXISTS (
        SELECT 1 FROM candidates c 
        WHERE c.id = ta.candidate_id AND c.tenant_id = $${paramIndex}
      )`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role !== "super_admin") {
    }

    const result = await executeQuery(`
      SELECT
        ta.id, ta.uuid, ta.candidate_id as "candidateId", ta.candidate_name as "candidateName",
        ta.candidate_email as "candidateEmail", ta.job_id as "jobId", ta.type, ta.difficulty,
        ta.role, ta.questions, ta.duration, ta.status, ta.test_link as "testLink",
        ta.assigned_by as "assignedBy", ta.assigned_by_name as "assignedByName",
        ta.reminder_sent as "reminderSent", ta.email_sent as "emailSent",
        ta.expires_at as "expiresAt", ta.created_at as "createdAt", ta.completed_at as "completedAt",
        ta.score, ta.instructions,
        COALESCE(j.title, ta.role) as "jobTitle"
      FROM test_assignments ta
      LEFT JOIN jobs j ON j.id = ta.job_id
      ${whereClause}
      ORDER BY ta.created_at DESC
    `, queryParams)

    return NextResponse.json(result.rows)
  } catch (error) {
        console.error("Test assignments fetch error:", error)
        return NextResponse.json({ error: "Failed to fetch test assignments" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'assign',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  // Check feature access for advanced testing
  const featureDenied = await requireFeature(user.tenantId, "advanced_testing")
  if (featureDenied) return featureDenied

  try {
    const assignmentData = await request.json()

    if (!assignmentData.candidateId) {
      return NextResponse.json({
        error: "candidateId is required"
      }, { status: 400 })
    }

    // Verify candidate exists and belongs to the user's tenant
    const candidateCheck = await executeQuery(`
      SELECT c.id, c.name, c.email 
      FROM candidates c 
      WHERE c.id = $1 AND c.tenant_id = $2
    `, [assignmentData.candidateId, user.tenantId])

    if (candidateCheck.rows.length === 0) {
      return NextResponse.json({
        error: "Candidate not found or access denied"
      }, { status: 404 })
    }

    const candidate = candidateCheck.rows[0]
    
    // Generate proper UUID for test
    const testUuid = randomUUID()
    const testId = `test_${testUuid.replace(/-/g, '')}`
    const currentTimestamp = new Date().toISOString()
    const expirationTime = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
    
    // Get job details if jobId is provided
    let jobInfo = null
    if (assignmentData.jobId) {
      const jobResult = await executeQuery(`
        SELECT id, title, department, location 
        FROM jobs 
        WHERE id = $1 AND tenant_id = $2
      `, [assignmentData.jobId, user.tenantId])
      
      if (jobResult.rows.length > 0) {
        jobInfo = jobResult.rows[0]
      }
    }

    // Enhanced test metadata
    const testMetadata = {
      generatedAt: currentTimestamp,
      aiPowered: assignmentData.aiGenerated || false,
      skillsRequired: assignmentData.skillsRequired || [],
      estimatedDifficulty: assignmentData.difficulty,
      questionCount: assignmentData.questions?.length || 0,
      testFormat: assignmentData.type,
      jobInfo: jobInfo ? {
        title: jobInfo.title,
        department: jobInfo.department,
        location: jobInfo.location
      } : null
    }

    const result = await executeQuery(`
      INSERT INTO test_assignments (
        uuid, candidate_id, candidate_name, candidate_email, job_id, type,
        difficulty, role, questions, duration, status, test_link,
        assigned_by, assigned_by_name, reminder_sent, expires_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING 
        id, uuid, candidate_id as "candidateId", candidate_name as "candidateName",
        candidate_email as "candidateEmail", job_id as "jobId", type, difficulty,
        role, questions, duration, status, test_link as "testLink",
        assigned_by as "assignedBy", assigned_by_name as "assignedByName",
        reminder_sent as "reminderSent", expires_at as "expiresAt",
        created_at as "createdAt"
    `, [
      testUuid,
      candidate.id,
      candidate.name,
      candidate.email,
      assignmentData.jobId || null,
      assignmentData.type,
      assignmentData.difficulty,
      assignmentData.role,
      JSON.stringify(assignmentData.questions || []),
      assignmentData.duration || 60,
      "pending",
`${process.env.NEXT_PUBLIC_APP_URL}/test/${testUuid}`,
      user.id,
      user.name,
      false,
      expirationTime,
      currentTimestamp
    ])

    const createdTest = result.rows[0]
    
    // Send email notification to candidate
    try {
      await SMTPEmailService.sendTestAssignmentNotification({
        candidateEmail: candidate.email,
        candidateName: candidate.name,
        testLink: `${process.env.NEXT_PUBLIC_APP_URL}/test/${testUuid}`,
        jobTitle: jobInfo?.title || assignmentData.role,
        assignedByName: user.name,
        duration: assignmentData.duration || 60,
        testType: assignmentData.type,
        difficulty: assignmentData.difficulty,
        instructions: assignmentData.instructions || `Complete this ${assignmentData.type} assessment for the ${assignmentData.role} position. You have ${assignmentData.duration || 60} minutes to complete all questions.`
      })

      // Email was sent successfully (tracking without database update for now)
      
      console.log(`✅ Test assignment email sent to ${candidate.email}`)
    } catch (emailError) {
      console.error(`❌ Failed to send test assignment email to ${candidate.email}:`, emailError)
      // Don't fail the assignment creation if email fails
    }

    return NextResponse.json({
      ...createdTest,
      emailSent: true,
      jobInfo: jobInfo
    })

  } catch (error) {
    console.error("Test assignment creation error:", error)

    // Consume tokens for failed operation
    await consumeTokens(0, {
      operationType: 'assign',
      success: false
    })

    return NextResponse.json({
      error: "Failed to create test assignment"
    }, { status: 500 })
  }
}