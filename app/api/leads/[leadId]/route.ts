import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

// DELETE - Delete a specific lead
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Delete Lead API Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { leadId } = await params
    if (!leadId) {
      return NextResponse.json({ error: "Lead ID is required" }, { status: 400 })
    }

    console.log(`Deleting lead: ${leadId} for user: ${user.email}`)

    // First, verify the lead exists and belongs to the user's tenant
    const leadQuery = `
      SELECT id, company_name, assigned_to, tenant_id
      FROM leads
      WHERE id = $1 AND tenant_id = $2
    `

    const leadResult = await executeQuery(leadQuery, [leadId, user.tenantId])

    if (leadResult.rows.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    const lead = leadResult.rows[0]

    // Check if user has permission to delete this lead
    if (user.role === "recruiter" && lead.assigned_to !== user.id) {
      return NextResponse.json({
        error: "You can only delete leads assigned to you"
      }, { status: 403 })
    }

    // Start a transaction to delete the lead and all related data
    await executeQuery('BEGIN')

    try {
      // Delete lead activities
      await executeQuery(
        'DELETE FROM lead_activities WHERE lead_id = $1',
        [leadId]
      )

      // Delete lead-hiring post associations
      await executeQuery(
        'DELETE FROM lead_hiring_posts WHERE lead_id = $1',
        [leadId]
      )

      // Delete any lead notes or custom fields if they exist
      await executeQuery(
        'DELETE FROM lead_notes WHERE lead_id = $1',
        [leadId]
      ).catch(() => {
        // Table might not exist, ignore error
      })

      // Finally, delete the lead itself
      const deleteResult = await executeQuery(
        'DELETE FROM leads WHERE id = $1 AND tenant_id = $2 RETURNING *',
        [leadId, user.tenantId]
      )

      if (deleteResult.rows.length === 0) {
        throw new Error('Failed to delete lead')
      }

      // Commit the transaction
      await executeQuery('COMMIT')

      console.log(`Successfully deleted lead: ${leadId} (${lead.company_name})`)

      return NextResponse.json({
        success: true,
        message: `Lead "${lead.company_name}" deleted successfully`,
        deletedLead: {
          id: leadId,
          companyName: lead.company_name
        }
      })

    } catch (transactionError) {
      // Rollback the transaction
      await executeQuery('ROLLBACK')
      throw transactionError
    }

  } catch (error) {
    console.error('Error deleting lead:', error)
    return NextResponse.json({
      error: "Failed to delete lead"
    }, { status: 500 })
  }
}

