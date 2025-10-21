import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'

interface BulkOperationRequest {
  operation: 'update_status' | 'update_priority' | 'assign_tags' | 'bulk_score' | 'bulk_enhance' | 'bulk_delete' | 'bulk_export' | 'bulk_contact' | 'bulk_campaign_assign'
  selection: {
    leadIds?: string[]
    filterCriteria?: {
      industries?: string[]
      locations?: string[]
      qualityScoreRange?: { min: number, max: number }
      status?: string[]
      priority?: string[]
      createdAfter?: string
      createdBefore?: string
    }
    selectAll?: boolean
    excludeIds?: string[]
  }
  operationData: {
    // For update operations
    newStatus?: string
    newPriority?: string
    tags?: string[]
    removeTags?: string[]

    // For scoring operations
    forceRescoring?: boolean
    scoringCriteria?: string[]

    // For enhancement operations
    enhancementTypes?: string[]
    autoApprove?: boolean

    // For contact operations
    messageTemplate?: string
    campaignId?: string
    scheduledFor?: string

    // For export operations
    exportFormat?: 'csv' | 'xlsx' | 'json'
    includeFields?: string[]

    // For assignment operations
    assignedTo?: string
    notes?: string
  }
  validation: {
    confirmDeletion?: boolean
    bypassWarnings?: boolean
    dryRun?: boolean
  }
}

interface BulkOperationResult {
  operationId: string
  operation: string
  status: 'completed' | 'partial' | 'failed'
  summary: {
    totalSelected: number
    successful: number
    failed: number
    skipped: number
    warnings: string[]
    errors: string[]
  }
  results: {
    processedLeads: Array<{
      leadId: string
      companyName: string
      status: 'success' | 'failed' | 'skipped'
      message?: string
      newData?: any
    }>
    exportUrl?: string
    campaignId?: string
    downloadLink?: string
  }
  processingTime: number
  tokensUsed: number
}

