import winston from 'winston';
import fs from 'fs';
import path from 'path';

/**
 * Secure Logger Utility
 *
 * Features:
 * - Automatic sensitive data redaction
 * - Structured logging with timestamps
 * - Different log levels (debug, info, warn, error)
 * - File logging in production, console in development
 * - Request correlation IDs
 */

// Sensitive field patterns to redact
const SENSITIVE_PATTERNS = [
  'password',
  'token',
  'secret',
  'apiKey',
  'api_key',
  'accessToken',
  'refreshToken',
  'auth',
  'authorization',
  'cookie',
  'session',
  'jwt',
  'bearer',
  'credential',
  'private',
  'key',
];

/**
 * Redact sensitive data from objects
 */
function redactSensitiveData(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => redactSensitiveData(item));
  }

  const redacted: any = {};

  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();
    const isSensitive = SENSITIVE_PATTERNS.some(pattern =>
      lowerKey.includes(pattern.toLowerCase())
    );

    if (isSensitive) {
      redacted[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      redacted[key] = redactSensitiveData(value);
    } else {
      redacted[key] = value;
    }
  }

  return redacted;
}

/**
 * Custom format for redacting sensitive data
 */
const redactFormat = winston.format((info) => {
  if (info.meta) {
    info.meta = redactSensitiveData(info.meta);
  }

  // Also check the message for common patterns
  if (typeof info.message === 'string') {
    // Redact password values in log messages
    info.message = info.message.replace(
      /password[=:]\s*['"]?([^'"\s]+)['"]?/gi,
      'password=[REDACTED]'
    );
    // Redact token values
    info.message = info.message.replace(
      /token[=:]\s*['"]?([^'"\s]+)['"]?/gi,
      'token=[REDACTED]'
    );
    // Redact JWT tokens
    info.message = info.message.replace(
      /Bearer\s+[\w-]+\.[\w-]+\.[\w-]+/gi,
      'Bearer [REDACTED]'
    );
  }

  return info;
});

// Configure winston logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  format: winston.format.combine(
    winston.format.timestamp({
      format: 'YYYY-MM-DD HH:mm:ss'
    }),
    winston.format.errors({ stack: true }),
    redactFormat(),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'recruitment-platform',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    // Console transport for development
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, ...meta }) => {
          let metaStr = '';
          if (Object.keys(meta).length > 0) {
            // Filter out default meta fields for cleaner console output
            const { service, environment, ...restMeta } = meta;
            if (Object.keys(restMeta).length > 0) {
              metaStr = ` ${JSON.stringify(restMeta)}`;
            }
          }
          return `${timestamp} [${level}]: ${message}${metaStr}`;
        })
      ),
    }),
  ],
});

/**
 * Resolve a writable log directory.
 *
 * Winston's File transport creates its log directory eagerly in its
 * constructor, and it throws synchronously if that fails. Because this module
 * is imported by every API route, an unwritable directory used to abort route
 * module initialisation and turn every API response into a 500.
 *
 * We therefore resolve an absolute directory, verify we can actually write to
 * it, and fall back to console-only logging if we cannot. Logging must never
 * be able to take the API down.
 */
function resolveWritableLogDir(): string | null {
  const dir = path.resolve(process.env.LOG_DIR || path.join(process.cwd(), 'logs'));

  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return dir;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn(
      `[logger] File logging disabled: log directory "${dir}" is not writable ` +
        `(${(error as NodeJS.ErrnoException)?.code || 'unknown error'}). ` +
        `Falling back to console logging only.`
    );
    return null;
  }
}

// Never let a transport failure (full disk, revoked permissions, rotation
// error) surface as an unhandled 'error' event and crash the process.
logger.on('error', (error) => {
  // eslint-disable-next-line no-console
  console.error('[logger] transport error (suppressed):', error);
});

// Add file transport for production
if (process.env.NODE_ENV === 'production') {
  const logDir = resolveWritableLogDir();

  if (logDir) {
    try {
      logger.add(
        new winston.transports.File({
          filename: path.join(logDir, 'error.log'),
          level: 'error',
          maxsize: 10485760, // 10MB
          maxFiles: 10,
        })
      );

      logger.add(
        new winston.transports.File({
          filename: path.join(logDir, 'combined.log'),
          maxsize: 10485760, // 10MB
          maxFiles: 10,
        })
      );
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn(
        '[logger] Failed to attach file transports, continuing with console logging only:',
        error
      );
    }
  }
}

/**
 * Create a logger with correlation ID for request tracking
 */
export function createRequestLogger(correlationId: string) {
  return {
    debug: (message: string, meta?: any) =>
      logger.debug(message, { correlationId, meta: redactSensitiveData(meta) }),
    info: (message: string, meta?: any) =>
      logger.info(message, { correlationId, meta: redactSensitiveData(meta) }),
    warn: (message: string, meta?: any) =>
      logger.warn(message, { correlationId, meta: redactSensitiveData(meta) }),
    error: (message: string, error?: Error | any, meta?: any) =>
      logger.error(message, {
        correlationId,
        error: error instanceof Error ? {
          message: error.message,
          stack: error.stack,
          name: error.name,
        } : error,
        meta: redactSensitiveData(meta),
      }),
  };
}

/**
 * Security event logger - separate high-priority security events
 */
export function logSecurityEvent(event: {
  type: 'login_success' | 'login_failure' | 'access_denied' | 'token_revoked' | 'suspicious_activity' | 'rate_limit_exceeded';
  userId?: string;
  email?: string;
  ip?: string;
  userAgent?: string;
  details?: any;
}) {
  logger.warn('SECURITY_EVENT', {
    ...event,
    details: redactSensitiveData(event.details),
    timestamp: new Date().toISOString(),
  });
}

/**
 * Default export - use for simple logging
 */
export default {
  debug: (message: string, meta?: any) =>
    logger.debug(message, { meta: redactSensitiveData(meta) }),
  info: (message: string, meta?: any) =>
    logger.info(message, { meta: redactSensitiveData(meta) }),
  warn: (message: string, meta?: any) =>
    logger.warn(message, { meta: redactSensitiveData(meta) }),
  error: (message: string, error?: Error | any, meta?: any) =>
    logger.error(message, {
      error: error instanceof Error ? {
        message: error.message,
        stack: error.stack,
        name: error.name,
      } : error,
      meta: redactSensitiveData(meta),
    }),
};
