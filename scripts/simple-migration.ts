#!/usr/bin/env npx tsx

import * as dotenv from 'dotenv'
dotenv.config()

import { executeQuery } from "../lib/db"

async function runMigration() {
  console.log("🗄️  Running enhanced audit logs table migration...")

  try {
    // First, create the basic table if it doesn't exist
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id VARCHAR(255) PRIMARY KEY,
        timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        action VARCHAR(100) NOT NULL,
        by_user VARCHAR(255),
        user_name VARCHAR(255),
        tenant_id VARCHAR(255),
        company_name VARCHAR(255),
        details JSONB,
        ip_address VARCHAR(45),
        user_agent TEXT,
        severity VARCHAR(20) DEFAULT 'low',
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `)

    console.log("✅ Base table created/verified")

    // Add new columns one by one
    const newColumns = [
      { name: 'http_method', type: 'VARCHAR(10)' },
      { name: 'endpoint', type: 'TEXT' },
      { name: 'request_body', type: 'JSONB' },
      { name: 'response_status', type: 'INTEGER' },
      { name: 'response_body', type: 'JSONB' },
      { name: 'duration_ms', type: 'INTEGER' },
      { name: 'error_details', type: 'JSONB' },
      { name: 'session_id', type: 'VARCHAR(255)' },
      { name: 'source', type: 'VARCHAR(50) DEFAULT \'web\'' },
      { name: 'geo_country', type: 'VARCHAR(2)' },
      { name: 'geo_city', type: 'VARCHAR(100)' },
      { name: 'device_type', type: 'VARCHAR(50)' },
      { name: 'browser', type: 'VARCHAR(100)' },
      { name: 'os', type: 'VARCHAR(100)' },
      { name: 'referrer', type: 'TEXT' },
      { name: 'api_version', type: 'VARCHAR(20)' },
      { name: 'transaction_id', type: 'VARCHAR(255)' },
      { name: 'tags', type: 'VARCHAR(255)[]' }
    ]

    for (const column of newColumns) {
      try {
        await executeQuery(`
          ALTER TABLE audit_logs
          ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}
        `)
        console.log(`  ✅ Added column: ${column.name}`)
      } catch (error) {
        if (error.message.includes('already exists')) {
          console.log(`  ⚪ Column already exists: ${column.name}`)
        } else {
          console.error(`  ❌ Failed to add column ${column.name}:`, error.message)
        }
      }
    }

    // Create indexes
    console.log("📑 Creating indexes...")
    const indexes = [
      { name: 'idx_audit_logs_timestamp', columns: 'timestamp' },
      { name: 'idx_audit_logs_user', columns: 'by_user' },
      { name: 'idx_audit_logs_tenant', columns: 'tenant_id' },
      { name: 'idx_audit_logs_action', columns: 'action' },
      { name: 'idx_audit_logs_severity', columns: 'severity' },
      { name: 'idx_audit_logs_endpoint', columns: 'endpoint' },
      { name: 'idx_audit_logs_http_method', columns: 'http_method' },
      { name: 'idx_audit_logs_response_status', columns: 'response_status' },
      { name: 'idx_audit_logs_session_id', columns: 'session_id' }
    ]

    for (const index of indexes) {
      try {
        await executeQuery(`
          CREATE INDEX IF NOT EXISTS ${index.name} ON audit_logs(${index.columns})
        `)
        console.log(`  ✅ Created index: ${index.name}`)
      } catch (error) {
        console.error(`  ❌ Failed to create index ${index.name}:`, error.message)
      }
    }

    // Create composite indexes
    const compositeIndexes = [
      { name: 'idx_audit_logs_tenant_timestamp', columns: 'tenant_id, timestamp DESC' },
      { name: 'idx_audit_logs_user_timestamp', columns: 'by_user, timestamp DESC' },
      { name: 'idx_audit_logs_action_timestamp', columns: 'action, timestamp DESC' }
    ]

    for (const index of compositeIndexes) {
      try {
        await executeQuery(`
          CREATE INDEX IF NOT EXISTS ${index.name} ON audit_logs(${index.columns})
        `)
        console.log(`  ✅ Created composite index: ${index.name}`)
      } catch (error) {
        console.error(`  ❌ Failed to create composite index ${index.name}:`, error.message)
      }
    }

    console.log("🎉 Migration completed successfully!")

    // Show table structure
    const columns = await executeQuery(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'audit_logs'
      ORDER BY ordinal_position
    `)

    console.log(`\n📊 Table structure (${columns.rows.length} columns):`)
    columns.rows.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type}${col.is_nullable === 'NO' ? ' NOT NULL' : ''}`)
    })

  } catch (error) {
    console.error("❌ Migration failed:", error)
    throw error
  }
}

if (require.main === module) {
  runMigration().catch(console.error)
}

export { runMigration }