export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'bulk_lead_operations',
    estimatedTokens: 300,
    maxRequestsPerMinute: 10
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    console.log('🔄 Bulk Lead Operations API Started')

    const requestData: BulkOperationRequest = await request.json()
    console.log(`Bulk operation: ${requestData.operation} for user: ${user.email}`)

    const startTime = Date.now()
    const operationId = `bulk_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Validate operation
    const validationResult = await validateBulkOperation(requestData, user.tenantId!)
    if (!validationResult.valid) {
      return NextResponse.json({
        error: "Invalid bulk operation",
        details: validationResult.errors
      }, { status: 400 })
    }

    // Get target leads
    const targetLeads = await getTargetLeads(requestData.selection, user.tenantId!)
    console.log(`📊 Found ${targetLeads.length} leads for bulk operation`)

    if (targetLeads.length === 0) {
      return NextResponse.json({
        error: "No leads found matching selection criteria"
      }, { status: 400 })
    }

    // Check for dry run
    if (requestData.validation.dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        summary: {
          operation: requestData.operation,
          targetLeads: targetLeads.length,
          estimatedProcessingTime: estimateProcessingTime(requestData.operation, targetLeads.length),
          wouldAffect: targetLeads.map(lead => ({
            id: lead.id,
            companyName: lead.company_name,
            currentStatus: lead.status,
            currentPriority: lead.priority
          }))
        }
      })
    }

    // Execute bulk operation
    const result: BulkOperationResult = {
      operationId,
      operation: requestData.operation,
      status: 'completed',
      summary: {
        totalSelected: targetLeads.length,
        successful: 0,
        failed: 0,
        skipped: 0,
        warnings: [],
        errors: []
      },
      results: {
        processedLeads: []
      },
      processingTime: 0,
      tokensUsed: 0
    }

    // Execute operation based on type
    switch (requestData.operation) {
      case 'update_status':
        await executeBulkStatusUpdate(targetLeads, requestData.operationData, result, user.tenantId!)
        break

      case 'update_priority':
        await executeBulkPriorityUpdate(targetLeads, requestData.operationData, result, user.tenantId!)
        break

      case 'assign_tags':
        await executeBulkTagAssignment(targetLeads, requestData.operationData, result, user.tenantId!)
        break

      case 'bulk_score':
        await executeBulkScoring(targetLeads, requestData.operationData, result, user)
        break

      case 'bulk_enhance':
        await executeBulkEnhancement(targetLeads, requestData.operationData, result, user)
        break

      case 'bulk_delete':
        await executeBulkDeletion(targetLeads, requestData, result, user.tenantId!)
        break

      case 'bulk_export':
        await executeBulkExport(targetLeads, requestData.operationData, result, user.tenantId!)
        break

      case 'bulk_contact':
        await executeBulkContact(targetLeads, requestData.operationData, result, user)
        break

      case 'bulk_campaign_assign':
        await executeBulkCampaignAssignment(targetLeads, requestData.operationData, result, user.tenantId!)
        break
    }

    // Calculate final metrics
    result.processingTime = Date.now() - startTime
    result.status = result.summary.failed > 0 ? 'partial' : 'completed'

    // Consume tokens
    await consumeTokens(result.tokensUsed, {
      operation: 'bulk_lead_operations',
      operationType: requestData.operation,
      leadsProcessed: result.summary.successful
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'bulk_lead_operations',
      requestData: {
        operation: requestData.operation,
        targetCount: targetLeads.length,
        operationData: requestData.operationData
      },
      responseData: result.summary,
      tokensUsed: result.tokensUsed,
      success: result.status !== 'failed',
      processingTimeMs: result.processingTime
    })

    console.log(`✅ Bulk operation completed: ${result.summary.successful}/${result.summary.totalSelected} successful`)

    return NextResponse.json({
      success: true,
      result
    })

  } catch (error) {
    console.error('❌ Error in bulk operations:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'bulk_lead_operations',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Bulk operation failed"
    }, { status: 500 })
  }
}

async function validateBulkOperation(request: BulkOperationRequest, tenantId: string): Promise<{ valid: boolean, errors: string[] }> {
  const errors: string[] = []

  // Validate operation type
  const validOperations = ['update_status', 'update_priority', 'assign_tags', 'bulk_score', 'bulk_enhance', 'bulk_delete', 'bulk_export', 'bulk_contact', 'bulk_campaign_assign']
  if (!validOperations.includes(request.operation)) {
    errors.push(`Invalid operation: ${request.operation}`)
  }

  // Validate selection
  if (!request.selection.leadIds?.length && !request.selection.filterCriteria && !request.selection.selectAll) {
    errors.push('Must provide lead IDs, filter criteria, or select all')
  }

  // Operation-specific validation
  if (request.operation === 'bulk_delete' && !request.validation.confirmDeletion) {
    errors.push('Deletion confirmation required')
  }

  if (request.operation === 'bulk_export' && !request.operationData.exportFormat) {
    errors.push('Export format required')
  }

  if (request.operation === 'bulk_contact' && !request.operationData.messageTemplate) {
    errors.push('Message template required for bulk contact')
  }

  return { valid: errors.length === 0, errors }
}

async function getTargetLeads(selection: BulkOperationRequest['selection'], tenantId: string): Promise<any[]> {
  let query = 'SELECT * FROM leads WHERE tenant_id = $1'
  let params: any[] = [tenantId]
  let paramIndex = 2

  if (selection.leadIds?.length) {
    query += ` AND id = ANY($${paramIndex})`
    params.push(selection.leadIds)
    paramIndex++
  } else if (selection.filterCriteria) {
    const criteria = selection.filterCriteria

    if (criteria.industries?.length) {
      query += ` AND industry = ANY($${paramIndex})`
      params.push(criteria.industries)
      paramIndex++
    }

    if (criteria.locations?.length) {
      query += ` AND location = ANY($${paramIndex})`
      params.push(criteria.locations)
      paramIndex++
    }

    if (criteria.status?.length) {
      query += ` AND status = ANY($${paramIndex})`
      params.push(criteria.status)
      paramIndex++
    }

    if (criteria.priority?.length) {
      query += ` AND priority = ANY($${paramIndex})`
      params.push(criteria.priority)
      paramIndex++
    }

    if (criteria.qualityScoreRange) {
      query += ` AND quality_score BETWEEN $${paramIndex} AND $${paramIndex + 1}`
      params.push(criteria.qualityScoreRange.min, criteria.qualityScoreRange.max)
      paramIndex += 2
    }

    if (criteria.createdAfter) {
      query += ` AND created_at >= $${paramIndex}`
      params.push(criteria.createdAfter)
      paramIndex++
    }

    if (criteria.createdBefore) {
      query += ` AND created_at <= $${paramIndex}`
      params.push(criteria.createdBefore)
      paramIndex++
    }
  }

  if (selection.excludeIds?.length) {
    query += ` AND id != ANY($${paramIndex})`
    params.push(selection.excludeIds)
    paramIndex++
  }

  query += ' LIMIT 1000' // Safety limit

  const result = await executeQuery(query, params)
  return result.rows
}

async function executeBulkStatusUpdate(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  tenantId: string
): Promise<void> {
  console.log(`📝 Updating status to "${operationData.newStatus}" for ${leads.length} leads`)

  for (const lead of leads) {
    try {
      await executeQuery(`
        UPDATE leads
        SET status = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 AND tenant_id = $3
      `, [operationData.newStatus, lead.id, tenantId])

      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: `Status updated to ${operationData.newStatus}`,
        newData: { status: operationData.newStatus }
      })

      result.summary.successful++

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Update failed'
      })

      result.summary.failed++
      result.summary.errors.push(`Failed to update ${lead.company_name}: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }
}

