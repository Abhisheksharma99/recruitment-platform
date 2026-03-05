#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://recruitpro:Intruder%401973@148.113.196.149:5432/recruitment_platform";

const pool = new Pool({ connectionString });

async function setupMissingTables() {
  const client = await pool.connect();

  try {
    console.log('Setting up missing tables and columns...\n');

    // 1. Add missing columns to users table
    const userColumns = [
      { name: 'last_login', type: 'TIMESTAMP' },
      { name: 'failed_login_attempts', type: 'INTEGER DEFAULT 0' },
      { name: 'email_verified', type: 'BOOLEAN DEFAULT false' },
      { name: 'is_active', type: 'BOOLEAN DEFAULT true' },
      { name: 'must_change_password', type: 'BOOLEAN DEFAULT false' },
      { name: 'subscription', type: 'JSONB' },
      { name: 'company_id', type: 'VARCHAR(255)' },
    ];

    for (const col of userColumns) {
      const exists = await client.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'users' AND column_name = $1
        );
      `, [col.name]);

      if (!exists.rows[0].exists) {
        console.log(`Adding users.${col.name}...`);
        await client.query(`ALTER TABLE users ADD COLUMN ${col.name} ${col.type}`);
      } else {
        console.log(`users.${col.name} already exists`);
      }
    }

    // 2. Create login_attempts table
    const loginAttemptsExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'login_attempts'
      );
    `);

    if (!loginAttemptsExists.rows[0].exists) {
      console.log('\nCreating login_attempts table...');
      await client.query(`
        CREATE TABLE login_attempts (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          ip_address VARCHAR(255),
          user_agent TEXT,
          success BOOLEAN DEFAULT false,
          failure_reason VARCHAR(255),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX idx_login_attempts_email ON login_attempts(email);
        CREATE INDEX idx_login_attempts_created ON login_attempts(created_at);
      `);
      console.log('Created login_attempts table');
    } else {
      console.log('\nlogin_attempts table already exists');
    }

    // 3. Create candidate_upload_jobs table
    const uploadJobsExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'candidate_upload_jobs'
      );
    `);

    if (!uploadJobsExists.rows[0].exists) {
      console.log('\nCreating candidate_upload_jobs table...');
      await client.query(`
        CREATE TABLE candidate_upload_jobs (
          id VARCHAR(255) PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL,
          tenant_id VARCHAR(255),
          filename VARCHAR(255),
          file_size INTEGER,
          use_ai BOOLEAN DEFAULT false,
          status VARCHAR(50) DEFAULT 'queued',
          total_records INTEGER DEFAULT 0,
          processed_records INTEGER DEFAULT 0,
          successful_records INTEGER DEFAULT 0,
          failed_records INTEGER DEFAULT 0,
          error_message TEXT,
          errors JSONB,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          completed_at TIMESTAMP
        );

        CREATE INDEX idx_upload_jobs_user ON candidate_upload_jobs(user_id);
        CREATE INDEX idx_upload_jobs_status ON candidate_upload_jobs(status);
      `);
      console.log('Created candidate_upload_jobs table');
    } else {
      console.log('\ncandidate_upload_jobs table already exists');
    }

    // 4. Create candidate_activity_log table
    const activityLogExists = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'candidate_activity_log'
      );
    `);

    if (!activityLogExists.rows[0].exists) {
      console.log('\nCreating candidate_activity_log table...');
      await client.query(`
        CREATE TABLE candidate_activity_log (
          id SERIAL PRIMARY KEY,
          candidate_id VARCHAR(255) NOT NULL,
          activity_type VARCHAR(100) NOT NULL,
          description TEXT,
          metadata JSONB,
          performed_by VARCHAR(255),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX idx_activity_log_candidate ON candidate_activity_log(candidate_id);
        CREATE INDEX idx_activity_log_type ON candidate_activity_log(activity_type);
      `);
      console.log('Created candidate_activity_log table');
    } else {
      console.log('\ncandidate_activity_log table already exists');
    }

    console.log('\nAll missing tables and columns are set up.');

  } catch (error) {
    console.error('Setup failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

setupMissingTables();
