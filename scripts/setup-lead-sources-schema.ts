#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function setupLeadSourcesSchema() {
  const client = await pool.connect();

  try {
    console.log('🔧 Setting up lead sources schema...');

    // Create lead_sources table
    const leadSourcesExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'lead_sources'
      );
    `);

    if (!leadSourcesExists.rows[0].exists) {
      console.log('📋 Creating lead_sources table...');

      await client.query(`
        CREATE TABLE lead_sources (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'source_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          tenant_id VARCHAR(255) NOT NULL,
          name VARCHAR(255) NOT NULL,
          type VARCHAR(50) NOT NULL CHECK (type IN ('manual', 'api', 'csv_import', 'web_scraping', 'linkedin', 'jobspy', 'phantombuster', 'webhook')),
          description TEXT,
          configuration JSONB DEFAULT '{}',
          is_active BOOLEAN DEFAULT true,
          last_sync_at TIMESTAMP,
          total_leads_imported INTEGER DEFAULT 0,
          success_rate DECIMAL(3,2) DEFAULT 0.00,
          avg_quality_score DECIMAL(3,2) DEFAULT 0.00,
          created_by VARCHAR(255) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Add indexes
      await client.query(`
        CREATE INDEX idx_lead_sources_tenant_id ON lead_sources(tenant_id);
        CREATE INDEX idx_lead_sources_type ON lead_sources(type);
        CREATE INDEX idx_lead_sources_active ON lead_sources(is_active);
        CREATE INDEX idx_lead_sources_tenant_active ON lead_sources(tenant_id, is_active);
      `);

      console.log('✅ Created lead_sources table');
    } else {
      console.log('✅ lead_sources table already exists');
    }

    // Create source_sync_logs table for tracking sync operations
    const syncLogsExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'source_sync_logs'
      );
    `);

    if (!syncLogsExists.rows[0].exists) {
      console.log('📋 Creating source_sync_logs table...');

      await client.query(`
        CREATE TABLE source_sync_logs (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'sync_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          source_id VARCHAR(255) NOT NULL,
          tenant_id VARCHAR(255) NOT NULL,
          sync_type VARCHAR(50) NOT NULL CHECK (sync_type IN ('manual', 'scheduled', 'webhook', 'api')),
          status VARCHAR(20) NOT NULL CHECK (status IN ('started', 'running', 'completed', 'failed', 'cancelled')),
          leads_processed INTEGER DEFAULT 0,
          leads_imported INTEGER DEFAULT 0,
          leads_skipped INTEGER DEFAULT 0,
          leads_failed INTEGER DEFAULT 0,
          errors JSONB DEFAULT '[]',
          duration_ms INTEGER,
          started_by VARCHAR(255),
          started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          completed_at TIMESTAMP,
          error_message TEXT
        );
      `);

      // Add indexes
      await client.query(`
        CREATE INDEX idx_source_sync_logs_source_id ON source_sync_logs(source_id);
        CREATE INDEX idx_source_sync_logs_tenant_id ON source_sync_logs(tenant_id);
        CREATE INDEX idx_source_sync_logs_status ON source_sync_logs(status);
        CREATE INDEX idx_source_sync_logs_started_at ON source_sync_logs(started_at);
      `);

      console.log('✅ Created source_sync_logs table');
    } else {
      console.log('✅ source_sync_logs table already exists');
    }

    // Check if leads table has source_id column
    const leadsColumnsResult = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'leads'
      AND column_name = 'source_id'
    `);

    if (leadsColumnsResult.rows.length === 0) {
      console.log('➕ Adding source_id column to leads table...');
      await client.query(`
        ALTER TABLE leads
        ADD COLUMN source_id VARCHAR(255),
        ADD COLUMN source_metadata JSONB DEFAULT '{}'
      `);

      await client.query(`
        CREATE INDEX idx_leads_source_id ON leads(source_id);
      `);

      console.log('✅ Added source_id column to leads table');
    } else {
      console.log('✅ source_id column already exists in leads table');
    }

    // Insert default lead sources for existing tenants
    const tenantsResult = await client.query(`
      SELECT DISTINCT id FROM tenants
    `);

    for (const tenant of tenantsResult.rows) {
      const tenantId = tenant.id;

      // Check if default sources exist
      const existingSourcesResult = await client.query(`
        SELECT COUNT(*) as count FROM lead_sources WHERE tenant_id = $1
      `, [tenantId]);

      const existingCount = parseInt(existingSourcesResult.rows[0].count);

      if (existingCount === 0) {
        console.log(`📝 Adding default lead sources for tenant: ${tenantId}`);

        const defaultSources = [
          {
            name: 'Manual Entry',
            type: 'manual',
            description: 'Leads entered manually by users',
            configuration: { allow_duplicates: false, auto_assign: false }
          },
          {
            name: 'CSV Import',
            type: 'csv_import',
            description: 'Leads imported from CSV files',
            configuration: { max_file_size: 10, required_fields: ['company_name', 'contact_email'] }
          },
          {
            name: 'API Integration',
            type: 'api',
            description: 'Leads from external API integrations',
            configuration: { rate_limit: 100, webhook_url: null }
          },
          {
            name: 'LinkedIn Scraping',
            type: 'linkedin',
            description: 'Leads scraped from LinkedIn',
            configuration: { daily_limit: 50, target_positions: [] }
          },
          {
            name: 'JobSpy Integration',
            type: 'jobspy',
            description: 'Job postings from JobSpy service',
            configuration: { sites: ['linkedin', 'indeed'], max_age: 7 }
          }
        ];

        for (const source of defaultSources) {
          await client.query(`
            INSERT INTO lead_sources (
              tenant_id, name, type, description, configuration, created_by
            ) VALUES ($1, $2, $3, $4, $5, 'system')
          `, [
            tenantId,
            source.name,
            source.type,
            source.description,
            JSON.stringify(source.configuration)
          ]);
        }

        console.log(`✅ Added ${defaultSources.length} default sources for tenant: ${tenantId}`);
      }
    }

    console.log('\n🎉 Lead sources schema setup completed successfully!');

  } catch (error) {
    console.error('❌ Error setting up lead sources schema:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

setupLeadSourcesSchema();