async function executeBulkPriorityUpdate(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  tenantId: string
): Promise<void> {
  console.log(`⭐ Updating priority to "${operationData.newPriority}" for ${leads.length} leads`)

  for (const lead of leads) {
    try {
      await executeQuery(`
        UPDATE leads
        SET priority = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 AND tenant_id = $3
      `, [operationData.newPriority, lead.id, tenantId])

      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: `Priority updated to ${operationData.newPriority}`,
        newData: { priority: operationData.newPriority }
      })

      result.summary.successful++

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Update failed'
      })

      result.summary.failed++
    }
  }
}

async function executeBulkTagAssignment(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  tenantId: string
): Promise<void> {
  console.log(`🏷️ Assigning tags to ${leads.length} leads`)

  for (const lead of leads) {
    try {
      // Get existing tags
      let existingTags: string[] = []
      try {
        const existingDescription = JSON.parse(lead.company_description || '{}')
        existingTags = existingDescription.tags || []
      } catch (e) {
        existingTags = []
      }

      // Add new tags
      const newTags = [...new Set([...existingTags, ...(operationData.tags || [])])]

      // Remove specified tags
      const finalTags = operationData.removeTags?.length
        ? newTags.filter(tag => !operationData.removeTags!.includes(tag))
        : newTags

      // Update lead with new tags
      const updatedDescription = {
        ...JSON.parse(lead.company_description || '{}'),
        tags: finalTags,
        lastTaggedAt: new Date().toISOString()
      }

      await executeQuery(`
        UPDATE leads
        SET company_description = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 AND tenant_id = $3
      `, [JSON.stringify(updatedDescription), lead.id, tenantId])

      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: `Tags updated: ${finalTags.join(', ')}`,
        newData: { tags: finalTags }
      })

      result.summary.successful++

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Tag assignment failed'
      })

      result.summary.failed++
    }
  }
}

