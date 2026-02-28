import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { formatZodError } from './schemas';
import logger from '../logger';

/**
 * Validation Middleware for API Routes
 *
 * Provides utilities to validate request data (body, query, params)
 * before processing in API handlers.
 */

export interface ValidationSchemas {
  body?: z.ZodSchema;
  query?: z.ZodSchema;
  params?: z.ZodSchema;
}

/**
 * Validate request body
 */
export async function validateBody<T>(
  request: NextRequest,
  schema: z.ZodSchema<T>
): Promise<{ success: true; data: T } | { success: false; error: NextResponse }> {
  try {
    const body = await request.json();
    const validated = schema.parse(body);

    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.warn('Request body validation failed', {
        url: request.url,
        method: request.method,
        errors: formatZodError(error),
      });

      return {
        success: false,
        error: NextResponse.json({
          error: 'Validation failed',
          details: formatZodError(error),
        }, { status: 400 }),
      };
    }

    logger.error('Failed to parse request body', error as Error, {
      url: request.url,
      method: request.method,
    });

    return {
      success: false,
      error: NextResponse.json({
        error: 'Invalid request body',
      }, { status: 400 }),
    };
  }
}

/**
 * Validate query parameters
 */
export function validateQuery<T>(
  request: NextRequest,
  schema: z.ZodSchema<T>
): { success: true; data: T } | { success: false; error: NextResponse } {
  try {
    const url = new URL(request.url);
    const queryParams = Object.fromEntries(url.searchParams.entries());
    const validated = schema.parse(queryParams);

    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.warn('Query parameter validation failed', {
        url: request.url,
        method: request.method,
        errors: formatZodError(error),
      });

      return {
        success: false,
        error: NextResponse.json({
          error: 'Invalid query parameters',
          details: formatZodError(error),
        }, { status: 400 }),
      };
    }

    return {
      success: false,
      error: NextResponse.json({
        error: 'Invalid query parameters',
      }, { status: 400 }),
    };
  }
}

/**
 * Validate route parameters (e.g., /api/users/[id])
 */
export function validateParams<T>(
  params: Record<string, string>,
  schema: z.ZodSchema<T>
): { success: true; data: T } | { success: false; error: NextResponse } {
  try {
    const validated = schema.parse(params);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.warn('Route parameter validation failed', {
        params,
        errors: formatZodError(error),
      });

      return {
        success: false,
        error: NextResponse.json({
          error: 'Invalid route parameters',
          details: formatZodError(error),
        }, { status: 400 }),
      };
    }

    return {
      success: false,
      error: NextResponse.json({
        error: 'Invalid route parameters',
      }, { status: 400 }),
    };
  }
}

/**
 * Higher-order function to add validation to API route handlers
 *
 * Usage:
 * ```typescript
 * import { withValidation } from '@/lib/validation/middleware';
 * import { createUserSchema } from '@/lib/validation/schemas';
 *
 * async function handler(request: NextRequest, { validatedData }) {
 *   // validatedData.body is already validated and typed
 *   const user = await createUser(validatedData.body);
 *   return NextResponse.json(user);
 * }
 *
 * export const POST = withValidation(handler, {
 *   body: createUserSchema,
 * });
 * ```
 */
export function withValidation<T extends ValidationSchemas>(
  handler: (
    request: NextRequest,
    context: {
      params?: Record<string, string>;
      validatedData: {
        body?: T['body'] extends z.ZodSchema ? z.infer<T['body']> : never;
        query?: T['query'] extends z.ZodSchema ? z.infer<T['query']> : never;
        params?: T['params'] extends z.ZodSchema ? z.infer<T['params']> : never;
      };
    }
  ) => Promise<NextResponse>,
  schemas: T
) {
  return async (
    request: NextRequest,
    context?: { params?: Record<string, string> }
  ): Promise<NextResponse> => {
    const validatedData: any = {};

    // Validate body if schema provided
    if (schemas.body) {
      const result = await validateBody(request, schemas.body);
      if (!result.success) {
        return result.error;
      }
      validatedData.body = result.data;
    }

    // Validate query if schema provided
    if (schemas.query) {
      const result = validateQuery(request, schemas.query);
      if (!result.success) {
        return result.error;
      }
      validatedData.query = result.data;
    }

    // Validate params if schema provided
    if (schemas.params && context?.params) {
      const result = validateParams(context.params, schemas.params);
      if (!result.success) {
        return result.error;
      }
      validatedData.params = result.data;
    }

    // All validations passed, call handler
    try {
      return await handler(request, {
        params: context?.params,
        validatedData,
      });
    } catch (error) {
      logger.error('API handler error after validation', error as Error, {
        url: request.url,
        method: request.method,
      });

      return NextResponse.json({
        error: 'Internal server error',
      }, { status: 500 });
    }
  };
}

/**
 * Simplified validation for single-schema routes
 *
 * Usage:
 * ```typescript
 * export const POST = validateRequest(createUserSchema, async (data) => {
 *   const user = await createUser(data);
 *   return NextResponse.json(user);
 * });
 * ```
 */
export function validateRequest<T>(
  schema: z.ZodSchema<T>,
  handler: (data: T, request: NextRequest) => Promise<NextResponse>
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const result = await validateBody(request, schema);

    if (!result.success) {
      return result.error;
    }

    try {
      return await handler(result.data, request);
    } catch (error) {
      logger.error('API handler error after validation', error as Error, {
        url: request.url,
        method: request.method,
      });

      return NextResponse.json({
        error: 'Internal server error',
      }, { status: 500 });
    }
  };
}

/**
 * Validate and sanitize file upload
 */
export async function validateFileUpload(
  request: NextRequest,
  maxSizeMB: number = 10
): Promise<{ success: true; data: { filename: string; mimeType: string; size: number; buffer: Buffer } } | { success: false; error: NextResponse }> {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return {
        success: false,
        error: NextResponse.json({
          error: 'No file provided',
        }, { status: 400 }),
      };
    }

    // Validate file size
    const maxSize = maxSizeMB * 1024 * 1024;
    if (file.size > maxSize) {
      return {
        success: false,
        error: NextResponse.json({
          error: `File size exceeds ${maxSizeMB}MB limit`,
        }, { status: 413 }),
      };
    }

    // Validate MIME type
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'image/gif',
      'text/plain',
    ];

    if (!allowedTypes.includes(file.type)) {
      return {
        success: false,
        error: NextResponse.json({
          error: 'Invalid file type. Allowed types: PDF, DOC, DOCX, JPG, PNG, GIF, TXT',
        }, { status: 400 }),
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    return {
      success: true,
      data: {
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        buffer,
      },
    };
  } catch (error) {
    logger.error('File upload validation failed', error as Error, {
      url: request.url,
    });

    return {
      success: false,
      error: NextResponse.json({
        error: 'Failed to process file upload',
      }, { status: 400 }),
    };
  }
}
