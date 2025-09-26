import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    // CRITICAL: Implement proper tenant isolation for applications
    if (user.role === "super_admin") {
      // Super admin can see all applications (no additional filter)
      console.log('Super admin accessing all applications')
    } else if (user.role === "admin") {
      // Admin can only see applications from their tenant
      if (user.tenantId) {
        whereClause += ` AND a.tenant_id = $${paramIndex}`
        queryParams.push(user.tenantId)
        paramIndex++
        console.log(`Admin accessing applications for tenant: ${user.tenantId}`)
      } else {
        // If admin has no tenant, return empty
        whereClause += ` AND 1=0`
        console.log('Admin has no tenant, returning empty results')
      }
    } else if (user.role === "recruiter") {
      // Recruiter can only see applications from their tenant AND for jobs they posted
      if (user.tenantId) {
        whereClause += ` AND a.tenant_id = $${paramIndex} AND j.posted_by = $${paramIndex + 1}`
        queryParams.push(user.tenantId, user.id)
        paramIndex += 2
        console.log(`Recruiter accessing applications for their jobs in tenant: ${user.tenantId}`)
      } else {
        whereClause += ` AND 1=0`
      }
    } else if (user.role === "candidate") {
      // Candidate can only see their own applications
      whereClause += ` AND a.candidate_id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
      console.log(`Candidate accessing their own applications`)
    } else {
      // Other roles cannot access applications
      whereClause += ` AND 1=0`
      console.log('Non-authorized user cannot access applications')
    }

    const result = await executeQuery(`
      SELECT 
        a.id, a.job_id as "jobId", a.candidate_id as "candidateId",
        a.tenant_id as "tenantId", a.status, a.resume_url as "resumeUrl",
        a.cover_letter as "coverLetter", a.ai_match_score as "aiMatchScore",
        a.culture_fit_score as "cultureFitScore", a.pipeline,
        a.applied_at as "appliedAt", a.updated_at as "updatedAt",
        j.title as "jobTitle", c.name as "companyName",
        u.name as "candidateName", u.email as "candidateEmail"
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN companies c ON j.company_id = c.id
      LEFT JOIN users u ON a.candidate_id = u.id
      ${whereClause}
      ORDER BY a.applied_at DESC
    `, queryParams)

    console.log(`Successfully fetched ${result.rows.length} applications for ${user.role}`)

    return NextResponse.json({ 
      applications: result.rows,
      total: result.rows.length,
      currentUser: {
        role: user.role,
        tenantId: user.tenantId
      }
    })
  } catch (error) {
    console.error('Applications fetch error:', error)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'applications',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const applicationData = await request.json()

    // Validation
    if (!applicationData.jobId) {
      return NextResponse.json({
        error: "Job ID is required"
      }, { status: 400 })
    }

    // Generate unique application ID
    const applicationId = `app_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Determine candidate ID and tenant ID
    const candidateId = user.role === "candidate" ? user.id : applicationData.candidateId
    const tenantId = user.tenantId || applicationData.tenantId

    if (!candidateId) {
      return NextResponse.json({
        error: "Candidate ID is required"
      }, { status: 400 })
    }

    if (!tenantId) {
      return NextResponse.json({
        error: "Tenant ID is required"
      }, { status: 400 })
    }

    // Check if application already exists
    const existingApp = await executeQuery(`
      SELECT id FROM applications
      WHERE candidate_id = $1 AND job_id = $2
    `, [candidateId, applicationData.jobId])

    if (existingApp.rows.length > 0) {
      return NextResponse.json({
        error: "Application already exists for this candidate and job"
      }, { status: 400 })
    }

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
      candidateId,
      tenantId,
      applicationData.status || "applied",
      applicationData.resumeUrl || null,
      applicationData.coverLetter || null,
      applicationData.aiMatchScore || null,
      applicationData.cultureFitScore || null,
      JSON.stringify({ stage: "applied", notes: applicationData.notes || "" }),
      currentTimestamp,
      currentTimestamp
    ])

    return NextResponse.json({
      success: true,
      message: "Application created successfully",
      application: result.rows[0]
    }, { status: 201 })
  } catch (error) {
    console.error('Application creation error:', error)
        // Consume tokens for successful operation
    await consumeTokens(tokenUsage || 0, {
      operationType: 'applications',
      success: true
    })

    return NextResponse.json({
      error: "Failed to assign candidate to job",
      code: "INTERNAL_ERROR",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}