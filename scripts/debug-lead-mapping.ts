#!/usr/bin/env npx tsx

import { executeQuery } from '../lib/db'

async function debugLeadMapping() {
  console.log('🐛 Debugging lead mapping...')

  try {
    // Get the test lead we just inserted
    const leadsResult = await executeQuery(`
      SELECT
        id, source_id, company_name, company_website, company_domain,
        company_size, industry, location, contact_name, contact_title,
        contact_email, contact_phone, status, quality_score, priority,
        company_description, recent_job_postings, employee_count,
        created_at, updated_at, notes
      FROM leads
      WHERE company_name = 'Test Company ABC'
      LIMIT 1
    `, [])

    if (leadsResult.rows.length === 0) {
      console.log('❌ No test lead found')
      return
    }

    const lead = leadsResult.rows[0]
    console.log('📊 Raw database data:')
    console.log('  company_name:', lead.company_name)
    console.log('  company_size:', lead.company_size)
    console.log('  industry:', lead.industry)
    console.log('  contact_name:', lead.contact_name)
    console.log('  contact_email:', lead.contact_email)

    // Parse company_description JSON for enhanced data
    let parsedDescription = {}
    try {
      parsedDescription = typeof lead.company_description === 'string'
        ? JSON.parse(lead.company_description)
        : lead.company_description || {}
    } catch (e) {
      console.error('Error parsing company description:', e)
      parsedDescription = {}
    }

    console.log('📋 Parsed description keys:', Object.keys(parsedDescription))

    // Extract job postings from hiring signals or parsed description
    const hiringSignals = parsedDescription.hiringSignals || {}
    const jobPostings = parsedDescription.jobPostings || hiringSignals.jobPostings || []

    console.log('🔧 Enhanced lead mapping:')
    const enhancedLead = {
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

    console.log('✅ Final enhanced lead:')
    console.log('  companyName:', enhancedLead.companyName)
    console.log('  companySize:', enhancedLead.companySize)
    console.log('  industry:', enhancedLead.industry)
    console.log('  jobPostings count:', enhancedLead.jobPostings.length)
    console.log('  hiring signals totalJobPostings:', enhancedLead.hiringSignals.totalJobPostings)
    console.log('  contacts count:', enhancedLead.contacts.length)

  } catch (error) {
    console.error('❌ Error debugging lead mapping:', error)
  }
}

debugLeadMapping()