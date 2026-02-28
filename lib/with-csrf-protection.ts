import { NextRequest, NextResponse } from 'next/server';
import { requireCsrfToken } from './csrf';
import logger from './logger';

/**
 * Higher-order function to add CSRF protection to API route handlers
 *
 * Usage:
 * ```typescript
 * import { withCsrfProtection } from '@/lib/with-csrf-protection';
 *
 * async function handler(request: NextRequest) {
 *   // Your handler logic
 *   return NextResponse.json({ success: true });
 * }
 *
 * export const POST = withCsrfProtection(handler);
 * ```
 */
export function withCsrfProtection(
  handler: (request: NextRequest) => Promise<NextResponse>
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    // Check CSRF token
    const csrfError = await requireCsrfToken(request);

    if (csrfError) {
      // CSRF validation failed
      return csrfError;
    }

    // CSRF validation passed, call original handler
    try {
      return await handler(request);
    } catch (error) {
      logger.error('API handler error', error as Error, {
        method: request.method,
        url: request.url
      });

      return NextResponse.json({
        error: 'Internal server error'
      }, { status: 500 });
    }
  };
}

/**
 * Conditional CSRF protection - only applies to certain methods
 *
 * Usage:
 * ```typescript
 * export const POST = withCsrfProtection(handler);
 * export const GET = handler; // No CSRF protection for GET
 * ```
 */
export function protectMutations(
  handler: (request: NextRequest) => Promise<NextResponse>
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const method = request.method.toUpperCase();

    // Only protect state-changing methods
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      const csrfError = await requireCsrfToken(request);
      if (csrfError) {
        return csrfError;
      }
    }

    return handler(request);
  };
}
