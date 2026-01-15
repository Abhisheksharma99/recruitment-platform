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

    // Check if user_id column exists
    const checkColumn = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'resume_analyses'
      AND column_name = 'user_id'
    `)

    if (checkColumn.rows.length === 0) {
      console.log('📝 Adding missing columns to resume_analyses table...')

      // Add new columns
      await client.query(`
        ALTER TABLE resume_analyses
        ADD COLUMN IF NOT EXISTS user_id VARCHAR(255),
        ADD COLUMN IF NOT EXISTS organization_id VARCHAR(255),
        ADD COLUMN IF NOT EXISTS tenant_id VARCHAR(255),
        ADD COLUMN IF NOT EXISTS job_title VARCHAR(255),
        ADD COLUMN IF NOT EXISTS job_description TEXT,
        ADD COLUMN IF NOT EXISTS resume_files JSONB,
        ADD COLUMN IF NOT EXISTS analysis_results JSONB,
        ADD COLUMN IF NOT EXISTS total_resumes INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS average_score DECIMAL(5, 2) DEFAULT 0,
        ADD COLUMN IF NOT EXISTS best_match VARCHAR(255),
        ADD COLUMN IF NOT EXISTS tokens_used INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS processing_time DECIMAL(10, 2) DEFAULT 0,
        ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'completed',
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      `)

      console.log('✅ Columns added successfully')

      // Create indexes for better query performance
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_resume_analyses_user_id ON resume_analyses(user_id);
        CREATE INDEX IF NOT EXISTS idx_resume_analyses_tenant_id ON resume_analyses(tenant_id);
        CREATE INDEX IF NOT EXISTS idx_resume_analyses_status ON resume_analyses(status);
        CREATE INDEX IF NOT EXISTS idx_resume_analyses_created_at ON resume_analyses(created_at DESC);
      `)

      console.log('✅ Indexes created successfully')

    } else {
      console.log('✅ user_id column already exists, no migration needed')
    }

    // Verify the schema
    const columns = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'resume_analyses'
      ORDER BY ordinal_position
    `)

    console.log('\n📊 Current resume_analyses table schema:')
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}`)
    })

    console.log('\n🎉 Migration completed successfully!')

  } catch (error) {
    console.error('❌ Migration failed:', error)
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
    console.error('❌ Error:', error)
    process.exit(1)
  })
