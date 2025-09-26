#!/usr/bin/env tsx

/**
 * Initialize AI Usage Tracking System
 * This script creates the necessary database tables for AI usage tracking
 */

import { executeQuery } from '../lib/db'

async function initializeAIUsageTracking() {
  console.log('🚀 Initializing AI Usage Tracking System...')

  try {
    // Create ai_usage_logs table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS ai_usage_logs (
        id VARCHAR(50) PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL,
        user_id VARCHAR(50) NOT NULL,
        session_id VARCHAR(100),
        operation_type VARCHAR(50) NOT NULL,
        agent_type VARCHAR(50),
        request_data JSONB,
        response_data JSONB,
        tokens_used INTEGER NOT NULL DEFAULT 0,
        cost_estimate DECIMAL(10, 6) DEFAULT 0,
        processing_time_ms INTEGER,
        success BOOLEAN NOT NULL DEFAULT false,
        error_message TEXT,
        ip_address INET,
        user_agent TEXT,
        request_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)
    console.log('✅ Created ai_usage_logs table')

    // Create indexes for performance
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_tenant_timestamp
      ON ai_usage_logs(tenant_id, request_timestamp DESC)
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_timestamp
      ON ai_usage_logs(tenant_id, user_id, request_timestamp DESC)
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_operation_type
      ON ai_usage_logs(tenant_id, operation_type)
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_agent_type
      ON ai_usage_logs(tenant_id, agent_type)
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_success
      ON ai_usage_logs(tenant_id, success)
    `)
    console.log('✅ Created indexes for ai_usage_logs')

    // Create daily summary table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS ai_usage_daily_summary (
        id SERIAL PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL,
        summary_date DATE NOT NULL,
        total_requests INTEGER NOT NULL DEFAULT 0,
        total_tokens INTEGER NOT NULL DEFAULT 0,
        total_cost DECIMAL(10, 6) NOT NULL DEFAULT 0,
        success_requests INTEGER NOT NULL DEFAULT 0,
        failed_requests INTEGER NOT NULL DEFAULT 0,
        avg_processing_time INTEGER,
        operations_breakdown JSONB,
        agents_breakdown JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(tenant_id, summary_date)
      )
    `)
    console.log('✅ Created ai_usage_daily_summary table')

    // Create monthly summary table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS ai_usage_monthly_summary (
        id SERIAL PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL,
        summary_year INTEGER NOT NULL,
        summary_month INTEGER NOT NULL,
        total_requests INTEGER NOT NULL DEFAULT 0,
        total_tokens INTEGER NOT NULL DEFAULT 0,
        total_cost DECIMAL(10, 6) NOT NULL DEFAULT 0,
        success_requests INTEGER NOT NULL DEFAULT 0,
        failed_requests INTEGER NOT NULL DEFAULT 0,
        avg_processing_time INTEGER,
        operations_breakdown JSONB,
        agents_breakdown JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(tenant_id, summary_year, summary_month)
      )
    `)
    console.log('✅ Created ai_usage_monthly_summary table')

    // Create log cleanup function
    await executeQuery(`
      CREATE OR REPLACE FUNCTION cleanup_old_ai_usage_logs()
      RETURNS INTEGER AS $$
      DECLARE
        deleted_count INTEGER;
      BEGIN
        DELETE FROM ai_usage_logs
        WHERE request_timestamp < NOW() - INTERVAL '45 days';

        GET DIAGNOSTICS deleted_count = ROW_COUNT;

        RAISE NOTICE 'Deleted % old AI usage log records', deleted_count;
        RETURN deleted_count;
      END;
      $$ LANGUAGE plpgsql;
    `)
    console.log('✅ Created cleanup_old_ai_usage_logs function')

    // Create summary update function
    await executeQuery(`
      CREATE OR REPLACE FUNCTION update_ai_usage_summaries()
      RETURNS BOOLEAN AS $$
      BEGIN
        -- Update daily summaries
        INSERT INTO ai_usage_daily_summary (
          tenant_id, summary_date, total_requests, total_tokens, total_cost,
          success_requests, failed_requests, avg_processing_time,
          operations_breakdown, agents_breakdown
        )
        SELECT
          tenant_id,
          DATE(request_timestamp) as summary_date,
          COUNT(*) as total_requests,
          SUM(tokens_used) as total_tokens,
          SUM(cost_estimate) as total_cost,
          SUM(CASE WHEN success THEN 1 ELSE 0 END) as success_requests,
          SUM(CASE WHEN NOT success THEN 1 ELSE 0 END) as failed_requests,
          AVG(processing_time_ms)::INTEGER as avg_processing_time,
          jsonb_object_agg(operation_type, operation_count) as operations_breakdown,
          jsonb_object_agg(COALESCE(agent_type, 'unknown'), agent_count) as agents_breakdown
        FROM (
          SELECT *,
            COUNT(*) OVER (PARTITION BY tenant_id, DATE(request_timestamp), operation_type) as operation_count,
            COUNT(*) OVER (PARTITION BY tenant_id, DATE(request_timestamp), COALESCE(agent_type, 'unknown')) as agent_count
          FROM ai_usage_logs
          WHERE DATE(request_timestamp) >= CURRENT_DATE - INTERVAL '7 days'
        ) grouped_data
        GROUP BY tenant_id, DATE(request_timestamp)
        ON CONFLICT (tenant_id, summary_date)
        DO UPDATE SET
          total_requests = EXCLUDED.total_requests,
          total_tokens = EXCLUDED.total_tokens,
          total_cost = EXCLUDED.total_cost,
          success_requests = EXCLUDED.success_requests,
          failed_requests = EXCLUDED.failed_requests,
          avg_processing_time = EXCLUDED.avg_processing_time,
          operations_breakdown = EXCLUDED.operations_breakdown,
          agents_breakdown = EXCLUDED.agents_breakdown,
          updated_at = NOW();

        -- Update monthly summaries
        INSERT INTO ai_usage_monthly_summary (
          tenant_id, summary_year, summary_month, total_requests, total_tokens, total_cost,
          success_requests, failed_requests, avg_processing_time,
          operations_breakdown, agents_breakdown
        )
        SELECT
          tenant_id,
          EXTRACT(YEAR FROM request_timestamp)::INTEGER as summary_year,
          EXTRACT(MONTH FROM request_timestamp)::INTEGER as summary_month,
          COUNT(*) as total_requests,
          SUM(tokens_used) as total_tokens,
          SUM(cost_estimate) as total_cost,
          SUM(CASE WHEN success THEN 1 ELSE 0 END) as success_requests,
          SUM(CASE WHEN NOT success THEN 1 ELSE 0 END) as failed_requests,
          AVG(processing_time_ms)::INTEGER as avg_processing_time,
          jsonb_object_agg(operation_type, operation_count) as operations_breakdown,
          jsonb_object_agg(COALESCE(agent_type, 'unknown'), agent_count) as agents_breakdown
        FROM (
          SELECT *,
            COUNT(*) OVER (PARTITION BY tenant_id, EXTRACT(YEAR FROM request_timestamp), EXTRACT(MONTH FROM request_timestamp), operation_type) as operation_count,
            COUNT(*) OVER (PARTITION BY tenant_id, EXTRACT(YEAR FROM request_timestamp), EXTRACT(MONTH FROM request_timestamp), COALESCE(agent_type, 'unknown')) as agent_count
          FROM ai_usage_logs
          WHERE request_timestamp >= DATE_TRUNC('month', CURRENT_DATE - INTERVAL '3 months')
        ) grouped_data
        GROUP BY tenant_id, EXTRACT(YEAR FROM request_timestamp), EXTRACT(MONTH FROM request_timestamp)
        ON CONFLICT (tenant_id, summary_year, summary_month)
        DO UPDATE SET
          total_requests = EXCLUDED.total_requests,
          total_tokens = EXCLUDED.total_tokens,
          total_cost = EXCLUDED.total_cost,
          success_requests = EXCLUDED.success_requests,
          failed_requests = EXCLUDED.failed_requests,
          avg_processing_time = EXCLUDED.avg_processing_time,
          operations_breakdown = EXCLUDED.operations_breakdown,
          agents_breakdown = EXCLUDED.agents_breakdown,
          updated_at = NOW();

        RETURN TRUE;
      END;
      $$ LANGUAGE plpgsql;
    `)
    console.log('✅ Created update_ai_usage_summaries function')

    console.log('🎉 AI Usage Tracking System initialized successfully!')
    console.log('📊 Tables created:')
    console.log('   - ai_usage_logs (main logging table)')
    console.log('   - ai_usage_daily_summary (daily aggregation)')
    console.log('   - ai_usage_monthly_summary (monthly aggregation)')
    console.log('🔧 Functions created:')
    console.log('   - cleanup_old_ai_usage_logs() (45-day log rotation)')
    console.log('   - update_ai_usage_summaries() (daily/monthly summaries)')

  } catch (error) {
    console.error('❌ Failed to initialize AI Usage Tracking:', error)
    throw error
  }
}

// Only run if called directly
if (require.main === module) {
  initializeAIUsageTracking()
    .then(() => {
      console.log('✨ Initialization completed successfully')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Initialization failed:', error)
      process.exit(1)
    })
}

export { initializeAIUsageTracking }