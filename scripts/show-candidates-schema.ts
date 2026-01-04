#!/usr/bin/env npx tsx

import * as dotenv from 'dotenv'
dotenv.config()

import { executeQuery } from "../lib/db"

async function showCandidatesSchema() {
  console.log("📊 Candidates table schema:")

  try {
    const result = await executeQuery(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'candidates'
      ORDER BY ordinal_position
    `)

    result.rows.forEach((col: any) => {
      console.log(`  ${col.column_name}: ${col.data_type}${col.is_nullable === 'NO' ? ' NOT NULL' : ''}${col.column_default ? ` DEFAULT ${col.column_default}` : ''}`)
    })

    console.log(`\nTotal columns: ${result.rows.length}`)
    process.exit(0)
  } catch (error) {
    console.error("Error:", error)
    process.exit(1)
  }
}

showCandidatesSchema()
