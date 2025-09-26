import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface LeadSource {
  id: string
  tenantId: string
  name: string
  type: string
  status: string
  configuration: any
  apiCredentials: any
  rateLimits: any
  lastSyncAt?: string
  syncStatus?: string
  totalLeadsCollected: number
  createdAt: string
  updatedAt: string
  createdBy: string
}

interface CreateSourceData {
  name: string
  type: 'linkedin' | 'naukri' | 'indeed' | 'phantombuster' | 'manual' | 'api' | 'web_scraping'
  configuration: {
    searchKeywords?: string[]
    locations?: string[]
    industries?: string[]
    filters?: any
  }
  apiCredentials?: {
    apiKey?: string
    username?: string
    password?: string
    accessToken?: string
  }
  rateLimits?: {
    requestsPerMinute?: number
    requestsPerDay?: number
    maxConcurrent?: number
  }
  autoSync?: boolean
  syncFrequency?: string // 'hourly', 'daily', 'weekly'
}

// GET - Fetch lead sources
async function getSourcesHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Lead Sources API GET Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'all'
    const status = searchParams.get('status') || 'all'

    console.log(`Fetching lead sources for user: ${user.email}`)

    let whereClause = 'WHERE ls.tenant_id = $1'
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (type !== 'all') {
      whereClause += ` AND ls.type = $${paramIndex}`
      queryParams.push(type)
      paramIndex++
    }

    if (status !== 'all') {
      whereClause += ` AND ls.status = $${paramIndex}`
      queryParams.push(status)
      paramIndex++
    }

    const sourcesQuery = `
      SELECT
        ls.*,
        u.name as created_by_name,
        (
          SELECT COUNT(*)
          FROM leads l
          WHERE l.source_id = ls.id
        ) as leads_count,
        (
          SELECT COUNT(*)
          FROM leads l
          WHERE l.source_id = ls.id
          AND l.created_at >= CURRENT_DATE - INTERVAL '30 days'
        ) as leads_this_month,
        (
          SELECT AVG(quality_score)
          FROM leads l
          WHERE l.source_id = ls.id
          AND l.quality_score IS NOT NULL
        ) as avg_quality_score
      FROM lead_sources ls
      LEFT JOIN users u ON ls.created_by = u.id
      ${whereClause}
      ORDER BY ls.created_at DESC
    `

    const result = await executeQuery(sourcesQuery, queryParams)
    const sources = result.rows.map(row => ({
      ...row,
      leads_count: parseInt(row.leads_count) || 0,
      leads_this_month: parseInt(row.leads_this_month) || 0,
      avg_quality_score: parseFloat(row.avg_quality_score) || 0
    }))

    console.log(`Successfully fetched ${sources.length} lead sources`)

    return NextResponse.json({
      success: true,
      sources
    })

  } catch (error) {
    console.error('Error fetching lead sources:', error)
    return NextResponse.json({
      error: "Failed to fetch lead sources"
    }, { status: 500 })
  }
}

// POST - Create new lead source
async function createSourceHandler(request: NextRequest): Promise<NextResponse> {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_source_creation',
    estimatedTokens: 50,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('=== Create Lead Source API Started ===')

    const sourceData: CreateSourceData = await request.json()
    console.log('Creating lead source with data:', sourceData.name)

    // Validation
    if (!sourceData.name || !sourceData.type) {
      return NextResponse.json({
        error: "Source name and type are required"
      }, { status: 400 })
    }

    // Check for duplicate source name
    const existingSource = await executeQuery(`
      SELECT id FROM lead_sources
      WHERE tenant_id = $1 AND name = $2
    `, [user.tenantId, sourceData.name])

    if (existingSource.rows.length > 0) {
      return NextResponse.json({
        error: "A source with this name already exists"
      }, { status: 400 })
    }

    // Generate source ID
    const sourceId = `source_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Create source
    const insertResult = await executeQuery(`
      INSERT INTO lead_sources (
        id, tenant_id, name, type, status, configuration,
        api_credentials, rate_limits, sync_status,
        created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      sourceId,
      user.tenantId,
      sourceData.name,
      sourceData.type,
      'active',
      JSON.stringify(sourceData.configuration || {}),
      JSON.stringify(sourceData.apiCredentials || {}),
      JSON.stringify(sourceData.rateLimits || {}),
      'idle',
      currentTimestamp,
      currentTimestamp,
      user.id
    ])

    const newSource = insertResult.rows[0]

    // Consume tokens
    await consumeTokens(25, {
      operation: 'lead_source_creation',
      sourceName: sourceData.name,
      sourceType: sourceData.type
    })

    // Log the activity
    await AIUsageLogger.logAIUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_source_creation',
      requestData: {
        sourceName: sourceData.name,
        sourceType: sourceData.type
      },
      responseData: { sourceId: newSource.id },
      tokensUsed: 25,
      success: true,
      processingTimeMs: Date.now() - Date.parse(currentTimestamp)
    })

    console.log(`Successfully created lead source: ${newSource.id}`)

    return NextResponse.json({
      success: true,
      source: newSource
    })

  } catch (error) {
    console.error('Error creating lead source:', error)

    await AIUsageLogger.logAIUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'lead_source_creation',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to create lead source"
    }, { status: 500 })
  }
}

// PUT - Update lead source
async function updateSourceHandler(request: NextRequest): Promise<NextResponse> {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'lead_source_update',
    estimatedTokens: 30,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    const updateData = await request.json()
    const { sourceId, ...updates } = updateData

    if (!sourceId) {
      return NextResponse.json({
        error: "Source ID is required"
      }, { status: 400 })
    }

    // Check if source exists and belongs to tenant
    const existingSource = await executeQuery(`
      SELECT * FROM lead_sources
      WHERE id = $1 AND tenant_id = $2
    `, [sourceId, user.tenantId])

    if (existingSource.rows.length === 0) {
      return NextResponse.json({
        error: "Source not found"
      }, { status: 404 })
    }

    // Build update query
    const allowedFields = ['name', 'status', 'configuration', 'api_credentials', 'rate_limits']
    const updateFields = []
    const updateValues = []
    let paramIndex = 1

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        updateFields.push(`${key} = $${paramIndex}`)
        updateValues.push(
          key === 'configuration' || key === 'api_credentials' || key === 'rate_limits'
            ? JSON.stringify(value)
            : value
        )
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

    updateValues.push(sourceId, user.tenantId)

    const updateQuery = `
      UPDATE lead_sources
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex - 1} AND tenant_id = $${paramIndex}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)
    const updatedSource = result.rows[0]

    // Consume tokens
    await consumeTokens(15, {
      operation: 'lead_source_update',
      sourceId,
      fieldsUpdated: Object.keys(updates)
    })

    console.log(`Successfully updated lead source: ${sourceId}`)

    return NextResponse.json({
      success: true,
      source: updatedSource
    })

  } catch (error) {
    console.error('Error updating lead source:', error)
    return NextResponse.json({
      error: "Failed to update lead source"
    }, { status: 500 })
  }
}

export const GET = getSourcesHandler
export const POST = createSourceHandler
export const PUT = updateSourceHandler