import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    // Filter based on user role
    if (user.role === "candidate") {
      whereClause += ` AND candidate_id = ${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
    }

    const result = await executeQuery(`
      SELECT 
        id, candidate_id as "candidateId", candidate_name as "candidateName",
        candidate_email as "candidateEmail", job_id as "jobId", type, difficulty,
        role, questions, duration, status, test_link as "testLink",
        assigned_by as "assignedBy", assigned_by_name as "assignedByName",
        reminder_sent as "reminderSent", expires_at as "expiresAt",
        created_at as "createdAt"
      FROM test_assignments
      ${whereClause}
      ORDER BY created_at DESC
    `, queryParams)

    return NextResponse.json({ assignments: result.rows })
  } catch (error) {
    console.error("Test assignments fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const assignmentData = await request.json()
    const testId = `test_${Date.now()}`
    const currentTimestamp = new Date().toISOString()
    const expirationTime = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days

    const result = await executeQuery(`
      INSERT INTO test_assignments (
        id, candidate_id, candidate_name, candidate_email, job_id, type,
        difficulty, role, questions, duration, status, test_link,
        assigned_by, assigned_by_name, reminder_sent, expires_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING 
        id, candidate_id as "candidateId", candidate_name as "candidateName",
        candidate_email as "candidateEmail", job_id as "jobId", type, difficulty,
        role, questions, duration, status, test_link as "testLink",
        assigned_by as "assignedBy", assigned_by_name as "assignedByName",
        reminder_sent as "reminderSent", expires_at as "expiresAt",
        created_at as "createdAt"
    `, [
      testId,
      assignmentData.candidateId,
      assignmentData.candidateName,
      assignmentData.candidateEmail,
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

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Test assignment creation error:", error)
    return NextResponse.json({ error: "Failed to create test assignment" }, { status: 500 })
  }
}