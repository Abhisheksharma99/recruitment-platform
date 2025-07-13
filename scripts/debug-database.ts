// scripts/create-logging-tables.ts
// Run with: npx tsx scripts/create-logging-tables.ts

import { Pool } from 'pg'

const DATABASE_URL = "postgresql://neocodehub:neocodehubDB%401973@34.46.83.84:5432/neocodehub"

const pool = new Pool({
  connectionString: DATABASE_URL,
})

async function executeQuery(text: string, params?: any[]) {
  const client = await pool.connect()
  try {
    const result = await client.query(text, params)
    return result
  } finally {
    client.release()
  }
}

async function createLoggingTables() {
  try {
    console.log('🔧 CREATING LOGGING TABLES FOR SUPER ADMIN FEATURES')
    console.log('='.repeat(60))

    // Create password_changes table
    console.log('📊 Creating password_changes table...')
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS password_changes (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        changed_by_user_id VARCHAR(255) NOT NULL,
        changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        ip_address VARCHAR(45),
        user_agent TEXT,
        change_type VARCHAR(50) DEFAULT 'self_change', -- 'self_change' or 'admin_change'
        metadata JSONB,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `)
    console.log('✅ password_changes table created')

    // Create user_creation_log table
    console.log('📊 Creating user_creation_log table...')
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS user_creation_log (
        id SERIAL PRIMARY KEY,
        created_user_id VARCHAR(255) NOT NULL,
        created_by_user_id VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        ip_address VARCHAR(45),
        user_agent TEXT,
        metadata JSONB,
        FOREIGN KEY (created_user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `)
    console.log('✅ user_creation_log table created')

    // Add password_changed_at column to users table if it doesn't exist
    console.log('📊 Adding password_changed_at column to users table...')
    try {
      await executeQuery(`
        ALTER TABLE users 
        ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP WITH TIME ZONE
      `)
      console.log('✅ password_changed_at column added to users table')
    } catch (error) {
      console.log('⚠️  password_changed_at column may already exist')
    }

    // Create indexes for better performance
    console.log('📊 Creating indexes...')
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_password_changes_user_id ON password_changes(user_id);
    `)
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_password_changes_changed_by ON password_changes(changed_by_user_id);
    `)
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_password_changes_changed_at ON password_changes(changed_at);
    `)
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_user_creation_log_created_user ON user_creation_log(created_user_id);
    `)
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_user_creation_log_created_by ON user_creation_log(created_by_user_id);
    `)
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_user_creation_log_created_at ON user_creation_log(created_at);
    `)
    console.log('✅ Indexes created')

    // Verify tables exist
    console.log('📊 Verifying tables...')
    const tables = await executeQuery(`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      AND tablename IN ('password_changes', 'user_creation_log')
      ORDER BY tablename
    `)

    console.log('\n📋 CREATED TABLES:')
    tables.rows.forEach(table => {
      console.log(`   ✅ ${table.tablename}`)
    })

    // Show table structures
    console.log('\n📊 TABLE STRUCTURES:')
    
    console.log('\n🔑 password_changes:')
    const passwordChangesStructure = await executeQuery(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'password_changes' 
      ORDER BY ordinal_position
    `)
    passwordChangesStructure.rows.forEach(col => {
      console.log(`   - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : ''}`)
    })

    console.log('\n👤 user_creation_log:')
    const userCreationStructure = await executeQuery(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'user_creation_log' 
      ORDER BY ordinal_position
    `)
    userCreationStructure.rows.forEach(col => {
      console.log(`   - ${col.column_name}: ${col.data_type} ${col.is_nullable === 'NO' ? 'NOT NULL' : ''}`)
    })

    console.log('\n🎉 LOGGING TABLES SETUP COMPLETE!')
    console.log('\n📋 WHAT THESE TABLES DO:')
    console.log('   📝 password_changes: Logs all password changes (self and admin)')
    console.log('   👤 user_creation_log: Logs when super admin creates new users')
    console.log('   🔍 Both tables include IP, user agent, and metadata for auditing')
    console.log('\n✅ Super admin features are now ready to use!')

  } catch (error) {
    console.error('💥 Error creating logging tables:', error)
  } finally {
    await pool.end()
  }
}

createLoggingTables()