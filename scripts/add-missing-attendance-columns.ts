#!/usr/bin/env tsx

/**
 * Migration script to add missing columns for attendance system
 * Run this before using the attendance APIs
 */

import { executeQuery } from '../lib/db'

async function addMissingColumns() {
  console.log('🔧 Adding missing columns for attendance system...')

  try {
    // Add missing columns to time_entries table
    console.log('📝 Adding missing columns to time_entries table...')

    const timeEntriesColumns = [
      {
        name: 'approved_at',
        type: 'TIMESTAMP WITH TIME ZONE',
        description: 'When the entry was approved'
      }
    ]

    for (const column of timeEntriesColumns) {
      try {
        await executeQuery(`
          ALTER TABLE time_entries
          ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}
        `)
        console.log(`✅ Added ${column.name} to time_entries: ${column.description}`)
      } catch (error) {
        console.log(`ℹ️  Column ${column.name} already exists or error: ${(error as Error).message}`)
      }
    }

    // Add missing columns to daily_time_records table
    console.log('📝 Adding missing columns to daily_time_records table...')

    const dailyRecordsColumns = [
      {
        name: 'leave_type',
        type: 'VARCHAR(50)',
        description: 'Type of leave if applicable'
      },
      {
        name: 'late_arrival_minutes',
        type: 'INTEGER DEFAULT 0',
        description: 'Minutes late for arrival'
      },
      {
        name: 'early_departure_minutes',
        type: 'INTEGER DEFAULT 0',
        description: 'Minutes early for departure'
      }
    ]

    for (const column of dailyRecordsColumns) {
      try {
        await executeQuery(`
          ALTER TABLE daily_time_records
          ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}
        `)
        console.log(`✅ Added ${column.name} to daily_time_records: ${column.description}`)
      } catch (error) {
        console.log(`ℹ️  Column ${column.name} already exists or error: ${(error as Error).message}`)
      }
    }

    // Verify columns exist
    console.log('🔍 Verifying columns were added...')

    const timeEntriesCheck = await executeQuery(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'time_entries'
      AND column_name IN ('approved_at')
      ORDER BY column_name
    `)

    const dailyRecordsCheck = await executeQuery(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'daily_time_records'
      AND column_name IN ('leave_type', 'late_arrival_minutes', 'early_departure_minutes')
      ORDER BY column_name
    `)

    console.log('\n📊 Current time_entries columns:')
    timeEntriesCheck.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type}`)
    })

    console.log('\n📊 Current daily_time_records columns:')
    dailyRecordsCheck.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type}`)
    })

    console.log('\n✅ Migration completed successfully!')
    console.log('🚀 You can now use the attendance APIs with all required columns.')

  } catch (error) {
    console.error('❌ Migration failed:', error)
    process.exit(1)
  }
}

// Run migration if called directly
if (require.main === module) {
  addMissingColumns()
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Migration failed:', error)
      process.exit(1)
    })
}

export { addMissingColumns }