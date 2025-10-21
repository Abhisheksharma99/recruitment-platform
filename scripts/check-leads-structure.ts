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

async function checkLeadsStructure() {
  const client = await pool.connect()

  try {
    console.log('Checking leads table structure...')

    // Get table structure
    const result = await client.query(`
      SELECT
        column_name,
        data_type,
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'leads'
      ORDER BY ordinal_position
    `)

    console.log('\n📊 Leads Table Columns:')
    result.rows.forEach(row => {
      console.log(`- ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable})`)
    })

    // Check if leads table exists and has data
    const countResult = await client.query('SELECT COUNT(*) as count FROM leads')
    console.log(`\n📈 Total leads: ${countResult.rows[0].count}`)

    // Sample some leads to see actual structure
    const sampleResult = await client.query('SELECT * FROM leads LIMIT 3')
    console.log('\n📋 Sample leads:')
    console.log(JSON.stringify(sampleResult.rows, null, 2))

  } catch (error) {
    console.error('❌ Error checking leads structure:', error)
  } finally {
    client.release()
  }
}

async function main() {
  try {
    await checkLeadsStructure()
  } catch (error) {
    console.error('Failed to check leads structure:', error)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

if (require.main === module) {
  main()
}

export { checkLeadsStructure }