#!/usr/bin/env npx tsx

import { executeQuery } from '../lib/db'

async function testLeadPersistence() {
  console.log('🧪 Testing lead persistence...')

  try {
    // Insert a test lead with all proper fields
    const testLead = {
      id: `test_lead_${Date.now()}`,
      tenant_id: 'tenant_1755800890439_nv43i9', // Default tenant ID
      source_id: 'custom_crawler',
      company_name: 'Test Company ABC',
      company_website: 'https://testcompany.com',
      company_domain: 'testcompany.com',
      company_size: '51-200',
      industry: 'Technology',
      location: 'Mumbai, India',
      contact_name: 'John Doe',
      contact_title: 'HR Manager',
      contact_email: 'hr@testcompany.com',
      company_description: JSON.stringify({
        hiringSignals: {
          totalJobPostings: 5,
          recentJobPostings: 3,
          urgentPositions: ['Software Engineer', 'Data Scientist'],
          technicalRoles: ['Software Engineer'],
          growthIndicators: ['Active hiring', 'Recent funding']
        },
        intelligence: {
          technologies: ['React', 'Node.js', 'Python'],
          competitors: [],
          recentNews: [],
          socialPresence: {}
        },
        sources: {
          primary: 'custom_crawler',
          lastUpdated: { custom_crawler: new Date().toISOString() }
        },
        quality: {
          score: 85,
          confidence: 0.9
        },
        jobPostings: [{
          title: 'Software Engineer',
          url: 'https://testcompany.com/jobs/123',
          source: 'custom_crawler',
          description: 'Great software engineering role'
        }]
      }),
      status: 'new',
      priority: 'high',
      quality_score: 85,
      notes: 'Test lead for debugging data mapping',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      created_by: 'custom_crawler'
    }

    // Insert the test lead
    await executeQuery(`
      INSERT INTO leads (
        id, tenant_id, source_id, company_name, company_website, company_domain,
        company_size, industry, location, contact_name, contact_title, contact_email,
        company_description, status, priority, quality_score, notes,
        created_at, updated_at, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
    `, [
      testLead.id, testLead.tenant_id, testLead.source_id, testLead.company_name,
      testLead.company_website, testLead.company_domain, testLead.company_size,
      testLead.industry, testLead.location, testLead.contact_name, testLead.contact_title,
      testLead.contact_email, testLead.company_description, testLead.status,
      testLead.priority, testLead.quality_score, testLead.notes,
      testLead.created_at, testLead.updated_at, testLead.created_by
    ])

    console.log('✅ Test lead inserted successfully')

    // Now query it back to see how it looks
    const result = await executeQuery(`
      SELECT company_name, company_size, industry, company_description
      FROM leads
      WHERE id = $1
    `, [testLead.id])

    if (result.rows.length > 0) {
      const lead = result.rows[0]
      console.log('📊 Retrieved lead data:')
      console.log('  Company Name:', lead.company_name)
      console.log('  Company Size:', lead.company_size)
      console.log('  Industry:', lead.industry)
      console.log('  Description type:', typeof lead.company_description)

      try {
        const parsed = JSON.parse(lead.company_description)
        console.log('  Job Postings:', parsed.jobPostings?.length || 0)
        console.log('  Hiring Signals:', Object.keys(parsed.hiringSignals || {}))
      } catch (e) {
        console.log('  Failed to parse description:', e)
      }
    }

  } catch (error) {
    console.error('❌ Error testing lead persistence:', error)
  }
}

testLeadPersistence()