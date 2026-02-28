import { NextResponse } from 'next/server';
import { getOrCreateCsrfToken, setCsrfCookie } from '@/lib/csrf';

/**
 * GET /api/auth/csrf
 *
 * Returns a CSRF token for the current session.
 * This endpoint is used by client-side code to obtain a CSRF token
 * before making state-changing requests (POST/PUT/DELETE).
 *
 * The token is also set as a cookie so it can be validated on subsequent requests.
 */
export async function GET() {
  try {
    // Get existing token or create new one
    const token = await getOrCreateCsrfToken();

    // Create response with token in body
    const response = NextResponse.json({
      csrfToken: token,
      success: true
    });

    // Also set as cookie for double-submit pattern
    setCsrfCookie(response, token);

    return response;

  } catch (error) {
    console.error('Failed to generate CSRF token:', error);
    return NextResponse.json({
      error: 'Failed to generate CSRF token'
    }, { status: 500 });
  }
}
