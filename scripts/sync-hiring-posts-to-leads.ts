#!/usr/bin/env npx tsx

/**
 * Script to sync hiring posts to main leads table
 * This will convert hiring posts into leads for the UI to display
 */

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function syncHiringPostsToLeads() {
  const client = await pool.connect();

  try {
    console.log('🔄 Starting hiring posts to leads sync...');

    // First, check what we have in hiring_posts table
    const hiringPostsResult = await client.query(`
      SELECT COUNT(*) as total_hiring_posts,
             COUNT(DISTINCT company_name) as unique_companies,
             MAX(created_at) as latest_post
      FROM hiring_posts
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
    `);

    console.log('📊 Hiring Posts Summary:');
    console.log(`   Total hiring posts: ${hiringPostsResult.rows[0].total_hiring_posts}`);
    console.log(`   Unique companies: ${hiringPostsResult.rows[0].unique_companies}`);
    console.log(`   Latest post: ${hiringPostsResult.rows[0].latest_post}`);

    // Check existing leads
    const leadsResult = await client.query(`
      SELECT COUNT(*) as total_leads,
             COUNT(*) FILTER (WHERE platform IS NOT NULL) as platform_leads
      FROM leads
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
    `);

    console.log('📋 Current Leads Summary:');
    console.log(`   Total leads: ${leadsResult.rows[0].total_leads}`);
    console.log(`   Platform leads: ${leadsResult.rows[0].platform_leads}`);

    // Now sync hiring posts to leads table
    const syncQuery = `
      INSERT INTO leads (
        id, tenant_id, company_name, company_website, company_description, location,
        platform, post_count, hiring_urgency, source_platforms,
        hiring_keywords, engagement_score, quality_score, status,
        created_at, created_by
      )
      SELECT
        'lead_from_post_' || hp.id,
        hp.tenant_id,
        hp.company_name,
        hp.company_domain,
        LEFT(hp.post_content, 500),
        hp.location,
        hp.platform,
        1,
        CASE
          WHEN hp.hiring_keywords::text ILIKE '%urgent%' OR hp.post_content ILIKE '%urgent%' THEN 'urgent'
          WHEN hp.hiring_keywords::text ILIKE '%immediate%' OR hp.post_content ILIKE '%immediate%' THEN 'high'
          WHEN hp.hiring_keywords::text ILIKE '%hiring%' OR hp.post_content ILIKE '%hiring%' THEN 'medium'
          ELSE 'low'
        END,
        jsonb_build_array(hp.platform),
        hp.hiring_keywords,
        LEAST(100, GREATEST(0, (hp.confidence_score * 100)::integer)),
        LEAST(100, GREATEST(0, (hp.confidence_score * 100)::integer)),
        'new',
        hp.created_at,
        'system_sync'
      FROM hiring_posts hp
      WHERE hp.tenant_id = 'tenant_1755800890439_nv43i9'
        AND NOT EXISTS (
          SELECT 1 FROM leads l
          WHERE l.id = 'lead_from_post_' || hp.id
        )
      ON CONFLICT (id) DO UPDATE SET
        updated_at = CURRENT_TIMESTAMP,
        post_count = leads.post_count + 1
    `;

    const syncResult = await client.query(syncQuery);

    console.log(`✅ Synced ${syncResult.rowCount} hiring posts to leads table`);

    // Update lead scores based on multiple posts from same company
    const updateScoresQuery = `
      UPDATE leads
      SET
        post_count = (
          SELECT COUNT(*)
          FROM hiring_posts hp
          WHERE hp.company_name = leads.company_name
            AND hp.tenant_id = leads.tenant_id
        ),
        lead_score = LEAST(1.0, (
          SELECT AVG(hp.confidence_score)
          FROM hiring_posts hp
          WHERE hp.company_name = leads.company_name
            AND hp.tenant_id = leads.tenant_id
        )),
        engagement_score = LEAST(100, (
          SELECT COUNT(*) * 20
          FROM hiring_posts hp
          WHERE hp.company_name = leads.company_name
            AND hp.tenant_id = leads.tenant_id
        )),
        hiring_urgency = CASE
          WHEN EXISTS (
            SELECT 1 FROM hiring_posts hp
            WHERE hp.company_name = leads.company_name
              AND hp.tenant_id = leads.tenant_id
              AND (hp.hiring_keywords::text ILIKE '%urgent%' OR hp.post_content ILIKE '%urgent%')
          ) THEN 'urgent'
          WHEN EXISTS (
            SELECT 1 FROM hiring_posts hp
            WHERE hp.company_name = leads.company_name
              AND hp.tenant_id = leads.tenant_id
              AND (hp.hiring_keywords::text ILIKE '%immediate%' OR hp.post_content ILIKE '%immediate%')
          ) THEN 'high'
          ELSE 'medium'
        END
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
        AND id LIKE 'lead_from_post_%'
    `;

    const updateResult = await client.query(updateScoresQuery);
    console.log(`🔄 Updated scores for ${updateResult.rowCount} leads`);

    // Final summary
    const finalResult = await client.query(`
      SELECT
        COUNT(*) as total_leads,
        COUNT(*) FILTER (WHERE platform = 'reddit') as reddit_leads,
        COUNT(*) FILTER (WHERE platform = 'linkedin') as linkedin_leads,
        COUNT(*) FILTER (WHERE platform = 'naukri') as naukri_leads,
        COUNT(*) FILTER (WHERE hiring_urgency = 'urgent') as urgent_leads,
        COUNT(*) FILTER (WHERE hiring_urgency = 'high') as high_leads,
        COUNT(*) FILTER (WHERE hiring_urgency = 'medium') as medium_leads,
        AVG(lead_score) as avg_lead_score,
        AVG(engagement_score) as avg_engagement_score
      FROM leads
      WHERE tenant_id = 'tenant_1755800890439_nv43i9'
        AND created_at >= CURRENT_DATE - INTERVAL '1 day'
    `);

    console.log('\n🎉 Final Results:');
    console.log(`   Total leads (today): ${finalResult.rows[0].total_leads}`);
    console.log(`   Reddit leads: ${finalResult.rows[0].reddit_leads}`);
    console.log(`   LinkedIn leads: ${finalResult.rows[0].linkedin_leads}`);
    console.log(`   Naukri leads: ${finalResult.rows[0].naukri_leads}`);
    console.log(`   Urgent leads: ${finalResult.rows[0].urgent_leads}`);
    console.log(`   High priority leads: ${finalResult.rows[0].high_leads}`);
    console.log(`   Medium priority leads: ${finalResult.rows[0].medium_leads}`);
    console.log(`   Avg lead score: ${parseFloat(finalResult.rows[0].avg_lead_score || 0).toFixed(2)}`);
    console.log(`   Avg engagement score: ${parseFloat(finalResult.rows[0].avg_engagement_score || 0).toFixed(1)}`);

  } catch (error) {
    console.error('❌ Sync failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  try {
    await syncHiringPostsToLeads();
    console.log('\n✅ Sync completed successfully!');
  } catch (error) {
    console.error('💥 Sync failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main();
}