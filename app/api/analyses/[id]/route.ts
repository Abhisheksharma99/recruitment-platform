import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { Pool } from 'pg'

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

// GET - Fetch a specific analysis by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: analysisId } = await params
    
    const client = await pool.connect()
    
    try {
      const query = `
        SELECT 
          id,
          user_id,
          job_title,
          job_description,
          resume_files,
          analysis_results,
          total_resumes,
          average_score,
          best_match,
          tokens_used,
          processing_time,
          status,
          created_at,
          updated_at
        FROM resume_analyses 
        WHERE id = $1 AND user_id = $2
      `
      
      const result = await client.query(query, [analysisId, user.id])
      
      if (result.rows.length === 0) {
        return NextResponse.json({ 
          error: "Analysis not found" 
        }, { status: 404 })
      }

      const row = result.rows[0]
      
      const analysis = {
        id: row.id,
        userId: row.user_id,
        jobTitle: row.job_title,
        jobDescription: row.job_description,
        resumeFiles: row.resume_files,
        analysisResults: row.analysis_results,
        totalResumes: row.total_resumes,
        averageScore: parseFloat(row.average_score) || 0,
        bestMatch: row.best_match,
        tokensUsed: row.tokens_used,
        processingTime: parseFloat(row.processing_time) || 0,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }

      return NextResponse.json({ analysis })

    } finally {
      client.release()
    }

  } catch (error) {
    console.error("Error fetching analysis:", error)
    return NextResponse.json({ 
      error: "Failed to fetch analysis" 
    }, { status: 500 })
  }
}

// DELETE - Delete a specific analysis
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: analysisId } = await params
    
    const client = await pool.connect()
    
    try {
      // Check if analysis exists and belongs to user
      const checkQuery = `
        SELECT id, job_title FROM resume_analyses 
        WHERE id = $1 AND user_id = $2
      `
      const checkResult = await client.query(checkQuery, [analysisId, user.id])
      
      if (checkResult.rows.length === 0) {
        return NextResponse.json({ 
          error: "Analysis not found or access denied" 
        }, { status: 404 })
      }

      // Delete the analysis
      const deleteQuery = `
        DELETE FROM resume_analyses 
        WHERE id = $1 AND user_id = $2
        RETURNING id
      `
      
      const deleteResult = await client.query(deleteQuery, [analysisId, user.id])

      if (deleteResult.rows.length === 0) {
        return NextResponse.json({ 
          error: "Failed to delete analysis" 
        }, { status: 500 })
      }

      return NextResponse.json({
        message: "Analysis deleted successfully",
        deletedId: analysisId
      })

    } finally {
      client.release()
    }

  } catch (error) {
    console.error("Error deleting analysis:", error)
    return NextResponse.json({ 
      error: "Failed to delete analysis" 
    }, { status: 500 })
  }
}

// PUT - Update a specific analysis
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: analysisId } = await params
    const updates = await request.json()
    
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

      // Allow updating specific fields
      const allowedFields = ['job_title', 'job_description', 'analysis_results']
      
      for (const field of allowedFields) {
        if (updates[field] !== undefined) {
          updateFields.push(`${field} = $${paramCount++}`)
          updateValues.push(
            field === 'analysis_results' 
              ? JSON.stringify(updates[field])
              : updates[field]
          )
        }
      }

      if (updateFields.length === 0) {
        return NextResponse.json({ 
          error: "No valid fields to update" 
        }, { status: 400 })
      }

      updateValues.push(analysisId, user.id)

      const updateQuery = `
        UPDATE resume_analyses 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramCount++} AND user_id = $${paramCount++}
        RETURNING id, updated_at
      `
      
      const result = await client.query(updateQuery, updateValues)

      return NextResponse.json({
        message: "Analysis updated successfully",
        id: result.rows[0].id,
        updatedAt: result.rows[0].updated_at
      })

    } finally {
      client.release()
    }

  } catch (error) {
    console.error("Error updating analysis:", error)
    return NextResponse.json({ 
      error: "Failed to update analysis" 
    }, { status: 500 })
  }
}