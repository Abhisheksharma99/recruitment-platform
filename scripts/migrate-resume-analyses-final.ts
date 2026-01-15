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

    // Step 1: Create new table with correct schema
    console.log('📝 Creating resume_analyses_new table...')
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
    console.log('✅ New table created (owned by recruitpro)')

    // Step 2: Copy data from old table (if any)
    const countResult = await client.query('SELECT COUNT(*) as count FROM resume_analyses')
    const rowCount = parseInt(countResult.rows[0].count)
    console.log(`📋 Found ${rowCount} rows in old table`)

    if (rowCount > 0) {
      console.log('📦 Copying data...')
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
      console.log('✅ Data copied')
    }

    // Step 3: Create indexes on new table
    console.log('📑 Creating indexes...')
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_new_user_id ON resume_analyses_new(user_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_new_tenant_id ON resume_analyses_new(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_new_candidate_id ON resume_analyses_new(candidate_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_new_status ON resume_analyses_new(status);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_new_created_at ON resume_analyses_new(created_at DESC);
    `)
    console.log('✅ Indexes created')

    console.log('\n' + '='.repeat(70))
    console.log('⚠️  MANUAL STEP REQUIRED')
    console.log('='.repeat(70))
    console.log('\nThe new table "resume_analyses_new" has been created successfully.')
    console.log('To complete the migration, run this SQL on your remote server:\n')
    console.log('  DROP TABLE resume_analyses CASCADE;')
    console.log('  ALTER TABLE resume_analyses_new RENAME TO resume_analyses;')
    console.log('\nOr run this command from your terminal:\n')
    console.log('  echo "DROP TABLE resume_analyses CASCADE; ALTER TABLE resume_analyses_new RENAME TO resume_analyses;" | psql "postgresql://postgres:YOUR_POSTGRES_PASSWORD@localhost:5433/recruitment_platform"\n')
    console.log('='.repeat(70))

    // Verify new table schema
    const schemaResult = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'resume_analyses_new'
      ORDER BY ordinal_position
    `)

    console.log('\n📊 New table schema:')
    schemaResult.rows.forEach(col => {
      console.log(`  ✓ ${col.column_name} (${col.data_type})`)
    })

    console.log('\n✅ Migration preparation complete!')

  } catch (error: any) {
    console.error('❌ Migration failed:', error.message)
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

migrateResumeAnalyses()
  .then(() => process.exit(0))
  .catch(() => process.exit(1))
