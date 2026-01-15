import { Pool } from 'pg'
import * as dotenv from 'dotenv'

dotenv.config()

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

async function migrateResumeAnalyses() {
  const client = await pool.connect()

  try {
    console.log('🔄 Starting resume_analyses table migration...')

    // Step 1: Create new table with correct schema (recruitpro will own this)
    console.log('📝 Creating new table with correct schema...')
    await client.query(`
      CREATE TABLE IF NOT EXISTS resume_analyses_new (
        id VARCHAR(255) PRIMARY KEY DEFAULT 'analysis_' || extract(epoch from now())::bigint || '_' || substr(md5(random()::text), 1, 6),
        user_id VARCHAR(255),
        organization_id VARCHAR(255),
        tenant_id VARCHAR(255),
        candidate_id VARCHAR(255),
        job_title VARCHAR(255),
        job_description TEXT,
        resume_text TEXT,
        resume_files JSONB,
        analysis_results JSONB,
        parsed_skills JSONB,
        education JSONB,
        experience JSONB,
        ai_summary TEXT,
        total_resumes INTEGER DEFAULT 0,
        average_score DECIMAL(5, 2) DEFAULT 0,
        best_match VARCHAR(255),
        tokens_used INTEGER DEFAULT 0,
        processing_time DECIMAL(10, 2) DEFAULT 0,
        status VARCHAR(50) DEFAULT 'completed',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)
    console.log('✅ New table created')

    // Step 2: Copy existing data (if any) from old table
    console.log('📋 Checking for existing data...')
    const countResult = await client.query('SELECT COUNT(*) as count FROM resume_analyses')
    const rowCount = parseInt(countResult.rows[0].count)
    console.log(`Found ${rowCount} existing rows`)

    if (rowCount > 0) {
      console.log('📦 Copying data from old table...')
      await client.query(`
        INSERT INTO resume_analyses_new (
          id, candidate_id, resume_text, parsed_skills, education,
          experience, ai_summary, created_at
        )
        SELECT
          id, candidate_id, resume_text, parsed_skills, education,
          experience, ai_summary, created_at
        FROM resume_analyses
      `)
      console.log('✅ Data copied successfully')
    }

    // Step 3: Drop the old table and rename new one
    console.log('🔄 Swapping tables...')
    await client.query('DROP TABLE resume_analyses')
    await client.query('ALTER TABLE resume_analyses_new RENAME TO resume_analyses')
    console.log('✅ Tables swapped successfully')

    // Step 4: Create indexes
    console.log('📑 Creating indexes...')
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_user_id ON resume_analyses(user_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_tenant_id ON resume_analyses(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_candidate_id ON resume_analyses(candidate_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_status ON resume_analyses(status);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_created_at ON resume_analyses(created_at DESC);
    `)
    console.log('✅ Indexes created')

    // Step 5: Verify schema
    console.log('\n📊 Final schema verification:')
    const schemaResult = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'resume_analyses'
      ORDER BY ordinal_position
    `)

    console.log('\nColumns in resume_analyses table:')
    schemaResult.rows.forEach(col => {
      console.log(`  - ${col.column_name} (${col.data_type})`)
    })

    // Verify ownership
    const ownerResult = await client.query(`
      SELECT tableowner FROM pg_tables WHERE tablename = 'resume_analyses'
    `)
    console.log(`\n✅ Table owner: ${ownerResult.rows[0].tableowner}`)

    console.log('\n🎉 Migration completed successfully!')

  } catch (error: any) {
    console.error('❌ Migration failed:', error.message)
    console.error('Details:', error)
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

// Run migration
migrateResumeAnalyses()
  .then(() => {
    console.log('✅ Done!')
    process.exit(0)
  })
  .catch((error) => {
    console.error('❌ Error:', error.message)
    process.exit(1)
  })
