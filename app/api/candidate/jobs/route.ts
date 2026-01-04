import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "candidate") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const searchQuery = searchParams.get('search') || ''
    const type = searchParams.get('type') || 'suggested' // 'suggested' or 'all'

    // Get candidate profile to understand their skills and preferences
    const candidateProfile = await executeQuery(`
      SELECT
        c.id, c.skills, c.experience, c.location,
        u.email
      FROM candidates c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE u.id = $1
    `, [user.id])

    let candidateId = null
    let candidateSkills: string[] = []

    // If candidate profile exists, get their details
    if (candidateProfile.rows.length > 0) {
      const candidate = candidateProfile.rows[0]
      candidateId = candidate.id

      // Parse candidate skills
      try {
        if (typeof candidate.skills === 'string') {
          candidateSkills = JSON.parse(candidate.skills)
        } else if (Array.isArray(candidate.skills)) {
          candidateSkills = candidate.skills
        }
      } catch (e) {
        console.error('Error parsing candidate skills:', e)
      }
    }

    // Normalize skills to lowercase for matching
    const normalizedCandidateSkills = candidateSkills.map(s => s.toLowerCase())

    let jobs = []

    if (type === 'suggested' && !searchQuery && normalizedCandidateSkills.length > 0) {
      // Get suggested jobs based on candidate profile (all tenants)
      // This query matches jobs based on skills overlap
      const result = await executeQuery(`
        SELECT
          j.id, j.title, j.company_id as "companyId", j.tenant_id as "tenantId",
          j.description, j.requirements, j.required_skills as "requiredSkills",
          j.location, j.type, j.salary, j.posted_by as "postedBy",
          j.recruiter_id as "recruiterId", j.status, j.department,
          j.applicants, j.created_at as "createdAt", j.updated_at as "updatedAt",
          c.name as "companyName", c.location as "companyLocation",
          a.id as "applicationId", a.status as "applicationStatus"
        FROM jobs j
        LEFT JOIN companies c ON j.company_id = c.id
        LEFT JOIN applications a ON j.id = a.job_id AND a.candidate_id = $1
        WHERE j.status = 'active'
        ORDER BY j.created_at DESC
        LIMIT 100
      `, [candidateId])

      // Filter and score jobs based on skill matching
      jobs = result.rows
        .map(job => {
          let jobSkills: string[] = []
          try {
            if (typeof job.requiredSkills === 'string') {
              jobSkills = JSON.parse(job.requiredSkills)
            } else if (Array.isArray(job.requiredSkills)) {
              jobSkills = job.requiredSkills
            }
          } catch (e) {
            // If parsing fails, try to extract from requirements
            if (typeof job.requirements === 'string') {
              try {
                jobSkills = JSON.parse(job.requirements || '[]')
              } catch (err) {
                jobSkills = []
              }
            }
          }

          // Normalize job skills
          const normalizedJobSkills = jobSkills.map(s => s.toLowerCase())

          // Calculate skill match score
          const matchingSkills = normalizedCandidateSkills.filter(skill =>
            normalizedJobSkills.some(jobSkill =>
              jobSkill.includes(skill) || skill.includes(jobSkill)
            )
          )

          const matchScore = matchingSkills.length

          return {
            ...job,
            matchScore,
            matchingSkills: matchingSkills.length > 0 ? matchingSkills : null
          }
        })
        // Only show jobs with at least one skill match
        .filter(job => job.matchScore > 0)
        // Sort by match score descending
        .sort((a, b) => b.matchScore - a.matchScore)

    } else {
      // Search across all jobs (all tenants) or get all active jobs
      let whereClause = "WHERE j.status = 'active'"
      const queryParams: any[] = [candidateId]
      let paramIndex = 2

      if (searchQuery) {
        // Allow searching for any job by title, description, company, or skills
        whereClause += ` AND (
          LOWER(j.title) LIKE LOWER($${paramIndex}) OR
          LOWER(j.description) LIKE LOWER($${paramIndex}) OR
          LOWER(c.name) LIKE LOWER($${paramIndex}) OR
          LOWER(j.department) LIKE LOWER($${paramIndex}) OR
          LOWER(j.location) LIKE LOWER($${paramIndex})
        )`
        queryParams.push(`%${searchQuery}%`)
        paramIndex++
      }

      const result = await executeQuery(`
        SELECT
          j.id, j.title, j.company_id as "companyId", j.tenant_id as "tenantId",
          j.description, j.requirements, j.required_skills as "requiredSkills",
          j.location, j.type, j.salary, j.posted_by as "postedBy",
          j.recruiter_id as "recruiterId", j.status, j.department,
          j.applicants, j.created_at as "createdAt", j.updated_at as "updatedAt",
          c.name as "companyName", c.location as "companyLocation",
          a.id as "applicationId", a.status as "applicationStatus"
        FROM jobs j
        LEFT JOIN companies c ON j.company_id = c.id
        LEFT JOIN applications a ON j.id = a.job_id AND a.candidate_id = $1
        ${whereClause}
        ORDER BY j.created_at DESC
        LIMIT 100
      `, queryParams)

      jobs = result.rows
    }

    return NextResponse.json({
      jobs,
      total: jobs.length,
      type,
      candidateSkills: candidateSkills,
      searchQuery: searchQuery || null
    })

  } catch (error) {
    console.error('Candidate jobs fetch error:', error)
    return NextResponse.json({ error: "Failed to fetch jobs" }, { status: 500 })
  }
}
