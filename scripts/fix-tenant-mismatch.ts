#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function fixTenantMismatch() {
  const client = await pool.connect();

  try {
    console.log('🔧 Fixing tenant ID mismatch for synced leads...');

    // Check leads with old tenant ID
    const checkResult = await client.query(`
      SELECT COUNT(*) as old_tenant_leads
      FROM leads
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
    `);

    console.log(`📊 Found ${checkResult.rows[0].old_tenant_leads} leads with old tenant ID`);

    if (checkResult.rows[0].old_tenant_leads > 0) {
      // Update leads to use correct tenant ID
      const updateResult = await client.query(`
        UPDATE leads
        SET tenant_id = 'tenant-1755800887517'
        WHERE tenant_id = 'tenant_1755800890439_nv43i9'
      `);

      console.log(`✅ Updated ${updateResult.rowCount} leads to use correct tenant ID`);

      // Also update hiring_posts if they exist
      const updateHiringPostsResult = await client.query(`
        UPDATE hiring_posts
        SET tenant_id = 'tenant-1755800887517'
        WHERE tenant_id = 'tenant_1755800890439_nv43i9'
      `);

      console.log(`✅ Updated ${updateHiringPostsResult.rowCount} hiring posts to use correct tenant ID`);
    }

    // Verify the fix
    const verifyResult = await client.query(`
      SELECT
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE platform IS NOT NULL) as platform_leads,
        COUNT(*) FILTER (WHERE id LIKE 'lead_from_post_%') as synced_leads
      FROM leads
      WHERE tenant_id = 'tenant-1755800887517'
    `);

    console.log('🎉 Final verification:');
    console.log(`   Total leads for correct tenant: ${verifyResult.rows[0].total_leads}`);
    console.log(`   Platform leads: ${verifyResult.rows[0].platform_leads}`);
    console.log(`   Synced leads: ${verifyResult.rows[0].synced_leads}`);

  } catch (error) {
    console.error('❌ Error fixing tenant mismatch:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

fixTenantMismatch();