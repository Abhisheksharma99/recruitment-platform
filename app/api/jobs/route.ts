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

    // Filter jobs based on user role
    if (user.role === "recruiter") {
      whereClause += ` AND j.posted_by = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
    }

    const result = await executeQuery(`
      SELECT 
        j.id, j.title, j.company_id as "companyId", j.tenant_id as "tenantId",
        j.description, j.requirements, j.required_skills as "requiredSkills",
        j.location, j.type, j.salary, j.posted_by as "postedBy",
        j.recruiter_id as "recruiterId", j.status, j.department,
        j.applicants, j.created_at as "createdAt", j.updated_at as "updatedAt",
        c.name as "companyName", c.location as "companyLocation"
      FROM jobs j
      LEFT JOIN companies c ON j.company_id = c.id
      ${whereClause}
      ORDER BY j.created_at DESC
    `, queryParams)

    return NextResponse.json(result.rows)
  } catch (error) {
    console.error('Jobs fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch jobs" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const jobData = await request.json()
    const jobId = `job_${Date.now()}`
    const currentTimestamp = new Date().toISOString()

    const result = await executeQuery(`
      INSERT INTO jobs (
        id, title, company_id, tenant_id, description, requirements,
        required_skills, location, type, salary, posted_by, recruiter_id,
        status, department, applicants, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      RETURNING 
        id, title, company_id as "companyId", tenant_id as "tenantId",
        description, requirements, required_skills as "requiredSkills",
        location, type, salary, posted_by as "postedBy", recruiter_id as "recruiterId",
        status, department, applicants, created_at as "createdAt", updated_at as "updatedAt"
    `, [
      jobId,
      jobData.title,
      jobData.companyId,
      user.tenantId,
      jobData.description,
      JSON.stringify(jobData.requirements || []),
      JSON.stringify(jobData.requiredSkills || []),
      jobData.location,
      jobData.type,
      JSON.stringify(jobData.salary || {}),
      user.id,
      user.id,
      "active",
      jobData.department,
      JSON.stringify([]),
      currentTimestamp,
      currentTimestamp
    ])

    return NextResponse.json(result.rows[0], { status: 201 })
  } catch (error) {
    console.error('Job creation error:', error)
    return NextResponse.json({ error: "Failed to create job" }, { status: 500 })
  }
}