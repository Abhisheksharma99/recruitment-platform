#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function checkLeadSourcesStructure() {
  const client = await pool.connect();

  try {
    console.log('🔍 Checking lead_sources table structure...');

    // Check table structure
    const tableStructure = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'lead_sources'
      ORDER BY ordinal_position;
    `);

    console.log('\nCurrent lead_sources table structure:');
    tableStructure.rows.forEach(row => {
      console.log(`  ${row.column_name}: ${row.data_type} ${row.is_nullable === 'NO' ? 'NOT NULL' : 'NULL'} ${row.column_default ? `DEFAULT ${row.column_default}` : ''}`);
    });

    // Check existing data
    const dataCount = await client.query(`
      SELECT COUNT(*) as count FROM lead_sources;
    `);

    console.log(`\nExisting records: ${dataCount.rows[0].count}`);

    if (parseInt(dataCount.rows[0].count) > 0) {
      const sampleData = await client.query(`
        SELECT * FROM lead_sources LIMIT 3;
      `);

      console.log('\nSample data:');
      sampleData.rows.forEach((row, index) => {
        console.log(`  Record ${index + 1}:`, JSON.stringify(row, null, 2));
      });
    }

  } catch (error) {
    console.error('❌ Error checking structure:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

checkLeadSourcesStructure();