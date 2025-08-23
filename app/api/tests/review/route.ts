import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId || (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    // Filter based on user role and tenant
    if (user.role === "admin" || user.role === "recruiter") {
      whereClause += ` AND EXISTS (
        SELECT 1 FROM candidates c 
        WHERE c.id = ts.candidate_id AND c.tenant_id = $${paramIndex}
      )`
      queryParams.push(user.tenantId)
      paramIndex++
    }

    // Get test submissions with assignment details
    const result = await executeQuery(`
      SELECT DISTINCT
        ts.id as "submissionId",
        ta.id as "testId", 
        ts.candidate_id as "candidateId",
        ta.candidate_name as "candidateName",
        ta.candidate_email as "candidateEmail",
        ta.type as "testType",
        ta.difficulty,
        ta.role,
        ts.answers,
        ts.submitted_at as "submittedAt",
        ts.score,
        ts.status,
        ts.time_spent as "timeSpent",
        COALESCE(
          (SELECT COUNT(*) FROM jsonb_array_elements(ta.questions)),
          0
        ) as "totalQuestions"
      FROM test_submissions ts
      LEFT JOIN test_assignments ta ON ts.test_id = ta.id
      ${whereClause}
      ORDER BY ts.submitted_at DESC
    `, queryParams)

    return NextResponse.json({ submissions: result.rows })
  } catch (error) {
    console.error("Error fetching test submissions:", error)
    return NextResponse.json({ error: "Failed to fetch submissions" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId || (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { testId, candidateId, submissionId, score, remarks } = body

    if (!testId || !candidateId || !submissionId || score === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Verify the submission belongs to a candidate in the user's tenant
    const verifyQuery = `
      SELECT ts.id 
      FROM test_submissions ts
      LEFT JOIN candidates c ON ts.candidate_id = c.id
      WHERE ts.id = $1 AND ts.candidate_id = $2 AND c.tenant_id = $3
    `
    const verifyResult = await executeQuery(verifyQuery, [submissionId, candidateId, user.tenantId])
    
    if (verifyResult.rows.length === 0) {
      return NextResponse.json({ error: "Submission not found or access denied" }, { status: 404 })
    }

    // Create or update review result
    const upsertResult = await executeQuery(`
      INSERT INTO test_results (
        test_id, candidate_id, submission_id, score, remarks, 
        reviewed_by, reviewed_by_name, reviewed_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (submission_id) 
      DO UPDATE SET 
        score = $4,
        remarks = $5,
        reviewed_by = $6,
        reviewed_by_name = $7,
        reviewed_at = CURRENT_TIMESTAMP
      RETURNING id
    `, [testId, candidateId, submissionId, score, remarks || "", user.id, user.name])

    // Update submission status to reviewed
    await executeQuery(`
      UPDATE test_submissions 
      SET status = 'reviewed', score = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND candidate_id = $3
    `, [score, submissionId, candidateId])

    return NextResponse.json({ 
      success: true, 
      reviewId: upsertResult.rows[0]?.id 
    })
  } catch (error) {
    console.error("Error submitting review:", error)
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 })
  }
}
