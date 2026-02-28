import { executeQuery } from './db';
import logger, { logSecurityEvent } from './logger';

/**
 * Rate Limiter - Database-backed implementation
 *
 * Prevents brute force attacks on authentication endpoints by:
 * - Limiting login attempts per IP (5 per 15 minutes)
 * - Limiting login attempts per email (5 per 15 minutes)
 * - Progressive delays on failures
 * - Account lockout after repeated failures
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  reason?: string;
}

export interface RateLimitConfig {
  maxAttempts: number;
  windowMs: number; // Time window in milliseconds
  blockDurationMs?: number; // How long to block after exceeding limit
}

// Default configurations
const DEFAULT_CONFIG: RateLimitConfig = {
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  blockDurationMs: 30 * 60 * 1000, // 30 minutes block
};

const LOGIN_CONFIG: RateLimitConfig = {
  maxAttempts: 5,
  windowMs: 15 * 60 * 1000, // 15 minutes
  blockDurationMs: 30 * 60 * 1000, // 30 minutes
};

const PASSWORD_RESET_CONFIG: RateLimitConfig = {
  maxAttempts: 3,
  windowMs: 60 * 60 * 1000, // 1 hour
  blockDurationMs: 2 * 60 * 60 * 1000, // 2 hours block
};

/**
 * Check rate limit for a given key (IP address or email)
 */
export async function checkRateLimit(
  key: string,
  type: 'login' | 'password_reset' | 'registration',
  config: RateLimitConfig = DEFAULT_CONFIG
): Promise<RateLimitResult> {
  try {
    const now = new Date();
    const windowStart = new Date(now.getTime() - config.windowMs);

    // Get recent attempts within the time window
    const result = await executeQuery(
      `SELECT COUNT(*) as attempt_count,
              MAX(created_at) as last_attempt
       FROM rate_limit_attempts
       WHERE key = $1
         AND type = $2
         AND created_at > $3
         AND (blocked_until IS NULL OR blocked_until < $4)`,
      [key, type, windowStart, now]
    );

    const attemptCount = parseInt(result.rows[0]?.attempt_count || '0');
    const remaining = Math.max(0, config.maxAttempts - attemptCount);

    // Check if currently blocked
    const blockCheck = await executeQuery(
      `SELECT blocked_until
       FROM rate_limit_attempts
       WHERE key = $1
         AND type = $2
         AND blocked_until > $3
       ORDER BY blocked_until DESC
       LIMIT 1`,
      [key, type, now]
    );

    if (blockCheck.rows.length > 0) {
      const blockedUntil = new Date(blockCheck.rows[0].blocked_until);

      logger.warn('Rate limit block active', {
        key,
        type,
        blockedUntil,
        remainingMs: blockedUntil.getTime() - now.getTime()
      });

      return {
        allowed: false,
        remaining: 0,
        resetAt: blockedUntil,
        reason: 'rate_limit_exceeded'
      };
    }

    // Calculate reset time (end of current window)
    const resetAt = new Date(now.getTime() + config.windowMs);

    if (attemptCount >= config.maxAttempts) {
      // Block the key
      const blockUntil = new Date(now.getTime() + (config.blockDurationMs || config.windowMs));

      await executeQuery(
        `INSERT INTO rate_limit_attempts (key, type, created_at, blocked_until)
         VALUES ($1, $2, $3, $4)`,
        [key, type, now, blockUntil]
      );

      logSecurityEvent({
        type: 'rate_limit_exceeded',
        details: {
          key,
          type,
          attemptCount,
          blockedUntil: blockUntil
        }
      });

      return {
        allowed: false,
        remaining: 0,
        resetAt: blockUntil,
        reason: 'rate_limit_exceeded'
      };
    }

    return {
      allowed: true,
      remaining,
      resetAt
    };

  } catch (error) {
    logger.error('Rate limit check failed', error as Error, { key, type });
    // Fail open - allow the request if rate limiting is down
    return {
      allowed: true,
      remaining: config.maxAttempts,
      resetAt: new Date(Date.now() + config.windowMs)
    };
  }
}

/**
 * Record a rate limit attempt
 */
export async function recordAttempt(
  key: string,
  type: 'login' | 'password_reset' | 'registration',
  success: boolean = false
): Promise<void> {
  try {
    const now = new Date();

    await executeQuery(
      `INSERT INTO rate_limit_attempts (key, type, created_at, success)
       VALUES ($1, $2, $3, $4)`,
      [key, type, now, success]
    );

    // If successful, clear any blocks for this key
    if (success) {
      await executeQuery(
        `UPDATE rate_limit_attempts
         SET blocked_until = NULL
         WHERE key = $1 AND type = $2`,
        [key, type]
      );
    }

  } catch (error) {
    logger.error('Failed to record rate limit attempt', error as Error, {
      key,
      type,
      success
    });
  }
}

/**
 * Rate limit middleware for API routes
 */
export async function rateLimitMiddleware(
  identifier: string, // IP address or email
  type: 'login' | 'password_reset' | 'registration'
): Promise<RateLimitResult> {
  const config = type === 'password_reset' ? PASSWORD_RESET_CONFIG : LOGIN_CONFIG;
  return checkRateLimit(identifier, type, config);
}

/**
 * Check rate limit by IP address
 */
export async function checkRateLimitByIP(
  ip: string,
  type: 'login' | 'password_reset' | 'registration' = 'login'
): Promise<RateLimitResult> {
  return checkRateLimit(`ip:${ip}`, type, LOGIN_CONFIG);
}

/**
 * Check rate limit by email
 */
export async function checkRateLimitByEmail(
  email: string,
  type: 'login' | 'password_reset' | 'registration' = 'login'
): Promise<RateLimitResult> {
  return checkRateLimit(`email:${email.toLowerCase()}`, type, LOGIN_CONFIG);
}

/**
 * Clean up old rate limit records (run periodically)
 */
export async function cleanupRateLimitRecords(daysToKeep: number = 7): Promise<number> {
  try {
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000);

    const result = await executeQuery(
      `DELETE FROM rate_limit_attempts
       WHERE created_at < $1
         AND (blocked_until IS NULL OR blocked_until < $2)`,
      [cutoffDate, new Date()]
    );

    const deletedCount = result.rowCount || 0;

    if (deletedCount > 0) {
      logger.info('Cleaned up old rate limit records', { deletedCount, daysToKeep });
    }

    return deletedCount;
  } catch (error) {
    logger.error('Failed to cleanup rate limit records', error as Error);
    return 0;
  }
}

/**
 * Calculate progressive delay based on failed attempts
 * Returns delay in milliseconds
 */
export function calculateProgressiveDelay(attemptCount: number): number {
  // Progressive delays: 0ms, 1s, 2s, 5s, 10s, 30s
  const delays = [0, 1000, 2000, 5000, 10000, 30000];
  const index = Math.min(attemptCount, delays.length - 1);
  return delays[index];
}

/**
 * Reset rate limit for a specific key (admin function)
 */
export async function resetRateLimit(
  key: string,
  type?: 'login' | 'password_reset' | 'registration'
): Promise<void> {
  try {
    if (type) {
      await executeQuery(
        `DELETE FROM rate_limit_attempts
         WHERE key = $1 AND type = $2`,
        [key, type]
      );
    } else {
      await executeQuery(
        `DELETE FROM rate_limit_attempts
         WHERE key = $1`,
        [key]
      );
    }

    logger.info('Rate limit reset', { key, type });
  } catch (error) {
    logger.error('Failed to reset rate limit', error as Error, { key, type });
    throw error;
  }
}
