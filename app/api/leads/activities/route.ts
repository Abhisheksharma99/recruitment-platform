import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const leadId = searchParams.get('leadId')
    const limit = parseInt(searchParams.get('limit') || '10')
    const offset = parseInt(searchParams.get('offset') || '0')

    try {
      // Try to fetch real activities from database
      let activitiesQuery = `
        SELECT
          la.id,
          la.activity_type as type,
          la.subject as description,
          la.outcome,
          la.created_at as timestamp,
          l.company_name as lead_name,
          u.name as user_name
        FROM lead_activities la
        JOIN leads l ON la.lead_id = l.id
        LEFT JOIN users u ON la.created_by = u.id
        WHERE l.tenant_id = $1
      `

      const queryParams: any[] = [user.tenantId]
      let paramIndex = 2

      if (leadId) {
        activitiesQuery += ` AND la.lead_id = $${paramIndex}`
        queryParams.push(leadId)
        paramIndex++
      }

      activitiesQuery += ` ORDER BY la.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
      queryParams.push(limit, offset)

      const result = await executeQuery(activitiesQuery, queryParams)

      if (result.rows.length > 0) {
        return NextResponse.json({
          success: true,
          activities: result.rows.map(row => ({
            id: row.id,
            type: row.type,
            description: row.description,
            leadName: row.lead_name,
            timestamp: row.timestamp,
            outcome: row.outcome,
            userName: row.user_name
          })),
          total: result.rows.length
        })
      }

      // Return empty array if no activities found
      return NextResponse.json({
        success: true,
        activities: [],
        total: 0
      })

    } catch (dbError) {
      console.log('Database query failed:', dbError)
      return NextResponse.json({
        success: true,
        activities: [],
        total: 0
      })
    }

  } catch (error) {
    console.error('Activities error:', error)
    return NextResponse.json({ error: 'Failed to fetch activities' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const {
      leadId,
      activityType,
      title,
      description,
      outcome,
      scheduledAt
    } = await request.json()

    if (!leadId || !activityType || !title) {
      return NextResponse.json(
        { error: 'Missing required fields: leadId, activityType, title' },
        { status: 400 }
      )
    }

    const activityId = `activity_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    await executeQuery(`
      INSERT INTO lead_activities (
        id, tenant_id, lead_id, created_by,
        activity_type, subject, message, outcome,
        scheduled_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
    `, [
      activityId, user.tenantId, leadId, user.id,
      activityType, title, description, outcome,
      scheduledAt
    ])

    // Update lead's last_activity_at
    await executeQuery(`
      UPDATE leads
      SET last_activity_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND tenant_id = $2
    `, [leadId, user.tenantId])

    return NextResponse.json({
      success: true,
      activityId,
      message: 'Activity created successfully'
    })

  } catch (error) {
    console.error('Activity creation error:', error)
    return NextResponse.json({ error: 'Failed to create activity' }, { status: 500 })
  }
}