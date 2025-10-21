import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TenantSecurityMiddleware } from '@/lib/tenant-security-middleware'
import { AIUsageLogger } from "@/lib/ai-usage-logger"
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'

interface DeduplicationRequest {
  mode: 'detect' | 'auto_merge' | 'manual_review'
  criteria: {
    companyNameSimilarity?: number // 0.8 = 80% similarity required
    emailDomainMatch?: boolean
    websiteDomainMatch?: boolean
    contactEmailMatch?: boolean
    phoneNumberMatch?: boolean
    locationMatch?: boolean
    industryMatch?: boolean
  }
  scope: {
    tenantWide?: boolean // Check across entire tenant
    recentOnly?: boolean // Only check leads from last 30 days
    statusFilter?: string[] // Only check specific statuses
    sourceFilter?: string[] // Only check specific sources
  }
  actions: {
    autoMergeThreshold?: number // 0.95 = auto merge if 95%+ similarity
    notifyUsers?: boolean
    preservePrimary?: 'highest_quality' | 'newest' | 'oldest' | 'manual'
  }
}

interface DuplicateMatch {
  primaryLeadId: string
  duplicateLeadId: string
  similarityScore: number
  matchCriteria: {
    companyName?: number
    email?: boolean
    website?: boolean
    phone?: boolean
    location?: number
    industry?: boolean
  }
  conflictingFields: string[]
  recommendedAction: 'merge' | 'review' | 'ignore'
  mergePreview?: {
    preservedFields: Record<string, any>
    mergedFields: Record<string, any>
    discardedFields: Record<string, any>
  }
}

interface DeduplicationResult {
  duplicatesDetected: number
  duplicatesProcessed: number
  autoMerged: number
  flaggedForReview: number
  matches: DuplicateMatch[]
  summary: {
    totalLeadsAnalyzed: number
    processingTimeMs: number
    criteriaUsed: any
    recommendedActions: Array<{
      action: string
      leadIds: string[]
      reason: string
    }>
  }
}

export async function POST(request: NextRequest) {
  const securityResult = await TenantSecurityMiddleware.validateTenantAccess(request)

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { context } = securityResult

  try {
    console.log('🔍 Lead Deduplication API Started')

    const requestData: DeduplicationRequest = await request.json()
    console.log(`Deduplication for tenant: ${context!.tenantId}`)

    const startTime = Date.now()

    // Build query to get leads for deduplication
    const { query, params } = buildDeduplicationQuery(requestData, context!)
    console.log('📊 Fetching leads for deduplication analysis...')

    const leadsResult = await executeQuery(query, params)
    const leads = leadsResult.rows

    if (leads.length < 2) {
      return NextResponse.json({
        success: true,
        message: "Not enough leads for deduplication analysis",
        result: {
          duplicatesDetected: 0,
          duplicatesProcessed: 0,
          autoMerged: 0,
          flaggedForReview: 0,
          matches: [],
          summary: {
            totalLeadsAnalyzed: leads.length,
            processingTimeMs: Date.now() - startTime,
            criteriaUsed: requestData.criteria,
            recommendedActions: []
          }
        }
      })
    }

    console.log(`🔄 Analyzing ${leads.length} leads for duplicates...`)

    // Perform deduplication analysis
    const duplicateMatches = await findDuplicateMatches(leads, requestData.criteria)

    console.log(`🎯 Found ${duplicateMatches.length} potential duplicate pairs`)

    // Process based on mode
    let processedCount = 0
    let autoMergedCount = 0
    let flaggedCount = 0

    if (requestData.mode === 'auto_merge') {
      const autoMergeResult = await processAutoMerge(
        duplicateMatches,
        requestData.actions.autoMergeThreshold || 0.95,
        context!
      )
      autoMergedCount = autoMergeResult.merged
      processedCount = autoMergeResult.processed
    } else if (requestData.mode === 'manual_review') {
      const reviewResult = await flagForManualReview(duplicateMatches, context!)
      flaggedCount = reviewResult.flagged
      processedCount = reviewResult.processed
    }

    // Generate AI-powered merge recommendations
    if (duplicateMatches.length > 0 && duplicateMatches.length <= 10) {
      await enhanceWithAIRecommendations(duplicateMatches, context!)
    }

    const result: DeduplicationResult = {
      duplicatesDetected: duplicateMatches.length,
      duplicatesProcessed: processedCount,
      autoMerged: autoMergedCount,
      flaggedForReview: flaggedCount,
      matches: duplicateMatches.slice(0, 50), // Limit response size
      summary: {
        totalLeadsAnalyzed: leads.length,
        processingTimeMs: Date.now() - startTime,
        criteriaUsed: requestData.criteria,
        recommendedActions: generateRecommendedActions(duplicateMatches)
      }
    }

    // Log the deduplication activity
    await TenantSecurityMiddleware.logTenantActivity(
      context!,
      'deduplication_analysis',
      'leads',
      undefined,
      {
        mode: requestData.mode,
        duplicatesFound: duplicateMatches.length,
        autoMerged: autoMergedCount
      }
    )

    await AIUsageLogger.logUsage({
      tenantId: context!.tenantId,
      userId: context!.userId,
      operationType: 'lead_deduplication',
      requestData: {
        mode: requestData.mode,
        leadsAnalyzed: leads.length,
        criteria: requestData.criteria
      },
      responseData: {
        duplicatesDetected: duplicateMatches.length,
        autoMerged: autoMergedCount,
        flaggedForReview: flaggedCount
      },
      tokensUsed: 0,
      success: true,
      processingTimeMs: Date.now() - startTime
    })

    console.log(`✅ Deduplication completed: ${duplicateMatches.length} duplicates found`)

    return NextResponse.json({
      success: true,
      result
    })

  } catch (error) {
    console.error('❌ Error in lead deduplication:', error)

    await AIUsageLogger.logUsage({
      tenantId: context!.tenantId,
      userId: context!.userId,
      operationType: 'lead_deduplication',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Deduplication analysis failed"
    }, { status: 500 })
  }
}

