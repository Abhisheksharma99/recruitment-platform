import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { AIUsageLogger } from '@/lib/ai-usage-logger'

export async function GET(request: NextRequest) {
  try {
    console.log('=== Lead Activities API Started ===')

    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get("limit") || "20")
    const leadId = searchParams.get("leadId")
    const activityType = searchParams.get("type")

    let query = `
      SELECT
        la.id,
        la.activity_type as "activityType",
        la.subject,
        la.message,
        la.outcome,
        la.response_sentiment as "responseSentiment",
        la.scheduled_at as "scheduledAt",
        la.completed_at as "completedAt",
        la.created_at as "createdAt",
        l.company_name as "leadName",
        l.id as "leadId",
        lc.name as "campaignName"
      FROM lead_activities la
      LEFT JOIN leads l ON la.lead_id = l.id
      LEFT JOIN lead_campaigns lc ON la.campaign_id = lc.id
      WHERE la.tenant_id = $1
    `

    const queryParams = [user.tenantId]
    let paramIndex = 2

    if (leadId) {
      query += ` AND la.lead_id = $${paramIndex}`
      queryParams.push(leadId)
      paramIndex++
    }

    if (activityType) {
      query += ` AND la.activity_type = $${paramIndex}`
      queryParams.push(activityType)
      paramIndex++
    }

    query += ` ORDER BY la.created_at DESC LIMIT $${paramIndex}`
    queryParams.push(limit.toString())

    const result = await executeQuery(query, queryParams)

    // Transform the data
    const activities = result.rows.map(row => ({
      id: row.id,
      type: row.activityType,
      description: row.subject || getActivityDescription(row.activityType),
      leadName: row.leadName || 'Unknown Lead',
      leadId: row.leadId,
      campaignName: row.campaignName,
      message: row.message,
      outcome: row.outcome,
      sentiment: row.responseSentiment,
      timestamp: row.createdAt,
      scheduledAt: row.scheduledAt,
      completedAt: row.completedAt
    }))

    console.log(`✅ Retrieved ${activities.length} activities`)

    return NextResponse.json({
      success: true,
      activities,
      total: activities.length
    })

  } catch (error) {
    console.error('❌ Lead Activities API Error:', error)
    return NextResponse.json({
      error: "Internal server error"
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log('=== Lead Activities API POST Started ===')

    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "recruiter")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const {
      leadId,
      campaignId,
      activityType,
      subject,
      message,
      outcome,
      responseSentiment,
      scheduledAt
    } = await request.json()

    // Validate required fields
    if (!leadId || !activityType) {
      return NextResponse.json({
        error: "Lead ID and activity type are required"
      }, { status: 400 })
    }

    // Generate unique activity ID
    const activityId = `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Create activity
    await executeQuery(`
      INSERT INTO lead_activities (
        id, tenant_id, lead_id, campaign_id, activity_type,
        subject, message, outcome, response_sentiment,
        scheduled_at, completed_at, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `, [
      activityId,
      user.tenantId,
      leadId,
      campaignId || null,
      activityType,
      subject || null,
      message || null,
      outcome || 'pending',
      responseSentiment || null,
      scheduledAt ? new Date(scheduledAt) : null,
      activityType === 'note' ? new Date() : null, // Notes are completed immediately
      user.id
    ])

    console.log('✅ Activity created:', activityId)

    return NextResponse.json({
      success: true,
      activityId,
      message: "Activity created successfully"
    })

  } catch (error) {
    console.error('❌ Lead Activities API POST Error:', error)
    return NextResponse.json({
      error: "Failed to create activity"
    }, { status: 500 })
  }
}

// Helper function to generate activity descriptions
function getActivityDescription(activityType: string): string {
  const descriptions = {
    'email_sent': 'Email sent',
    'email_opened': 'Email opened',
    'email_clicked': 'Email link clicked',
    'email_replied': 'Email replied',
    'linkedin_connection': 'LinkedIn connection request',
    'linkedin_message': 'LinkedIn message sent',
    'phone_call': 'Phone call made',
    'meeting_scheduled': 'Meeting scheduled',
    'meeting_completed': 'Meeting completed',
    'note': 'Note added',
    'status_change': 'Lead status changed',
    'lead_created': 'Lead created',
    'lead_qualified': 'Lead qualified',
    'proposal_sent': 'Proposal sent'
  }

  return descriptions[activityType] || `${activityType.replace('_', ' ')} activity`
}