#!/usr/bin/env npx tsx

import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/recruitment_platform";

const pool = new Pool({
  connectionString,
});

async function seedAIUsage() {
  const client = await pool.connect();

  try {
    console.log('🌱 Seeding AI usage data...\n');

    const tenantId = 'tenant_1755800890439_nv43i9';

    // Get all users to use for AI usage logs
    const usersResult = await client.query('SELECT id FROM users LIMIT 10');
    const userIds = usersResult.rows.map(u => u.id);

    if (userIds.length === 0) {
      console.log('⚠️  No users found. Please run seed-test-users.ts first.');
      return;
    }

    const operations = [
      'resume_parsing',
      'candidate_matching',
      'job_description_generation',
      'interview_question_generation',
      'candidate_screening',
      'culture_fit_analysis',
      'skills_assessment'
    ];

    let insertedCount = 0;

    // Generate AI usage logs for the past 30 days
    const now = new Date();
    for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
      const date = new Date(now);
      date.setDate(date.getDate() - dayOffset);

      // Generate 5-15 random logs per day
      const logsPerDay = Math.floor(Math.random() * 10) + 5;

      for (let i = 0; i < logsPerDay; i++) {
        const operation = operations[Math.floor(Math.random() * operations.length)];
        const userId = userIds[Math.floor(Math.random() * userIds.length)];
        const tokensUsed = Math.floor(Math.random() * 3000) + 500; // 500-3500 tokens
        const processingTime = Math.floor(Math.random() * 5000) + 500; // 500-5500ms
        const success = Math.random() > 0.05; // 95% success rate

        const requestTimestamp = new Date(date);
        requestTimestamp.setHours(Math.floor(Math.random() * 24));
        requestTimestamp.setMinutes(Math.floor(Math.random() * 60));

        await client.query(`
          INSERT INTO ai_usage_logs (
            tenant_id, user_id, operation_type,
            tokens_used, success, request_timestamp, processing_time_ms,
            error_message
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          tenantId,
          userId,
          operation,
          tokensUsed,
          success,
          requestTimestamp,
          processingTime,
          success ? null : 'Simulated error for testing'
        ]);

        insertedCount++;
      }
    }

    console.log(`✅ Created ${insertedCount} AI usage log entries\n`);
    console.log('📊 AI Usage Statistics:');
    console.log('   Date Range: Last 30 days');
    console.log(`   Total Logs: ${insertedCount}`);
    console.log(`   Operations: ${operations.join(', ')}`);
    console.log('   Success Rate: ~95%\n');

    // Show summary by operation
    const summaryResult = await client.query(`
      SELECT
        operation_type,
        COUNT(*) as count,
        SUM(tokens_used) as total_tokens,
        AVG(tokens_used)::int as avg_tokens
      FROM ai_usage_logs
      GROUP BY operation_type
      ORDER BY count DESC
    `);

    console.log('📈 Summary by Operation:');
    console.log('═'.repeat(80));
    summaryResult.rows.forEach(row => {
      console.log(`   ${row.operation_type.padEnd(35)} | Requests: ${String(row.count).padStart(5)} | Tokens: ${String(row.total_tokens).padStart(8)} | Avg: ${String(row.avg_tokens).padStart(6)}`);
    });
    console.log('═'.repeat(80) + '\n');

  } catch (error) {
    console.error('❌ Error seeding AI usage:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seedAIUsage().catch(console.error);
