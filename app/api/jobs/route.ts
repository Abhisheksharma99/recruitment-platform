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

    // CRITICAL: Implement proper tenant isolation
    if (user.role === "super_admin") {
      // Super admin can see all jobs (no additional filter)
      console.log('Super admin accessing all jobs')
    } else if (user.role === "admin") {
      // Admin can only see jobs from their tenant
      if (user.tenantId) {
        whereClause += ` AND j.tenant_id = $${paramIndex}`
        queryParams.push(user.tenantId)
        paramIndex++
        console.log(`Admin accessing jobs for tenant: ${user.tenantId}`)
      } else {
        // If admin has no tenant, return empty
        whereClause += ` AND 1=0`
        console.log('Admin has no tenant, returning empty results')
      }
    } else if (user.role === "recruiter") {
      // Recruiter can only see jobs from their tenant AND that they posted
      if (user.tenantId) {
        whereClause += ` AND j.tenant_id = $${paramIndex} AND j.posted_by = $${paramIndex + 1}`
        queryParams.push(user.tenantId, user.id)
        paramIndex += 2
        console.log(`Recruiter accessing their jobs for tenant: ${user.tenantId}`)
      } else {
        whereClause += ` AND 1=0`
      }
    } else if (user.role === "candidate") {
      // Candidates can see active jobs from their tenant only
      if (user.tenantId) {
        whereClause += ` AND j.status = 'active' AND j.tenant_id = $${paramIndex}`
        queryParams.push(user.tenantId)
        paramIndex++
        console.log(`Candidate browsing active jobs for tenant: ${user.tenantId}`)
      } else {
        // If candidate has no tenant, show no jobs
        whereClause += ` AND 1=0`
        console.log('Candidate has no tenant, returning empty results')
      }
    } else {
      // Other roles cannot access jobs
      whereClause += ` AND 1=0`
      console.log('Non-authorized user cannot access jobs')
    }

    // For candidates, include application status
    let applicationsJoin = ''
    if (user.role === 'candidate') {
      applicationsJoin = `LEFT JOIN applications a ON j.id = a.job_id AND a.candidate_id = $${paramIndex}`
      queryParams.push(user.id)
    }

    const result = await executeQuery(`
      SELECT
        j.id, j.title, j.company_id as "companyId", j.tenant_id as "tenantId",
        j.description, j.requirements, j.required_skills as "requiredSkills",
        j.location, j.type, j.salary, j.posted_by as "postedBy",
        j.recruiter_id as "recruiterId", j.status, j.department,
        j.applicants, j.created_at as "createdAt", j.updated_at as "updatedAt",
        c.name as "companyName", c.location as "companyLocation",
        0 as application_count,
        0 as view_count
        ${user.role === 'candidate' ? ', a.id as "applicationId", a.status as "applicationStatus"' : ''}
      FROM jobs j
      LEFT JOIN companies c ON j.company_id = c.id
      ${applicationsJoin}
      ${whereClause}
      ORDER BY j.created_at DESC
    `, queryParams)

    console.log(`Successfully fetched ${result.rows.length} jobs for ${user.role}`)

    return NextResponse.json({ 
      jobs: result.rows,
      total: result.rows.length,
      currentUser: {
        role: user.role,
        tenantId: user.tenantId,
        companyId: user.companyId
      }
    })
  } catch (error) {
    console.error('Jobs fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch jobs" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const jobData = await request.json()
    
    // Validation
    if (!jobData.title || !jobData.description || !jobData.department) {
      return NextResponse.json({ 
        error: "Title, description, and department are required" 
      }, { status: 400 })
    }

    // CRITICAL: Enforce tenant isolation for job creation
    let finalTenantId = user.tenantId
    let finalCompanyId = user.companyId

    if (user.role === "super_admin") {
      // Super admin can specify tenant and company
      if (!jobData.tenantId) {
        return NextResponse.json({ 
          error: "Tenant ID is required for super admin job creation" 
        }, { status: 400 })
      }
      finalTenantId = jobData.tenantId
      finalCompanyId = jobData.companyId
    } else {
      // Admin and recruiters can only create jobs in their own tenant/company
      if (!finalTenantId) {
        return NextResponse.json({ 
          error: "User must be associated with a tenant to create jobs" 
        }, { status: 400 })
      }
      
      // Override any provided tenant/company with user's own
      if (jobData.tenantId && jobData.tenantId !== finalTenantId) {
        console.log(`User tried to create job in different tenant, overriding to their own: ${finalTenantId}`)
      }
    }

    const jobId = `job_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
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
      finalCompanyId || null,
      finalTenantId,
      jobData.description,
      JSON.stringify(jobData.requirements || []),
      JSON.stringify(jobData.requiredSkills || []),
      jobData.location || null,
      jobData.type || "full-time",
      jobData.salary || null,
      user.id,
      user.id,
      jobData.status || "draft",
      jobData.department,
      JSON.stringify([]),
      currentTimestamp,
      currentTimestamp
    ])

    console.log(`Job created successfully: ${jobId} for tenant: ${finalTenantId}`)

    return NextResponse.json({
      success: true,
      message: "Job created successfully",
      job: result.rows[0]
    }, { status: 201 })
  } catch (error) {
    console.error('Job creation error:', error)
    return NextResponse.json({ error: "Failed to create job" }, { status: 500 })
  }
}