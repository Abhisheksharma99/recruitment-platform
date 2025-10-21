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
    const format = searchParams.get('format') || 'json'
    const status = searchParams.get('status')
    const priority = searchParams.get('priority')
    const minScore = searchParams.get('minScore')
    const maxScore = searchParams.get('maxScore')
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')

    let query = `
      SELECT
        l.id,
        l.company_name,
        l.company_website,
        l.company_domain,
        l.company_size,
        l.industry,
        l.location,
        l.country,
        l.contact_name,
        l.contact_title,
        l.contact_email,
        l.contact_phone,
        l.contact_linkedin,
        l.status,
        l.quality_score,
        l.priority,
        l.match_score,
        l.hiring_likelihood,
        l.budget_estimate,
        l.decision_maker_confidence,
        l.last_contacted_at,
        l.last_activity_at,
        l.contact_attempts,
        l.responses_received,
        l.meetings_scheduled,
        l.company_description,
        l.recent_job_postings,
        l.employee_count,
        l.tags,
        l.notes,
        l.assigned_to,
        l.created_at,
        l.updated_at,
        l.created_by,
        l.platform,
        l.post_count,
        l.hiring_urgency,
        l.engagement_score,
        l.enhancement_score,
        l.enhancement_confidence,
        u.name as assigned_to_name,
        ls.name as source_name
      FROM leads l
      LEFT JOIN users u ON l.assigned_to = u.id
      LEFT JOIN lead_sources ls ON l.source_id = ls.id
      WHERE l.tenant_id = $1
    `
    const queryParams: any[] = [user.tenantId]
    let paramCount = 1

    if (status) {
      query += ` AND l.status = $${++paramCount}`
      queryParams.push(status)
    }

    if (priority) {
      query += ` AND l.priority = $${++paramCount}`
      queryParams.push(priority)
    }

    if (minScore) {
      query += ` AND l.quality_score >= $${++paramCount}`
      queryParams.push(parseInt(minScore))
    }

    if (maxScore) {
      query += ` AND l.quality_score <= $${++paramCount}`
      queryParams.push(parseInt(maxScore))
    }

    if (dateFrom) {
      query += ` AND l.created_at >= $${++paramCount}`
      queryParams.push(dateFrom)
    }

    if (dateTo) {
      query += ` AND l.created_at <= $${++paramCount}`
      queryParams.push(dateTo)
    }

    query += ` ORDER BY l.created_at DESC`

    const result = await executeQuery(query, queryParams)
    const leads = result.rows

    if (format === 'csv') {
      const csvHeaders = [
        'ID', 'Company Name', 'Website', 'Domain', 'Company Size', 'Industry',
        'Location', 'Country', 'Contact Name', 'Contact Title', 'Contact Email',
        'Contact Phone', 'LinkedIn', 'Status', 'Quality Score', 'Priority',
        'Match Score', 'Hiring Likelihood', 'Budget Estimate', 'Decision Maker Confidence',
        'Last Contacted', 'Last Activity', 'Contact Attempts', 'Responses Received',
        'Meetings Scheduled', 'Recent Job Postings', 'Employee Count', 'Tags',
        'Notes', 'Assigned To', 'Source', 'Platform', 'Hiring Urgency',
        'Engagement Score', 'Created At'
      ]

      const csvRows = leads.map(lead => [
        lead.id,
        `"${(lead.company_name || '').replace(/"/g, '""')}"`,
        `"${(lead.company_website || '').replace(/"/g, '""')}"`,
        `"${(lead.company_domain || '').replace(/"/g, '""')}"`,
        `"${(lead.company_size || '').replace(/"/g, '""')}"`,
        `"${(lead.industry || '').replace(/"/g, '""')}"`,
        `"${(lead.location || '').replace(/"/g, '""')}"`,
        `"${(lead.country || '').replace(/"/g, '""')}"`,
        `"${(lead.contact_name || '').replace(/"/g, '""')}"`,
        `"${(lead.contact_title || '').replace(/"/g, '""')}"`,
        `"${(lead.contact_email || '').replace(/"/g, '""')}"`,
        `"${(lead.contact_phone || '').replace(/"/g, '""')}"`,
        `"${(lead.contact_linkedin || '').replace(/"/g, '""')}"`,
        `"${(lead.status || '').replace(/"/g, '""')}"`,
        lead.quality_score || 0,
        `"${(lead.priority || '').replace(/"/g, '""')}"`,
        lead.match_score || 0,
        lead.hiring_likelihood || 0,
        `"${(lead.budget_estimate || '').replace(/"/g, '""')}"`,
        lead.decision_maker_confidence || 0,
        lead.last_contacted_at || '',
        lead.last_activity_at || '',
        lead.contact_attempts || 0,
        lead.responses_received || 0,
        lead.meetings_scheduled || 0,
        lead.recent_job_postings || 0,
        lead.employee_count || 0,
        `"${(Array.isArray(lead.tags) ? lead.tags.join(', ') : (lead.tags || '')).replace(/"/g, '""')}"`,
        `"${(lead.notes || '').replace(/"/g, '""')}"`,
        `"${(lead.assigned_to_name || '').replace(/"/g, '""')}"`,
        `"${(lead.source_name || '').replace(/"/g, '""')}"`,
        `"${(lead.platform || '').replace(/"/g, '""')}"`,
        `"${(lead.hiring_urgency || '').replace(/"/g, '""')}"`,
        lead.engagement_score || 0,
        lead.created_at || ''
      ].join(','))

      const csv = [csvHeaders.join(','), ...csvRows].join('\n')

      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="leads_export_${new Date().toISOString().split('T')[0]}.csv"`
        }
      })
    }

    // Process leads data for JSON export
    const exportData = leads.map(lead => ({
      ...lead,
      company_description: typeof lead.company_description === 'string'
        ? lead.company_description
        : JSON.stringify(lead.company_description || {}),
      tags: Array.isArray(lead.tags) ? lead.tags : (lead.tags ? [lead.tags] : [])
    }))

    return NextResponse.json({
      success: true,
      data: exportData,
      total: exportData.length,
      exportedAt: new Date().toISOString(),
      filters: {
        status,
        priority,
        minScore,
        maxScore,
        dateFrom,
        dateTo
      }
    })

  } catch (error) {
    console.error('Export error:', error)
    return NextResponse.json(
      { error: 'Failed to export leads', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { template, includeStats } = await request.json()

    // Generate export template
    if (template) {
      const templateData = [
        {
          company_name: 'Example Corp',
          company_website: 'https://example.com',
          company_domain: 'example.com',
          company_size: '100-500',
          industry: 'Technology',
          location: 'San Francisco, CA',
          country: 'USA',
          contact_name: 'John Smith',
          contact_title: 'VP of Engineering',
          contact_email: 'john.smith@example.com',
          contact_phone: '+1-555-0123',
          contact_linkedin: 'https://linkedin.com/in/johnsmith',
          status: 'new',
          quality_score: 85,
          priority: 'high',
          match_score: 92,
          hiring_likelihood: 0.75,
          budget_estimate: '$50,000',
          decision_maker_confidence: 0.8,
          company_description: 'A leading technology company specializing in software development',
          recent_job_postings: 5,
          employee_count: 250,
          tags: 'enterprise, saas, b2b',
          notes: 'Highly qualified lead with active hiring needs',
          hiring_urgency: 'high',
          engagement_score: 78
        }
      ]

      const csvHeaders = Object.keys(templateData[0])
      const csvRows = templateData.map(lead =>
        csvHeaders.map(header => `"${lead[header]}"`).join(',')
      )
      const csv = [csvHeaders.join(','), ...csvRows].join('\n')

      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename="leads_import_template.csv"'
        }
      })
    }

    // Get export statistics if requested
    if (includeStats) {
      const statsQuery = `
        SELECT
          COUNT(*) as total_leads,
          COUNT(CASE WHEN status = 'new' THEN 1 END) as new_leads,
          COUNT(CASE WHEN status = 'qualified' THEN 1 END) as qualified_leads,
          COUNT(CASE WHEN status = 'contacted' THEN 1 END) as contacted_leads,
          COUNT(CASE WHEN status = 'interested' THEN 1 END) as interested_leads,
          COUNT(CASE WHEN status = 'proposal_sent' THEN 1 END) as proposal_sent_leads,
          COUNT(CASE WHEN status = 'closed_won' THEN 1 END) as won_leads,
          COUNT(CASE WHEN status = 'closed_lost' THEN 1 END) as lost_leads,
          COUNT(CASE WHEN priority = 'high' THEN 1 END) as high_priority_leads,
          COUNT(CASE WHEN priority = 'urgent' THEN 1 END) as urgent_leads,
          AVG(quality_score) as avg_quality_score,
          AVG(match_score) as avg_match_score,
          COUNT(CASE WHEN created_at >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) as leads_last_30_days,
          COUNT(CASE WHEN last_contacted_at IS NOT NULL THEN 1 END) as contacted_leads_total,
          COUNT(DISTINCT assigned_to) as users_with_assignments
        FROM leads
        WHERE tenant_id = $1
      `

      const statsResult = await executeQuery(statsQuery, [user.tenantId])
      const stats = statsResult.rows[0]

      // Convert numeric strings to numbers
      Object.keys(stats).forEach(key => {
        if (stats[key] !== null && !isNaN(stats[key])) {
          stats[key] = parseFloat(stats[key])
        }
      })

      return NextResponse.json({
        success: true,
        stats,
        exportFormats: ['csv', 'json'],
        availableFilters: [
          'status',
          'priority',
          'minScore',
          'maxScore',
          'dateFrom',
          'dateTo'
        ]
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Export API ready',
      supportedFormats: ['csv', 'json'],
      supportedOperations: ['export', 'template', 'stats']
    })

  } catch (error) {
    console.error('Export POST error:', error)
    return NextResponse.json(
      { error: 'Export operation failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}