function buildDeduplicationQuery(request: DeduplicationRequest, context: any): { query: string, params: any[] } {
  const tenantFilter = TenantSecurityMiddleware.buildTenantResourceFilter(context)

  let whereClause = `WHERE ${tenantFilter.baseWhereClause}`
  let params = [...tenantFilter.params]
  let paramIndex = tenantFilter.paramIndex

  // Add scope filters
  if (request.scope.recentOnly) {
    whereClause += ` AND l.created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'`
  }

  if (request.scope.statusFilter?.length) {
    whereClause += ` AND l.status = ANY($${paramIndex})`
    params.push(request.scope.statusFilter)
    paramIndex++
  }

  if (request.scope.sourceFilter?.length) {
    whereClause += ` AND l.source_id = ANY($${paramIndex})`
    params.push(request.scope.sourceFilter)
    paramIndex++
  }

  const query = `
    SELECT
      l.id,
      l.company_name,
      l.company_website,
      l.company_domain,
      l.contact_email,
      l.contact_phone,
      l.contact_name,
      l.location,
      l.industry,
      l.quality_score,
      l.status,
      l.created_at,
      l.assigned_to,
      l.created_by
    FROM leads l
    ${whereClause}
    ORDER BY l.created_at DESC
    LIMIT 5000
  `

  return { query, params }
}

async function findDuplicateMatches(
  leads: any[],
  criteria: DeduplicationRequest['criteria']
): Promise<DuplicateMatch[]> {
  const matches: DuplicateMatch[] = []

  // Create a map for efficient lookups
  const leadsByDomain = new Map<string, any[]>()
  const leadsByEmail = new Map<string, any[]>()

  // Group leads for faster comparison
  for (const lead of leads) {
    if (lead.company_domain) {
      if (!leadsByDomain.has(lead.company_domain)) {
        leadsByDomain.set(lead.company_domain, [])
      }
      leadsByDomain.get(lead.company_domain)!.push(lead)
    }

    if (lead.contact_email) {
      const emailDomain = lead.contact_email.split('@')[1]
      if (emailDomain) {
        if (!leadsByEmail.has(emailDomain)) {
          leadsByEmail.set(emailDomain, [])
        }
        leadsByEmail.get(emailDomain)!.push(lead)
      }
    }
  }

  // Compare leads for duplicates
  for (let i = 0; i < leads.length; i++) {
    for (let j = i + 1; j < leads.length; j++) {
      const lead1 = leads[i]
      const lead2 = leads[j]

      const similarity = calculateSimilarity(lead1, lead2, criteria)

      if (similarity.score >= (criteria.companyNameSimilarity || 0.8)) {
        const conflictingFields = findConflictingFields(lead1, lead2)

        matches.push({
          primaryLeadId: lead1.id,
          duplicateLeadId: lead2.id,
          similarityScore: similarity.score,
          matchCriteria: similarity.criteria,
          conflictingFields,
          recommendedAction: similarity.score >= 0.95 ? 'merge' : 'review',
          mergePreview: generateMergePreview(lead1, lead2)
        })
      }
    }
  }

  return matches
}

