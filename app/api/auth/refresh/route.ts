import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyRefreshToken, signJWT, signRefreshToken } from '@/lib/jwt';
import { executeQuery } from '@/lib/db';
import { isTokenBlacklisted } from '@/lib/token-blacklist';
import { createRequestLogger, logSecurityEvent } from '@/lib/logger';
import { randomUUID } from 'crypto';

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
export async function POST(request: NextRequest) {
  const correlationId = randomUUID();
  const log = createRequestLogger(correlationId);

  try {
    // Get refresh token from cookies
    const refreshToken = request.cookies.get('refresh-token')?.value;

    if (!refreshToken) {
      log.warn('Token refresh failed - no refresh token provided');
      return NextResponse.json(
        { error: 'No refresh token provided' },
        { status: 401 }
      );
    }

    // Check if refresh token is blacklisted
    const isBlacklisted = await isTokenBlacklisted(refreshToken);
    if (isBlacklisted) {
      log.warn('Token refresh failed - token blacklisted');
      logSecurityEvent({
        type: 'token_refresh_blocked',
        reason: 'blacklisted_token',
        ip: request.ip || request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown'
      });
      return NextResponse.json(
        { error: 'Refresh token has been revoked' },
        { status: 401 }
      );
    }

    // Verify refresh token
    const payload = verifyRefreshToken(refreshToken);
    if (!payload) {
      log.warn('Token refresh failed - invalid or expired token');
      return NextResponse.json(
        { error: 'Invalid or expired refresh token' },
        { status: 401 }
      );
    }

    log.info('Token refresh attempt', { userId: payload.userId })

    // Get fresh user data from database
    const userQuery = await executeQuery(
      'SELECT id, email, name, role, tenant_id FROM users WHERE id = $1 AND status = $2',
      [payload.userId, 'active']
    );

    if (userQuery.rows.length === 0) {
      log.warn('Token refresh failed - user not found or inactive', {
        userId: payload.userId
      });
      return NextResponse.json(
        { error: 'User not found or inactive' },
        { status: 401 }
      );
    }

    const user = userQuery.rows[0];
    log.info('Token refreshed successfully', {
      userId: user.id,
      email: user.email
    });

    // Get user permissions
    const permissionsQuery = await executeQuery(
      'SELECT permission FROM user_permissions WHERE user_id = $1',
      [user.id]
    );
    const permissions = permissionsQuery.rows.map((row: any) => row.permission);

    // Generate new access token
    const newAccessToken = signJWT({
      sessionId: `${user.id}-${Date.now()}`,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenant_id,
      permissions,
    });

    // Optionally generate new refresh token (token rotation for better security)
    const newRefreshToken = signRefreshToken({
      userId: user.id,
      tenantId: user.tenant_id,
    });

    // Set new tokens in cookies
    const response = NextResponse.json({
      success: true,
      message: 'Token refreshed successfully',
    });

    // Set new access token (15 min expiry)
    response.cookies.set('auth-token', newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60, // 15 minutes
      path: '/',
    });

    // Set new refresh token (7 days expiry)
    response.cookies.set('refresh-token', newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });

    return response;
  } catch (error) {
    log.error('Token refresh error', error as Error);
    return NextResponse.json(
      { error: 'Failed to refresh token' },
      { status: 500 }
    );
  }
}
