#!/usr/bin/env npx tsx

import * as dotenv from 'dotenv'
dotenv.config()

import { executeQuery } from "../lib/db"

async function addCandidateResumeColumns() {
  console.log("🗄️  Adding resume columns to candidates table...")

  try {
    // Check if candidates table exists
    const tableCheck = await executeQuery(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'candidates'
      ) as exists
    `)

    if (!tableCheck.rows[0].exists) {
      console.log("❌ Candidates table does not exist!")
      return
    }

    console.log("✅ Candidates table found")

    // Add resume_file_id column if it doesn't exist
    const columnsToAdd = [
      {
        name: 'resume_file_id',
        type: 'VARCHAR(255)',
        description: 'Cloudinary public ID for resume file'
      }
    ]

    for (const column of columnsToAdd) {
      try {
        await executeQuery(`
          ALTER TABLE candidates
          ADD COLUMN IF NOT EXISTS ${column.name} ${column.type}
        `)
        console.log(`  ✅ Added column: ${column.name} - ${column.description}`)
      } catch (error: any) {
        if (error.message && error.message.includes('already exists')) {
          console.log(`  ⚪ Column already exists: ${column.name}`)
        } else {
          console.error(`  ❌ Failed to add column ${column.name}:`, error.message)
        }
      }
    }

    // Verify columns
    console.log("\n📊 Verifying candidates table structure...")
    const columns = await executeQuery(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'candidates'
      AND column_name IN ('resume_url', 'resume_file_id')
      ORDER BY column_name
    `)

    if (columns.rows.length > 0) {
      console.log("Resume-related columns:")
      columns.rows.forEach((col: any) => {
        console.log(`  - ${col.column_name}: ${col.data_type}${col.is_nullable === 'NO' ? ' NOT NULL' : ''}`)
      })
    } else {
      console.log("⚠️  No resume columns found. Checking if resume_url exists...")

      // Check if resume_url exists, if not, add it too
      try {
        await executeQuery(`
          ALTER TABLE candidates
          ADD COLUMN IF NOT EXISTS resume_url TEXT
        `)
        console.log("  ✅ Added resume_url column")
      } catch (error: any) {
        console.error("  ❌ Failed to add resume_url:", error.message)
      }
    }

    console.log("\n🎉 Migration completed successfully!")

  } catch (error) {
    console.error("❌ Migration failed:", error)
    throw error
  }
}

if (require.main === module) {
  addCandidateResumeColumns()
    .then(() => {
      console.log("✅ Done!")
      process.exit(0)
    })
    .catch((error) => {
      console.error("❌ Error:", error)
      process.exit(1)
    })
}

export { addCandidateResumeColumns }
