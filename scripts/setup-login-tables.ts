#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://recruitpro:Intruder%401973@148.113.196.149:5432/recruitment_platform";

const pool = new Pool({ connectionString });

async function setupLoginTables() {
  const client = await pool.connect();

  try {
    console.log('Setting up missing login-related tables and columns...\n');

    // 1. Create rate_limit_attempts table
    const rlExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'rate_limit_attempts'
      );
    `);

    if (!rlExists.rows[0].exists) {
      console.log('Creating rate_limit_attempts table...');
      await client.query(`
        CREATE TABLE rate_limit_attempts (
          id SERIAL PRIMARY KEY,
          key VARCHAR(255) NOT NULL,
          type VARCHAR(50) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          success BOOLEAN DEFAULT false,
          blocked_until TIMESTAMP
        );

        CREATE INDEX idx_rate_limit_key_type ON rate_limit_attempts(key, type);
        CREATE INDEX idx_rate_limit_created ON rate_limit_attempts(created_at);
        CREATE INDEX idx_rate_limit_blocked ON rate_limit_attempts(blocked_until);
      `);
      console.log('Created rate_limit_attempts table\n');
    } else {
      console.log('rate_limit_attempts table already exists\n');
    }

    // 2. Create user_permissions table
    const upExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'user_permissions'
      );
    `);

    if (!upExists.rows[0].exists) {
      console.log('Creating user_permissions table...');
      await client.query(`
        CREATE TABLE user_permissions (
          id SERIAL PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL,
          permission VARCHAR(255) NOT NULL,
          granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, permission)
        );

        CREATE INDEX idx_user_permissions_user_id ON user_permissions(user_id);
      `);
      console.log('Created user_permissions table\n');
    } else {
      console.log('user_permissions table already exists\n');
    }

    console.log('\nAll login tables are set up.');

  } catch (error) {
    console.error('Setup failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

setupLoginTables();