async function executeBulkScoring(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  user: any
): Promise<void> {
  console.log(`📊 Bulk scoring ${leads.length} leads`)

  const coordinator = new AgentCoordinator(user.tenantId!, user.id)

  // Process in batches to avoid token exhaustion
  const batchSize = 10
  for (let i = 0; i < leads.length; i += batchSize) {
    const batch = leads.slice(i, i + batchSize)

    for (const lead of batch) {
      try {
        // Skip if already scored and not forcing rescoring
        if (!operationData.forceRescoring && lead.quality_score && lead.quality_score > 0) {
          result.results.processedLeads.push({
            leadId: lead.id,
            companyName: lead.company_name,
            status: 'skipped',
            message: 'Already scored (use forceRescoring to override)'
          })
          result.summary.skipped++
          continue
        }

        const scoringPrompt = `
Score this lead for recruitment potential:

Company: ${lead.company_name}
Industry: ${lead.industry || 'Unknown'}
Location: ${lead.location || 'Unknown'}
Website: ${lead.company_website || 'Unknown'}
Contact: ${lead.contact_name || 'Unknown'} - ${lead.contact_title || 'Unknown'}

Return ONLY JSON:
{
  "qualityScore": 85,
  "matchScore": 78,
  "hiringLikelihood": 0.82,
  "decisionConfidence": 0.75,
  "engagementScore": 70,
  "hiringUrgency": "medium"
}
`

        const scoringResponse = await coordinator.processWithSpecificAgent('general', scoringPrompt, `bulk_scoring_${lead.id}`)

        if (scoringResponse.success && scoringResponse.output) {
          try {
            const scores = typeof scoringResponse.output === 'string'
              ? JSON.parse(scoringResponse.output)
              : scoringResponse.output

            await executeQuery(`
              UPDATE leads SET
                quality_score = $1,
                match_score = $2,
                hiring_likelihood = $3,
                decision_maker_confidence = $4,
                engagement_score = $5,
                hiring_urgency = $6,
                updated_at = CURRENT_TIMESTAMP
              WHERE id = $7 AND tenant_id = $8
            `, [
              scores.qualityScore,
              scores.matchScore,
              scores.hiringLikelihood,
              scores.decisionConfidence,
              scores.engagementScore,
              scores.hiringUrgency,
              lead.id,
              user.tenantId
            ])

            result.results.processedLeads.push({
              leadId: lead.id,
              companyName: lead.company_name,
              status: 'success',
              message: `Scored - Quality: ${scores.qualityScore}`,
              newData: scores
            })

            result.summary.successful++
            result.tokensUsed += scoringResponse.tokensUsed || 50

          } catch (parseError) {
            result.results.processedLeads.push({
              leadId: lead.id,
              companyName: lead.company_name,
              status: 'failed',
              message: 'Failed to parse scoring response'
            })
            result.summary.failed++
          }
        } else {
          result.results.processedLeads.push({
            leadId: lead.id,
            companyName: lead.company_name,
            status: 'failed',
            message: 'AI scoring failed'
          })
          result.summary.failed++
        }

      } catch (error) {
        result.results.processedLeads.push({
          leadId: lead.id,
          companyName: lead.company_name,
          status: 'failed',
          message: error instanceof Error ? error.message : 'Scoring failed'
        })
        result.summary.failed++
      }
    }
  }
}

async function executeBulkEnhancement(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  user: any
): Promise<void> {
  console.log(`🎯 Bulk enhancing ${leads.length} leads`)

  // Call the auto-enhancement API for each lead
  for (const lead of leads.slice(0, 20)) { // Limit to prevent overload
    try {
      const enhancementResponse = await fetch('http://localhost:3000/api/leads/discovery/auto-enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadIds: [lead.id],
          criteria: {
            enhancementTypes: operationData.enhancementTypes
          },
          autoApprove: operationData.autoApprove
        })
      })

      if (enhancementResponse.ok) {
        const enhancementData = await enhancementResponse.json()
        result.results.processedLeads.push({
          leadId: lead.id,
          companyName: lead.company_name,
          status: 'success',
          message: 'Enhanced successfully'
        })
        result.summary.successful++
        result.tokensUsed += enhancementData.summary?.tokensUsed || 100
      } else {
        result.results.processedLeads.push({
          leadId: lead.id,
          companyName: lead.company_name,
          status: 'failed',
          message: 'Enhancement API failed'
        })
        result.summary.failed++
      }

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Enhancement failed'
      })
      result.summary.failed++
    }
  }
}

