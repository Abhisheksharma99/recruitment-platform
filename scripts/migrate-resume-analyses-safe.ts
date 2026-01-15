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

    // Check current columns
    const currentColumns = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'resume_analyses'
      ORDER BY ordinal_position
    `)

    console.log('📊 Current columns:', currentColumns.rows.map(r => r.column_name).join(', '))

    // List of columns to add with their definitions
    const columnsToAdd = [
      { name: 'user_id', definition: 'VARCHAR(255)' },
      { name: 'organization_id', definition: 'VARCHAR(255)' },
      { name: 'tenant_id', definition: 'VARCHAR(255)' },
      { name: 'job_title', definition: 'VARCHAR(255)' },
      { name: 'job_description', definition: 'TEXT' },
      { name: 'resume_files', definition: 'JSONB' },
      { name: 'analysis_results', definition: 'JSONB' },
      { name: 'total_resumes', definition: 'INTEGER DEFAULT 0' },
      { name: 'average_score', definition: 'DECIMAL(5, 2) DEFAULT 0' },
      { name: 'best_match', definition: 'VARCHAR(255)' },
      { name: 'tokens_used', definition: 'INTEGER DEFAULT 0' },
      { name: 'processing_time', definition: 'DECIMAL(10, 2) DEFAULT 0' },
      { name: 'status', definition: 'VARCHAR(50) DEFAULT \'completed\'' },
      { name: 'updated_at', definition: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP' }
    ]

    const existingColumns = new Set(currentColumns.rows.map(r => r.column_name))

    // Add columns one by one
    for (const col of columnsToAdd) {
      if (!existingColumns.has(col.name)) {
        try {
          console.log(`  Adding column: ${col.name}...`)
          await client.query(`ALTER TABLE resume_analyses ADD COLUMN ${col.name} ${col.definition}`)
          console.log(`  ✅ Added ${col.name}`)
        } catch (error: any) {
          console.error(`  ❌ Failed to add ${col.name}:`, error.message)
        }
      } else {
        console.log(`  ⏭️  Column ${col.name} already exists`)
      }
    }

    // Create indexes
    const indexes = [
      { name: 'idx_resume_analyses_user_id', definition: 'CREATE INDEX IF NOT EXISTS idx_resume_analyses_user_id ON resume_analyses(user_id)' },
      { name: 'idx_resume_analyses_tenant_id', definition: 'CREATE INDEX IF NOT EXISTS idx_resume_analyses_tenant_id ON resume_analyses(tenant_id)' },
      { name: 'idx_resume_analyses_status', definition: 'CREATE INDEX IF NOT EXISTS idx_resume_analyses_status ON resume_analyses(status)' },
      { name: 'idx_resume_analyses_created_at', definition: 'CREATE INDEX IF NOT EXISTS idx_resume_analyses_created_at ON resume_analyses(created_at DESC)' }
    ]

    console.log('\n📑 Creating indexes...')
    for (const idx of indexes) {
      try {
        await client.query(idx.definition)
        console.log(`  ✅ Created ${idx.name}`)
      } catch (error: any) {
        console.error(`  ❌ Failed to create ${idx.name}:`, error.message)
      }
    }

    // Verify the final schema
    const finalColumns = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'resume_analyses'
      ORDER BY ordinal_position
    `)

    console.log('\n📊 Final resume_analyses table schema:')
    finalColumns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}`)
    })

    console.log('\n🎉 Migration completed!')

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
