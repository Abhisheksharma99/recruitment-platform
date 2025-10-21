#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function populateAllLeadSources() {
  const client = await pool.connect();

  try {
    console.log('🚀 Populating all available lead sources...');

    // Get the first active admin/recruiter user's tenant_id
    const tenantResult = await client.query(`
      SELECT DISTINCT tenant_id
      FROM users
      WHERE tenant_id IS NOT NULL
      AND role IN ('admin', 'recruiter', 'super_admin')
      ORDER BY created_at DESC
      LIMIT 1
    `);

    if (tenantResult.rows.length === 0) {
      console.error('❌ No tenant found. Please create a user first.');
      return;
    }

    const tenantId = tenantResult.rows[0].tenant_id;
    console.log(`📍 Using tenant: ${tenantId}`);

    // Define all available sources matching the discovery page
    const allSources = [
      // Global Job Platforms
      { type: 'reddit_jobs', name: 'Reddit Jobs', category: 'Global', description: 'Job postings from Reddit communities like r/forhire, r/remotejobs', enabled: true },
      { type: 'github_jobs', name: 'GitHub Jobs', category: 'Global', description: 'Developer job postings from GitHub', enabled: true },
      { type: 'linkedin_jobs', name: 'LinkedIn Jobs', category: 'Global', description: 'Professional network job search', enabled: true },
      { type: 'stackoverflow_jobs', name: 'Stack Overflow Jobs', category: 'Global', description: 'Developer jobs from Stack Overflow', enabled: true },
      { type: 'indeed_jobs', name: 'Indeed', category: 'Global', description: 'Global job search platform', enabled: true },
      { type: 'glassdoor_jobs', name: 'Glassdoor', category: 'Global', description: 'Company reviews and job listings', enabled: true },
      { type: 'angellist_jobs', name: 'AngelList', category: 'Global', description: 'Startup job platform', enabled: true },
      { type: 'remote_ok', name: 'Remote OK', category: 'Global', description: 'Remote job opportunities', enabled: true },
      { type: 'we_work_remotely', name: 'We Work Remotely', category: 'Global', description: 'Remote-first job board', enabled: true },

      // Indian Job Platforms
      { type: 'naukri_jobs', name: 'Naukri.com', category: 'Indian', description: 'Leading Indian job portal', enabled: true },
      { type: 'instahyre_jobs', name: 'Instahyre', category: 'Indian', description: 'Indian tech job platform', enabled: true },
      { type: 'hirist_jobs', name: 'Hirist', category: 'Indian', description: 'IT job portal for India', enabled: true },
      { type: 'foundit_jobs', name: 'Foundit (Monster)', category: 'Indian', description: 'Indian job search (formerly Monster)', enabled: true },
      { type: 'apna_jobs', name: 'Apna', category: 'Indian', description: 'Indian jobs and professional networking', enabled: true },

      // Tech & Startup Sources
      { type: 'hackernews_hiring', name: 'Hacker News Hiring', category: 'Tech', description: 'Monthly "Who is hiring?" threads', enabled: true },
      { type: 'ycombinator_jobs', name: 'Y Combinator Jobs', category: 'Tech', description: 'Startup job opportunities from YC companies', enabled: true },
      { type: 'startup_jobs', name: 'Startup Jobs', category: 'Tech', description: 'Startup-focused job board', enabled: true },
      { type: 'dice_jobs', name: 'Dice', category: 'Tech', description: 'Tech jobs and career resources', enabled: true },
      { type: 'cyberseek_jobs', name: 'CyberSeek', category: 'Tech', description: 'Cybersecurity job opportunities', enabled: true },

      // Social & Other Sources
      { type: 'twitter_hiring', name: 'Twitter/X Hiring', category: 'Social', description: 'Job posts from Twitter/X', enabled: true },
      { type: 'crunchbase_companies', name: 'Crunchbase', category: 'Other', description: 'Company hiring intelligence and funding data', enabled: true },
      { type: 'rss_feeds', name: 'RSS Feeds', category: 'Other', description: 'Custom RSS job feeds', enabled: true },

      // Advanced Tools
      { type: 'custom_crawler', name: 'Custom Web Crawler', category: 'Advanced', description: 'Custom web scraping for specific sites', enabled: true },
      { type: 'ai_search', name: 'AI-Powered Search', category: 'Advanced', description: 'AI-powered job and company discovery', enabled: true },
      { type: 'phantombuster', name: 'PhantomBuster', category: 'Advanced', description: 'Automated LinkedIn and web data extraction', enabled: true },
      { type: 'crawl4ai', name: 'Crawl4AI', category: 'Advanced', description: 'AI-powered web crawler', enabled: true },
      { type: 'jobspy', name: 'JobSpy', category: 'Advanced', description: 'Multi-platform job aggregation', enabled: true },
      { type: 'api', name: 'Custom API Integration', category: 'Advanced', description: 'Custom API connection', enabled: false },
      { type: 'manual', name: 'Manual Entry', category: 'Other', description: 'Manually added leads', enabled: true },
    ];

    // Check existing sources
    const existingResult = await client.query(
      'SELECT type FROM lead_sources WHERE tenant_id = $1',
      [tenantId]
    );
    const existingTypes = new Set(existingResult.rows.map(r => r.type));

    console.log(`Found ${existingTypes.size} existing sources`);

    let inserted = 0;
    let skipped = 0;

    for (const source of allSources) {
      if (existingTypes.has(source.type)) {
        console.log(`⏭️  Skipping ${source.name} - already exists`);
        skipped++;
        continue;
      }

      const sourceId = `source_${source.type}_${Date.now()}`;
      const defaultConfig = {
        searchKeywords: ['hiring', 'recruitment', 'jobs'],
        locations: source.category === 'Indian' ? ['India', 'Bangalore', 'Mumbai', 'Delhi', 'Pune', 'Hyderabad'] : ['Remote', 'USA', 'India', 'Europe'],
        industries: ['Technology', 'Software Development', 'IT Services'],
        enabled: source.enabled,
        category: source.category,
        description: source.description
      };

      const defaultRateLimits = {
        requestsPerMinute: 10,
        requestsPerDay: 1000,
        maxConcurrent: 3
      };

      await client.query(`
        INSERT INTO lead_sources (
          id, tenant_id, name, type, status, configuration,
          api_credentials, rate_limits, total_leads_collected, created_by, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      `, [
        sourceId,
        tenantId,
        source.name,
        source.type,
        source.enabled ? 'active' : 'inactive',
        JSON.stringify(defaultConfig),
        JSON.stringify({}), // Empty credentials - users will add their own
        JSON.stringify(defaultRateLimits),
        0, // No leads collected yet
        'system'
      ]);

      console.log(`✅ Added ${source.name} (${source.type})`);
      inserted++;
    }

    console.log(`\n📊 Summary:`);
    console.log(`   ✅ Inserted: ${inserted} sources`);
    console.log(`   ⏭️  Skipped: ${skipped} sources (already exist)`);
    console.log(`   📝 Total sources now: ${inserted + skipped}`);

    // Show all sources
    const allSourcesResult = await client.query(
      'SELECT id, name, type, status, total_leads_collected FROM lead_sources WHERE tenant_id = $1 ORDER BY name',
      [tenantId]
    );

    console.log(`\n📋 All Lead Sources:`);
    allSourcesResult.rows.forEach((row, index) => {
      console.log(`   ${index + 1}. ${row.name} (${row.type}) - ${row.status} - ${row.total_leads_collected} leads`);
    });

    console.log('\n🎉 Lead sources population completed!');

  } catch (error) {
    console.error('❌ Error populating lead sources:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

populateAllLeadSources();
