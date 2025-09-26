// app/api/admin/migrate-attendance/route.ts - Migration API for attendance columns
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Add missing columns for attendance system
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Attendance Migration API Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log('🔧 Adding missing columns for attendance system...')

    const results = []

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
        results.push(`✅ Added ${column.name} to time_entries: ${column.description}`)
        console.log(`✅ Added ${column.name} to time_entries: ${column.description}`)
      } catch (error) {
        const message = `ℹ️  Column ${column.name} already exists or error: ${(error as Error).message}`
        results.push(message)
        console.log(message)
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
        results.push(`✅ Added ${column.name} to daily_time_records: ${column.description}`)
        console.log(`✅ Added ${column.name} to daily_time_records: ${column.description}`)
      } catch (error) {
        const message = `ℹ️  Column ${column.name} already exists or error: ${(error as Error).message}`
        results.push(message)
        console.log(message)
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

    const verification = {
      timeEntriesColumns: timeEntriesCheck.rows,
      dailyRecordsColumns: dailyRecordsCheck.rows
    }

    console.log('✅ Migration completed successfully!')

    return NextResponse.json({
      success: true,
      message: "Attendance system migration completed successfully",
      results,
      verification,
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('❌ Migration failed:', error)
    const dbError = error as Error

    return NextResponse.json({
      error: "Migration failed",
      code: "MIGRATION_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}