function calculateSimilarity(
  lead1: any,
  lead2: any,
  criteria: DeduplicationRequest['criteria']
): { score: number, criteria: any } {
  let totalWeight = 0
  let matchedWeight = 0
  const matchCriteria: any = {}

  // Company name similarity (high weight)
  if (lead1.company_name && lead2.company_name) {
    totalWeight += 0.4
    const nameSimilarity = calculateStringSimilarity(
      lead1.company_name.toLowerCase(),
      lead2.company_name.toLowerCase()
    )
    matchCriteria.companyName = nameSimilarity
    if (nameSimilarity >= (criteria.companyNameSimilarity || 0.8)) {
      matchedWeight += 0.4 * nameSimilarity
    }
  }

  // Website/domain match (high weight)
  if (criteria.websiteDomainMatch && lead1.company_domain && lead2.company_domain) {
    totalWeight += 0.3
    if (lead1.company_domain === lead2.company_domain) {
      matchCriteria.website = true
      matchedWeight += 0.3
    }
  }

  // Contact email match (medium weight)
  if (criteria.contactEmailMatch && lead1.contact_email && lead2.contact_email) {
    totalWeight += 0.2
    if (lead1.contact_email.toLowerCase() === lead2.contact_email.toLowerCase()) {
      matchCriteria.email = true
      matchedWeight += 0.2
    }
  }

  // Phone number match (medium weight)
  if (criteria.phoneNumberMatch && lead1.contact_phone && lead2.contact_phone) {
    totalWeight += 0.15
    const phone1 = normalizePhoneNumber(lead1.contact_phone)
    const phone2 = normalizePhoneNumber(lead2.contact_phone)
    if (phone1 === phone2) {
      matchCriteria.phone = true
      matchedWeight += 0.15
    }
  }

  // Location similarity (low weight)
  if (criteria.locationMatch && lead1.location && lead2.location) {
    totalWeight += 0.1
    const locationSimilarity = calculateStringSimilarity(
      lead1.location.toLowerCase(),
      lead2.location.toLowerCase()
    )
    matchCriteria.location = locationSimilarity
    if (locationSimilarity >= 0.8) {
      matchedWeight += 0.1 * locationSimilarity
    }
  }

  // Industry match (low weight)
  if (criteria.industryMatch && lead1.industry && lead2.industry) {
    totalWeight += 0.05
    if (lead1.industry.toLowerCase() === lead2.industry.toLowerCase()) {
      matchCriteria.industry = true
      matchedWeight += 0.05
    }
  }

  const score = totalWeight > 0 ? matchedWeight / totalWeight : 0

  return { score, criteria: matchCriteria }
}

function calculateStringSimilarity(str1: string, str2: string): number {
  // Simple Levenshtein distance based similarity
  const longer = str1.length > str2.length ? str1 : str2
  const shorter = str1.length > str2.length ? str2 : str1

  if (longer.length === 0) return 1.0

  const distance = levenshteinDistance(shorter, longer)
  return (longer.length - distance) / longer.length
}

function levenshteinDistance(str1: string, str2: string): number {
  const matrix = []

  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i]
  }

  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j
  }

  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        )
      }
    }
  }

  return matrix[str2.length][str1.length]
}

function normalizePhoneNumber(phone: string): string {
  return phone.replace(/[^0-9]/g, '')
}

function findConflictingFields(lead1: any, lead2: any): string[] {
  const conflicts: string[] = []
  const fieldsToCheck = [
    'contact_name', 'contact_email', 'contact_phone',
    'location', 'industry', 'company_size', 'quality_score'
  ]

  for (const field of fieldsToCheck) {
    const val1 = lead1[field]
    const val2 = lead2[field]

    if (val1 && val2 && val1 !== val2) {
      conflicts.push(field)
    }
  }

  return conflicts
}

