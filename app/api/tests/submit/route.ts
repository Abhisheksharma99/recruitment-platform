import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await executeQuery(`
      SELECT 
        ts.submission_id as "submissionId", ts.test_id as "testId",
        ts.candidate_id as "candidateId", ts.answers, ts.score,
        ts.status, ts.time_spent as "timeSpent", ts.submitted_at as "submittedAt",
        ta.candidate_name as "candidateName", ta.candidate_email as "candidateEmail",
        ta.type as "testType", ta.difficulty, ta.role,
        jsonb_array_length(ta.questions) as "totalQuestions"
      FROM test_submissions ts
      LEFT JOIN test_assignments ta ON ts.test_id = ta.id
      ORDER BY ts.submitted_at DESC
    `)

    return NextResponse.json({ submissions: result.rows })
  } catch (error) {
    console.error("Test submissions fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch submissions" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { testId, candidateId, submissionId, score, remarks } = await request.json()
    const currentTimestamp = new Date().toISOString()

    await executeQuery('BEGIN')

    try {
      // Create or update test result
      await executeQuery(`
        INSERT INTO test_results (test_id, submission_id, candidate_id, score, remarks, reviewed_by, reviewed_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (test_id, candidate_id) 
        DO UPDATE SET score = $4, remarks = $5, reviewed_by = $6, reviewed_at = $7
      `, [testId, submissionId, candidateId, score, remarks || "", user.id, currentTimestamp])

      // Update submission status
      await executeQuery(`
        UPDATE test_submissions 
        SET status = 'reviewed', score = $1 
        WHERE submission_id = $2
      `, [score, submissionId])

      await executeQuery('COMMIT')
      return NextResponse.json({ success: true })
    } catch (error) {
      await executeQuery('ROLLBACK')
      throw error
    }
  } catch (error) {
    console.error("Test review submission error:", error)
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 })
  }
}
