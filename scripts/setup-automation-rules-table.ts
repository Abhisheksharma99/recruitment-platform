#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function setupAutomationRulesTable() {
  const client = await pool.connect();

  try {
    console.log('🤖 Setting up automation rules tables...');

    // Create automation_rules table
    const automationRulesTableExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'automation_rules'
      );
    `);

    if (automationRulesTableExists.rows[0].exists) {
      console.log('✅ automation_rules table already exists');
    } else {
      console.log('📋 Creating automation_rules table...');

      await client.query(`
        CREATE TABLE automation_rules (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          trigger_conditions JSONB NOT NULL,
          actions JSONB NOT NULL DEFAULT '[]',
          filters JSONB DEFAULT '{}',
          status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('active', 'inactive', 'draft')),
          priority INTEGER DEFAULT 100,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_by VARCHAR(255) NOT NULL
        );
      `);

      console.log('✅ Created automation_rules table');
    }

    // Create automation_executions table for execution history
    const automationExecutionsTableExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'automation_executions'
      );
    `);

    if (!automationExecutionsTableExists.rows[0].exists) {
      console.log('📋 Creating automation_executions table...');

      await client.query(`
        CREATE TABLE automation_executions (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'exec_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          tenant_id VARCHAR(255) NOT NULL,
          rule_id VARCHAR(255) NOT NULL,
          lead_id VARCHAR(255),
          trigger_type VARCHAR(100) NOT NULL,
          actions_taken JSONB DEFAULT '[]',
          status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('success', 'failed', 'partial', 'pending')),
          error_message TEXT,
          executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          processing_time_ms INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      console.log('✅ Created automation_executions table');
    } else {
      console.log('✅ automation_executions table already exists');
    }

    // Create indexes for better performance
    console.log('📈 Creating indexes...');

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_automation_rules_tenantid ON automation_rules(tenantid)',
      'CREATE INDEX IF NOT EXISTS idx_automation_rules_status ON automation_rules(status)',
      'CREATE INDEX IF NOT EXISTS idx_automation_rules_createdat ON automation_rules(createdat)',
      'CREATE INDEX IF NOT EXISTS idx_automation_executions_ruleid ON automation_executions(ruleid)',
      'CREATE INDEX IF NOT EXISTS idx_automation_executions_tenantid ON automation_executions(tenantid)',
      'CREATE INDEX IF NOT EXISTS idx_automation_executions_leadid ON automation_executions(leadid)',
      'CREATE INDEX IF NOT EXISTS idx_automation_executions_status ON automation_executions(status)',
      'CREATE INDEX IF NOT EXISTS idx_automation_executions_executedat ON automation_executions(executedat)',
    ];

    for (const indexQuery of indexes) {
      try {
        await client.query(indexQuery);
      } catch (indexError: any) {
        console.warn(`⚠️  Skipping index (may already exist or column name mismatch): ${indexError.message}`);
      }
    }

    console.log('✅ Indexes created successfully');

    // Insert sample automation rules if table is empty
    const ruleCount = await client.query(`
      SELECT COUNT(*) FROM automation_rules WHERE tenant_id = 'tenant_1755800890439_nv43i9'
    `);

    if (parseInt(ruleCount.rows[0].count) === 0) {
      console.log('📝 Adding sample automation rules...');

      const sampleRules = [
        {
          id: 'rule_high_quality_alert',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'High Quality Lead Alert',
          description: 'Automatically notify team when a high-quality lead is discovered',
          trigger_conditions: JSON.stringify({
            type: 'score_threshold',
            conditions: {
              qualityScore: 80,
              operator: 'gte'
            }
          }),
          actions: JSON.stringify([
            {
              type: 'send_email',
              parameters: {
                recipient: 'team@company.com',
                subject: 'High Quality Lead Detected',
                template: 'high_quality_lead_alert'
              }
            },
            {
              type: 'update_status',
              parameters: {
                status: 'qualified'
              }
            }
          ]),
          filters: JSON.stringify({
            industries: ['Technology', 'Software Development'],
            qualityScoreMin: 80
          }),
          status: 'active',
          priority: 90,
          created_by: 'system'
        },
        {
          id: 'rule_new_lead_assignment',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Auto-assign New Leads',
          description: 'Automatically assign new leads to available recruiters',
          trigger_conditions: JSON.stringify({
            type: 'lead_created',
            conditions: {}
          }),
          actions: JSON.stringify([
            {
              type: 'assign_user',
              parameters: {
                strategy: 'round_robin'
              }
            },
            {
              type: 'create_task',
              parameters: {
                title: 'Review new lead',
                priority: 'medium',
                dueInDays: 2
              }
            }
          ]),
          filters: JSON.stringify({
            qualityScoreMin: 60
          }),
          status: 'active',
          priority: 100,
          created_by: 'system'
        },
        {
          id: 'rule_follow_up_reminder',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Follow-up Reminder',
          description: 'Send reminder for leads not contacted in 7 days',
          trigger_conditions: JSON.stringify({
            type: 'time_based',
            conditions: {
              daysWithoutContact: 7
            }
          }),
          actions: JSON.stringify([
            {
              type: 'send_email',
              parameters: {
                recipient: 'assigned_user',
                subject: 'Follow-up Reminder',
                template: 'follow_up_reminder'
              }
            },
            {
              type: 'create_task',
              parameters: {
                title: 'Follow up with lead',
                priority: 'high',
                dueInDays: 1
              }
            }
          ]),
          filters: JSON.stringify({
            statuses: ['contacted', 'interested'],
            priorities: ['high', 'medium']
          }),
          status: 'active',
          priority: 80,
          created_by: 'system'
        }
      ];

      for (const rule of sampleRules) {
        await client.query(`
          INSERT INTO automation_rules (
            id, tenant_id, name, description, trigger_conditions, actions,
            filters, status, priority, created_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [
          rule.id,
          rule.tenant_id,
          rule.name,
          rule.description,
          rule.trigger_conditions,
          rule.actions,
          rule.filters,
          rule.status,
          rule.priority,
          rule.created_by
        ]);
      }

      console.log('✅ Added sample automation rules');

      // Add sample execution logs
      console.log('📝 Adding sample execution logs...');

      const sampleExecutions = [
        {
          id: 'exec_sample_1',
          tenant_id: 'tenant_1755800890439_nv43i9',
          rule_id: 'rule_high_quality_alert',
          lead_id: 'lead_sample_1',
          trigger_type: 'score_threshold',
          actions_taken: JSON.stringify(['send_email', 'update_status']),
          status: 'success',
          executed_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          processing_time_ms: 1250
        },
        {
          id: 'exec_sample_2',
          tenant_id: 'tenant_1755800890439_nv43i9',
          rule_id: 'rule_new_lead_assignment',
          lead_id: 'lead_sample_2',
          trigger_type: 'lead_created',
          actions_taken: JSON.stringify(['assign_user', 'create_task']),
          status: 'success',
          executed_at: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
          processing_time_ms: 890
        },
        {
          id: 'exec_sample_3',
          tenant_id: 'tenant_1755800890439_nv43i9',
          rule_id: 'rule_follow_up_reminder',
          lead_id: 'lead_sample_3',
          trigger_type: 'time_based',
          actions_taken: JSON.stringify(['send_email']),
          status: 'failed',
          error_message: 'Email service temporarily unavailable',
          executed_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          processing_time_ms: 450
        }
      ];

      for (const execution of sampleExecutions) {
        await client.query(`
          INSERT INTO automation_executions (
            id, tenant_id, rule_id, lead_id, trigger_type, actions_taken,
            status, error_message, executed_at, processing_time_ms
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `, [
          execution.id,
          execution.tenant_id,
          execution.rule_id,
          execution.lead_id,
          execution.trigger_type,
          execution.actions_taken,
          execution.status,
          execution.error_message || null,
          execution.executed_at,
          execution.processing_time_ms
        ]);
      }

      console.log('✅ Added sample execution logs');
    }

    console.log('\n🎉 Automation rules table setup completed successfully!');

  } catch (error) {
    console.error('❌ Error setting up automation rules table:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

setupAutomationRulesTable();
