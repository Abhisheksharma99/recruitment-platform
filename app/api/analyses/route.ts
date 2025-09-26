import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { Pool } from 'pg'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

interface AnalysisData {
  jobTitle?: string
  jobDescription: string
  resumeFiles: Array<{
    name: string
    size: number
    type: string
  }>
  analysisResults: any
  totalResumes: number
  averageScore: number
  bestMatch: string
  tokensUsed: number
  processingTime: number
}

// GET - Fetch all analyses for the current user
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const offset = (page - 1) * limit

    const client = await pool.connect()
    
    try {
      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM resume_analyses 
        WHERE user_id = $1 AND status = 'completed'
      `
      const countResult = await client.query(countQuery, [user.id])
      const total = parseInt(countResult.rows[0].total)

      // Get analyses with pagination
      const query = `
        SELECT 
          id,
          job_title,
          job_description,
          resume_files,
          total_resumes,
          average_score,
          best_match,
          tokens_used,
          processing_time,
          created_at,
          updated_at
        FROM resume_analyses 
        WHERE user_id = $1 AND status = 'completed'
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3
      `
      
      const result = await client.query(query, [user.id, limit, offset])
      
      // Transform the data for the frontend
      const analyses = result.rows.map(row => ({
        id: row.id,
        jobTitle: row.job_title || 'Untitled Position',
        jobDescription: row.job_description,
        resumeFiles: row.resume_files,
        totalResumes: row.total_resumes,
        averageScore: parseFloat(row.average_score) || 0,
        bestMatch: row.best_match,
        tokensUsed: row.tokens_used,
        processingTime: parseFloat(row.processing_time) || 0,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }))

      return NextResponse.json({
        analyses,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit)
            }        })

    } finally {
      client.release()
    }

  } catch (error) {
    console.error("Error fetching analyses:", error)
    return NextResponse.json({ 
      error: "Failed to fetch analyses" 
    }, { status: 500 })
  }
}

// POST - Create a new analysis
export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'analyses',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {

    const data: AnalysisData = await request.json()
    
    // Validate required fields
    if (!data.jobDescription || !data.analysisResults || !data.resumeFiles) {
      return NextResponse.json({ 
        error: "Missing required fields" 
      }, { status: 400 })
    }

    // Extract job title from job description (first line or first 50 chars)
    const jobTitle = data.jobTitle || 
      data.jobDescription.split('\n')[0].substring(0, 100).trim() ||
      'Resume Analysis'

    const client = await pool.connect()
    
    try {
      const query = `
        INSERT INTO resume_analyses (
          user_id,
          organization_id,
          job_title,
          job_description,
          resume_files,
          analysis_results,
          total_resumes,
          average_score,
          best_match,
          tokens_used,
          processing_time
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id, created_at
      `
      
      const values = [
        user.id,
        user.organizationId || null,
        jobTitle,
        data.jobDescription,
        JSON.stringify(data.resumeFiles),
        JSON.stringify(data.analysisResults),
        data.totalResumes,
        data.averageScore,
        data.bestMatch,
        data.tokensUsed,
        data.processingTime
      ]
      
      const result = await client.query(query, values)
      const analysis = result.rows[0]

      return NextResponse.json({
        id: analysis.id,
        message: "Analysis saved successfully",
        createdAt: analysis.created_at
      }, { status: 201 })

    } finally {
      client.release()
    }

  } catch (error) {
    console.error('Analysis API error:', error)
    return NextResponse.json(
      { error: 'Failed to process analysis request' },
      { status: 500 }
    )
  }
}

// PUT - Update an existing analysis
export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const analysisId = searchParams.get('id')
    
    if (!analysisId) {
      return NextResponse.json({ 
        error: "Analysis ID is required" 
      }, { status: 400 })
    }

    const data: Partial<AnalysisData> = await request.json()
    
    const client = await pool.connect()
    
    try {
      // Check if analysis exists and belongs to user
      const checkQuery = `
        SELECT id FROM resume_analyses 
        WHERE id = $1 AND user_id = $2
      `
      const checkResult = await client.query(checkQuery, [analysisId, user.id])
      
      if (checkResult.rows.length === 0) {
        return NextResponse.json({ 
          error: "Analysis not found or access denied" 
        }, { status: 404 })
      }

      // Build dynamic update query
      const updateFields = []
      const updateValues = []
      let paramCount = 1

      if (data.jobTitle !== undefined) {
        updateFields.push(`job_title = $${paramCount++}`)
        updateValues.push(data.jobTitle)
      }
      
      if (data.analysisResults !== undefined) {
        updateFields.push(`analysis_results = $${paramCount++}`)
        updateValues.push(JSON.stringify(data.analysisResults))
      }

      if (updateFields.length === 0) {
        return NextResponse.json({ 
          error: "No fields to update" 
        }, { status: 400 })
      }

      updateValues.push(analysisId, user.id)

      const updateQuery = `
        UPDATE resume_analyses 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramCount++} AND user_id = $${paramCount++}
        RETURNING updated_at
      `
      
      const result = await client.query(updateQuery, updateValues)

      return NextResponse.json({
        message: "Analysis updated successfully",
        updatedAt: result.rows[0].updated_at
      })

    } finally {
      client.release()
    }

  } catch (error) {
    console.error("Error updating analysis:", error)
        // Consume tokens for successful operation
     consumeTokens(tokenUsage || 0, {
      operationType: 'analyses',
      success: true
    })
    return NextResponse.json({ 
      error: "Failed to update analysis" 
    }, { status: 500 })
  }
}

function consumeTokens(arg0: any, arg1: { operationType: string; success: boolean }) {
    throw new Error("Function not implemented.")
  }
