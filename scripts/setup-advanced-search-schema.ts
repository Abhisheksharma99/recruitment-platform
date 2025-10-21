import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  console.error('DATABASE_URL environment variable is not set')
  process.exit(1)
}

const pool = new Pool({
  connectionString,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
})

async function setupAdvancedSearchSchema() {
  const client = await pool.connect()

  try {
    console.log('Setting up advanced search schema...')

    // Create saved_searches table
    await client.query(`
      CREATE TABLE IF NOT EXISTS saved_searches (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        query TEXT NOT NULL DEFAULT '',
        filters JSONB NOT NULL DEFAULT '{}',
        search_type VARCHAR(50) NOT NULL DEFAULT 'fuzzy',
        created_by VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        is_public BOOLEAN DEFAULT false,
        use_count INTEGER DEFAULT 0,
        last_used_at TIMESTAMP WITH TIME ZONE,
        CONSTRAINT saved_searches_tenant_fk FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT saved_searches_user_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE(tenant_id, name, created_by)
      )
    `)

    // Create index for faster searches
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_saved_searches_tenant_public
      ON saved_searches(tenant_id, is_public)
    `)

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_saved_searches_tenant_user
      ON saved_searches(tenant_id, created_by)
    `)

    // Create search_usage table for tracking usage analytics
    await client.query(`
      CREATE TABLE IF NOT EXISTS search_usage (
        id VARCHAR(255) PRIMARY KEY DEFAULT 'usage_' || extract(epoch from now()) || '_' || substr(md5(random()::text), 1, 6),
        search_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255) NOT NULL,
        used_by VARCHAR(255) NOT NULL,
        used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        results_count INTEGER DEFAULT 0,
        execution_time_ms INTEGER DEFAULT 0,
        CONSTRAINT search_usage_search_fk FOREIGN KEY (search_id) REFERENCES saved_searches(id) ON DELETE CASCADE,
        CONSTRAINT search_usage_tenant_fk FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        CONSTRAINT search_usage_user_fk FOREIGN KEY (used_by) REFERENCES users(id) ON DELETE CASCADE
      )
    `)

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_search_usage_search_id
      ON search_usage(search_id)
    `)

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_search_usage_tenant_user
      ON search_usage(tenant_id, used_by)
    `)

    // Create lead_search_indexes table for enhanced search performance
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_search_indexes (
        lead_id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        search_vector tsvector,
        fuzzy_tokens TEXT[],
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT lead_search_indexes_lead_fk FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        CONSTRAINT lead_search_indexes_tenant_fk FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `)

    // Create GIN index for full-text search
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_lead_search_vector
      ON lead_search_indexes USING GIN(search_vector)
    `)

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_lead_fuzzy_tokens
      ON lead_search_indexes USING GIN(fuzzy_tokens)
    `)

    // Create function to update search indexes
    await client.query(`
      CREATE OR REPLACE FUNCTION update_lead_search_index()
      RETURNS TRIGGER AS $$
      BEGIN
        INSERT INTO lead_search_indexes (lead_id, tenant_id, search_vector, fuzzy_tokens, updated_at)
        VALUES (
          NEW.id,
          NEW.tenant_id,
          to_tsvector('english',
            COALESCE(NEW.company_name, '') || ' ' ||
            COALESCE(NEW.contact_name, '') || ' ' ||
            COALESCE(NEW.contact_email, '') || ' ' ||
            COALESCE(NEW.industry, '') || ' ' ||
            COALESCE(NEW.location, '') || ' ' ||
            COALESCE(NEW.company_description, '') || ' ' ||
            COALESCE(NEW.notes, '')
          ),
          ARRAY[
            LOWER(COALESCE(NEW.company_name, '')),
            LOWER(COALESCE(NEW.contact_name, '')),
            LOWER(COALESCE(NEW.contact_email, '')),
            LOWER(COALESCE(NEW.industry, '')),
            LOWER(COALESCE(NEW.location, ''))
          ],
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (lead_id)
        DO UPDATE SET
          search_vector = EXCLUDED.search_vector,
          fuzzy_tokens = EXCLUDED.fuzzy_tokens,
          updated_at = EXCLUDED.updated_at;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `)

    // Create trigger to automatically update search indexes
    await client.query(`
      DROP TRIGGER IF EXISTS trigger_update_lead_search_index ON leads;
      CREATE TRIGGER trigger_update_lead_search_index
        AFTER INSERT OR UPDATE ON leads
        FOR EACH ROW
        EXECUTE FUNCTION update_lead_search_index();
    `)

    // Create search_analytics table for tracking search performance and insights
    await client.query(`
      CREATE TABLE IF NOT EXISTS search_analytics (
        id VARCHAR(255) PRIMARY KEY DEFAULT 'analytics_' || extract(epoch from now()) || '_' || substr(md5(random()::text), 1, 6),
        tenant_id VARCHAR(255) NOT NULL,
        search_date DATE NOT NULL,
        total_searches INTEGER DEFAULT 0,
        unique_users INTEGER DEFAULT 0,
        avg_results_per_search DECIMAL(10,2) DEFAULT 0,
        avg_execution_time_ms DECIMAL(10,2) DEFAULT 0,
        most_common_filters JSONB DEFAULT '{}',
        most_searched_terms TEXT[],
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT search_analytics_tenant_fk FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        UNIQUE(tenant_id, search_date)
      )
    `)

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_search_analytics_tenant_date
      ON search_analytics(tenant_id, search_date)
    `)

    // Populate search indexes for existing leads
    console.log('Populating search indexes for existing leads...')
    await client.query(`
      INSERT INTO lead_search_indexes (lead_id, tenant_id, search_vector, fuzzy_tokens)
      SELECT
        l.id,
        l.tenant_id,
        to_tsvector('english',
          COALESCE(l.company_name, '') || ' ' ||
          COALESCE(l.contact_name, '') || ' ' ||
          COALESCE(l.contact_email, '') || ' ' ||
          COALESCE(l.industry, '') || ' ' ||
          COALESCE(l.location, '') || ' ' ||
          COALESCE(l.company_description, '') || ' ' ||
          COALESCE(l.notes, '')
        ),
        ARRAY[
          LOWER(COALESCE(l.company_name, '')),
          LOWER(COALESCE(l.contact_name, '')),
          LOWER(COALESCE(l.contact_email, '')),
          LOWER(COALESCE(l.industry, '')),
          LOWER(COALESCE(l.location, ''))
        ]
      FROM leads l
      WHERE NOT EXISTS (
        SELECT 1 FROM lead_search_indexes lsi WHERE lsi.lead_id = l.id
      )
      ON CONFLICT (lead_id) DO NOTHING;
    `)

    console.log('✅ Advanced search schema setup completed successfully!')

    // Display summary
    const stats = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM saved_searches) as saved_searches_count,
        (SELECT COUNT(*) FROM search_usage) as search_usage_count,
        (SELECT COUNT(*) FROM lead_search_indexes) as indexed_leads_count
    `)

    console.log('\n📊 Schema Statistics:')
    console.log(`- Saved searches: ${stats.rows[0].saved_searches_count}`)
    console.log(`- Search usage records: ${stats.rows[0].search_usage_count}`)
    console.log(`- Indexed leads: ${stats.rows[0].indexed_leads_count}`)

  } catch (error) {
    console.error('❌ Error setting up advanced search schema:', error)
    throw error
  } finally {
    client.release()
  }
}

async function main() {
  try {
    await setupAdvancedSearchSchema()
    console.log('\n🎉 Advanced search system is ready!')
  } catch (error) {
    console.error('Failed to setup advanced search schema:', error)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

if (require.main === module) {
  main()
}

export { setupAdvancedSearchSchema }