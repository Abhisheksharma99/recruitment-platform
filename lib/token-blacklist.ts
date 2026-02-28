/**
 * Token Blacklist for JWT Revocation
 *
 * This provides a mechanism to revoke JWT tokens before they expire.
 * In production, use Redis or a similar fast key-value store for better performance.
 */

import { executeQuery } from './db';

/**
 * Add a token to the blacklist
 */
export async function blacklistToken(token: string, expiresAt: Date): Promise<void> {
  try {
    await executeQuery(
      `INSERT INTO token_blacklist (token, expires_at, created_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (token) DO NOTHING`,
      [token, expiresAt]
    );
  } catch (error) {
    console.error('Failed to blacklist token:', error);
    throw new Error('Failed to revoke token');
  }
}

/**
 * Check if a token is blacklisted
 */
export async function isTokenBlacklisted(token: string): Promise<boolean> {
  try {
    const result = await executeQuery(
      `SELECT 1 FROM token_blacklist
       WHERE token = $1 AND expires_at > NOW()
       LIMIT 1`,
      [token]
    );

    return result.rows.length > 0;
  } catch (error) {
    console.error('Failed to check token blacklist:', error);
    // Fail securely - if we can't check, treat as blacklisted
    return true;
  }
}

/**
 * Clean up expired tokens from the blacklist
 * Should be run periodically (e.g., daily cron job)
 */
export async function cleanupExpiredTokens(): Promise<number> {
  try {
    const result = await executeQuery(
      `DELETE FROM token_blacklist WHERE expires_at < NOW()`,
      []
    );

    return result.rowCount || 0;
  } catch (error) {
    console.error('Failed to cleanup expired tokens:', error);
    return 0;
  }
}

/**
 * Revoke all tokens for a specific user
 * Useful when user changes password or account is compromised
 */
export async function revokeAllUserTokens(userId: string): Promise<void> {
  try {
    // Store user ID in a revocation list with timestamp
    await executeQuery(
      `INSERT INTO user_token_revocations (user_id, revoked_at)
       VALUES ($1, NOW())
       ON CONFLICT (user_id) DO UPDATE SET revoked_at = NOW()`,
      [userId]
    );
  } catch (error) {
    console.error('Failed to revoke user tokens:', error);
    throw new Error('Failed to revoke user tokens');
  }
}

/**
 * Check if all tokens for a user have been revoked after a certain time
 */
export async function areUserTokensRevoked(userId: string, tokenIssuedAt: number): Promise<boolean> {
  try {
    const result = await executeQuery(
      `SELECT revoked_at FROM user_token_revocations
       WHERE user_id = $1
       LIMIT 1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return false;
    }

    const revokedAt = new Date(result.rows[0].revoked_at).getTime() / 1000;
    return tokenIssuedAt < revokedAt;
  } catch (error) {
    console.error('Failed to check user token revocation:', error);
    // Fail securely
    return true;
  }
}
