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

    // Filter based on user role and tenant - for now, skip tenant filtering since we don't have candidates table properly linked
    // if (user.role === "admin" || user.role === "recruiter") {
    //   whereClause += ` AND EXISTS (
    //     SELECT 1 FROM candidates c 
    //     WHERE c.id = ts.candidate_id AND c.tenant_id = $${paramIndex}
    //   )`
    //   queryParams.push(user.tenantId)
    //   paramIndex++
    // }

    // Get test submissions with assignment details
    const result = await executeQuery(`
      SELECT DISTINCT
        ts.submission_id as "submissionId",
        ta.uuid as "testId", 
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
      LEFT JOIN test_assignments ta ON ts.test_id = ta.uuid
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
    if (!user || (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { testId, candidateId, submissionId, score, remarks } = body

    if (!testId || !candidateId || !submissionId || score === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Verify the submission exists (simplified without tenant checking for now)
    const verifyQuery = `
      SELECT ts.submission_id 
      FROM test_submissions ts
      WHERE ts.submission_id = $1 AND ts.candidate_id = $2
    `
    const verifyResult = await executeQuery(verifyQuery, [submissionId, candidateId])
    
    if (verifyResult.rows.length === 0) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 })
    }

    // Check if review already exists
    const existingReview = await executeQuery(`
      SELECT id FROM test_results WHERE submission_id = $1
    `, [submissionId])

    let upsertResult
    if (existingReview.rows.length > 0) {
      // Update existing review
      upsertResult = await executeQuery(`
        UPDATE test_results 
        SET score = $1, remarks = $2, reviewed_by = $3, reviewed_by_name = $4, reviewed_at = CURRENT_TIMESTAMP
        WHERE submission_id = $5
        RETURNING id
      `, [score, remarks || "", null, user.name || 'System User', submissionId])
    } else {
      // Insert new review
      upsertResult = await executeQuery(`
        INSERT INTO test_results (
          test_id, candidate_id, submission_id, score, remarks, 
          reviewed_by, reviewed_by_name, reviewed_at, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING id
      `, [testId, candidateId, submissionId, score, remarks || "", null, user.name || 'System User'])
    }

    // Update submission status to reviewed
    await executeQuery(`
      UPDATE test_submissions 
      SET status = 'reviewed', score = $1
      WHERE submission_id = $2 AND candidate_id = $3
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
