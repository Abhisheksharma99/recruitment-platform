import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface OutreachTemplate {
  id: string
  tenantId: string
  name: string
  type: 'email' | 'linkedin' | 'phone' | 'sms'
  subject?: string
  content: string
  personalizedFields: string[]
  isActive: boolean
  createdAt: string
  updatedAt: string
  createdBy: string
}

// GET - Fetch outreach templates
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'all'
    const active = searchParams.get('active') || 'all'
    const limit = parseInt(searchParams.get('limit') || '50')

    let whereClause = 'WHERE ot.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (type !== 'all') {
      whereClause += ` AND ot.type = $${paramIndex}`
      queryParams.push(type)
      paramIndex++
    }

    if (active !== 'all') {
      whereClause += ` AND ot.is_active = $${paramIndex}`
      queryParams.push(active === 'true')
      paramIndex++
    }

    const templatesQuery = `
      SELECT
        ot.*,
        u.name as created_by_name
      FROM outreach_templates ot
      LEFT JOIN users u ON ot.created_by = u.id
      ${whereClause}
      ORDER BY ot.created_at DESC
      LIMIT $${paramIndex}
    `

    queryParams.push(limit)

    const result = await executeQuery(templatesQuery, queryParams)
    const templates = result.rows

    return NextResponse.json({
      success: true,
      templates
    })

  } catch (error) {
    console.error('Error fetching outreach templates:', error)
    return NextResponse.json({
      error: "Failed to fetch outreach templates"
    }, { status: 500 })
  }
}

// POST - Create new outreach template
export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'outreach_template_creation',
    estimatedTokens: 25,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    const templateData = await request.json()

    // Validation
    if (!templateData.name || !templateData.content || !templateData.type) {
      return NextResponse.json({
        error: "Name, content, and type are required"
      }, { status: 400 })
    }

    const templateId = `template_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Create outreach template
    const insertResult = await executeQuery(`
      INSERT INTO outreach_templates (
        id, tenant_id, name, type, subject, content,
        personalized_fields, is_active, created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `, [
      templateId,
      user.tenantId,
      templateData.name,
      templateData.type,
      templateData.subject || null,
      templateData.content,
      JSON.stringify(templateData.personalizedFields || []),
      templateData.isActive !== false,
      currentTimestamp,
      currentTimestamp,
      user.id
    ])

    const newTemplate = insertResult.rows[0]

    // Consume tokens
    await consumeTokens(25, {
      operation: 'outreach_template_creation',
      templateName: templateData.name,
      templateType: templateData.type
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'outreach_template_creation',
      requestData: {
        templateName: templateData.name,
        templateType: templateData.type
      },
      responseData: { templateId: newTemplate.id },
      tokensUsed: 25,
      success: true,
      processingTimeMs: 100
    })

    return NextResponse.json({
      success: true,
      template: newTemplate
    })

  } catch (error) {
    console.error('Error creating outreach template:', error)
    return NextResponse.json({
      error: "Failed to create outreach template"
    }, { status: 500 })
  }
}

// PUT - Update outreach template
export async function PUT(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'outreach_template_update',
    estimatedTokens: 15,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    const updateData = await request.json()
    const { templateId, ...updates } = updateData

    if (!templateId) {
      return NextResponse.json({
        error: "Template ID is required"
      }, { status: 400 })
    }

    // Build update query dynamically
    const updateFields = []
    const updateValues = []
    let paramIndex = 1

    const allowedFields = ['name', 'type', 'subject', 'content', 'personalized_fields', 'is_active']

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

    updateValues.push(templateId, user.tenantId)

    const updateQuery = `
      UPDATE outreach_templates
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex - 1} AND tenant_id = $${paramIndex}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Template not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      template: result.rows[0]
    })

  } catch (error) {
    console.error('Error updating outreach template:', error)
    return NextResponse.json({
      error: "Failed to update outreach template"
    }, { status: 500 })
  }
}

// DELETE - Delete outreach template
export async function DELETE(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'outreach_template_deletion',
    estimatedTokens: 10,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user } = securityResult

  try {
    const { searchParams } = new URL(request.url)
    const templateId = searchParams.get('templateId')

    if (!templateId) {
      return NextResponse.json({
        error: "Template ID is required"
      }, { status: 400 })
    }

    // Delete the template
    const result = await executeQuery(`
      DELETE FROM outreach_templates
      WHERE id = $1 AND tenant_id = $2
      RETURNING id
    `, [templateId, user.tenantId])

    if (result.rows.length === 0) {
      return NextResponse.json({
        error: "Template not found or access denied"
      }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      message: "Template deleted successfully"
    })

  } catch (error) {
    console.error('Error deleting outreach template:', error)
    return NextResponse.json({
      error: "Failed to delete outreach template"
    }, { status: 500 })
  }
}