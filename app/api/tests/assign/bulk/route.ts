import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { EmailService } from "@/lib/email"
import { randomUUID } from "crypto"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'bulk',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { assignments } = await request.json()
    
    if (!assignments || !Array.isArray(assignments) || assignments.length === 0) {
      return NextResponse.json({ error: "assignments array is required" }, { status: 400 })
    }

    const createdTests = []
    let emailsSent = 0
    let emailsFailed = 0

    // Start transaction
    await executeQuery('BEGIN')

    try {
      for (const assignmentData of assignments) {
        if (!assignmentData.candidateId) {
          continue // Skip invalid assignments
        }

        // Verify candidate exists and belongs to the user's tenant
        const candidateCheck = await executeQuery(`
          SELECT c.id, c.name, c.email 
          FROM candidates c 
          WHERE c.id = $1 AND c.tenant_id = $2
        `, [assignmentData.candidateId, user.tenantId])

        if (candidateCheck.rows.length === 0) {
          console.warn(`Candidate ${assignmentData.candidateId} not found or access denied`)
          continue
        }

        const candidate = candidateCheck.rows[0]
        
        // Generate proper UUID for test
        const testUuid = randomUUID()
        const testId = `test_${testUuid.replace(/-/g, '')}`
        const currentTimestamp = new Date().toISOString()
        const expiryDays = assignmentData.settings?.expiryDays || 7
        const expirationTime = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString()
        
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

        const result = await executeQuery(`
          INSERT INTO test_assignments (
            id, uuid, candidate_id, candidate_name, candidate_email, job_id, type,
            difficulty, role, questions, duration, status, test_link,
            assigned_by, assigned_by_name, reminder_sent, expires_at, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
          RETURNING 
            id, uuid, candidate_id as "candidateId", candidate_name as "candidateName",
            candidate_email as "candidateEmail", job_id as "jobId", type, difficulty,
            role, questions, duration, status, test_link as "testLink",
            assigned_by as "assignedBy", assigned_by_name as "assignedByName",
            reminder_sent as "reminderSent", expires_at as "expiresAt",
            created_at as "createdAt"
        `, [
          testId,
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
          `/test/${testId}`,
          user.id,
          user.name,
          false,
          expirationTime,
          currentTimestamp
        ])

        const createdTest = result.rows[0]
        createdTests.push({ ...createdTest, jobInfo })

        // Send email notification to candidate
        try {
          await EmailService.sendTestAssignmentNotification({
            candidateEmail: candidate.email,
            candidateName: candidate.name,
            testLink: `${process.env.NEXT_PUBLIC_APP_URL}/test/${testId}`,
            jobTitle: jobInfo?.title || assignmentData.role,
            assignedBy: user.name,
            duration: assignmentData.duration || 60,
            expiresAt: expirationTime,
            testType: assignmentData.type,
            difficulty: assignmentData.difficulty,
            questionCount: assignmentData.questions?.length || 0,
            instructions: assignmentData.instructions || `Complete this ${assignmentData.type} assessment for the ${assignmentData.role} position. You have ${assignmentData.duration || 60} minutes to complete all questions.`
          })

          emailsSent++
          console.log(`✅ Test assignment email sent to ${candidate.email}`)
        } catch (emailError) {
          console.error(`❌ Failed to send test assignment email to ${candidate.email}:`, emailError)
          emailsFailed++
        }
      }

      // Commit transaction
      await executeQuery('COMMIT')

      console.log(`✅ Bulk test assignment completed: ${createdTests.length} tests created, ${emailsSent} emails sent, ${emailsFailed} emails failed`)

      return NextResponse.json({
        success: true,
        message: `Successfully assigned ${createdTests.length} tests`,
        testsCreated: createdTests.length,
        emailsSent,
        emailsFailed,
        tests: createdTests
      }, { status: 201 })

    } catch (innerError) {
      await executeQuery('ROLLBACK')
      throw innerError
    }

  } catch (error) {
    console.error("Bulk test assignment creation error:", error)

    // Consume tokens for failed operation
    await consumeTokens(0, {
      operationType: 'bulk',
      success: false
    })

    return NextResponse.json({ error: "Failed to create bulk test assignments" }, { status: 500 })
  }
  } catch (outerError) {
    console.error("Outer error in bulk test assignment:", outerError)
    return NextResponse.json({ error: "Failed to create bulk test assignments" }, { status: 500 })
  }
}