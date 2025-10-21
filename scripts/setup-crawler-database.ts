#!/usr/bin/env npx tsx

/**
 * Database setup script for new crawler system
 * Creates tables and structures for Reddit, LinkedIn, Naukri leads
 */

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function setupCrawlerDatabase() {
  const client = await pool.connect();

  try {
    console.log('🚀 Setting up crawler database schema...');

    // 1. Create hiring_posts table for detailed job posting data
    await client.query(`
      CREATE TABLE IF NOT EXISTS hiring_posts (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        platform VARCHAR(100) NOT NULL, -- 'Reddit', 'LinkedIn', 'Naukri', etc.
        post_id VARCHAR(255) NOT NULL,
        post_url TEXT,
        post_title TEXT,
        post_content TEXT,
        posted_date TIMESTAMP,
        company_name VARCHAR(500),
        company_domain VARCHAR(255),
        location VARCHAR(500),
        tech_stack JSONB, -- Array of technologies
        hiring_keywords JSONB, -- Array of hiring-related keywords
        contact_info JSONB, -- Emails, phone numbers, etc.
        poster_info JSONB, -- Information about the person who posted
        job_details JSONB, -- Job type, experience level, salary, etc.
        engagement_metrics JSONB, -- Views, upvotes, applications, etc.
        verification_status VARCHAR(50) DEFAULT 'unverified',
        confidence_score DECIMAL(3,2),
        source_method VARCHAR(100), -- Method used to extract (API, scraping, etc.)
        extracted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Add indexes for hiring_posts
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_hiring_posts_platform ON hiring_posts(platform);
      CREATE INDEX IF NOT EXISTS idx_hiring_posts_company_name ON hiring_posts(company_name);
      CREATE INDEX IF NOT EXISTS idx_hiring_posts_posted_date ON hiring_posts(posted_date);
      CREATE INDEX IF NOT EXISTS idx_hiring_posts_tenant_id ON hiring_posts(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_hiring_posts_verification_status ON hiring_posts(verification_status);
    `);

    // 3. Create company_leads table for aggregated company data
    await client.query(`
      CREATE TABLE IF NOT EXISTS company_leads (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        company_name VARCHAR(500) NOT NULL,
        company_domain VARCHAR(255),
        company_website VARCHAR(500),
        company_size VARCHAR(100),
        industry VARCHAR(255),
        location VARCHAR(500),
        description TEXT,
        tech_stack JSONB,
        contacts JSONB, -- Array of contact information
        social_profiles JSONB,
        data_sources JSONB, -- Array of sources where data was found
        hiring_signals JSONB, -- Urgency, total posts, platforms, etc.
        lead_score DECIMAL(3,2),
        confidence_score DECIMAL(3,2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 4. Add indexes for company_leads
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_company_leads_company_name ON company_leads(company_name);
      CREATE INDEX IF NOT EXISTS idx_company_leads_company_domain ON company_leads(company_domain);
      CREATE INDEX IF NOT EXISTS idx_company_leads_lead_score ON company_leads(lead_score);
      CREATE INDEX IF NOT EXISTS idx_company_leads_tenant_id ON company_leads(tenant_id);
    `);

    // 5. Create crawler_sources table for tracking our new sources
    await client.query(`
      INSERT INTO lead_sources (id, tenant_id, name, type, status, configuration) VALUES
      ('reddit_jobs', 'tenant_1755800890439_nv43i9', 'Reddit Jobs', 'web_scraping', 'active', '{"subreddits": ["forhire", "RemoteJobs", "remotework"]}'),
      ('linkedin_jobs', 'tenant_1755800890439_nv43i9', 'LinkedIn Jobs', 'web_scraping', 'active', '{"search_params": {"keywords": [], "locations": []}}'),
      ('naukri_jobs', 'tenant_1755800890439_nv43i9', 'Naukri Jobs', 'web_scraping', 'active', '{"search_params": {"keywords": [], "locations": []}}'),
      ('github_jobs', 'tenant_1755800890439_nv43i9', 'GitHub Jobs', 'api', 'active', '{"api_endpoint": "https://jobs.github.com/positions.json"}'),
      ('stackoverflow_jobs', 'tenant_1755800890439_nv43i9', 'Stack Overflow Jobs', 'web_scraping', 'active', '{}'),
      ('indeed_jobs', 'tenant_1755800890439_nv43i9', 'Indeed Jobs', 'web_scraping', 'active', '{}'),
      ('glassdoor_jobs', 'tenant_1755800890439_nv43i9', 'Glassdoor Jobs', 'web_scraping', 'active', '{}'),
      ('angellist_jobs', 'tenant_1755800890439_nv43i9', 'AngelList Jobs', 'web_scraping', 'active', '{}'),
      ('remote_ok_jobs', 'tenant_1755800890439_nv43i9', 'Remote OK Jobs', 'api', 'active', '{"api_endpoint": "https://remoteok.io/api"}'),
      ('hackernews_jobs', 'tenant_1755800890439_nv43i9', 'Hacker News Jobs', 'web_scraping', 'active', '{}'),
      ('twitter_jobs', 'tenant_1755800890439_nv43i9', 'Twitter Jobs', 'api', 'active', '{}')
      ON CONFLICT (id) DO UPDATE SET
        configuration = EXCLUDED.configuration,
        updated_at = CURRENT_TIMESTAMP;
    `);

    // 6. Add new columns to existing leads table for crawler integration
    await client.query(`
      ALTER TABLE leads
      ADD COLUMN IF NOT EXISTS platform VARCHAR(100),
      ADD COLUMN IF NOT EXISTS post_count INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS hiring_urgency VARCHAR(50),
      ADD COLUMN IF NOT EXISTS source_platforms JSONB,
      ADD COLUMN IF NOT EXISTS hiring_keywords JSONB,
      ADD COLUMN IF NOT EXISTS engagement_score INTEGER;
    `);

    // 7. Create lead_hiring_posts junction table
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_hiring_posts (
        id VARCHAR(255) PRIMARY KEY,
        lead_id VARCHAR(255) NOT NULL,
        hiring_post_id VARCHAR(255) NOT NULL,
        relevance_score DECIMAL(3,2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        FOREIGN KEY (hiring_post_id) REFERENCES hiring_posts(id) ON DELETE CASCADE
      );
    `);

    // 8. Add indexes for the junction table
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_lead_hiring_posts_lead_id ON lead_hiring_posts(lead_id);
      CREATE INDEX IF NOT EXISTS idx_lead_hiring_posts_hiring_post_id ON lead_hiring_posts(hiring_post_id);
    `);

    console.log('✅ Database schema setup completed!');
    console.log('📊 Created tables:');
    console.log('   - hiring_posts (for detailed job posting data)');
    console.log('   - company_leads (for aggregated company data)');
    console.log('   - lead_hiring_posts (junction table)');
    console.log('   - Updated leads table with new columns');
    console.log('   - Added 11 new lead sources');

  } catch (error) {
    console.error('❌ Database setup failed:', error);
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  try {
    await setupCrawlerDatabase();
    console.log('🎉 Crawler database setup completed successfully!');
  } catch (error) {
    console.error('💥 Setup failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main();
}