// GET - Get a specific lead with full details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Get Lead Details API Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { leadId } = await params
    if (!leadId) {
      return NextResponse.json({ error: "Lead ID is required" }, { status: 400 })
    }

    console.log(`Fetching lead details: ${leadId}`)

    // Build the query with all enhanced fields
    let leadQuery = `
      SELECT
        l.*,
        ls.name as source_name,
        ls.type as source_type,
        u.name as assigned_user_name,
        (
          SELECT COUNT(*)
          FROM lead_activities la
          WHERE la.lead_id = l.id
        ) as total_activities,
        (
          SELECT MAX(la.created_at)
          FROM lead_activities la
          WHERE la.lead_id = l.id
        ) as last_activity_date,
        (
          SELECT COUNT(*)
          FROM lead_hiring_posts lhp
          WHERE lhp.lead_id = l.id
        ) as hiring_posts_count
      FROM leads l
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      LEFT JOIN users u ON l.assigned_to = u.id
      WHERE l.id = $1 AND l.tenant_id = $2
    `

    const queryParams: any[] = [leadId, user.tenantId]

    // Add role-based filtering for recruiters
    if (user.role === "recruiter") {
      leadQuery += ` AND (l.assigned_to = $3 OR l.assigned_to IS NULL)`
      queryParams.push(user.id)
    }

    const result = await executeQuery(leadQuery, queryParams)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    const rawLead = result.rows[0]

    // Transform database fields to match frontend expectations
    const lead = {
      id: rawLead.id,
      companyName: rawLead.company_name,
      website: rawLead.website,
      companyWebsite: rawLead.company_website,
      companyDomain: rawLead.company_domain,
      companySize: rawLead.company_size,
      industry: rawLead.industry,
      location: rawLead.location,
      description: rawLead.description,
      country: rawLead.country,
      contactName: rawLead.contact_name,
      contactTitle: rawLead.contact_title,
      contactEmail: rawLead.contact_email,
      contactPhone: rawLead.contact_phone,
      contactLinkedin: rawLead.contact_linkedin,
      status: rawLead.status,
      qualityScore: rawLead.quality_score,
      priority: rawLead.priority,
      matchScore: rawLead.match_score,
      hiringLikelihood: rawLead.hiring_likelihood,
      budgetEstimate: rawLead.budget_estimate,
      decisionMakerConfidence: rawLead.decision_maker_confidence,
      lastContactedAt: rawLead.last_contacted_at,
      lastActivityAt: rawLead.last_activity_at,
      contactAttempts: rawLead.contact_attempts || 0,
      responsesReceived: rawLead.responses_received || 0,
      meetingsScheduled: rawLead.meetings_scheduled || 0,
      socialProfiles: rawLead.social_profiles,
      companyDescription: rawLead.company_description,
      recentJobPostings: rawLead.recent_job_postings,
      techStack: rawLead.tech_stack,
      fundingInfo: rawLead.funding_info,
      employeeCount: rawLead.employee_count,
      growthIndicators: rawLead.growth_indicators,
      tags: rawLead.tags,
      notes: rawLead.notes,
      assignedTo: rawLead.assigned_to,
      assignedUserName: rawLead.assigned_user_name,
      sourceName: rawLead.source_name,
      sourceType: rawLead.source_type,
      totalActivities: rawLead.total_activities || 0,
      lastActivityDate: rawLead.last_activity_date,
      hiringPostsCount: rawLead.hiring_posts_count || 0,
      createdAt: rawLead.created_at,
      updatedAt: rawLead.updated_at,
      createdBy: rawLead.created_by,
      // Enhanced fields
      platform: rawLead.platform,
      postCount: rawLead.post_count || 0,
      hiringUrgency: rawLead.hiring_urgency,
      sourcePlatforms: rawLead.source_platforms,
      hiringKeywords: rawLead.hiring_keywords,
      engagementScore: rawLead.engagement_score || 0,
      leadScore: rawLead.lead_score || 0,
      confidence: rawLead.confidence || 0
    }

    console.log(`Successfully fetched lead details: ${leadId}`)

    return NextResponse.json({
      success: true,
      lead
    })

  } catch (error) {
    console.error('Error fetching lead details:', error)
    return NextResponse.json({
      error: "Failed to fetch lead details"
    }, { status: 500 })
  }
}

// PUT - Update a specific lead
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ leadId: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Update Lead API Started ===')

    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { leadId } = await params
    if (!leadId) {
      return NextResponse.json({ error: "Lead ID is required" }, { status: 400 })
    }

    const updateData = await request.json()
    console.log(`Updating lead: ${leadId}`)

    // First, verify the lead exists and user has permission
    const leadCheck = await executeQuery(
      'SELECT id, assigned_to FROM leads WHERE id = $1 AND tenant_id = $2',
      [leadId, user.tenantId]
    )

    if (leadCheck.rows.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    const existingLead = leadCheck.rows[0]

    // Check permissions for recruiters
    if (user.role === "recruiter" && existingLead.assigned_to !== user.id) {
      return NextResponse.json({
        error: "You can only update leads assigned to you"
      }, { status: 403 })
    }

    // Build update query dynamically based on provided fields
    const allowedFields = [
      'company_name', 'company_website', 'company_domain', 'company_size',
      'industry', 'location', 'country', 'contact_name', 'contact_title',
      'contact_email', 'contact_phone', 'contact_linkedin', 'status',
      'priority', 'notes', 'tags', 'assigned_to', 'platform',
      'hiring_urgency', 'source_platforms', 'hiring_keywords'
    ]

    const updateFields = []
    const updateValues = []
    let paramIndex = 1

    Object.keys(updateData).forEach(key => {
      const dbField = key.replace(/([A-Z])/g, '_$1').toLowerCase()

      if (allowedFields.includes(dbField)) {
        updateFields.push(`${dbField} = $${paramIndex}`)
        updateValues.push(updateData[key])
        paramIndex++
      }
    })

    if (updateFields.length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 })
    }

    // Add updated_at timestamp
    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    paramIndex++

    // Add WHERE conditions
    updateValues.push(leadId, user.tenantId)

    const updateQuery = `
      UPDATE leads
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Failed to update lead" }, { status: 500 })
    }

    console.log(`Successfully updated lead: ${leadId}`)

    return NextResponse.json({
      success: true,
      lead: result.rows[0],
      message: "Lead updated successfully"
    })

  } catch (error) {
    console.error('Error updating lead:', error)
    return NextResponse.json({
      error: "Failed to update lead"
    }, { status: 500 })
  }
}