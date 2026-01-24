import { NextRequest } from 'next/server'
import { verifyJWT } from '@/lib/jwt'
import { executeQuery } from '@/lib/db'
import bcrypt from 'bcryptjs'

export interface SuperAdminUser {
  id: string
  email: string
  role: 'super_admin'
}

export interface AuthResult {
  authorized: boolean
  user?: SuperAdminUser
  error?: string
}

/**
 * Verify super admin authentication from request
 */
export async function verifySuperAdminAuth(req: NextRequest): Promise<AuthResult> {
  try {
    // Get token from Authorization header or cookie
    const authHeader = req.headers.get('authorization')
    const cookieToken = req.cookies.get('auth-token')?.value
    const token = authHeader?.replace('Bearer ', '') || cookieToken

    console.log('🔍 Super Admin Auth Debug:', {
      hasAuthHeader: !!authHeader,
      hasCookieToken: !!cookieToken,
      hasToken: !!token,
      allCookies: Array.from(req.cookies.getAll()).map(c => c.name)
    })

    if (!token) {
      console.log('❌ No token found in request')
      return { authorized: false, error: 'No token provided' }
    }

    // Verify JWT token
    const decoded = verifyJWT(token)

    if (!decoded) {
      console.log('❌ Invalid or expired JWT token')
      return { authorized: false, error: 'Invalid or expired token' }
    }

    console.log('🔐 Token decoded:', {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role
    })

    if (decoded.role !== 'super_admin') {
      console.log('❌ Role mismatch:', decoded.role)
      return { authorized: false, error: 'Not a super admin' }
    }

    // Check if user exists in database (optional, for database-backed super admins)
    // Skip database check for environment-based admins (IDs starting with 'super-admin-')
    if (decoded.userId && !decoded.userId.startsWith('super-admin-')) {
      try {
        const result = await executeQuery(
          'SELECT id, email, role FROM users WHERE id = $1',
          [decoded.userId]
        )

        if (result.rows.length === 0 || result.rows[0].role !== 'super_admin') {
          console.log('❌ Super admin not found in database or invalid role')
          return { authorized: false, error: 'Invalid super admin user' }
        }
        console.log('✅ Database super admin verified')
      } catch (dbError) {
        console.log('⚠️ Database check failed:', dbError)
        // Don't fail auth if database is unavailable
      }
    } else if (decoded.userId?.startsWith('super-admin-')) {
      console.log('✅ Environment-based super admin (skipping DB check)')
    }

    return {
      authorized: true,
      user: {
        id: decoded.userId || 'super-admin',
        email: decoded.email,
        role: 'super_admin'
      }
    }
  } catch (error) {
    console.error('Super admin auth error:', error)
    return { authorized: false, error: 'Invalid or expired token' }
  }
}

/**
 * Super admin credentials configuration
 * Primary: Environment variables
 * Fallback: Hardcoded credentials for initial setup
 */
export const SUPER_ADMIN_CREDENTIALS = {
  // Primary credentials from environment
  email: process.env.SUPER_ADMIN_EMAIL || 'admin@neocodehub.com',
  password: process.env.SUPER_ADMIN_PASSWORD || '', // Must be set in .env

  // Fallback credentials (for development/testing only)
  fallbackEmail: 'admin@neocodehub.com',
  fallbackPassword: process.env.SUPER_ADMIN_FALLBACK_PASSWORD || 'changeme123'
}

/**
 * Validate super admin credentials
 */
export async function validateSuperAdminCredentials(
  email: string,
  password: string
): Promise<{ valid: boolean; user?: SuperAdminUser; error?: string }> {
  try {
    // Check primary credentials
    if (
      email === SUPER_ADMIN_CREDENTIALS.email &&
      password === SUPER_ADMIN_CREDENTIALS.password &&
      SUPER_ADMIN_CREDENTIALS.password !== ''
    ) {
      return {
        valid: true,
        user: {
          id: 'super-admin-primary',
          email: SUPER_ADMIN_CREDENTIALS.email,
          role: 'super_admin'
        }
      }
    }

    // Check fallback credentials (development only)
    if (
      process.env.NODE_ENV === 'development' &&
      email === SUPER_ADMIN_CREDENTIALS.fallbackEmail &&
      password === SUPER_ADMIN_CREDENTIALS.fallbackPassword
    ) {
      console.warn('⚠️  Using fallback super admin credentials - DO NOT USE IN PRODUCTION')
      return {
        valid: true,
        user: {
          id: 'super-admin-fallback',
          email: SUPER_ADMIN_CREDENTIALS.fallbackEmail,
          role: 'super_admin'
        }
      }
    }

    // Check database for super admin users
    const result = await executeQuery(
      'SELECT id, email, role, password_hash FROM users WHERE email = $1',
      [email]
    )

    if (result.rows.length > 0 && result.rows[0].role === 'super_admin') {
      const dbUser = result.rows[0]
      // Verify password using bcrypt
      const passwordMatch = await bcrypt.compare(password, dbUser.password_hash)

      if (passwordMatch) {
        return {
          valid: true,
          user: {
            id: dbUser.id,
            email: dbUser.email,
            role: 'super_admin'
          }
        }
      }
    }

    return { valid: false, error: 'Invalid credentials' }
  } catch (error) {
    console.error('Error validating super admin credentials:', error)
    return { valid: false, error: 'Authentication error' }
  }
}

/**
 * Check if super admin password is configured
 */
export function isSuperAdminConfigured(): boolean {
  return !!(process.env.SUPER_ADMIN_PASSWORD && process.env.SUPER_ADMIN_PASSWORD !== '')
}

/**
 * Get setup instructions for super admin
 */
export function getSuperAdminSetupInstructions(): string {
  if (isSuperAdminConfigured()) {
    return 'Super admin is configured. Use your credentials to login.'
  }

  return `
Super Admin Setup Required:

1. Set your super admin password in .env file:
   SUPER_ADMIN_EMAIL=admin@neocodehub.com
   SUPER_ADMIN_PASSWORD=your-secure-password-here

2. Optionally, set a fallback password for development:
   SUPER_ADMIN_FALLBACK_PASSWORD=dev-password

3. Restart the application

Current configuration:
- Email: ${SUPER_ADMIN_CREDENTIALS.email}
- Password: ${isSuperAdminConfigured() ? '✓ Configured' : '✗ Not configured'}
- Fallback: ${process.env.NODE_ENV === 'development' ? '✓ Available (dev only)' : '✗ Disabled'}
  `
}
