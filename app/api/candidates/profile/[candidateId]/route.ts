import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: Promise<{ candidateId: string }> }) {
  try {
    const { candidateId } = await params
    const user = await getCurrentUser()
    if (!user || (user.role !== "candidate" && user.id !== candidateId)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get candidate user data
    const candidateResult = await executeQuery(`
      SELECT
        id, email, name, phone, location, title, experience, skills,
        education, assigned_test_id as "assignedTestId",
        applied_jobs as "appliedJobs", application_status as "applicationStatus",
        created_at as "createdAt", last_login as "lastLogin"
      FROM users
      WHERE id = $1 AND role = 'candidate'
    `, [candidateId])

    if (candidateResult.rows.length === 0) {
      return NextResponse.json({ error: "Candidate not found" }, { status: 404 })
    }

    const candidate = candidateResult.rows[0]

    // Get applications with job details
    const applicationsResult = await executeQuery(`
      SELECT
        a.id, a.job_id as "jobId", a.status, a.applied_at as "appliedDate",
        a.updated_at as "lastUpdate", j.title as "jobTitle", c.name as "companyName"
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN companies c ON j.company_id = c.id
      WHERE a.candidate_id = $1
      ORDER BY a.applied_at DESC
    `, [candidateId])

    // Get assigned tests
    const testsResult = await executeQuery(`
      SELECT
        id, type as "testType", difficulty, role, status,
        created_at as "assignedDate", expires_at as "dueDate", duration
      FROM test_assignments
      WHERE candidate_id = $1
      ORDER BY created_at DESC
    `, [candidateId])

    const profile = {
      ...candidate,
      applications: applicationsResult.rows,
      assignedTests: testsResult.rows,
    }

    return NextResponse.json(profile)
  } catch (error) {
    console.error("Candidate profile fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch candidate profile" }, { status: 500 })
  }
}
