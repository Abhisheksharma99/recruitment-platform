// app/api/admin/migrate-ai-usage-tracking/route.ts - Migration API for AI usage tracking tables
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// POST - Create AI usage tracking tables and log rotation
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== AI Usage Tracking Migration API Started ===')

    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log('🔧 Creating AI usage tracking tables...')

    const results = []

    // Create ai_usage_logs table for detailed tracking
    try {
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS ai_usage_logs (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          user_id VARCHAR(255) NOT NULL,
          session_id VARCHAR(255),
          operation_type VARCHAR(100) NOT NULL,
          agent_type VARCHAR(100),
          request_data JSONB,
          response_data JSONB,
          tokens_used INTEGER NOT NULL DEFAULT 0,
          cost_estimate DECIMAL(10, 6) DEFAULT 0.00,
          processing_time_ms INTEGER,
          success BOOLEAN DEFAULT true,
          error_message TEXT,
          ip_address VARCHAR(45),
          user_agent TEXT,
          request_timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `)
      results.push('✅ Created ai_usage_logs table')
      console.log('✅ Created ai_usage_logs table')
    } catch (error) {
      const message = `ℹ️  ai_usage_logs table already exists or error: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Create ai_usage_daily_summary table for aggregated data
    try {
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS ai_usage_daily_summary (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          user_id VARCHAR(255) NOT NULL,
          usage_date DATE NOT NULL,
          total_requests INTEGER DEFAULT 0,
          total_tokens INTEGER DEFAULT 0,
          total_cost DECIMAL(10, 6) DEFAULT 0.00,
          operations_breakdown JSONB DEFAULT '{}',
          agents_breakdown JSONB DEFAULT '{}',
          success_rate DECIMAL(5, 2) DEFAULT 100.00,
          avg_processing_time_ms INTEGER DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(tenant_id, user_id, usage_date)
        )
      `)
      results.push('✅ Created ai_usage_daily_summary table')
      console.log('✅ Created ai_usage_daily_summary table')
    } catch (error) {
      const message = `ℹ️  ai_usage_daily_summary table already exists or error: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Create ai_usage_monthly_summary table for billing and limits
    try {
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS ai_usage_monthly_summary (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          user_id VARCHAR(255) NOT NULL,
          usage_month DATE NOT NULL, -- First day of month
          total_requests INTEGER DEFAULT 0,
          total_tokens INTEGER DEFAULT 0,
          total_cost DECIMAL(10, 6) DEFAULT 0.00,
          daily_breakdown JSONB DEFAULT '{}',
          peak_usage_day DATE,
          peak_tokens INTEGER DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(tenant_id, user_id, usage_month)
        )
      `)
      results.push('✅ Created ai_usage_monthly_summary table')
      console.log('✅ Created ai_usage_monthly_summary table')
    } catch (error) {
      const message = `ℹ️  ai_usage_monthly_summary table already exists or error: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Create indexes for better performance
    try {
      await executeQuery(`
        CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_tenant_user ON ai_usage_logs(tenant_id, user_id);
        CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_timestamp ON ai_usage_logs(request_timestamp);
        CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_tenant_date ON ai_usage_logs(tenant_id, DATE(request_timestamp));
        CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_operation ON ai_usage_logs(operation_type, agent_type);

        CREATE INDEX IF NOT EXISTS idx_ai_daily_summary_tenant_user ON ai_usage_daily_summary(tenant_id, user_id);
        CREATE INDEX IF NOT EXISTS idx_ai_daily_summary_date ON ai_usage_daily_summary(usage_date);

        CREATE INDEX IF NOT EXISTS idx_ai_monthly_summary_tenant_user ON ai_usage_monthly_summary(tenant_id, user_id);
        CREATE INDEX IF NOT EXISTS idx_ai_monthly_summary_month ON ai_usage_monthly_summary(usage_month);
      `)
      results.push('✅ Created indexes for AI usage tracking tables')
      console.log('✅ Created indexes for AI usage tracking tables')
    } catch (error) {
      const message = `ℹ️  Indexes already exist or error: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Create log rotation function (PostgreSQL)
    try {
      await executeQuery(`
        CREATE OR REPLACE FUNCTION cleanup_old_ai_usage_logs()
        RETURNS void AS $$
        BEGIN
          -- Delete logs older than 45 days
          DELETE FROM ai_usage_logs
          WHERE request_timestamp < NOW() - INTERVAL '45 days';

          -- Delete daily summaries older than 1 year
          DELETE FROM ai_usage_daily_summary
          WHERE usage_date < NOW() - INTERVAL '1 year';

          -- Keep monthly summaries for 3 years
          DELETE FROM ai_usage_monthly_summary
          WHERE usage_month < NOW() - INTERVAL '3 years';

          -- Log the cleanup
          RAISE NOTICE 'AI usage logs cleanup completed at %', NOW();
        END;
        $$ LANGUAGE plpgsql;
      `)
      results.push('✅ Created log rotation function')
      console.log('✅ Created log rotation function')
    } catch (error) {
      const message = `ℹ️  Log rotation function already exists or error: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Create summary aggregation function
    try {
      await executeQuery(`
        CREATE OR REPLACE FUNCTION update_ai_usage_summaries()
        RETURNS void AS $$
        DECLARE
          target_date DATE := CURRENT_DATE - INTERVAL '1 day';
        BEGIN
          -- Update daily summary for yesterday
          INSERT INTO ai_usage_daily_summary (
            id, tenant_id, user_id, usage_date, total_requests, total_tokens,
            total_cost, operations_breakdown, agents_breakdown, success_rate, avg_processing_time_ms
          )
          SELECT
            CONCAT('daily_', tenant_id, '_', user_id, '_', target_date),
            tenant_id,
            user_id,
            target_date,
            COUNT(*) as total_requests,
            SUM(tokens_used) as total_tokens,
            SUM(cost_estimate) as total_cost,
            jsonb_object_agg(
              operation_type,
              COUNT(*)
            ) as operations_breakdown,
            jsonb_object_agg(
              COALESCE(agent_type, 'unknown'),
              COUNT(*)
            ) as agents_breakdown,
            ROUND((SUM(CASE WHEN success THEN 1 ELSE 0 END) * 100.0 / COUNT(*))::numeric, 2) as success_rate,
            AVG(processing_time_ms)::integer as avg_processing_time_ms
          FROM ai_usage_logs
          WHERE DATE(request_timestamp) = target_date
          GROUP BY tenant_id, user_id
          ON CONFLICT (tenant_id, user_id, usage_date)
          DO UPDATE SET
            total_requests = EXCLUDED.total_requests,
            total_tokens = EXCLUDED.total_tokens,
            total_cost = EXCLUDED.total_cost,
            operations_breakdown = EXCLUDED.operations_breakdown,
            agents_breakdown = EXCLUDED.agents_breakdown,
            success_rate = EXCLUDED.success_rate,
            avg_processing_time_ms = EXCLUDED.avg_processing_time_ms,
            updated_at = CURRENT_TIMESTAMP;

          -- Update monthly summary
          INSERT INTO ai_usage_monthly_summary (
            id, tenant_id, user_id, usage_month, total_requests, total_tokens,
            total_cost, daily_breakdown, peak_usage_day, peak_tokens
          )
          SELECT
            CONCAT('monthly_', tenant_id, '_', user_id, '_', DATE_TRUNC('month', target_date)),
            tenant_id,
            user_id,
            DATE_TRUNC('month', target_date),
            SUM(total_requests) as total_requests,
            SUM(total_tokens) as total_tokens,
            SUM(total_cost) as total_cost,
            jsonb_object_agg(usage_date, total_tokens) as daily_breakdown,
            (array_agg(usage_date ORDER BY total_tokens DESC))[1] as peak_usage_day,
            MAX(total_tokens) as peak_tokens
          FROM ai_usage_daily_summary
          WHERE DATE_TRUNC('month', usage_date) = DATE_TRUNC('month', target_date)
          GROUP BY tenant_id, user_id
          ON CONFLICT (tenant_id, user_id, usage_month)
          DO UPDATE SET
            total_requests = EXCLUDED.total_requests,
            total_tokens = EXCLUDED.total_tokens,
            total_cost = EXCLUDED.total_cost,
            daily_breakdown = EXCLUDED.daily_breakdown,
            peak_usage_day = EXCLUDED.peak_usage_day,
            peak_tokens = EXCLUDED.peak_tokens,
            updated_at = CURRENT_TIMESTAMP;

          RAISE NOTICE 'AI usage summaries updated for %', target_date;
        END;
        $$ LANGUAGE plpgsql;
      `)
      results.push('✅ Created summary aggregation function')
      console.log('✅ Created summary aggregation function')
    } catch (error) {
      const message = `ℹ️  Summary aggregation function already exists or error: ${(error as Error).message}`
      results.push(message)
      console.log(message)
    }

    // Verify tables exist
    const tablesCheck = await executeQuery(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_name IN ('ai_usage_logs', 'ai_usage_daily_summary', 'ai_usage_monthly_summary')
      ORDER BY table_name
    `)

    console.log('✅ AI usage tracking migration completed successfully!')

    return NextResponse.json({
      success: true,
      message: "AI usage tracking system migration completed successfully",
      results,
      tablesCreated: tablesCheck.rows.map(row => row.table_name),
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error('❌ AI usage tracking migration failed:', error)
    const dbError = error as Error

    return NextResponse.json({
      error: "AI usage tracking migration failed",
      code: "MIGRATION_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}