function generateMergePreview(lead1: any, lead2: any): any {
  const preserved: any = {}
  const merged: any = {}
  const discarded: any = {}

  // Choose primary lead (higher quality score or newer)
  const primary = (lead1.quality_score || 0) >= (lead2.quality_score || 0) ? lead1 : lead2
  const secondary = primary === lead1 ? lead2 : lead1

  // Fields to preserve from primary
  const preserveFields = ['id', 'created_at', 'quality_score', 'status']
  preserveFields.forEach(field => {
    preserved[field] = primary[field]
  })

  // Fields to merge (take non-null values)
  const mergeFields = [
    'company_name', 'company_website', 'company_domain',
    'contact_name', 'contact_email', 'contact_phone',
    'location', 'industry', 'company_size'
  ]

  mergeFields.forEach(field => {
    const primaryVal = primary[field]
    const secondaryVal = secondary[field]

    if (primaryVal && secondaryVal && primaryVal !== secondaryVal) {
      merged[field] = primaryVal // Prefer primary
      discarded[field] = secondaryVal
    } else if (primaryVal) {
      merged[field] = primaryVal
    } else if (secondaryVal) {
      merged[field] = secondaryVal
    }
  })

  return { preservedFields: preserved, mergedFields: merged, discardedFields: discarded }
}

async function processAutoMerge(
  matches: DuplicateMatch[],
  threshold: number,
  context: any
): Promise<{ merged: number, processed: number }> {
  let merged = 0
  let processed = 0

  for (const match of matches) {
    if (match.similarityScore >= threshold) {
      try {
        await mergeDuplicateLeads(match.primaryLeadId, match.duplicateLeadId, context)
        merged++
      } catch (error) {
        console.error(`Failed to merge leads ${match.primaryLeadId} and ${match.duplicateLeadId}:`, error)
      }
    }
    processed++
  }

  return { merged, processed }
}

async function flagForManualReview(
  matches: DuplicateMatch[],
  context: any
): Promise<{ flagged: number, processed: number }> {
  let flagged = 0

  for (const match of matches) {
    try {
      await executeQuery(`
        INSERT INTO lead_duplicates (
          primary_lead_id, duplicate_lead_id, tenant_id, similarity_score,
          match_criteria, status, detected_at
        ) VALUES ($1, $2, $3, $4, $5, 'detected', CURRENT_TIMESTAMP)
        ON CONFLICT (primary_lead_id, duplicate_lead_id) DO UPDATE SET
          similarity_score = $4,
          match_criteria = $5,
          detected_at = CURRENT_TIMESTAMP
      `, [
        match.primaryLeadId,
        match.duplicateLeadId,
        context.tenantId,
        match.similarityScore,
        JSON.stringify(match.matchCriteria)
      ])

      flagged++
    } catch (error) {
      console.error('Failed to flag duplicate for review:', error)
    }
  }

  return { flagged, processed: flagged }
}

async function mergeDuplicateLeads(primaryId: string, duplicateId: string, context: any): Promise<void> {
  // Start transaction
  const client = await executeQuery('BEGIN', [])

  try {
    // Get both leads
    const leadsResult = await executeQuery(
      'SELECT * FROM leads WHERE id IN ($1, $2) AND tenant_id = $3',
      [primaryId, duplicateId, context.tenantId]
    )

    const leads = leadsResult.rows
    if (leads.length !== 2) {
      throw new Error('Cannot find both leads for merge')
    }

    const primary = leads.find(l => l.id === primaryId)
    const duplicate = leads.find(l => l.id === duplicateId)

    // Merge data
    const mergedData = {
      company_website: primary.company_website || duplicate.company_website,
      company_domain: primary.company_domain || duplicate.company_domain,
      contact_name: primary.contact_name || duplicate.contact_name,
      contact_email: primary.contact_email || duplicate.contact_email,
      contact_phone: primary.contact_phone || duplicate.contact_phone,
      location: primary.location || duplicate.location,
      notes: [primary.notes, duplicate.notes].filter(Boolean).join('\n\n---MERGED---\n\n')
    }

    // Update primary lead
    await executeQuery(`
      UPDATE leads SET
        company_website = COALESCE($1, company_website),
        company_domain = COALESCE($2, company_domain),
        contact_name = COALESCE($3, contact_name),
        contact_email = COALESCE($4, contact_email),
        contact_phone = COALESCE($5, contact_phone),
        location = COALESCE($6, location),
        notes = $7,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $8 AND tenant_id = $9
    `, [
      mergedData.company_website,
      mergedData.company_domain,
      mergedData.contact_name,
      mergedData.contact_email,
      mergedData.contact_phone,
      mergedData.location,
      mergedData.notes,
      primaryId,
      context.tenantId
    ])

    // Delete duplicate lead
    await executeQuery(
      'DELETE FROM leads WHERE id = $1 AND tenant_id = $2',
      [duplicateId, context.tenantId]
    )

    // Record the merge
    await executeQuery(`
      INSERT INTO lead_duplicates (
        primary_lead_id, duplicate_lead_id, tenant_id, similarity_score,
        match_criteria, status, detected_at, resolved_at, resolved_by, merge_data
      ) VALUES ($1, $2, $3, $4, $5, 'merged', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $6, $7)
      ON CONFLICT (primary_lead_id, duplicate_lead_id) DO UPDATE SET
        status = 'merged',
        resolved_at = CURRENT_TIMESTAMP,
        resolved_by = $6,
        merge_data = $7
    `, [
      primaryId,
      duplicateId,
      context.tenantId,
      1.0, // Full merge
      JSON.stringify({ auto_merge: true }),
      context.userId,
      JSON.stringify(mergedData)
    ])

    await executeQuery('COMMIT', [])

  } catch (error) {
    await executeQuery('ROLLBACK', [])
    throw error
  }
}