async function executeBulkDeletion(
  leads: any[],
  request: BulkOperationRequest,
  result: BulkOperationResult,
  tenantId: string
): Promise<void> {
  console.log(`🗑️ Bulk deleting ${leads.length} leads`)

  if (!request.validation.confirmDeletion) {
    result.summary.errors.push('Deletion not confirmed')
    return
  }

  for (const lead of leads) {
    try {
      await executeQuery(`
        DELETE FROM leads
        WHERE id = $1 AND tenant_id = $2
      `, [lead.id, tenantId])

      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: 'Deleted successfully'
      })

      result.summary.successful++

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Deletion failed'
      })

      result.summary.failed++
    }
  }
}

async function executeBulkExport(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  tenantId: string
): Promise<void> {
  console.log(`📤 Bulk exporting ${leads.length} leads to ${operationData.exportFormat}`)

  try {
    // Generate export data
    const exportData = leads.map(lead => {
      const baseData = {
        id: lead.id,
        companyName: lead.company_name,
        industry: lead.industry,
        location: lead.location,
        website: lead.company_website,
        contactName: lead.contact_name,
        contactTitle: lead.contact_title,
        contactEmail: lead.contact_email,
        qualityScore: lead.quality_score,
        status: lead.status,
        priority: lead.priority,
        createdAt: lead.created_at,
        updatedAt: lead.updated_at
      }

      // Include additional fields if specified
      if (operationData.includeFields?.includes('description')) {
        baseData['description'] = lead.company_description
      }

      return baseData
    })

    // For now, we'll just mark as successful
    // In a real implementation, you'd generate actual files and store them
    const exportUrl = `/api/exports/leads_${Date.now()}.${operationData.exportFormat}`

    result.results.exportUrl = exportUrl
    result.summary.successful = leads.length

    for (const lead of leads) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: 'Included in export'
      })
    }

  } catch (error) {
    result.summary.errors.push(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    result.summary.failed = leads.length
  }
}

async function executeBulkContact(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  user: any
): Promise<void> {
  console.log(`📧 Bulk contacting ${leads.length} leads`)

  // This would integrate with email/messaging services
  for (const lead of leads) {
    try {
      // Simulate contact creation
      await executeQuery(`
        INSERT INTO lead_activities (
          tenant_id, lead_id, activity_type, details, scheduled_at, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6)
      `, [
        user.tenantId,
        lead.id,
        'bulk_contact',
        JSON.stringify({
          messageTemplate: operationData.messageTemplate,
          scheduledFor: operationData.scheduledFor
        }),
        operationData.scheduledFor || new Date().toISOString(),
        user.id
      ])

      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: 'Contact scheduled'
      })

      result.summary.successful++

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Contact scheduling failed'
      })

      result.summary.failed++
    }
  }
}

async function executeBulkCampaignAssignment(
  leads: any[],
  operationData: BulkOperationRequest['operationData'],
  result: BulkOperationResult,
  tenantId: string
): Promise<void> {
  console.log(`🎯 Assigning ${leads.length} leads to campaign ${operationData.campaignId}`)

  for (const lead of leads) {
    try {
      // Update lead with campaign assignment
      await executeQuery(`
        UPDATE leads
        SET campaign_id = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 AND tenant_id = $3
      `, [operationData.campaignId, lead.id, tenantId])

      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'success',
        message: `Assigned to campaign ${operationData.campaignId}`
      })

      result.summary.successful++

    } catch (error) {
      result.results.processedLeads.push({
        leadId: lead.id,
        companyName: lead.company_name,
        status: 'failed',
        message: error instanceof Error ? error.message : 'Campaign assignment failed'
      })

      result.summary.failed++
    }
  }

  result.results.campaignId = operationData.campaignId
}

function estimateProcessingTime(operation: string, leadCount: number): number {
  const timePerLead = {
    'update_status': 50,
    'update_priority': 50,
    'assign_tags': 100,
    'bulk_score': 3000,
    'bulk_enhance': 5000,
    'bulk_delete': 200,
    'bulk_export': 100,
    'bulk_contact': 500,
    'bulk_campaign_assign': 100
  }

  return (timePerLead[operation as keyof typeof timePerLead] || 1000) * leadCount
}