import jwt from 'jsonwebtoken';

export interface JWTPayload {
  sessionId: string;
  permissions: string[];
  userId: string;
  email: string;
  name: string;
  role: string;
  tenantId: string | null;
  subscription?: {
    tier: string;
    features: string[];
  };
}

// JWT secrets - will be validated at runtime
const JWT_SECRET = process.env.JWT_SECRET || '';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '';

// Validation helper
function ensureSecretExists(secret: string, name: string): string {
  if (!secret) {
    throw new Error(`${name} environment variable is required`);
  }
  return secret;
}

// Token expiration times
const ACCESS_TOKEN_EXPIRY = '15m'; // 15 minutes for access tokens
const REFRESH_TOKEN_EXPIRY = '7d'; // 7 days for refresh tokens

/**
 * Sign a JWT access token with proper HMAC-SHA256 encryption
 */
export function signJWT(payload: JWTPayload): string {
  const secret = ensureSecretExists(JWT_SECRET, 'JWT_SECRET');
  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn: ACCESS_TOKEN_EXPIRY,
  });
}

/**
 * Sign a JWT refresh token
 */
export function signRefreshToken(payload: { userId: string; tenantId: string | null }): string {
  const secret = ensureSecretExists(JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET');
  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn: REFRESH_TOKEN_EXPIRY,
  });
}

/**
 * Verify and decode a JWT access token
 * Returns the payload if valid, null if invalid or expired
 */
export function verifyJWT(token: string): JWTPayload | null {
  try {
    const secret = ensureSecretExists(JWT_SECRET, 'JWT_SECRET');
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
    }) as JWTPayload;

    return decoded;
  } catch (error) {
    // Token is invalid or expired
    return null;
  }
}

/**
 * Verify and decode a JWT refresh token
 */
export function verifyRefreshToken(token: string): { userId: string; tenantId: string | null } | null {
  try {
    const secret = ensureSecretExists(JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET');
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
    }) as { userId: string; tenantId: string | null };

    return decoded;
  } catch (error) {
    // Token is invalid or expired
    return null;
  }
}

/**
 * Decode JWT without verification (for debugging only)
 * DO NOT use for authentication - always use verifyJWT
 */
export function decodeJWT(token: string): JWTPayload | null {
  try {
    return jwt.decode(token) as JWTPayload;
  } catch (error) {
    return null;
  }
}
