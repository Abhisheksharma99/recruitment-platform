#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://neocodehub:neocodehubDB%401973@34.170.242.126:5432/neocodehub";

const pool = new Pool({
  connectionString,
});

async function addLeadEnhancementFields() {
  const client = await pool.connect();

  try {
    console.log('🔧 Adding lead enhancement fields...');

    // Check if fields already exist
    const checkFields = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'leads'
      AND column_name IN (
        'enhanced_data',
        'enhancement_score',
        'enhancement_confidence',
        'last_enhanced_at'
      )
    `);

    const existingFields = checkFields.rows.map(row => row.column_name);
    console.log('📊 Existing enhancement fields:', existingFields);

    // Add missing fields
    const fieldsToAdd = [
      { name: 'enhanced_data', type: 'JSONB' },
      { name: 'enhancement_score', type: 'INTEGER DEFAULT 0' },
      { name: 'enhancement_confidence', type: 'DECIMAL(3,2) DEFAULT 0.5' },
      { name: 'last_enhanced_at', type: 'TIMESTAMP' }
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
    console.log('📈 Creating indexes for enhancement fields...');

    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_leads_enhancement_score ON leads(enhancement_score)',
      'CREATE INDEX IF NOT EXISTS idx_leads_enhancement_confidence ON leads(enhancement_confidence)',
      'CREATE INDEX IF NOT EXISTS idx_leads_last_enhanced_at ON leads(last_enhanced_at)',
      'CREATE INDEX IF NOT EXISTS idx_leads_enhanced_data ON leads USING GIN(enhanced_data)',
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
        'enhanced_data',
        'enhancement_score',
        'enhancement_confidence',
        'last_enhanced_at'
      )
      ORDER BY column_name
    `);

    console.log('\n✅ Lead Enhancement Fields Added Successfully:');
    finalStructure.rows.forEach(row => {
      console.log(`   ${row.column_name}: ${row.data_type} (nullable: ${row.is_nullable}, default: ${row.column_default})`);
    });

  } catch (error) {
    console.error('❌ Error adding enhancement fields:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

addLeadEnhancementFields();