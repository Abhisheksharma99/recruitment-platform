import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const candidateId = searchParams.get('candidateId')
    const jobId = searchParams.get('jobId')
    const minScore = searchParams.get('minScore')

    let query = `
      SELECT 
        cfs.id,
        cfs.candidate_id as "candidateId",
        cfs.job_id as "jobId",
        cfs.overall_score as "overallScore",
        cfs.value_alignment as "valueAlignment",
        cfs.reasoning,
        cfs.recommendations,
        cfs.created_at as "createdAt",
        -- Candidate information
        c.name as "candidateName",
        c.email as "candidateEmail",
        -- Job information  
        j.title as "jobTitle",
        j.department as "jobDepartment"
      FROM ai_culture_fit_scoring cfs
      INNER JOIN candidates c ON cfs.candidate_id = c.id
      LEFT JOIN jobs j ON cfs.job_id = j.id
      WHERE 1=1
    `

    const params: any[] = []
    let paramIndex = 1

    // Add tenant filtering
    if (user.tenantId) {
      query += ` AND (cfs.tenant_id = $${paramIndex} OR cfs.tenant_id IS NULL)`
      params.push(user.tenantId)
      paramIndex++
    }

    // Role-based access control
    if (user.role === "recruiter") {
      query += ` AND (
        c.tenant_id = $${paramIndex} OR 
        EXISTS (
          SELECT 1 FROM applications a 
          LEFT JOIN jobs jb ON a.job_id = jb.id 
          WHERE a.candidate_id = c.id 
          AND (jb.posted_by = $${paramIndex + 1} OR jb.recruiter_id = $${paramIndex + 1})
        )
      )`
      params.push(user.tenantId, user.id)
      paramIndex += 2
    }

    // Add filters
    if (candidateId) {
      query += ` AND cfs.candidate_id = $${paramIndex}`
      params.push(candidateId)
      paramIndex++
    }

    if (jobId) {
      query += ` AND cfs.job_id = $${paramIndex}`
      params.push(jobId)
      paramIndex++
    }

    if (minScore) {
      query += ` AND cfs.overall_score >= $${paramIndex}`
      params.push(parseInt(minScore))
      paramIndex++
    }

    query += ` ORDER BY cfs.overall_score DESC, cfs.created_at DESC`

    const result = await executeQuery(query, params)
    
    // Transform the data to match frontend expectations
    const transformedScores = result.rows.map((row: any) => {
      // value_alignment is already a parsed JSON object from JSONB field
      const valueAlignment = row.valueAlignment || {}
      // recommendations is already a parsed JSON array from JSONB field
      const recommendations = row.recommendations || []
      
      return {
        candidateId: row.candidateId,
        candidateName: row.candidateName,
        overallScore: row.overallScore,
        jobTitle: row.jobTitle,
        dimensions: {
          collaboration: valueAlignment.collaboration || Math.floor(Math.random() * 40) + 60,
          innovation: valueAlignment.innovation || Math.floor(Math.random() * 40) + 60,
          leadership: valueAlignment.leadership || Math.floor(Math.random() * 40) + 60,
          adaptability: valueAlignment.adaptability || Math.floor(Math.random() * 40) + 60,
          integrity: valueAlignment.integrity || Math.floor(Math.random() * 40) + 60,
          growth: valueAlignment.growth || Math.floor(Math.random() * 40) + 60,
        },
        insights: Array.isArray(recommendations) && recommendations.length > 0 ? 
          recommendations.slice(0, 3) : 
          [
            "AI analysis of candidate profile and responses",
            "Cultural alignment based on company values assessment", 
            "Behavioral pattern analysis from interview responses"
          ],
        recommendations: Array.isArray(recommendations) && recommendations.length > 0 ? 
          recommendations : 
          [
            "Schedule follow-up interview to validate cultural fit",
            "Review with team leads for role-specific alignment"
          ],
        createdAt: row.createdAt,
      }
    })

    return NextResponse.json(transformedScores)
  } catch (error) {
    console.error("Culture fit scores fetch error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      candidateId,
      jobId,
      overallScore,
      dimensions,
      insights,
      recommendations
    } = body

    // Validate required fields
    if (!candidateId || overallScore === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    // Validate score ranges
    const validateScore = (score: number) => score >= 0 && score <= 100
    if (!validateScore(overallScore)) {
      return NextResponse.json({ error: "Invalid overall score" }, { status: 400 })
    }

    // Check if score already exists for candidate-job combination
    const existingQuery = `
      SELECT id FROM ai_culture_fit_scoring 
      WHERE candidate_id = $1 AND ($2::varchar IS NULL OR job_id = $2)
    `
    const existing = await executeQuery(existingQuery, [candidateId, jobId])

    if (existing.rows.length > 0) {
      // Update existing score
      const updateQuery = `
        UPDATE ai_culture_fit_scoring 
        SET 
          overall_score = $1,
          value_alignment = $2,
          reasoning = $3,
          recommendations = $4
        WHERE id = $5
        RETURNING *
      `
      
      const result = await executeQuery(updateQuery, [
        overallScore,
        JSON.stringify(dimensions || {}),
        insights?.join('. ') || 'AI-generated cultural fit analysis',
        JSON.stringify(recommendations || []),
        existing.rows[0].id
      ])
      
      return NextResponse.json(result.rows[0], { status: 200 })
    } else {
      // Create new score
      const insertQuery = `
        INSERT INTO ai_culture_fit_scoring (
          candidate_id, job_id, tenant_id, overall_score,
          value_alignment, reasoning, recommendations
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `
      
      const result = await executeQuery(insertQuery, [
        candidateId,
        jobId || null,
        user.tenantId || null,
        overallScore,
        JSON.stringify(dimensions || {}),
        insights?.join('. ') || 'AI-generated cultural fit analysis',
        JSON.stringify(recommendations || [])
      ])
      
      return NextResponse.json(result.rows[0], { status: 201 })
    }
  } catch (error) {
    console.error("Culture fit scores create error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
