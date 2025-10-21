#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function setupTenantSecurityTables() {
  const client = await pool.connect();

  try {
    console.log('🔐 Setting up tenant security tables...');

    // Create tenant_activity_logs table for audit trail
    const activityLogsExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'tenant_activity_logs'
      );
    `);

    if (!activityLogsExists.rows[0].exists) {
      console.log('📋 Creating tenant_activity_logs table...');

      await client.query(`
        CREATE TABLE tenant_activity_logs (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'log_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          tenant_id VARCHAR(255) NOT NULL,
          user_id VARCHAR(255) NOT NULL,
          action VARCHAR(100) NOT NULL,
          resource_type VARCHAR(50) NOT NULL,
          resource_id VARCHAR(255),
          details JSONB DEFAULT '{}',
          ip_address INET,
          user_agent TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      console.log('✅ Created tenant_activity_logs table');
    } else {
      console.log('✅ tenant_activity_logs table already exists');
    }

    // Enhance tenants table with security and quota fields
    console.log('🔧 Enhancing tenants table...');

    const tenantColumns = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'tenants'
      AND column_name IN ('settings', 'usage', 'security_config', 'plan', 'status')
    `);

    const existingColumns = tenantColumns.rows.map(row => row.column_name);

    const columnsToAdd = [
      { name: 'settings', type: 'JSONB DEFAULT \'{}\'', description: 'Tenant configuration settings' },
      { name: 'usage', type: 'JSONB DEFAULT \'{}\'', description: 'Current usage metrics' },
      { name: 'security_config', type: 'JSONB DEFAULT \'{}\'', description: 'Security configuration' },
      { name: 'plan', type: 'VARCHAR(50) DEFAULT \'free\'', description: 'Subscription plan' },
      { name: 'status', type: 'VARCHAR(20) DEFAULT \'active\'', description: 'Tenant status' }
    ];

    for (const column of columnsToAdd) {
      if (!existingColumns.includes(column.name)) {
        console.log(`➕ Adding ${column.name} column to tenants table`);
        await client.query(`
          ALTER TABLE tenants
          ADD COLUMN ${column.name} ${column.type}
        `);
        console.log(`   ${column.description}`);
      } else {
        console.log(`✅ Column ${column.name} already exists`);
      }
    }

    // Create tenant_users table for better user-tenant relationships
    const tenantUsersExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'tenant_users'
      );
    `);

    if (!tenantUsersExists.rows[0].exists) {
      console.log('📋 Creating tenant_users table...');

      await client.query(`
        CREATE TABLE tenant_users (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'tenant_user_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          tenant_id VARCHAR(255) NOT NULL,
          user_id VARCHAR(255) NOT NULL,
          role VARCHAR(50) NOT NULL DEFAULT 'recruiter',
          permissions JSONB DEFAULT '[]',
          status VARCHAR(20) DEFAULT 'active',
          invited_by VARCHAR(255),
          invited_at TIMESTAMP,
          joined_at TIMESTAMP,
          last_active_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(tenant_id, user_id)
        );
      `);

      console.log('✅ Created tenant_users table');
    } else {
      console.log('✅ tenant_users table already exists');
    }

    // Create lead_sharing table for sharing leads between users
    const leadSharingExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'lead_sharing'
      );
    `);

    if (!leadSharingExists.rows[0].exists) {
      console.log('📋 Creating lead_sharing table...');

      await client.query(`
        CREATE TABLE lead_sharing (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'share_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          lead_id VARCHAR(255) NOT NULL,
          tenant_id VARCHAR(255) NOT NULL,
          shared_by VARCHAR(255) NOT NULL,
          shared_with VARCHAR(255) NOT NULL,
          permissions VARCHAR(20) DEFAULT 'read' CHECK (permissions IN ('read', 'write', 'full')),
          message TEXT,
          expires_at TIMESTAMP,
          accepted_at TIMESTAMP,
          status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      console.log('✅ Created lead_sharing table');
    } else {
      console.log('✅ lead_sharing table already exists');
    }

    // Create lead_duplicates table for deduplication tracking
    const leadDuplicatesExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'lead_duplicates'
      );
    `);

    if (!leadDuplicatesExists.rows[0].exists) {
      console.log('📋 Creating lead_duplicates table...');

      await client.query(`
        CREATE TABLE lead_duplicates (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'dup_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          primary_lead_id VARCHAR(255) NOT NULL,
          duplicate_lead_id VARCHAR(255) NOT NULL,
          tenant_id VARCHAR(255) NOT NULL,
          similarity_score DECIMAL(3,2) NOT NULL,
          match_criteria JSONB NOT NULL,
          status VARCHAR(20) DEFAULT 'detected' CHECK (status IN ('detected', 'confirmed', 'ignored', 'merged')),
          detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          resolved_at TIMESTAMP,
          resolved_by VARCHAR(255),
          merge_data JSONB DEFAULT '{}',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      console.log('✅ Created lead_duplicates table');
    } else {
      console.log('✅ lead_duplicates table already exists');
    }

    // Create indexes for better performance
    console.log('📈 Creating indexes...');

    const indexes = [
      // Activity logs indexes
      'CREATE INDEX IF NOT EXISTS idx_tenant_activity_logs_tenant_id ON tenant_activity_logs(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_tenant_activity_logs_user_id ON tenant_activity_logs(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_tenant_activity_logs_resource ON tenant_activity_logs(resource_type, resource_id)',
      'CREATE INDEX IF NOT EXISTS idx_tenant_activity_logs_created_at ON tenant_activity_logs(created_at)',

      // Tenant users indexes
      'CREATE INDEX IF NOT EXISTS idx_tenant_users_tenant_id ON tenant_users(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_tenant_users_user_id ON tenant_users(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_tenant_users_role ON tenant_users(role)',
      'CREATE INDEX IF NOT EXISTS idx_tenant_users_status ON tenant_users(status)',

      // Lead sharing indexes
      'CREATE INDEX IF NOT EXISTS idx_lead_sharing_lead_id ON lead_sharing(lead_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_sharing_tenant_id ON lead_sharing(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_sharing_shared_with ON lead_sharing(shared_with)',
      'CREATE INDEX IF NOT EXISTS idx_lead_sharing_status ON lead_sharing(status)',

      // Lead duplicates indexes
      'CREATE INDEX IF NOT EXISTS idx_lead_duplicates_primary_lead ON lead_duplicates(primary_lead_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_duplicates_duplicate_lead ON lead_duplicates(duplicate_lead_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_duplicates_tenant_id ON lead_duplicates(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_duplicates_status ON lead_duplicates(status)',
      'CREATE INDEX IF NOT EXISTS idx_lead_duplicates_similarity ON lead_duplicates(similarity_score)',

      // Enhanced leads table indexes for tenant isolation
      'CREATE INDEX IF NOT EXISTS idx_leads_tenant_assigned ON leads(tenant_id, assigned_to)',
      'CREATE INDEX IF NOT EXISTS idx_leads_tenant_status ON leads(tenant_id, status)',
      'CREATE INDEX IF NOT EXISTS idx_leads_tenant_quality ON leads(tenant_id, quality_score)',
      'CREATE INDEX IF NOT EXISTS idx_leads_company_domain_tenant ON leads(company_domain, tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_leads_contact_email_tenant ON leads(contact_email, tenant_id)'
    ];

    for (const indexQuery of indexes) {
      await client.query(indexQuery);
    }

    // Insert sample tenant data if tenants table is empty
    const tenantCount = await client.query(`
      SELECT COUNT(*) FROM tenants WHERE id = 'tenant_1755800890439_nv43i9'
    `);

    if (parseInt(tenantCount.rows[0].count) === 0) {
      console.log('📝 Adding sample tenant data...');

      await client.query(`
        INSERT INTO tenants (
          id, company_name, plan, status, settings, usage, security_config
        ) VALUES (
          'tenant_1755800890439_nv43i9',
          'Sample Company',
          'professional',
          'active',
          $1,
          $2,
          $3
        )
      `, [
        JSON.stringify({
          featuresEnabled: ['lead_generation', 'ai_scoring', 'automation', 'analytics'],
          limits: {
            leads: 5000,
            campaigns: 50,
            exports: 100,
            ai_operations: 1000
          },
          restrictions: {
            disableExport: false,
            disableSharing: false,
            disableDelete: false
          }
        }),
        JSON.stringify({
          current: {
            leads: 0,
            campaigns: 0,
            exports: 0,
            ai_operations: 0
          },
          monthly: {
            leads: 0,
            campaigns: 0,
            exports: 0,
            ai_operations: 0
          }
        }),
        JSON.stringify({
          enableAuditLog: true,
          requireTwoFactor: false,
          sessionTimeout: 8,
          allowedIpRanges: [],
          dataRetentionDays: 365
        })
      ]);

      console.log('✅ Added sample tenant data');
    }

    // Create database functions for tenant security
    console.log('🔧 Creating security functions...');

    await client.query(`
      CREATE OR REPLACE FUNCTION user_has_permission(user_id VARCHAR, permission VARCHAR)
      RETURNS BOOLEAN AS $$
      DECLARE
        has_perm BOOLEAN := FALSE;
      BEGIN
        -- Check if user has specific permission
        SELECT EXISTS(
          SELECT 1 FROM tenant_users tu
          WHERE tu.user_id = $1
          AND tu.permissions ? $2
        ) INTO has_perm;

        RETURN has_perm;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await client.query(`
      CREATE OR REPLACE FUNCTION check_tenant_quota(tenant_id VARCHAR, quota_type VARCHAR, increment INTEGER DEFAULT 1)
      RETURNS BOOLEAN AS $$
      DECLARE
        current_usage INTEGER := 0;
        quota_limit INTEGER := 1000;
        can_proceed BOOLEAN := FALSE;
      BEGIN
        -- Get current usage and limit
        SELECT
          COALESCE((usage->'current'->quota_type)::INTEGER, 0),
          COALESCE((settings->'limits'->quota_type)::INTEGER, 1000)
        INTO current_usage, quota_limit
        FROM tenants
        WHERE id = tenant_id;

        -- Check if within quota
        can_proceed := (current_usage + increment) <= quota_limit;

        RETURN can_proceed;
      END;
      $$ LANGUAGE plpgsql;
    `);

    console.log('✅ Created security functions');

    console.log('\n🎉 Tenant security tables setup completed successfully!');

  } catch (error) {
    console.error('❌ Error setting up tenant security tables:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

setupTenantSecurityTables();