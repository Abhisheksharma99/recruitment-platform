// app/api/scheduling/suggestions/route.ts - Scheduling Suggestions API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// GET - Fetch scheduling suggestions
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Scheduling Suggestions API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const applicationId = searchParams.get('applicationId')
    const candidateId = searchParams.get('candidateId')
    const includeRejected = searchParams.get('includeRejected') === 'true'

    let query = `
      SELECT
        ss.id,
        ss.tenant_id as "tenantId",
        ss.application_id as "applicationId",
        ss.candidate_id as "candidateId",
        ss.job_id as "jobId",
        ss.interviewer_id as "interviewerId",
        ss.suggested_date as "suggestedDate",
        ss.suggested_time as "suggestedTime",
        ss.suggested_duration as "suggestedDuration",
        ss.suggestion_type as "suggestionType",
        ss.confidence_score as "confidenceScore",
        ss.reasoning,
        ss.is_accepted as "isAccepted",
        ss.is_rejected as "isRejected",
        ss.rejection_reason as "rejectionReason",
        ss.alternative_slots as "alternativeSlots",
        ss.created_at as "createdAt",
        ss.updated_at as "updatedAt",
        c.name as "candidateName",
        c.email as "candidateEmail",
        j.title as "jobTitle",
        u.name as "interviewerName"
      FROM scheduling_suggestions ss
      LEFT JOIN candidates c ON ss.candidate_id = c.id
      LEFT JOIN jobs j ON ss.job_id = j.id
      LEFT JOIN users u ON ss.interviewer_id = u.id
      WHERE ss.tenant_id = $1
    `

    const params: any[] = [user.tenantId]
    let paramIndex = 2

    if (applicationId) {
      query += ` AND ss.application_id = $${paramIndex}`
      params.push(applicationId)
      paramIndex++
    }

    if (candidateId) {
      query += ` AND ss.candidate_id = $${paramIndex}`
      params.push(candidateId)
      paramIndex++
    }

    if (!includeRejected) {
      query += ` AND ss.is_rejected = false`
    }

    query += ` ORDER BY ss.confidence_score DESC, ss.suggested_date ASC`

    const result = await executeQuery(query, params)

    console.log(`Successfully fetched ${result.rows.length} scheduling suggestions`)

    return NextResponse.json({
      success: true,
      suggestions: result.rows
    })

  } catch (error) {
    console.error('=== Scheduling Suggestions API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)

    return NextResponse.json({
      error: "Failed to fetch scheduling suggestions",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new scheduling suggestion
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Scheduling Suggestions API POST Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      applicationId,
      candidateId,
      jobId,
      interviewerId,
      suggestedDate,
      suggestedTime,
      suggestedDuration,
      suggestionType,
      confidenceScore,
      reasoning,
      alternativeSlots
    } = body

    if (!candidateId || !suggestedDate || !suggestedTime) {
      return NextResponse.json({
        error: "candidateId, suggestedDate, and suggestedTime are required"
      }, { status: 400 })
    }

    const suggestionId = `suggestion_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    const insertResult = await executeQuery(`
      INSERT INTO scheduling_suggestions (
        id, tenant_id, application_id, candidate_id, job_id, interviewer_id,
        suggested_date, suggested_time, suggested_duration, suggestion_type,
        confidence_score, reasoning, alternative_slots, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
      RETURNING *
    `, [
      suggestionId,
      user.tenantId,
      applicationId || null,
      candidateId,
      jobId || null,
      interviewerId || null,
      suggestedDate,
      suggestedTime,
      suggestedDuration || 60,
      suggestionType || 'ai_generated',
      confidenceScore || null,
      reasoning || null,
      JSON.stringify(alternativeSlots || [])
    ])

    console.log(`Successfully created scheduling suggestion: ${suggestionId}`)

    return NextResponse.json({
      success: true,
      message: "Scheduling suggestion created successfully",
      suggestion: insertResult.rows[0]
    }, { status: 201 })

  } catch (error) {
    console.error('=== Scheduling Suggestions API POST Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)

    return NextResponse.json({
      error: "Failed to create scheduling suggestion",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// PATCH - Accept or reject a suggestion
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Scheduling Suggestions API PATCH Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { suggestionId, action, rejectionReason } = body

    if (!suggestionId || !action) {
      return NextResponse.json({
        error: "suggestionId and action are required"
      }, { status: 400 })
    }

    if (action !== 'accept' && action !== 'reject') {
      return NextResponse.json({
        error: "action must be 'accept' or 'reject'"
      }, { status: 400 })
    }

    const updateResult = await executeQuery(`
      UPDATE scheduling_suggestions
      SET
        is_accepted = $1,
        is_rejected = $2,
        rejection_reason = $3,
        updated_at = NOW()
      WHERE id = $4 AND tenant_id = $5
      RETURNING *
    `, [
      action === 'accept',
      action === 'reject',
      action === 'reject' ? (rejectionReason || null) : null,
      suggestionId,
      user.tenantId
    ])

    if (updateResult.rows.length === 0) {
      return NextResponse.json({ error: "Suggestion not found" }, { status: 404 })
    }

    console.log(`Successfully ${action}ed scheduling suggestion: ${suggestionId}`)

    return NextResponse.json({
      success: true,
      message: `Scheduling suggestion ${action}ed successfully`,
      suggestion: updateResult.rows[0]
    })

  } catch (error) {
    console.error('=== Scheduling Suggestions API PATCH Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)

    return NextResponse.json({
      error: "Failed to update scheduling suggestion",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}
