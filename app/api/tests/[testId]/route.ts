import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: { testId: string } }) {
  const testId = params.testId

  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE ta.uuid = $1"
    const queryParams: any[] = [testId]
    let paramIndex = 2

    // Filter based on user role and tenant
    if (user.role === "admin" || user.role === "recruiter") {
      if (!user.tenantId) {
        return NextResponse.json({ error: "No tenant associated" }, { status: 403 })
      }
      whereClause += ` AND EXISTS (
        SELECT 1 FROM candidates c 
        WHERE c.id = ta.candidate_id AND c.tenant_id = $${paramIndex}
      )`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role === "candidate") {
      whereClause += ` AND ta.candidate_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
    } else if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get test assignment details with questions
    const result = await executeQuery(`
      SELECT 
        ta.id, ta.uuid, ta.candidate_id as "candidateId", ta.candidate_name as "candidateName",
        ta.candidate_email as "candidateEmail", ta.job_id as "jobId", ta.type, 
        ta.difficulty, ta.role, ta.questions, ta.duration, ta.status, 
        ta.test_link as "testLink", ta.assigned_by as "assignedBy",
        ta.assigned_by_name as "assignedByName", ta.expires_at as "expiresAt",
        ta.created_at as "createdAt", ta.instructions
      FROM test_assignments ta
      ${whereClause}
    `, queryParams)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Test not found or access denied" }, { status: 404 })
    }

    const testData = result.rows[0]
    
    // Parse questions from JSONB stored as JSON string
    let questions = []
    try {
      if (typeof testData.questions === 'string') {
        questions = JSON.parse(testData.questions)
      } else if (Array.isArray(testData.questions)) {
        questions = testData.questions
      } else {
        questions = []
      }
    } catch (e) {
      console.error('Error parsing questions:', e, testData.questions)
      questions = []
    }

    return NextResponse.json({
      ...testData,
      questions
    })
  } catch (error) {
    console.error("Error fetching test details:", error)
    return NextResponse.json({ error: "Failed to fetch test details" }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: { testId: string } }) {
  const testId = params.testId

  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const data = await request.json()
    const { candidateId, answers, timeSpent } = data

    if (!candidateId || !answers) {
      return NextResponse.json({ error: "Missing candidateId or answers" }, { status: 400 })
    }

    // Verify the test assignment exists and candidate has access
    const assignmentCheck = await executeQuery(`
      SELECT ta.id, ta.candidate_id
      FROM test_assignments ta
      WHERE ta.id = $1 AND ta.candidate_id = $2 AND ta.status != 'expired'
    `, [testId, candidateId])

    if (assignmentCheck.rows.length === 0) {
      return NextResponse.json({ 
        error: "Test assignment not found, expired, or access denied" 
      }, { status: 404 })
    }

    const submissionId = crypto.randomUUID()
    const currentTimestamp = new Date().toISOString()

    // Create test submission
    const submissionResult = await executeQuery(`
      INSERT INTO test_submissions (
        id, test_id, candidate_id, answers, time_spent, 
        status, submitted_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id
    `, [
      submissionId,
      testId,
      candidateId,
      JSON.stringify(answers),
      timeSpent || 0,
      'submitted',
      currentTimestamp,
      currentTimestamp
    ])

    // Update test assignment status
    await executeQuery(`
      UPDATE test_assignments 
      SET status = 'completed', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND candidate_id = $2
    `, [testId, candidateId])

    return NextResponse.json({ 
      submissionId: submissionResult.rows[0].id,
      message: "Test submitted successfully"
    }, { status: 201 })
  } catch (error) {
    console.error("Error processing test submission:", error)
    return NextResponse.json({ error: "Failed to process test submission" }, { status: 500 })
  }
}
