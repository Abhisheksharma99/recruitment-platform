import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE j.id = $1"
    const queryParams = [jobId]
    let paramIndex = 2

    // Apply tenant isolation
    if (user.role === "super_admin") {
      // Super admin can access any job
    } else if (user.role === "admin" && user.tenantId) {
      whereClause += ` AND j.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role === "recruiter" && user.tenantId) {
      whereClause += ` AND j.tenant_id = $${paramIndex} AND j.posted_by = $${paramIndex + 1}`
      queryParams.push(user.tenantId, user.id)
    } else {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 })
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
    `, queryParams)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 })
    }

    const job = result.rows[0]
    
    // Parse JSON fields
    try {
      job.requirements = JSON.parse(job.requirements || '[]')
      job.requiredSkills = JSON.parse(job.requiredSkills || '[]')
      job.applicants = JSON.parse(job.applicants || '[]')
    } catch (e) {
      console.warn('Error parsing job JSON fields:', e)
    }

    return NextResponse.json(job)
  } catch (error) {
    console.error('Job fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch job" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const jobData = await request.json()

    // First check if job exists and user has access
    let whereClause = "WHERE id = $1"
    const checkParams = [jobId]
    let paramIndex = 2

    if (user.role === "super_admin") {
      // Super admin can edit any job
    } else if (user.role === "admin" && user.tenantId) {
      whereClause += ` AND tenant_id = $${paramIndex}`
      checkParams.push(user.tenantId)
      paramIndex++
    } else if (user.role === "recruiter" && user.tenantId) {
      whereClause += ` AND tenant_id = $${paramIndex} AND posted_by = $${paramIndex + 1}`
      checkParams.push(user.tenantId, user.id)
    } else {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 })
    }

    const checkResult = await executeQuery(`SELECT id FROM jobs ${whereClause}`, checkParams)
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Job not found or access denied" }, { status: 404 })
    }

    // Update job
    const updateResult = await executeQuery(`
      UPDATE jobs 
      SET title = $2, description = $3, requirements = $4, required_skills = $5,
          location = $6, type = $7, salary = $8, status = $9, department = $10,
          company_id = $11, updated_at = $12
      WHERE id = $1
      RETURNING 
        id, title, company_id as "companyId", tenant_id as "tenantId",
        description, requirements, required_skills as "requiredSkills",
        location, type, salary, posted_by as "postedBy", recruiter_id as "recruiterId",
        status, department, applicants, created_at as "createdAt", updated_at as "updatedAt"
    `, [
      jobId,
      jobData.title,
      jobData.description,
      JSON.stringify(jobData.requirements || []),
      JSON.stringify(jobData.requiredSkills || []),
      jobData.location || null,
      jobData.type || "full-time",
      jobData.salary || null,
      jobData.status || "draft",
      jobData.department,
      jobData.companyId || null,
      new Date().toISOString()
    ])

    const updatedJob = updateResult.rows[0]
    
    // Parse JSON fields for response
    try {
      updatedJob.requirements = JSON.parse(updatedJob.requirements || '[]')
      updatedJob.requiredSkills = JSON.parse(updatedJob.requiredSkills || '[]')
      updatedJob.applicants = JSON.parse(updatedJob.applicants || '[]')
    } catch (e) {
      console.warn('Error parsing updated job JSON fields:', e)
    }

    return NextResponse.json({
      success: true,
      message: "Job updated successfully",
      job: updatedJob
    })
  } catch (error) {
    console.error('Job update error:', error)
    return NextResponse.json({ error: "Failed to update job" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await params
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if job exists and user has access
    let whereClause = "WHERE id = $1"
    const queryParams = [jobId]
    let paramIndex = 2

    if (user.role === "super_admin") {
      // Super admin can delete any job
    } else if (user.role === "admin" && user.tenantId) {
      whereClause += ` AND tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
    } else if (user.role === "recruiter" && user.tenantId) {
      whereClause += ` AND tenant_id = $${paramIndex} AND posted_by = $${paramIndex + 1}`
      queryParams.push(user.tenantId, user.id)
    } else {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 })
    }

    // Check if job exists
    const checkResult = await executeQuery(
      `SELECT id, title FROM jobs ${whereClause}`,
      queryParams
    )

    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Job not found or access denied" }, { status: 404 })
    }

    // Delete the job
    await executeQuery(`DELETE FROM jobs ${whereClause}`, queryParams)

    return NextResponse.json({
      success: true,
      message: "Job deleted successfully",
      deletedJob: checkResult.rows[0]
    })
  } catch (error) {
    console.error('Job deletion error:', error)
    return NextResponse.json({ error: "Failed to delete job" }, { status: 500 })
  }
}