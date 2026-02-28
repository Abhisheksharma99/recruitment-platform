import { randomBytes, createHash } from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import logger from './logger';

/**
 * CSRF Protection Implementation
 *
 * Uses double-submit cookie pattern:
 * 1. Server generates a random token and sets it as a cookie
 * 2. Client reads the cookie and sends it as X-CSRF-Token header
 * 3. Server validates that cookie and header match
 *
 * This prevents CSRF attacks because:
 * - Attackers cannot read cookies from another domain (same-origin policy)
 * - Attackers cannot set custom headers in simple requests
 */

const CSRF_COOKIE_NAME = 'csrf-token';
const CSRF_HEADER_NAME = 'x-csrf-token';
const CSRF_TOKEN_LENGTH = 32; // 32 bytes = 256 bits

/**
 * Generate a cryptographically secure CSRF token
 */
export function generateCsrfToken(): string {
  return randomBytes(CSRF_TOKEN_LENGTH).toString('base64url');
}

/**
 * Hash a CSRF token for secure storage
 * (Optional: can store unhashed for simpler validation)
 */
export function hashCsrfToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

/**
 * Get CSRF token from cookies
 */
export async function getCsrfTokenFromCookies(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(CSRF_COOKIE_NAME);
    return token?.value || null;
  } catch (error) {
    logger.error('Failed to get CSRF token from cookies', error as Error);
    return null;
  }
}

/**
 * Get CSRF token from request headers
 */
export function getCsrfTokenFromHeaders(request: NextRequest): string | null {
  return request.headers.get(CSRF_HEADER_NAME);
}

/**
 * Set CSRF token cookie in response
 */
export function setCsrfCookie(response: NextResponse, token: string): void {
  response.cookies.set(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // Must be false so JavaScript can read it
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 24, // 24 hours
  });
}

/**
 * Validate CSRF token from request
 * Returns true if valid, false otherwise
 */
export async function validateCsrfToken(request: NextRequest): Promise<boolean> {
  try {
    // Get token from cookie
    const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;

    // Get token from header
    const headerToken = request.headers.get(CSRF_HEADER_NAME);

    // Both must exist
    if (!cookieToken || !headerToken) {
      logger.warn('CSRF validation failed - missing token', {
        hasCookie: !!cookieToken,
        hasHeader: !!headerToken,
        method: request.method,
        url: request.url
      });
      return false;
    }

    // Tokens must match (constant-time comparison)
    const isValid = timingSafeEqual(cookieToken, headerToken);

    if (!isValid) {
      logger.warn('CSRF validation failed - token mismatch', {
        method: request.method,
        url: request.url
      });
    }

    return isValid;
  } catch (error) {
    logger.error('CSRF validation error', error as Error);
    return false;
  }
}

/**
 * Timing-safe string comparison to prevent timing attacks
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * CSRF protection middleware for API routes
 * Call this at the start of POST/PUT/DELETE handlers
 */
export async function requireCsrfToken(request: NextRequest): Promise<NextResponse | null> {
  // Only check CSRF for state-changing methods
  const method = request.method.toUpperCase();
  if (!['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    return null; // No CSRF check needed for GET/HEAD/OPTIONS
  }

  // Skip CSRF check for certain paths (like initial login)
  const pathname = new URL(request.url).pathname;
  const exemptPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/super-admin/auth/login',
  ];

  if (exemptPaths.includes(pathname)) {
    return null; // Exempt from CSRF check
  }

  // Validate CSRF token
  const isValid = await validateCsrfToken(request);

  if (!isValid) {
    logger.warn('CSRF token validation failed', {
      method,
      pathname,
      ip: request.ip || request.headers.get('x-forwarded-for') || 'unknown'
    });

    return NextResponse.json({
      error: 'Invalid CSRF token',
      code: 'CSRF_TOKEN_INVALID'
    }, { status: 403 });
  }

  return null; // Validation passed
}

/**
 * Generate and set CSRF token for a response
 * Call this after successful login or when initializing a session
 */
export function initializeCsrfToken(response: NextResponse): string {
  const token = generateCsrfToken();
  setCsrfCookie(response, token);
  return token;
}

/**
 * Get or create CSRF token
 * Returns existing token from cookies or generates a new one
 */
export async function getOrCreateCsrfToken(): Promise<string> {
  const existingToken = await getCsrfTokenFromCookies();

  if (existingToken) {
    return existingToken;
  }

  return generateCsrfToken();
}

/**
 * Clear CSRF token (on logout)
 */
export function clearCsrfToken(response: NextResponse): void {
  response.cookies.delete(CSRF_COOKIE_NAME);
}
