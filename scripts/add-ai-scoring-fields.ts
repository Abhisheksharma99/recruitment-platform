#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function addAIScoringFields() {
  const client = await pool.connect();

  try {
    console.log('🔧 Adding AI scoring fields to leads table...');

    // Check if fields already exist
    const checkFields = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'leads'
      AND column_name IN (
        'quality_score',
        'match_score',
        'hiring_likelihood',
        'decision_maker_confidence',
        'budget_estimate',
        'priority',
        'ai_analysis'
      )
    `);

    const existingFields = checkFields.rows.map(row => row.column_name);
    console.log('📊 Existing AI scoring fields:', existingFields);

    // Add missing fields
    const fieldsToAdd = [
      { name: 'quality_score', type: 'INTEGER DEFAULT 50' },
      { name: 'match_score', type: 'INTEGER DEFAULT 50' },
      { name: 'hiring_likelihood', type: 'DECIMAL(3,2) DEFAULT 0.5' },
      { name: 'decision_maker_confidence', type: 'DECIMAL(3,2) DEFAULT 0.5' },
      { name: 'budget_estimate', type: 'VARCHAR(100)' },
      { name: 'priority', type: 'VARCHAR(20) DEFAULT \'medium\'' },
      { name: 'ai_analysis', type: 'JSONB' }
    ];

    for (const field of fieldsToAdd) {
      if (!existingFields.includes(field.name)) {
        console.log(`➕ Adding field: ${field.name}`);
        await client.query(`
          ALTER TABLE leads
          ADD COLUMN ${field.name} ${field.type}
        `);
      } else {
        console.log(`✅ Field already exists: ${field.name}`);
      }
    }

    // Create indexes for better performance
    console.log('📈 Creating indexes for AI scoring fields...');

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_leads_quality_score ON leads(quality_score)',
      'CREATE INDEX IF NOT EXISTS idx_leads_match_score ON leads(match_score)',
      'CREATE INDEX IF NOT EXISTS idx_leads_hiring_likelihood ON leads(hiring_likelihood)',
      'CREATE INDEX IF NOT EXISTS idx_leads_priority ON leads(priority)',
    ];

    for (const indexQuery of indexes) {
      await client.query(indexQuery);
    }

    // Verify the table structure
    const finalStructure = await client.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'leads'
      AND column_name IN (
        'quality_score',
        'match_score',
        'hiring_likelihood',
        'decision_maker_confidence',
        'budget_estimate',
        'priority',
        'ai_analysis'
      )
      ORDER BY column_name
    `);

    console.log('\n✅ AI Scoring Fields Added Successfully:');
    finalStructure.rows.forEach(row => {
      console.log(`   ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable}, default: ${row.column_default})`);
    });

  } catch (error) {
    console.error('❌ Error adding AI scoring fields:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

addAIScoringFields();