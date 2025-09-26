#!/usr/bin/env tsx

/**
 * Add Database-Level Token Security Constraints
 * This script adds database constraints and triggers to prevent token bypassing
 */

import { executeQuery } from '../lib/db'

async function addTokenSecurityConstraints() {
  console.log('🛡️ Adding database-level token security constraints...')

  try {
    // 1. Add constraints to ai_usage_logs table
    console.log('📝 Adding ai_usage_logs constraints...')

    await executeQuery(`
      -- Add check constraints to ensure data integrity
      ALTER TABLE ai_usage_logs
      ADD CONSTRAINT check_tokens_used_non_negative
      CHECK (tokens_used >= 0);
    `)

    await executeQuery(`
      ALTER TABLE ai_usage_logs
      ADD CONSTRAINT check_cost_estimate_non_negative
      CHECK (cost_estimate >= 0);
    `)

    await executeQuery(`
      ALTER TABLE ai_usage_logs
      ADD CONSTRAINT check_processing_time_reasonable
      CHECK (processing_time_ms IS NULL OR processing_time_ms >= 0);
    `)

    await executeQuery(`
      ALTER TABLE ai_usage_logs
      ADD CONSTRAINT check_request_timestamp_reasonable
      CHECK (request_timestamp >= '2024-01-01'::timestamp);
    `)

    // 2. Create token usage validation function
    console.log('📝 Creating token validation function...')

    await executeQuery(`
      CREATE OR REPLACE FUNCTION validate_token_usage()
      RETURNS TRIGGER AS $$
      DECLARE
        tenant_data JSONB;
        current_usage INTEGER;
        monthly_limit INTEGER;
        custom_tokens INTEGER;
        total_available INTEGER;
        reset_date TIMESTAMP;
      BEGIN
        -- Get tenant token data
        SELECT ai_tokens INTO tenant_data
        FROM tenants
        WHERE id = NEW.tenant_id;

        IF tenant_data IS NULL THEN
          RAISE EXCEPTION 'Tenant % not found', NEW.tenant_id;
        END IF;

        -- Extract values
        monthly_limit := COALESCE((tenant_data->>'monthly_limit')::INTEGER, 50000);
        custom_tokens := COALESCE((tenant_data->>'custom_tokens')::INTEGER, 0);
        current_usage := COALESCE((tenant_data->>'used_this_month')::INTEGER, 0);
        reset_date := (tenant_data->>'reset_date')::TIMESTAMP;

        -- Check if reset is needed
        IF reset_date IS NULL OR NOW() >= reset_date THEN
          current_usage := 0;
        END IF;

        total_available := monthly_limit + custom_tokens;

        -- Validate token usage for successful operations
        IF NEW.success = true AND NEW.tokens_used > 0 THEN
          IF current_usage + NEW.tokens_used > total_available THEN
            RAISE EXCEPTION 'Token limit exceeded: attempted to use % tokens, but only % available (used: %, limit: %, custom: %)',
              NEW.tokens_used, total_available - current_usage, current_usage, monthly_limit, custom_tokens;
          END IF;
        END IF;

        -- Validate reasonable token usage (max 10000 tokens per operation)
        IF NEW.tokens_used > 10000 THEN
          RAISE EXCEPTION 'Unreasonable token usage: % tokens for operation %', NEW.tokens_used, NEW.operation_type;
        END IF;

        -- Log suspicious activity
        IF NEW.tokens_used > 5000 THEN
          INSERT INTO security_audit_logs (
            tenant_id, user_id, event_type, details, timestamp
          ) VALUES (
            NEW.tenant_id, NEW.user_id, 'high_token_usage',
            jsonb_build_object(
              'tokens_used', NEW.tokens_used,
              'operation_type', NEW.operation_type,
              'ip_address', NEW.ip_address
            ),
            NOW()
          );
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `)

    // 3. Create the trigger
    console.log('📝 Creating token usage trigger...')

    await executeQuery(`
      DROP TRIGGER IF EXISTS trigger_validate_token_usage ON ai_usage_logs;
      CREATE TRIGGER trigger_validate_token_usage
        BEFORE INSERT ON ai_usage_logs
        FOR EACH ROW
        EXECUTE FUNCTION validate_token_usage();
    `)

    // 4. Create security audit logs table
    console.log('📝 Creating security audit logs table...')

    await executeQuery(`
      CREATE TABLE IF NOT EXISTS security_audit_logs (
        id SERIAL PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL,
        user_id VARCHAR(50),
        event_type VARCHAR(100) NOT NULL,
        details JSONB,
        ip_address INET,
        user_agent TEXT,
        timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        severity VARCHAR(20) DEFAULT 'medium'
      );
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_security_audit_logs_tenant_timestamp
      ON security_audit_logs(tenant_id, timestamp DESC);
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_security_audit_logs_event_type
      ON security_audit_logs(event_type, timestamp DESC);
    `)

    // 5. Create function to detect suspicious patterns
    console.log('📝 Creating suspicious pattern detection...')

    await executeQuery(`
      CREATE OR REPLACE FUNCTION detect_suspicious_patterns()
      RETURNS VOID AS $$
      DECLARE
        suspicious_record RECORD;
      BEGIN
        -- Detect rapid consecutive requests from same IP
        FOR suspicious_record IN
          SELECT tenant_id, ip_address, COUNT(*) as request_count
          FROM ai_usage_logs
          WHERE request_timestamp >= NOW() - INTERVAL '5 minutes'
          GROUP BY tenant_id, ip_address
          HAVING COUNT(*) > 50
        LOOP
          INSERT INTO security_audit_logs (
            tenant_id, event_type, details, ip_address, severity
          ) VALUES (
            suspicious_record.tenant_id,
            'rapid_requests_detected',
            jsonb_build_object(
              'request_count', suspicious_record.request_count,
              'time_window', '5 minutes'
            ),
            suspicious_record.ip_address,
            'high'
          );
        END LOOP;

        -- Detect users with unusually high token consumption
        FOR suspicious_record IN
          SELECT tenant_id, user_id, SUM(tokens_used) as total_tokens
          FROM ai_usage_logs
          WHERE request_timestamp >= NOW() - INTERVAL '1 hour'
          GROUP BY tenant_id, user_id
          HAVING SUM(tokens_used) > 20000
        LOOP
          INSERT INTO security_audit_logs (
            tenant_id, user_id, event_type, details, severity
          ) VALUES (
            suspicious_record.tenant_id,
            suspicious_record.user_id,
            'high_hourly_usage',
            jsonb_build_object(
              'total_tokens', suspicious_record.total_tokens,
              'time_window', '1 hour'
            ),
            'high'
          );
        END LOOP;
      END;
      $$ LANGUAGE plpgsql;
    `)

    // 6. Create tenant token integrity check function
    console.log('📝 Creating tenant token integrity checks...')

    await executeQuery(`
      CREATE OR REPLACE FUNCTION check_tenant_token_integrity()
      RETURNS TABLE(
        tenant_id VARCHAR(50),
        issue_type VARCHAR(100),
        details JSONB
      ) AS $$
      BEGIN
        -- Check for negative token balances
        RETURN QUERY
        SELECT
          t.id as tenant_id,
          'negative_balance'::VARCHAR(100) as issue_type,
          jsonb_build_object(
            'monthly_limit', (t.ai_tokens->>'monthly_limit')::INTEGER,
            'used_this_month', (t.ai_tokens->>'used_this_month')::INTEGER,
            'custom_tokens', (t.ai_tokens->>'custom_tokens')::INTEGER
          ) as details
        FROM tenants t
        WHERE t.ai_tokens IS NOT NULL
        AND (
          (t.ai_tokens->>'used_this_month')::INTEGER >
          (COALESCE((t.ai_tokens->>'monthly_limit')::INTEGER, 50000) +
           COALESCE((t.ai_tokens->>'custom_tokens')::INTEGER, 0))
        );

        -- Check for missing token data
        RETURN QUERY
        SELECT
          t.id as tenant_id,
          'missing_token_data'::VARCHAR(100) as issue_type,
          jsonb_build_object('created_at', t.created_at) as details
        FROM tenants t
        WHERE t.ai_tokens IS NULL;
      END;
      $$ LANGUAGE plpgsql;
    `)

    // 7. Create automated cleanup function
    console.log('📝 Creating automated cleanup function...')

    await executeQuery(`
      CREATE OR REPLACE FUNCTION cleanup_security_logs()
      RETURNS INTEGER AS $$
      DECLARE
        deleted_count INTEGER;
      BEGIN
        DELETE FROM security_audit_logs
        WHERE timestamp < NOW() - INTERVAL '90 days';

        GET DIAGNOSTICS deleted_count = ROW_COUNT;
        RETURN deleted_count;
      END;
      $$ LANGUAGE plpgsql;
    `)

    // 8. Add database-level rate limiting
    console.log('📝 Adding database-level rate limiting...')

    await executeQuery(`
      CREATE TABLE IF NOT EXISTS rate_limit_tracking (
        id SERIAL PRIMARY KEY,
        tenant_id VARCHAR(50) NOT NULL,
        ip_address INET NOT NULL,
        operation_type VARCHAR(100) NOT NULL,
        request_count INTEGER DEFAULT 1,
        window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        window_end TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '1 minute',
        UNIQUE(tenant_id, ip_address, operation_type, window_start)
      );
    `)

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_rate_limit_tracking_window
      ON rate_limit_tracking(tenant_id, ip_address, operation_type, window_end);
    `)

    // 9. Create rate limit check function
    await executeQuery(`
      CREATE OR REPLACE FUNCTION check_rate_limit(
        p_tenant_id VARCHAR(50),
        p_ip_address INET,
        p_operation_type VARCHAR(100),
        p_max_requests INTEGER DEFAULT 60
      ) RETURNS BOOLEAN AS $$
      DECLARE
        current_count INTEGER;
        window_start TIMESTAMPTZ;
      BEGIN
        window_start := date_trunc('minute', NOW());

        -- Clean old records
        DELETE FROM rate_limit_tracking
        WHERE window_end < NOW() - INTERVAL '5 minutes';

        -- Get current count for this minute
        SELECT request_count INTO current_count
        FROM rate_limit_tracking
        WHERE tenant_id = p_tenant_id
        AND ip_address = p_ip_address
        AND operation_type = p_operation_type
        AND window_start = window_start;

        IF current_count IS NULL THEN
          -- First request in this window
          INSERT INTO rate_limit_tracking (
            tenant_id, ip_address, operation_type, request_count, window_start, window_end
          ) VALUES (
            p_tenant_id, p_ip_address, p_operation_type, 1, window_start, window_start + INTERVAL '1 minute'
          );
          RETURN TRUE;
        ELSIF current_count >= p_max_requests THEN
          -- Rate limit exceeded
          RETURN FALSE;
        ELSE
          -- Increment counter
          UPDATE rate_limit_tracking
          SET request_count = request_count + 1
          WHERE tenant_id = p_tenant_id
          AND ip_address = p_ip_address
          AND operation_type = p_operation_type
          AND window_start = window_start;
          RETURN TRUE;
        END IF;
      END;
      $$ LANGUAGE plpgsql;
    `)

    console.log('✅ All token security constraints added successfully!')
    console.log('🛡️ Security features implemented:')
    console.log('  - Token usage validation triggers')
    console.log('  - Suspicious pattern detection')
    console.log('  - Database-level rate limiting')
    console.log('  - Security audit logging')
    console.log('  - Token integrity checks')
    console.log('  - Automated cleanup functions')

  } catch (error) {
    console.error('❌ Failed to add token security constraints:', error)
    throw error
  }
}

// Only run if called directly
if (require.main === module) {
  addTokenSecurityConstraints()
    .then(() => {
      console.log('✨ Token security constraints setup completed')
      process.exit(0)
    })
    .catch(error => {
      console.error('💥 Token security constraints setup failed:', error)
      process.exit(1)
    })
}

export { addTokenSecurityConstraints }