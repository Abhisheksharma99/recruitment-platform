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

    // Filter applications based on user role
    if (user.role === "candidate") {
      whereClause += ` AND candidate_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
    } else if (user.tenantId) {
      whereClause += ` AND tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
    }

    const result = await executeQuery(`
      SELECT 
        a.id, a.job_id as "jobId", a.candidate_id as "candidateId",
        a.tenant_id as "tenantId", a.status, a.resume_url as "resumeUrl",
        a.cover_letter as "coverLetter", a.ai_match_score as "aiMatchScore",
        a.culture_fit_score as "cultureFitScore", a.pipeline,
        a.applied_at as "appliedAt", a.updated_at as "updatedAt",
        j.title as "jobTitle", c.name as "companyName"
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN companies c ON j.company_id = c.id
      ${whereClause}
      ORDER BY a.applied_at DESC
    `, queryParams)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error('Applications fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch applications" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const applicationData = await request.json()
    const applicationId = `app-${Date.now()}`
    const currentTimestamp = new Date().toISOString()

    const result = await executeQuery(`
      INSERT INTO applications (
        id, job_id, candidate_id, tenant_id, status, resume_url,
        cover_letter, ai_match_score, culture_fit_score, pipeline,
        applied_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING 
        id, job_id as "jobId", candidate_id as "candidateId",
        tenant_id as "tenantId", status, resume_url as "resumeUrl",
        cover_letter as "coverLetter", ai_match_score as "aiMatchScore",
        culture_fit_score as "cultureFitScore", pipeline,
        applied_at as "appliedAt", updated_at as "updatedAt"
    `, [
      applicationId,
      applicationData.jobId,
      user.role === "candidate" ? user.id : applicationData.candidateId,
      user.tenantId,
      "applied",
      applicationData.resumeUrl || null,
      applicationData.coverLetter || null,
      applicationData.aiMatchScore || null,
      applicationData.cultureFitScore || null,
      JSON.stringify({ stage: "screening", notes: "" }),
      currentTimestamp,
      currentTimestamp
    ])

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error('Application creation error:', error)
    return NextResponse.json({ error: "Failed to create application" }, { status: 500 })
  }
}