async function enhanceWithAIRecommendations(matches: DuplicateMatch[], context: any): Promise<void> {
  // Use AI to enhance merge recommendations for complex cases
  const coordinator = new AgentCoordinator(context.tenantId, context.userId)

  for (const match of matches.slice(0, 5)) { // Limit AI calls
    try {
      const enhancementPrompt = `
Analyze these potentially duplicate leads and provide merge recommendations:

Lead 1 ID: ${match.primaryLeadId}
Lead 2 ID: ${match.duplicateLeadId}
Similarity Score: ${Math.round(match.similarityScore * 100)}%
Match Criteria: ${JSON.stringify(match.matchCriteria)}
Conflicting Fields: ${match.conflictingFields.join(', ')}

Provide specific recommendations for handling this duplicate. Return ONLY JSON:
{
  "recommendedAction": "merge|review|ignore",
  "confidence": 0.85,
  "reasoning": "explanation of recommendation",
  "mergeStrategy": "field-by-field guidance if merge recommended"
}
`

      const response = await coordinator.processWithSpecificAgent(
        'general',
        enhancementPrompt,
        `dedup_${match.primaryLeadId}_${match.duplicateLeadId}`
      )

      if (response.success && response.output) {
        const aiRecommendation = typeof response.output === 'string'
          ? JSON.parse(response.output)
          : response.output

        // Update match with AI recommendation
        match.recommendedAction = aiRecommendation.recommendedAction as any
      }

    } catch (error) {
      console.error('AI enhancement error for duplicate match:', error)
    }
  }
}

function generateRecommendedActions(matches: DuplicateMatch[]): any[] {
  const actions = []

  const highConfidenceMatches = matches.filter(m => m.similarityScore >= 0.95)
  if (highConfidenceMatches.length > 0) {
    actions.push({
      action: 'auto_merge',
      leadIds: highConfidenceMatches.flatMap(m => [m.primaryLeadId, m.duplicateLeadId]),
      reason: 'High similarity score indicates clear duplicates'
    })
  }

  const reviewMatches = matches.filter(m => m.similarityScore >= 0.8 && m.similarityScore < 0.95)
  if (reviewMatches.length > 0) {
    actions.push({
      action: 'manual_review',
      leadIds: reviewMatches.flatMap(m => [m.primaryLeadId, m.duplicateLeadId]),
      reason: 'Medium similarity requires manual review'
    })
  }

  return actions
}

export async function GET(request: NextRequest) {
  // Get duplicate detection results
  const securityResult = await TenantSecurityMiddleware.validateTenantAccess(request)

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { context } = securityResult

  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'

    let whereClause = 'WHERE tenant_id = $1'
    let params = [context!.tenantId]

    if (status !== 'all') {
      whereClause += ' AND status = $2'
      params.push(status)
    }

    const duplicatesQuery = `
      SELECT
        ld.*,
        l1.company_name as primary_company_name,
        l2.company_name as duplicate_company_name
      FROM lead_duplicates ld
      LEFT JOIN leads l1 ON ld.primary_lead_id = l1.id
      LEFT JOIN leads l2 ON ld.duplicate_lead_id = l2.id
      ${whereClause}
      ORDER BY ld.detected_at DESC
      LIMIT 100
    `

    const result = await executeQuery(duplicatesQuery, params)

    return NextResponse.json({
      success: true,
      duplicates: result.rows
    })

  } catch (error) {
    console.error('Error fetching duplicates:', error)
    return NextResponse.json({
      error: "Failed to fetch duplicates"
    }, { status: 500 })
  }
}