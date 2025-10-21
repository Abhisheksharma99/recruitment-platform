#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function setupAutomationWorkflowsTable() {
  const client = await pool.connect();

  try {
    console.log('🤖 Setting up automation workflows table...');

    // Check if table exists
    const tableExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'automation_workflows'
      );
    `);

    if (tableExists.rows[0].exists) {
      console.log('✅ automation_workflows table already exists');
    } else {
      console.log('📋 Creating automation_workflows table...');

      await client.query(`
        CREATE TABLE automation_workflows (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          workflow_type VARCHAR(100) NOT NULL CHECK (workflow_type IN (
            'discovery_and_enhancement',
            'scoring_and_prioritization',
            'contact_enrichment',
            'full_pipeline'
          )),
          config JSONB NOT NULL DEFAULT '{}',
          status VARCHAR(50) NOT NULL DEFAULT 'scheduled' CHECK (status IN (
            'scheduled', 'queued', 'running', 'completed', 'failed', 'cancelled'
          )),
          results JSONB DEFAULT '{}',
          scheduled_for TIMESTAMP,
          started_at TIMESTAMP,
          completed_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_by VARCHAR(255),
          error_message TEXT,
          tokens_used INTEGER DEFAULT 0,
          leads_processed INTEGER DEFAULT 0
        );
      `);

      console.log('✅ Created automation_workflows table');
    }

    // Check if workflow_executions table exists for detailed logging
    const executionsTableExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'workflow_executions'
      );
    `);

    if (!executionsTableExists.rows[0].exists) {
      console.log('📋 Creating workflow_executions table...');

      await client.query(`
        CREATE TABLE workflow_executions (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'execution_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          tenant_id VARCHAR(255) NOT NULL,
          workflow_id VARCHAR(255) NOT NULL,
          step_name VARCHAR(100) NOT NULL,
          step_type VARCHAR(50) NOT NULL,
          status VARCHAR(50) NOT NULL DEFAULT 'pending',
          input_data JSONB DEFAULT '{}',
          output_data JSONB DEFAULT '{}',
          error_details TEXT,
          started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          completed_at TIMESTAMP,
          processing_time_ms INTEGER DEFAULT 0,
          tokens_used INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      console.log('✅ Created workflow_executions table');
    } else {
      console.log('✅ workflow_executions table already exists');
    }

    // Create indexes for better performance
    console.log('📈 Creating indexes...');

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_automation_workflows_tenant_id ON automation_workflows(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_automation_workflows_status ON automation_workflows(status)',
      'CREATE INDEX IF NOT EXISTS idx_automation_workflows_type ON automation_workflows(workflow_type)',
      'CREATE INDEX IF NOT EXISTS idx_automation_workflows_scheduled_for ON automation_workflows(scheduled_for)',
      'CREATE INDEX IF NOT EXISTS idx_automation_workflows_created_at ON automation_workflows(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_workflow_executions_workflow_id ON workflow_executions(workflow_id)',
      'CREATE INDEX IF NOT EXISTS idx_workflow_executions_tenant_id ON workflow_executions(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_workflow_executions_step_type ON workflow_executions(step_type)',
      'CREATE INDEX IF NOT EXISTS idx_workflow_executions_status ON workflow_executions(status)',
    ];

    for (const indexQuery of indexes) {
      await client.query(indexQuery);
    }

    // Insert sample automation workflows if table is empty
    const workflowCount = await client.query(`
      SELECT COUNT(*) FROM automation_workflows WHERE tenant_id = 'tenant_1755800890439_nv43i9'
    `);

    if (parseInt(workflowCount.rows[0].count) === 0) {
      console.log('📝 Adding sample automation workflows...');

      const sampleWorkflows = [
        {
          id: 'workflow_sample_discovery',
          tenant_id: 'tenant_1755800890439_nv43i9',
          workflow_type: 'discovery_and_enhancement',
          config: JSON.stringify({
            workflowType: 'discovery_and_enhancement',
            triggers: {
              schedule: 'daily',
              conditions: {
                leadCountBelow: 50
              }
            },
            parameters: {
              discoveryConfig: {
                maxLeadsPerRun: 20,
                sources: ['jobspy', 'custom_crawler', 'ai_search'],
                criteria: {
                  industries: ['Technology', 'Software'],
                  locations: ['India', 'Mumbai', 'Bangalore'],
                  keywords: ['hiring', 'recruitment', 'jobs'],
                  technologies: ['React', 'Node.js', 'Python', 'Java']
                }
              },
              enhancementConfig: {
                autoApprove: true,
                enhancementTypes: ['company_data', 'contact_enrichment', 'tech_stack'],
                minQualityThreshold: 60
              }
            },
            notifications: {
              email: ['admin@company.com']
            }
          }),
          status: 'scheduled',
          scheduled_for: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          created_by: 'system'
        },
        {
          id: 'workflow_sample_scoring',
          tenant_id: 'tenant_1755800890439_nv43i9',
          workflow_type: 'scoring_and_prioritization',
          config: JSON.stringify({
            workflowType: 'scoring_and_prioritization',
            triggers: {
              schedule: 'weekly',
              conditions: {
                qualityScoreBelow: 70
              }
            },
            parameters: {
              scoringConfig: {
                recalculateExisting: false,
                priorityThreshold: 80
              }
            },
            notifications: {
              email: ['manager@company.com']
            }
          }),
          status: 'scheduled',
          scheduled_for: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          created_by: 'system'
        },
        {
          id: 'workflow_sample_full_pipeline',
          tenant_id: 'tenant_1755800890439_nv43i9',
          workflow_type: 'full_pipeline',
          config: JSON.stringify({
            workflowType: 'full_pipeline',
            triggers: {
              schedule: 'monthly',
              immediate: false
            },
            parameters: {
              discoveryConfig: {
                maxLeadsPerRun: 50,
                sources: ['jobspy', 'custom_crawler', 'ai_search'],
                criteria: {
                  industries: ['Technology', 'Healthcare', 'Finance'],
                  locations: ['India', 'United States', 'United Kingdom'],
                  keywords: ['hiring', 'expansion', 'growth'],
                  technologies: ['React', 'Python', 'AWS', 'Docker']
                }
              },
              enhancementConfig: {
                autoApprove: true,
                enhancementTypes: ['company_data', 'contact_enrichment', 'tech_stack', 'hiring_signals'],
                minQualityThreshold: 50
              },
              scoringConfig: {
                recalculateExisting: true,
                priorityThreshold: 75
              },
              contactConfig: {
                verifyEmails: true,
                findSocials: true,
                enrichmentSources: ['standard', 'premium']
              }
            },
            notifications: {
              email: ['admin@company.com', 'manager@company.com'],
              webhook: 'https://api.company.com/webhooks/lead-automation'
            }
          }),
          status: 'scheduled',
          scheduled_for: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          created_by: 'system'
        }
      ];

      for (const workflow of sampleWorkflows) {
        await client.query(`
          INSERT INTO automation_workflows (
            id, tenant_id, workflow_type, config, status, scheduled_for, created_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          workflow.id,
          workflow.tenant_id,
          workflow.workflow_type,
          workflow.config,
          workflow.status,
          workflow.scheduled_for,
          workflow.created_by
        ]);
      }

      console.log('✅ Added sample automation workflows');
    }

    console.log('\n🎉 Automation workflows table setup completed successfully!');

  } catch (error) {
    console.error('❌ Error setting up automation workflows table:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

setupAutomationWorkflowsTable();