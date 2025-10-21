import { Pool } from 'pg'

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
})

async function setupLeadSourcesTable() {
  try {
    console.log('🗄️ Setting up lead_sources table...')

    // Create lead_sources table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lead_sources (
        id VARCHAR PRIMARY KEY,
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id),
        name VARCHAR NOT NULL,
        type VARCHAR NOT NULL,
        status VARCHAR DEFAULT 'active',
        configuration JSONB DEFAULT '{}',
        api_credentials JSONB DEFAULT '{}',
        rate_limits JSONB DEFAULT '{}',
        last_sync_at TIMESTAMP,
        sync_status VARCHAR,
        total_leads_collected INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR NOT NULL
      )
    `)

    // Create index for better performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_lead_sources_tenant_id ON lead_sources(tenant_id);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_lead_sources_type ON lead_sources(type);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_lead_sources_status ON lead_sources(status);
    `)

    // Create automation_rules table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS automation_rules (
        id VARCHAR PRIMARY KEY,
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id),
        name VARCHAR NOT NULL,
        description TEXT,
        trigger_conditions JSONB NOT NULL,
        actions JSONB DEFAULT '[]',
        filters JSONB DEFAULT '{}',
        status VARCHAR DEFAULT 'draft',
        priority INTEGER DEFAULT 100,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR NOT NULL
      )
    `)

    // Create automation_executions table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS automation_executions (
        id VARCHAR PRIMARY KEY,
        rule_id VARCHAR NOT NULL REFERENCES automation_rules(id),
        lead_id VARCHAR,
        trigger_type VARCHAR NOT NULL,
        actions_taken JSONB DEFAULT '[]',
        status VARCHAR NOT NULL,
        error_message TEXT,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        processing_time_ms INTEGER
      )
    `)

    // Create lead_campaigns table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lead_campaigns (
        id VARCHAR PRIMARY KEY,
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id),
        name VARCHAR NOT NULL,
        description TEXT,
        type VARCHAR NOT NULL,
        status VARCHAR DEFAULT 'draft',
        target_criteria JSONB DEFAULT '{}',
        message_templates JSONB DEFAULT '{}',
        sequence_config JSONB DEFAULT '{}',
        schedule_config JSONB DEFAULT '{}',
        start_date TIMESTAMP,
        end_date TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR NOT NULL
      )
    `)

    console.log('✅ Lead sources and automation tables created successfully!')

    // Insert some sample data if tables are empty
    const sourceCount = await pool.query('SELECT COUNT(*) FROM lead_sources WHERE tenant_id = $1', ['tenant_1755800890439_nv43i9'])

    if (parseInt(sourceCount.rows[0].count) === 0) {
      console.log('📝 Adding sample lead sources...')

      const sampleSources = [
        {
          id: 'source_linkedin_auto',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'LinkedIn Auto-Discovery',
          type: 'linkedin',
          status: 'active',
          configuration: JSON.stringify({
            searchKeywords: ['hiring', 'recruiting', 'job opening'],
            locations: ['India', 'USA', 'Remote'],
            industries: ['Technology', 'Software Development']
          }),
          api_credentials: JSON.stringify({
            apiKey: 'your_linkedin_api_key_here'
          }),
          rate_limits: JSON.stringify({
            requestsPerMinute: 20,
            requestsPerDay: 2000,
            maxConcurrent: 5
          }),
          total_leads_collected: 150,
          created_by: 'system'
        },
        {
          id: 'source_naukri_crawler',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Naukri Job Crawler',
          type: 'naukri',
          status: 'active',
          configuration: JSON.stringify({
            searchKeywords: ['software developer', 'full stack', 'react'],
            locations: ['Bangalore', 'Mumbai', 'Delhi'],
            filters: {
              experience: '2-5 years',
              salary: '5-15 LPA'
            }
          }),
          rate_limits: JSON.stringify({
            requestsPerMinute: 10,
            requestsPerDay: 1000,
            maxConcurrent: 3
          }),
          total_leads_collected: 89,
          created_by: 'system'
        },
        {
          id: 'source_phantombuster',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'PhantomBuster Integration',
          type: 'phantombuster',
          status: 'active',
          configuration: JSON.stringify({
            phantoms: ['LinkedIn Company Employees', 'LinkedIn Search Export'],
            targetCompanies: ['TechCorp', 'InnovateInc', 'DataDriven'],
            extractFields: ['name', 'title', 'company', 'email', 'linkedin']
          }),
          api_credentials: JSON.stringify({
            apiKey: 'your_phantombuster_api_key'
          }),
          rate_limits: JSON.stringify({
            requestsPerMinute: 5,
            requestsPerDay: 500,
            maxConcurrent: 2
          }),
          total_leads_collected: 245,
          created_by: 'system'
        },
        {
          id: 'source_reddit_crawler',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Reddit Hiring Subreddits',
          type: 'reddit',
          status: 'active',
          configuration: JSON.stringify({
            subreddits: ['forhire', 'remotejobs', 'programming', 'startups'],
            keywords: ['hiring', 'remote job', 'developer wanted'],
            filterFlairs: ['Hiring', 'For Hire', 'Job Posting']
          }),
          rate_limits: JSON.stringify({
            requestsPerMinute: 30,
            requestsPerDay: 3000,
            maxConcurrent: 4
          }),
          total_leads_collected: 67,
          created_by: 'system'
        },
        {
          id: 'source_manual_entry',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Manual Lead Entry',
          type: 'manual',
          status: 'active',
          configuration: JSON.stringify({
            allowBulkImport: true,
            requiredFields: ['company_name', 'contact_email'],
            validationRules: {
              emailFormat: true,
              duplicateCheck: true
            }
          }),
          total_leads_collected: 34,
          created_by: 'system'
        }
      ]

      for (const source of sampleSources) {
        await pool.query(`
          INSERT INTO lead_sources (
            id, tenant_id, name, type, status, configuration,
            api_credentials, rate_limits, total_leads_collected, created_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [
          source.id, source.tenant_id, source.name, source.type, source.status,
          source.configuration, source.api_credentials, source.rate_limits,
          source.total_leads_collected, source.created_by
        ])
      }

      console.log('✅ Sample lead sources added successfully!')
    }

    console.log('🎉 Lead sources setup completed!')

  } catch (error) {
    console.error('❌ Error setting up lead sources:', error)
  } finally {
    await pool.end()
  }
}

setupLeadSourcesTable()