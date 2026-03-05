import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'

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
  type: 'linkedin' | 'naukri' | 'indeed' | 'phantombuster' | 'manual' | 'api' | 'web_scraping' | 'reddit' | 'github' | 'stackoverflow' | 'angellist' | 'glassdoor' | 'twitter' | 'hackernews'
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

export async function GET(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'all'
    const status = searchParams.get('status') || 'all'
    const includeStats = searchParams.get('includeStats') === 'true'

    let whereClause = 'WHERE ls.tenant_id = $1'
    let queryParams: any[] = [context.tenantId]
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
          AND l.tenant_id = ls.tenant_id
        ) as leads_count,
        (
          SELECT COUNT(*)
          FROM leads l
          WHERE l.source_id = ls.id
          AND l.tenant_id = ls.tenant_id
          AND l.created_at >= CURRENT_DATE - INTERVAL '30 days'
        ) as leads_this_month,
        (
          SELECT AVG(quality_score)
          FROM leads l
          WHERE l.source_id = ls.id
          AND l.tenant_id = ls.tenant_id
          AND l.quality_score IS NOT NULL
        ) as avg_quality_score,
        (
          SELECT COUNT(*)
          FROM leads l
          WHERE l.source_id = ls.id
          AND l.tenant_id = ls.tenant_id
          AND l.status = 'qualified'
        ) as qualified_leads,
        (
          SELECT COUNT(*)
          FROM leads l
          WHERE l.source_id = ls.id
          AND l.tenant_id = ls.tenant_id
          AND l.created_at >= CURRENT_DATE - INTERVAL '7 days'
        ) as leads_this_week
      FROM lead_sources ls
      LEFT JOIN users u ON ls.created_by = u.id
      ${whereClause}
      ORDER BY ls.created_at DESC
    `

    const result = await executeQuery(sourcesQuery, queryParams)
    const sources = result.rows.map(row => ({
      id: row.id,
      tenantId: row.tenant_id,
      name: row.name,
      type: row.type,
      status: row.status,
      configuration: row.configuration || {},
      apiCredentials: row.api_credentials || {},
      rateLimits: row.rate_limits || {},
      lastSyncAt: row.last_sync_at,
      syncStatus: row.sync_status,
      totalLeadsCollected: row.total_leads_collected || 0,
      leadsCount: parseInt(row.leads_count) || 0,
      leadsThisMonth: parseInt(row.leads_this_month) || 0,
      leadsThisWeek: parseInt(row.leads_this_week) || 0,
      qualifiedLeads: parseInt(row.qualified_leads) || 0,
      avgQualityScore: parseFloat(row.avg_quality_score) || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdBy: row.created_by,
      createdByName: row.created_by_name
    }))

    // Get tenant source statistics if requested
    let stats = null
    if (includeStats) {
      const statsQuery = `
        SELECT
          COUNT(*) as total_sources,
          COUNT(*) FILTER (WHERE status = 'active') as active_sources,
          COUNT(*) FILTER (WHERE status = 'inactive') as inactive_sources,
          COUNT(*) FILTER (WHERE type = 'api') as api_sources,
          COUNT(*) FILTER (WHERE type = 'manual') as manual_sources,
          COUNT(*) FILTER (WHERE type = 'jobspy') as jobspy_sources,
          COUNT(*) FILTER (WHERE type = 'linkedin') as linkedin_sources,
          COUNT(*) FILTER (WHERE type = 'csv_import') as csv_sources,
          COUNT(*) FILTER (WHERE last_sync_at >= CURRENT_DATE - INTERVAL '24 hours') as recently_synced,
          SUM(total_leads_collected) as total_leads_from_sources
        FROM lead_sources
        WHERE tenant_id = $1
      `

      const statsResult = await executeQuery(statsQuery, [context.tenantId])
      const statsRow = statsResult.rows[0]

      stats = {
        total: parseInt(statsRow.total_sources) || 0,
        active: parseInt(statsRow.active_sources) || 0,
        inactive: parseInt(statsRow.inactive_sources) || 0,
        byType: {
          api: parseInt(statsRow.api_sources) || 0,
          manual: parseInt(statsRow.manual_sources) || 0,
          jobspy: parseInt(statsRow.jobspy_sources) || 0,
          linkedin: parseInt(statsRow.linkedin_sources) || 0,
          csv_import: parseInt(statsRow.csv_sources) || 0
        },
        recentlySynced: parseInt(statsRow.recently_synced) || 0,
        totalLeadsCollected: parseInt(statsRow.total_leads_from_sources) || 0
      }
    }

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'view_lead_sources',
      'lead_sources',
      undefined,
      { source_count: sources.length, filters: { type, status } }
    )

    return NextResponse.json({
      success: true,
      sources,
      stats
    })

  } catch (error) {
    console.error('Error fetching lead sources:', error)
    return NextResponse.json({
      error: "Failed to fetch lead sources"
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!

    // Check permissions
    if (!context.resourceAccess.canWrite) {
      return NextResponse.json(
        { error: 'Insufficient permissions to create lead sources' },
        { status: 403 }
      )
    }

    const sourceData: CreateSourceData = await request.json()

    // Validation
    if (!sourceData.name || !sourceData.type) {
      return NextResponse.json({
        error: "Source name and type are required"
      }, { status: 400 })
    }

    // Check for duplicate source name within tenant
    const existingSource = await executeQuery(`
      SELECT id FROM lead_sources
      WHERE tenant_id = $1 AND name = $2
    `, [context.tenantId, sourceData.name])

    if (existingSource.rows.length > 0) {
      return NextResponse.json({
        error: "A source with this name already exists"
      }, { status: 409 })
    }

    // Generate source ID
    const sourceId = `source_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Create source
    const insertResult = await executeQuery(`
      INSERT INTO lead_sources (
        id, tenant_id, name, type, status, configuration,
        api_credentials, rate_limits, sync_status, total_leads_collected,
        created_at, updated_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $11)
      RETURNING *
    `, [
      sourceId,
      context.tenantId,
      sourceData.name,
      sourceData.type,
      'active',
      JSON.stringify(sourceData.configuration || {}),
      JSON.stringify(sourceData.apiCredentials || {}),
      JSON.stringify(sourceData.rateLimits || { requestsPerMinute: 60 }),
      'idle',
      0,
      context.userId
    ])

    const newSource = insertResult.rows[0]

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'create_lead_source',
      'lead_source',
      sourceId,
      {
        source_name: sourceData.name,
        source_type: sourceData.type,
        configuration: sourceData.configuration
      }
    )

    return NextResponse.json({
      success: true,
      source: {
        id: newSource.id,
        tenantId: newSource.tenant_id,
        name: newSource.name,
        type: newSource.type,
        status: newSource.status,
        configuration: newSource.configuration,
        apiCredentials: newSource.api_credentials,
        rateLimits: newSource.rate_limits,
        syncStatus: newSource.sync_status,
        totalLeadsCollected: newSource.total_leads_collected,
        createdAt: newSource.created_at,
        updatedAt: newSource.updated_at,
        createdBy: newSource.created_by
      }
    })

  } catch (error) {
    console.error('Error creating lead source:', error)
    return NextResponse.json({
      error: "Failed to create lead source"
    }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!

    // Check permissions
    if (!context.resourceAccess.canWrite) {
      return NextResponse.json(
        { error: 'Insufficient permissions to update lead sources' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const sourceId = searchParams.get('sourceId')

    if (!sourceId) {
      return NextResponse.json({
        error: "Source ID is required"
      }, { status: 400 })
    }

    const updateData = await request.json()

    // Check if source exists and belongs to tenant
    const existingSource = await executeQuery(`
      SELECT * FROM lead_sources
      WHERE id = $1 AND tenant_id = $2
    `, [sourceId, context.tenantId])

    if (existingSource.rows.length === 0) {
      return NextResponse.json({
        error: "Source not found"
      }, { status: 404 })
    }

    // Build update query
    const allowedFields = ['name', 'status', 'configuration', 'api_credentials', 'rate_limits', 'last_sync_at', 'sync_status', 'total_leads_collected']
    const jsonFields = ['configuration', 'api_credentials', 'rate_limits']

    // Map camelCase from frontend to snake_case DB columns
    const fieldMapping: Record<string, string> = {
      lastSyncAt: 'last_sync_at',
      syncStatus: 'sync_status',
      totalLeadsCollected: 'total_leads_collected',
      apiCredentials: 'api_credentials',
      rateLimits: 'rate_limits',
    }

    const updateFields = []
    const updateValues = []
    let paramIndex = 1

    for (const [key, value] of Object.entries(updateData)) {
      const dbField = fieldMapping[key] || key
      if (allowedFields.includes(dbField)) {
        updateFields.push(`${dbField} = $${paramIndex}`)
        updateValues.push(
          jsonFields.includes(dbField)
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

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`)
    updateValues.push(sourceId, context.tenantId)

    const updateQuery = `
      UPDATE lead_sources
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)
    const updatedSource = result.rows[0]

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'update_lead_source',
      'lead_source',
      sourceId,
      {
        source_name: updatedSource.name,
        fields_updated: Object.keys(updateData)
      }
    )

    return NextResponse.json({
      success: true,
      source: {
        id: updatedSource.id,
        tenantId: updatedSource.tenant_id,
        name: updatedSource.name,
        type: updatedSource.type,
        status: updatedSource.status,
        configuration: updatedSource.configuration,
        apiCredentials: updatedSource.api_credentials,
        rateLimits: updatedSource.rate_limits,
        syncStatus: updatedSource.sync_status,
        lastSyncAt: updatedSource.last_sync_at,
        totalLeadsCollected: updatedSource.total_leads_collected,
        createdAt: updatedSource.created_at,
        updatedAt: updatedSource.updated_at,
        createdBy: updatedSource.created_by
      }
    })

  } catch (error) {
    console.error('Error updating lead source:', error)
    return NextResponse.json({
      error: "Failed to update lead source"
    }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const validation = await TenantSecurityMiddleware.validateTenantAccess(request)
    if (!validation.success) {
      return validation.errorResponse!
    }

    const context = validation.context!

    // Check permissions
    if (!context.resourceAccess.canDelete) {
      return NextResponse.json(
        { error: 'Insufficient permissions to delete lead sources' },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(request.url)
    const sourceId = searchParams.get('sourceId')

    if (!sourceId) {
      return NextResponse.json({
        error: "Source ID is required"
      }, { status: 400 })
    }

    // Check if source exists and belongs to tenant
    const existingSource = await executeQuery(`
      SELECT id, name, type FROM lead_sources
      WHERE id = $1 AND tenant_id = $2
    `, [sourceId, context.tenantId])

    if (existingSource.rows.length === 0) {
      return NextResponse.json({
        error: "Source not found"
      }, { status: 404 })
    }

    const source = existingSource.rows[0]

    // Check if source has associated leads
    const leadsCount = await executeQuery(`
      SELECT COUNT(*) as count FROM leads
      WHERE source_id = $1 AND tenant_id = $2
    `, [sourceId, context.tenantId])

    const associatedLeads = parseInt(leadsCount.rows[0].count)

    if (associatedLeads > 0) {
      return NextResponse.json({
        error: "Cannot delete source with associated leads",
        details: `This source has ${associatedLeads} associated leads. Please reassign or delete them first.`
      }, { status: 409 })
    }

    // Delete the source
    await executeQuery(`
      DELETE FROM lead_sources
      WHERE id = $1 AND tenant_id = $2
    `, [sourceId, context.tenantId])

    // Log activity
    await TenantSecurityMiddleware.logTenantActivity(
      context,
      'delete_lead_source',
      'lead_source',
      sourceId,
      {
        source_name: source.name,
        source_type: source.type
      }
    )

    return NextResponse.json({
      success: true,
      message: "Lead source deleted successfully"
    })

  } catch (error) {
    console.error('Error deleting lead source:', error)
    return NextResponse.json({
      error: "Failed to delete lead source"
    }, { status: 500 })
  }
}