#!/usr/bin/env node

// scripts/init-lead-generation-schema.ts
// Initialize Lead Generation Module Database Schema

import { executeQuery } from '../lib/db'

async function createLeadGenerationSchema() {
  console.log('🚀 Initializing Lead Generation Schema...')

  try {
    // 1. Create lead_sources table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS lead_sources (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        type VARCHAR(100) NOT NULL, -- 'linkedin', 'naukri', 'indeed', 'custom_crawler', 'manual', 'api', 'web_scraping'
        status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'inactive', 'error'
        configuration JSONB, -- Source-specific configuration
        api_credentials JSONB, -- Encrypted API credentials
        rate_limits JSONB, -- Rate limiting configuration
        last_sync_at TIMESTAMP,
        sync_status VARCHAR(50), -- 'idle', 'syncing', 'error', 'completed'
        total_leads_collected INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `)

    // 2. Create leads table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS leads (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        source_id VARCHAR(255) REFERENCES lead_sources(id),
        external_id VARCHAR(255), -- ID from external source

        -- Basic Information
        company_name VARCHAR(500) NOT NULL,
        company_website VARCHAR(500),
        company_domain VARCHAR(255),
        company_size VARCHAR(100), -- '1-10', '11-50', '51-200', '201-500', '501-1000', '1000+'
        industry VARCHAR(255),
        location VARCHAR(500),
        country VARCHAR(100),

        -- Contact Information
        contact_name VARCHAR(255),
        contact_title VARCHAR(255),
        contact_email VARCHAR(255),
        contact_phone VARCHAR(50),
        contact_linkedin VARCHAR(500),

        -- Lead Qualification
        status VARCHAR(50) NOT NULL DEFAULT 'new', -- 'new', 'qualified', 'contacted', 'interested', 'proposal_sent', 'closed_won', 'closed_lost', 'nurturing'
        quality_score INTEGER, -- 1-100 AI-generated quality score
        priority VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high', 'urgent'

        -- AI Analysis
        ai_analysis JSONB, -- AI-generated analysis of the lead
        match_score INTEGER, -- 1-100 match score for services
        hiring_likelihood DECIMAL(3,2), -- 0.00-1.00 likelihood they are hiring
        budget_estimate VARCHAR(100),
        decision_maker_confidence DECIMAL(3,2), -- 0.00-1.00 confidence contact is decision maker

        -- Engagement Tracking
        last_contacted_at TIMESTAMP,
        last_activity_at TIMESTAMP,
        contact_attempts INTEGER DEFAULT 0,
        responses_received INTEGER DEFAULT 0,
        meetings_scheduled INTEGER DEFAULT 0,

        -- Additional Data
        social_profiles JSONB, -- LinkedIn, Twitter, etc.
        company_description TEXT,
        recent_job_postings INTEGER,
        tech_stack JSONB, -- Technologies they use
        funding_info JSONB, -- Funding rounds, investors, etc.
        employee_count INTEGER,
        growth_indicators JSONB, -- Recent hiring, expansion, etc.

        -- Metadata
        tags JSONB, -- Custom tags
        notes TEXT,
        assigned_to VARCHAR(255), -- User ID
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `)

    // 3. Create lead_campaigns table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS lead_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        type VARCHAR(100) NOT NULL, -- 'email', 'linkedin', 'phone', 'multi_channel'
        status VARCHAR(50) NOT NULL DEFAULT 'draft', -- 'draft', 'active', 'paused', 'completed', 'archived'

        -- Campaign Configuration
        target_criteria JSONB, -- Criteria for lead selection
        message_templates JSONB, -- Email/message templates
        sequence_config JSONB, -- Follow-up sequence configuration
        schedule_config JSONB, -- When to send messages

        -- Tracking
        total_leads INTEGER DEFAULT 0,
        contacted_leads INTEGER DEFAULT 0,
        responses_received INTEGER DEFAULT 0,
        meetings_scheduled INTEGER DEFAULT 0,
        conversions INTEGER DEFAULT 0,

        -- Performance Metrics
        open_rate DECIMAL(5,4), -- Email open rate
        response_rate DECIMAL(5,4),
        conversion_rate DECIMAL(5,4),
        cost_per_lead DECIMAL(10,2),

        -- Schedule
        start_date DATE,
        end_date DATE,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `)

    // 4. Create lead_activities table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS lead_activities (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        lead_id VARCHAR(255) REFERENCES leads(id) ON DELETE CASCADE,
        campaign_id VARCHAR(255) REFERENCES lead_campaigns(id),

        activity_type VARCHAR(100) NOT NULL, -- 'email_sent', 'email_opened', 'email_clicked', 'linkedin_connection', 'phone_call', 'meeting', 'note', 'status_change'
        activity_data JSONB, -- Activity-specific data
        subject VARCHAR(500),
        message TEXT,

        -- Email tracking
        email_message_id VARCHAR(255),
        email_thread_id VARCHAR(255),
        opened_at TIMESTAMP,
        clicked_at TIMESTAMP,
        replied_at TIMESTAMP,

        -- Results
        outcome VARCHAR(100), -- 'sent', 'delivered', 'opened', 'clicked', 'replied', 'bounced', 'failed'
        response_sentiment VARCHAR(50), -- 'positive', 'negative', 'neutral', 'interested', 'not_interested'

        scheduled_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `)

    // 5. Create lead_automation_rules table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS lead_automation_rules (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,

        -- Rule Configuration
        trigger_conditions JSONB, -- When to trigger the rule
        actions JSONB, -- What actions to take
        filters JSONB, -- Lead filters

        status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'inactive'
        priority INTEGER DEFAULT 100, -- Execution priority

        -- Tracking
        total_executions INTEGER DEFAULT 0,
        successful_executions INTEGER DEFAULT 0,
        last_executed_at TIMESTAMP,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `)

    // 6. Create lead_enrichment_queue table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS lead_enrichment_queue (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        lead_id VARCHAR(255) REFERENCES leads(id) ON DELETE CASCADE,

        enrichment_type VARCHAR(100) NOT NULL, -- 'email_finder', 'company_details', 'contact_verification', 'social_profiles', 'ai_analysis'
        priority INTEGER DEFAULT 100,
        status VARCHAR(50) NOT NULL DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed', 'skipped'

        input_data JSONB,
        result_data JSONB,
        error_message TEXT,

        attempts INTEGER DEFAULT 0,
        max_attempts INTEGER DEFAULT 3,
        next_attempt_at TIMESTAMP,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP
      );
    `)

    // 7. Create custom_crawler_config table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS custom_crawler_config (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,

        name VARCHAR(255) NOT NULL,
        crawler_type VARCHAR(100), -- 'company_discovery', 'contact_extraction', 'technology_detection'

        -- Configuration
        configuration JSONB,
        search_parameters JSONB,
        filters JSONB,

        -- Status
        status VARCHAR(50) DEFAULT 'active', -- 'active', 'inactive', 'running', 'error'
        last_run_at TIMESTAMP,
        next_run_at TIMESTAMP,
        run_frequency VARCHAR(50), -- 'daily', 'weekly', 'monthly', 'manual'

        -- Results
        total_runs INTEGER DEFAULT 0,
        successful_runs INTEGER DEFAULT 0,
        total_leads_collected INTEGER DEFAULT 0,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `)

    // 8. Create indexes for performance
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_leads_tenant_id ON leads(tenant_id);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_leads_quality_score ON leads(quality_score);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_leads_company_domain ON leads(company_domain);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_leads_source_id ON leads(source_id);`)

    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_activities_lead_id ON lead_activities(lead_id);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_activities_type ON lead_activities(activity_type);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_activities_created_at ON lead_activities(created_at);`)

    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_campaigns_tenant_id ON lead_campaigns(tenant_id);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_campaigns_status ON lead_campaigns(status);`)

    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_sources_tenant_id ON lead_sources(tenant_id);`)
    await executeQuery(`CREATE INDEX IF NOT EXISTS idx_lead_sources_type ON lead_sources(type);`)

    console.log('✅ Lead Generation Schema initialized successfully!')

  } catch (error) {
    console.error('❌ Error initializing Lead Generation Schema:', error)
    throw error
  }
}

// Run if called directly
if (require.main === module) {
  createLeadGenerationSchema()
    .then(() => {
      console.log('✅ Schema initialization completed!')
      process.exit(0)
    })
    .catch((error) => {
      console.error('❌ Schema initialization failed:', error)
      process.exit(1)
    })
}

export default createLeadGenerationSchema