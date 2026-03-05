import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const source = searchParams.get('source')
    const status = searchParams.get('status')
    const search = searchParams.get('search')

    const offset = (page - 1) * limit

    // Build dynamic query
    let whereClause = 'WHERE tenant_id = $1'
    const params = [user.tenantId]
    let paramIndex = 2

    if (source) {
      whereClause += ` AND source_id = $${paramIndex}`
      params.push(source)
      paramIndex++
    }

    if (status) {
      whereClause += ` AND status = $${paramIndex}`
      params.push(status)
      paramIndex++
    }

    if (search) {
      whereClause += ` AND (company_name ILIKE $${paramIndex} OR contact_name ILIKE $${paramIndex} OR contact_email ILIKE $${paramIndex})`
      params.push(`%${search}%`)
      paramIndex++
    }

    // Get total count
    const countResult = await executeQuery(`
      SELECT COUNT(*) as total
      FROM leads
      ${whereClause}
    `, params)

    const totalLeads = parseInt(countResult.rows[0]?.total || '0')

    // Get leads with pagination
    const leadsResult = await executeQuery(`
      SELECT
        id, source_id, company_name, company_website, company_domain,
        company_size, industry, location, contact_name, contact_title,
        contact_email, contact_phone, status, quality_score, priority,
        company_description, recent_job_postings, employee_count,
        created_at, updated_at, notes
      FROM leads
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `, [...params, limit, offset])

    // Parse company_description JSON for enhanced data
    const enhancedLeads = leadsResult.rows.map(lead => {
      let parsedDescription: any = {}
      try {
        parsedDescription = typeof lead.company_description === 'string'
          ? JSON.parse(lead.company_description)
          : lead.company_description || {}
      } catch (e) {
        console.error('Error parsing company description:', e)
        parsedDescription = {}
      }

      // Extract job postings from hiring signals or parsed description
      const hiringSignals = parsedDescription.hiringSignals || {}
      const jobPostings = parsedDescription.jobPostings || hiringSignals.jobPostings || []

      return {
        id: lead.id,
        companyName: lead.company_name || 'Unknown Company',
        companyWebsite: lead.company_website,
        companyDomain: lead.company_domain,
        companySize: lead.company_size,
        industry: lead.industry,
        location: lead.location,
        employeeCount: lead.employee_count,
        contacts: [{
          name: lead.contact_name || 'HR Manager',
          title: lead.contact_title || 'Human Resources',
          email: lead.contact_email,
          phone: lead.contact_phone,
          linkedin: ''
        }].filter(c => c.name || c.email),
        status: lead.status,
        priority: lead.priority,
        quality: {
          score: lead.quality_score || 70,
          confidence: lead.quality_score ? lead.quality_score / 100 : 0.7
        },
        hiringSignals: {
          totalJobPostings: hiringSignals.totalJobPostings || hiringSignals.total_job_postings || lead.recent_job_postings || 0,
          recentJobPostings: hiringSignals.recentJobPostings || hiringSignals.recent_job_postings || lead.recent_job_postings || 0,
          urgentPositions: hiringSignals.urgentPositions || hiringSignals.urgent_positions || [],
          technicalRoles: hiringSignals.technicalRoles || hiringSignals.technical_roles || [],
          growthIndicators: hiringSignals.growthIndicators || hiringSignals.growth_indicators || ['Active hiring']
        },
        intelligence: parsedDescription.intelligence || {
          technologies: parsedDescription.technologies || [],
          competitors: [],
          recentNews: [],
          socialPresence: {}
        },
        jobPostings: Array.isArray(jobPostings) ? jobPostings : [],
        sources: {
          primary: lead.source_id,
          lastUpdated: { [lead.source_id]: lead.updated_at }
        },
        metadata: {
          createdAt: lead.created_at,
          updatedAt: lead.updated_at,
          notes: lead.notes
        }
      }
    })

    return NextResponse.json({
      success: true,
      leads: enhancedLeads,
      pagination: {
        page,
        limit,
        total: totalLeads,
        totalPages: Math.ceil(totalLeads / limit),
        hasNext: page < Math.ceil(totalLeads / limit),
        hasPrev: page > 1
      },
      summary: {
        totalLeads,
        bySource: await getLeadsBySource(user.tenantId!),
        byStatus: await getLeadsByStatus(user.tenantId!)
      }
    })

  } catch (error) {
    console.error('Error fetching saved leads:', error)
    return NextResponse.json({
      error: 'Failed to fetch saved leads'
    }, { status: 500 })
  }
}

async function getLeadsBySource(tenantId: string) {
  const result = await executeQuery(`
    SELECT source_id, COUNT(*) as count
    FROM leads
    WHERE tenant_id = $1
    GROUP BY source_id
    ORDER BY count DESC
  `, [tenantId])

  return result.rows.reduce((acc, row) => {
    acc[row.source_id] = parseInt(row.count)
    return acc
  }, {} as Record<string, number>)
}

async function getLeadsByStatus(tenantId: string) {
  const result = await executeQuery(`
    SELECT status, COUNT(*) as count
    FROM leads
    WHERE tenant_id = $1
    GROUP BY status
    ORDER BY count DESC
  `, [tenantId])

  return result.rows.reduce((acc, row) => {
    acc[row.status] = parseInt(row.count)
    return acc
  }, {} as Record<string, number>)
}