import { Pool } from 'pg'
import * as dotenv from 'dotenv'

dotenv.config()

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
})

async function createViewWorkaround() {
  const client = await pool.connect()

  try {
    console.log('🔄 Creating view workaround for resume_analyses...')

    // Drop the view if it exists (recruitpro can drop views it owns)
    try {
      await client.query('DROP VIEW IF EXISTS resume_analyses_view CASCADE')
      console.log('✅ Dropped old view (if existed)')
    } catch (e) {
      // Ignore if doesn't exist
    }

    // Create a view pointing to the new table
    await client.query(`
      CREATE OR REPLACE VIEW resume_analyses_view AS
      SELECT * FROM resume_analyses_new
    `)
    console.log('✅ Created view: resume_analyses_view')

    console.log('\n' + '='.repeat(70))
    console.log('⚠️  TEMPORARY WORKAROUND ACTIVE')
    console.log('='.repeat(70))
    console.log('\nYour application can now use the new table via the view.')
    console.log('\nTo complete the permanent migration, run on your remote server:')
    console.log('\n  sudo -u postgres psql -d recruitment_platform << EOF')
    console.log('  DROP TABLE resume_analyses CASCADE;')
    console.log('  ALTER TABLE resume_analyses_new RENAME TO resume_analyses;')
    console.log('  EOF')
    console.log('\n' + '='.repeat(70))

  } catch (error: any) {
    console.error('❌ Failed:', error.message)
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

createViewWorkaround()
  .then(() => process.exit(0))
  .catch(() => process.exit(1))
