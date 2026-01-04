import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
})

async function setupOutreachTables() {
  try {
    console.log('🗄️ Setting up outreach tables...')

    // Create outreach_templates table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS outreach_templates (
        id VARCHAR PRIMARY KEY,
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id),
        name VARCHAR NOT NULL,
        type VARCHAR NOT NULL CHECK (type IN ('email', 'linkedin', 'phone', 'sms')),
        subject VARCHAR,
        content TEXT NOT NULL,
        personalized_fields JSONB DEFAULT '[]',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR NOT NULL
      )
    `)

    // Create outreach_campaigns table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS outreach_campaigns (
        id VARCHAR PRIMARY KEY,
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id),
        name VARCHAR NOT NULL,
        description TEXT,
        type VARCHAR NOT NULL CHECK (type IN ('email', 'linkedin', 'phone', 'multi_channel')),
        status VARCHAR DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
        template_id VARCHAR REFERENCES outreach_templates(id),
        target_criteria JSONB DEFAULT '{}',
        target_leads INTEGER DEFAULT 0,
        sent_messages INTEGER DEFAULT 0,
        responses INTEGER DEFAULT 0,
        meetings INTEGER DEFAULT 0,
        open_rate DECIMAL(5,2) DEFAULT 0,
        response_rate DECIMAL(5,2) DEFAULT 0,
        scheduled_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR NOT NULL
      )
    `)

    // Create outreach_messages table for tracking individual messages
    await pool.query(`
      CREATE TABLE IF NOT EXISTS outreach_messages (
        id VARCHAR PRIMARY KEY,
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id),
        campaign_id VARCHAR REFERENCES outreach_campaigns(id),
        lead_id VARCHAR REFERENCES leads(id),
        template_id VARCHAR REFERENCES outreach_templates(id),
        type VARCHAR NOT NULL CHECK (type IN ('email', 'linkedin', 'phone', 'sms')),
        recipient_email VARCHAR,
        recipient_phone VARCHAR,
        subject VARCHAR,
        content TEXT NOT NULL,
        status VARCHAR DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'opened', 'clicked', 'replied', 'failed')),
        sent_at TIMESTAMP,
        opened_at TIMESTAMP,
        replied_at TIMESTAMP,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)

    // Create indexes for better performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_outreach_templates_tenant_id ON outreach_templates(tenant_id);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_outreach_templates_type ON outreach_templates(type);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_outreach_campaigns_tenant_id ON outreach_campaigns(tenant_id);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_outreach_campaigns_status ON outreach_campaigns(status);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_outreach_messages_campaign_id ON outreach_messages(campaign_id);
    `)

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_outreach_messages_lead_id ON outreach_messages(lead_id);
    `)

    console.log('✅ Outreach tables created successfully!')

    // Insert sample templates if table is empty
    const templateCount = await pool.query('SELECT COUNT(*) FROM outreach_templates WHERE tenant_id = $1', ['tenant_1755800890439_nv43i9'])

    if (parseInt(templateCount.rows[0].count) === 0) {
      console.log('📝 Adding sample outreach templates...')

      const sampleTemplates = [
        {
          id: 'template_email_initial',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Initial Outreach - Professional',
          type: 'email',
          subject: 'Partnership Opportunity with {{companyName}}',
          content: `Hi {{contactName}},

I hope this email finds you well. I came across {{companyName}} and was impressed by your work in the {{industry}} sector.

We specialize in helping companies like yours find top talent efficiently. Our AI-powered recruitment platform has helped similar organizations reduce their hiring time by 40% while improving candidate quality.

Would you be open to a brief 15-minute conversation to explore how we might support your hiring needs?

Best regards,
[Your Name]`,
          personalized_fields: JSON.stringify(['companyName', 'contactName', 'industry']),
          created_by: 'system'
        },
        {
          id: 'template_email_followup',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'Follow-up Email',
          type: 'email',
          subject: 'Following up on our recruitment discussion',
          content: `Hi {{contactName}},

I wanted to follow up on my previous email about helping {{companyName}} with your recruitment needs.

I understand you're probably busy, but I'd love to share a quick case study of how we helped a similar {{industry}} company reduce their time-to-hire by 45%.

Would next week work for a brief call?

Best,
[Your Name]`,
          personalized_fields: JSON.stringify(['contactName', 'companyName', 'industry']),
          created_by: 'system'
        },
        {
          id: 'template_linkedin_connect',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'LinkedIn Connection Request',
          type: 'linkedin',
          subject: '',
          content: `Hi {{contactName}}, I'd love to connect! I work with companies in {{industry}} to streamline their hiring process. Would be great to learn more about {{companyName}}'s talent needs.`,
          personalized_fields: JSON.stringify(['contactName', 'industry', 'companyName']),
          created_by: 'system'
        },
        {
          id: 'template_sms_intro',
          tenant_id: 'tenant_1755800890439_nv43i9',
          name: 'SMS Introduction',
          type: 'sms',
          subject: '',
          content: `Hi {{contactName}}! I'm reaching out from a recruitment platform that helps {{industry}} companies like {{companyName}} find top talent faster. Quick 15-min call to discuss? Reply YES if interested.`,
          personalized_fields: JSON.stringify(['contactName', 'industry', 'companyName']),
          created_by: 'system'
        }
      ]

      for (const template of sampleTemplates) {
        await pool.query(`
          INSERT INTO outreach_templates (
            id, tenant_id, name, type, subject, content,
            personalized_fields, created_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          template.id, template.tenant_id, template.name, template.type,
          template.subject, template.content, template.personalized_fields, template.created_by
        ])
      }

      console.log('✅ Sample outreach templates added successfully!')

      // Note: Not adding sample campaigns - users should create their own campaigns
    }

    console.log('🎉 Outreach setup completed!')

  } catch (error) {
    console.error('❌ Error setting up outreach tables:', error)
  } finally {
    await pool.end()
  }
}

setupOutreachTables()