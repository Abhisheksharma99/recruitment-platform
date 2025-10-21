#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function checkCurrentStatus() {
  const client = await pool.connect();

  try {
    console.log('📊 Checking current leads status...');

    // Check total leads including the newly synced ones
    const result = await client.query(`
      SELECT
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE platform = 'reddit') as reddit_leads,
        COUNT(*) FILTER (WHERE platform = 'linkedin') as linkedin_leads,
        COUNT(*) FILTER (WHERE platform = 'naukri') as naukri_leads,
        COUNT(*) FILTER (WHERE id LIKE 'lead_from_post_%') as synced_leads,
        COUNT(*) FILTER (WHERE created_at >= CURRENT_DATE) as today_leads
      FROM leads
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
    `);

    console.log('✅ Lead Stats:');
    console.log(`   Total leads: ${result.rows[0].total_leads}`);
    console.log(`   Reddit leads: ${result.rows[0].reddit_leads}`);
    console.log(`   LinkedIn leads: ${result.rows[0].linkedin_leads}`);
    console.log(`   Naukri leads: ${result.rows[0].naukri_leads}`);
    console.log(`   Synced from posts: ${result.rows[0].synced_leads}`);
    console.log(`   Created today: ${result.rows[0].today_leads}`);

    // Show some sample leads
    const sampleResult = await client.query(`
      SELECT id, company_name, platform, hiring_urgency, created_at
      FROM leads
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
        AND id LIKE 'lead_from_post_%'
      ORDER BY created_at DESC
      LIMIT 5
    `);

    console.log('\n📋 Sample Recent Leads:');
    sampleResult.rows.forEach((row, index) => {
      console.log(`   ${index + 1}. ${row.company_name} (${row.platform}) - ${row.hiring_urgency} - ${row.created_at}`);
    });

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

checkCurrentStatus();