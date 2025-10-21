#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function setupCampaignsTable() {
  const client = await pool.connect();

  try {
    console.log('🔧 Setting up campaigns table...');

    // Check if table exists
    const tableExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'lead_campaigns'
      );
    `);

    if (tableExists.rows[0].exists) {
      console.log('✅ lead_campaigns table already exists');
    } else {
      console.log('📋 Creating lead_campaigns table...');

      await client.query(`
        CREATE TABLE lead_campaigns (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          type VARCHAR(50) NOT NULL CHECK (type IN ('email', 'linkedin', 'phone', 'multi_channel')),
          status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed', 'archived')),
          target_criteria JSONB NOT NULL DEFAULT '{}',
          message_templates JSONB NOT NULL DEFAULT '{}',
          sequence_config JSONB NOT NULL DEFAULT '{}',
          schedule_config JSONB NOT NULL DEFAULT '{}',
          start_date TIMESTAMP,
          end_date TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_by VARCHAR(255) NOT NULL
        );
      `);

      console.log('✅ Created lead_campaigns table');
    }

    // Check if lead_activities table exists for campaign tracking
    const activitiesTableExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'lead_activities'
      );
    `);

    if (!activitiesTableExists.rows[0].exists) {
      console.log('📋 Creating lead_activities table...');

      await client.query(`
        CREATE TABLE lead_activities (
          id VARCHAR(255) PRIMARY KEY DEFAULT 'activity_' || extract(epoch from now()) || '_' || substring(md5(random()::text), 1, 6),
          tenant_id VARCHAR(255) NOT NULL,
          lead_id VARCHAR(255) NOT NULL,
          campaign_id VARCHAR(255),
          activity_type VARCHAR(100) NOT NULL,
          details JSONB DEFAULT '{}',
          outcome VARCHAR(100),
          notes TEXT,
          scheduled_at TIMESTAMP,
          completed_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_by VARCHAR(255) NOT NULL
        );
      `);

      console.log('✅ Created lead_activities table');
    } else {
      // Check if campaign_id column exists in lead_activities
      const campaignIdExists = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_name = 'lead_activities'
          AND column_name = 'campaign_id'
        );
      `);

      if (!campaignIdExists.rows[0].exists) {
        console.log('➕ Adding campaign_id column to lead_activities...');
        await client.query(`
          ALTER TABLE lead_activities
          ADD COLUMN campaign_id VARCHAR(255);
        `);
      }

      console.log('✅ lead_activities table is ready');
    }

    // Create indexes for better performance
    console.log('📈 Creating indexes...');

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_lead_campaigns_tenant_id ON lead_campaigns(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_campaigns_status ON lead_campaigns(status)',
      'CREATE INDEX IF NOT EXISTS idx_lead_campaigns_type ON lead_campaigns(type)',
      'CREATE INDEX IF NOT EXISTS idx_lead_campaigns_created_at ON lead_campaigns(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_lead_activities_lead_id ON lead_activities(lead_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_activities_campaign_id ON lead_activities(campaign_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_activities_tenant_id ON lead_activities(tenant_id)',
      'CREATE INDEX IF NOT EXISTS idx_lead_activities_type ON lead_activities(activity_type)',
    ];

    for (const indexQuery of indexes) {
      await client.query(indexQuery);
    }

    // Insert sample campaigns if table is empty
    const campaignCount = await client.query(`
      SELECT COUNT(*) FROM lead_campaigns WHERE tenant_id = 'tenant-1755800887517'
    `);

    if (parseInt(campaignCount.rows[0].count) === 0) {
      console.log('📝 Adding sample campaigns...');

      const sampleCampaigns = [
        {
          id: 'campaign_sample_1',
          tenant_id: 'tenant-1755800887517',
          name: 'Q4 Tech Companies Outreach',
          description: 'Targeting high-quality tech companies for recruitment services',
          type: 'email',
          status: 'active',
          target_criteria: JSON.stringify({
            industries: ['Technology'],
            qualityScoreMin: 70,
            platforms: ['linkedin', 'reddit'],
            hiringUrgency: ['high', 'urgent']
          }),
          message_templates: JSON.stringify({
            subject: 'Partnership Opportunity - Recruitment Services',
            emailTemplate: 'Hello {{contactName}}, I hope this message finds you well. I noticed {{companyName}} is actively hiring and wanted to discuss how our recruitment services can help you find top talent faster.',
            linkedinTemplate: 'Hi {{contactName}}, I would like to connect regarding recruitment opportunities for {{companyName}}.',
            followUpTemplates: [
              'Following up on my previous message about recruitment services for {{companyName}}.',
              'Just wanted to circle back - would love to discuss how we can help {{companyName}} with your hiring needs.',
              'Final follow-up: Our recruitment services have helped similar companies reduce time-to-hire by 40%. Would you be interested in learning more?'
            ]
          }),
          sequence_config: JSON.stringify({
            followUpDays: [3, 7, 14],
            maxFollowUps: 3,
            autoStopOnReply: true
          }),
          schedule_config: JSON.stringify({
            sendDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
            sendTimes: ['09:00', '14:00'],
            timezone: 'Asia/Kolkata'
          }),
          start_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          created_by: 'system'
        },
        {
          id: 'campaign_sample_2',
          tenant_id: 'tenant-1755800887517',
          name: 'Healthcare Industry Focus',
          description: 'Specialized outreach for healthcare companies',
          type: 'multi_channel',
          status: 'paused',
          target_criteria: JSON.stringify({
            industries: ['Healthcare'],
            qualityScoreMin: 65,
            companySizes: ['51-200', '201-500'],
            hiringUrgency: ['medium', 'high']
          }),
          message_templates: JSON.stringify({
            subject: 'Healthcare Recruitment Solutions',
            emailTemplate: 'Dear {{contactName}}, Healthcare recruitment requires specialized expertise. We help healthcare organizations like {{companyName}} find qualified professionals efficiently.',
            linkedinTemplate: 'Hi {{contactName}}, Healthcare recruitment specialist here. Would love to connect and discuss {{companyName}} staffing needs.',
            followUpTemplates: [
              'Healthcare talent is in high demand. Lets discuss how we can help {{companyName}} secure the best candidates.',
              'Our healthcare recruitment team has placed 500+ professionals this year. Interested in learning more?'
            ]
          }),
          sequence_config: JSON.stringify({
            followUpDays: [5, 10],
            maxFollowUps: 2,
            autoStopOnReply: true
          }),
          schedule_config: JSON.stringify({
            sendDays: ['tuesday', 'wednesday', 'thursday'],
            sendTimes: ['10:00', '15:00'],
            timezone: 'Asia/Kolkata'
          }),
          start_date: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          created_by: 'system'
        }
      ];

      for (const campaign of sampleCampaigns) {
        await client.query(`
          INSERT INTO lead_campaigns (
            id, tenant_id, name, description, type, status,
            target_criteria, message_templates, sequence_config, schedule_config,
            start_date, created_by
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        `, [
          campaign.id,
          campaign.tenant_id,
          campaign.name,
          campaign.description,
          campaign.type,
          campaign.status,
          campaign.target_criteria,
          campaign.message_templates,
          campaign.sequence_config,
          campaign.schedule_config,
          campaign.start_date,
          campaign.created_by
        ]);
      }

      console.log('✅ Added sample campaigns');
    }

    console.log('\n🎉 Campaigns table setup completed successfully!');

  } catch (error) {
    console.error('❌ Error setting up campaigns table:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

setupCampaignsTable();