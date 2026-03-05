import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface OutreachCampaign {
  id: string
  tenantId: string
  name: string
  description: string
  type: 'email' | 'linkedin' | 'phone' | 'multi_channel'
  status: 'draft' | 'active' | 'paused' | 'completed'
  templateId: string
  targetCriteria: any
  targetLeads: number
  sentMessages: number
  responses: number
  meetings: number
  openRate: number
  responseRate: number
  scheduledAt?: string
  createdAt: string
  updatedAt: string
  createdBy: string
}

// GET - Fetch outreach campaigns
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const type = searchParams.get('type') || 'all'
    const limit = parseInt(searchParams.get('limit') || '50')

    let whereClause = 'WHERE oc.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (status !== 'all') {
      whereClause += ` AND oc.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    if (type !== 'all') {
      whereClause += ` AND oc.type = $${paramIndex}`
      queryParams.push(type)
      paramIndex++
    }

    const campaignsQuery = `
      SELECT
        oc.*,
        u.name as created_by_name,
        ot.name as template_name
      FROM outreach_campaigns oc
      LEFT JOIN users u ON oc.created_by = u.id
      LEFT JOIN outreach_templates ot ON oc.template_id = ot.id
      ${whereClause}
      ORDER BY oc.created_at DESC
      LIMIT $${paramIndex}
    `

    queryParams.push(limit)

    const result = await executeQuery(campaignsQuery, queryParams)
    const campaigns = result.rows

    return NextResponse.json({
      success: true,
      campaigns
    })

  } catch (error) {
    console.error('Error fetching outreach campaigns:', error)
    return NextResponse.json({
      error: "Failed to fetch outreach campaigns"
    }, { status: 500 })
  }
}

// POST - Create new outreach campaign
export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'outreach_campaign_creation',
    estimatedTokens: 50,
    maxRequestsPerMinute: 5
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    const campaignData = await request.json()

    // Validation
    if (!campaignData.name || !campaignData.type || !campaignData.templateId) {
      return NextResponse.json({
        error: "Name, type, and template ID are required"
      }, { status: 400 })
    }

    const campaignId = `campaign_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Calculate target leads based on criteria
    let targetLeads = 0
    if (campaignData.targetCriteria) {
      const countParams: any[] = [user.tenantId]
      let countParamIndex = 2
      let countFilters = ''

      if (campaignData.targetCriteria.minQualityScore) {
        countFilters += ` AND l.quality_score >= $${countParamIndex}`
        countParams.push(campaignData.targetCriteria.minQualityScore)
        countParamIndex++
      }
      if (campaignData.targetCriteria.statuses) {
        countFilters += ` AND l.status = ANY($${countParamIndex})`
        countParams.push(campaignData.targetCriteria.statuses)
        countParamIndex++
      }

      const countQuery = `
        SELECT COUNT(*) as count FROM leads l
        WHERE l.tenant_id = $1 ${countFilters}
      `

      try {
        const countResult = await executeQuery(countQuery, countParams)
        targetLeads = parseInt(countResult.rows[0].count)
      } catch (countError) {
        console.warn('Error counting target leads:', countError)
        targetLeads = 0
      }
    }

    // Create outreach campaign
    const insertResult = await executeQuery(`
      INSERT INTO outreach_campaigns (
        id, tenant_id, name, description, type, status, template_id,
        target_criteria, target_leads, sent_messages, responses, meetings,
        open_rate, response_rate, scheduled_at, created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *
    `, [
      campaignId,
      user.tenantId,
      campaignData.name,
      campaignData.description || null,
      campaignData.type,
      campaignData.status || 'draft',
      campaignData.templateId,
      JSON.stringify(campaignData.targetCriteria || {}),
      targetLeads,
      0, // sent_messages
      0, // responses
      0, // meetings
      0, // open_rate
      0, // response_rate
      campaignData.scheduledAt || null,
      currentTimestamp,
      currentTimestamp,
      user.id
    ])

    const newCampaign = insertResult.rows[0]

    // Consume tokens
    await consumeTokens(50, {
      operation: 'outreach_campaign_creation',
      campaignName: campaignData.name,
      campaignType: campaignData.type,
      targetLeads
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'outreach_campaign_creation',
      requestData: {
        campaignName: campaignData.name,
        campaignType: campaignData.type,
        targetLeads
      },
      responseData: { campaignId: newCampaign.id },
      tokensUsed: 50,
      success: true,
      processingTimeMs: 200
    })

    return NextResponse.json({
      success: true,
      campaign: newCampaign
    })

  } catch (error) {
    console.error('Error creating outreach campaign:', error)
    return NextResponse.json({
      error: "Failed to create outreach campaign"
    }, { status: 500 })
  }
}

// PUT - Update outreach campaign
export async function PUT(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'outreach_campaign_update',
    estimatedTokens: 25,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    const updateData = await request.json()
    const { campaignId, ...updates } = updateData

    if (!campaignId) {
      return NextResponse.json({
        error: "Campaign ID is required"
      }, { status: 400 })
    }

    // Build update query dynamically
    const updateFields = []
    const updateValues = []
    let paramIndex = 1

    const allowedFields = ['name', 'description', 'status', 'template_id', 'target_criteria', 'scheduled_at']

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        updateFields.push(`${key} = $${paramIndex}`)
        updateValues.push(typeof value === 'object' ? JSON.stringify(value) : value)
        paramIndex++
      }
    }

    if (updateFields.length === 0) {
      return NextResponse.json({
        error: "No valid fields to update"
      }, { status: 400 })
    }

    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    paramIndex++

    updateValues.push(campaignId, user.tenantId)

    const updateQuery = `
      UPDATE outreach_campaigns
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex - 1} AND tenant_id = $${paramIndex}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Campaign not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      campaign: result.rows[0]
    })

  } catch (error) {
    console.error('Error updating outreach campaign:', error)
    return NextResponse.json({
      error: "Failed to update outreach campaign"
    }, { status: 500 })
  }
}

// DELETE - Delete outreach campaign
export async function DELETE(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'outreach_campaign_deletion',
    estimatedTokens: 10,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    const { searchParams } = new URL(request.url)
    const campaignId = searchParams.get('campaignId')

    if (!campaignId) {
      return NextResponse.json({
        error: "Campaign ID is required"
      }, { status: 400 })
    }

    // Delete the campaign
    const result = await executeQuery(`
      DELETE FROM outreach_campaigns
      WHERE id = $1 AND tenant_id = $2
      RETURNING id
    `, [campaignId, user.tenantId])

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Campaign not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      message: "Campaign deleted successfully"
    })

  } catch (error) {
    console.error('Error deleting outreach campaign:', error)
    return NextResponse.json({
      error: "Failed to delete outreach campaign"
    }, { status: 500 })
  }
}