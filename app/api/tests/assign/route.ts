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
      whereClause += ` AND ta.candidate_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
    } else if (user.role === "admin" || user.role === "recruiter") {
      // For admin/recruiter, only show assignments for candidates in their tenant
      if (!user.tenantId) {
        return NextResponse.json({ error: "No tenant associated" }, { status: 403 })
      }
      whereClause += ` AND EXISTS (
        SELECT 1 FROM candidates c 
        WHERE c.id = ta.candidate_id AND c.tenant_id = $${paramIndex}
      )`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const result = await executeQuery(`
      SELECT 
        ta.id, ta.candidate_id as "candidateId", ta.candidate_name as "candidateName",
        ta.candidate_email as "candidateEmail", ta.job_id as "jobId", ta.type, ta.difficulty,
        ta.role, ta.questions, ta.duration, ta.status, ta.test_link as "testLink",
        ta.assigned_by as "assignedBy", ta.assigned_by_name as "assignedByName",
        ta.reminder_sent as "reminderSent", ta.expires_at as "expiresAt",
        ta.created_at as "createdAt"
      FROM test_assignments ta
      ${whereClause}
      ORDER BY ta.created_at DESC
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
    if (!user || !user.tenantId || (user.role !== "admin" && user.role !== "recruiter")) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    const assignmentData = await request.json()
    
    if (!assignmentData.candidateId) {
      return NextResponse.json({ error: "candidateId is required" }, { status: 400 })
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

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error("Test assignment creation error:", error)
    return NextResponse.json({ error: "Failed to create test assignment" }, { status: 500 })
  }
}