import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { signJWT, signRefreshToken } from "@/lib/jwt"
import { withSecurityLogging } from "@/lib/audit-middleware"
import { createRequestLogger, logSecurityEvent } from "@/lib/logger"
import { checkRateLimitByIP, checkRateLimitByEmail, recordAttempt, calculateProgressiveDelay } from "@/lib/rate-limiter"
import { initializeCsrfToken } from "@/lib/csrf"
import bcrypt from 'bcryptjs'
import { randomUUID } from 'crypto'
import { z } from 'zod'

const DEFAULT_PASSWORD = "Welcome2025!"

// Define validation schema inline
const loginBodySchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim().max(255),
  password: z.string().min(1, 'Password is required'),
})

async function loginHandler(request: NextRequest): Promise<NextResponse> {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  try {
    // Validate request body
    const body = await request.json()
    const validation = loginBodySchema.safeParse(body)
    if (!validation.success) {
      const errors = validation.error.errors.map(e => e.message).join(', ')
      return NextResponse.json({
        error: errors
      }, { status: 400 })
    }

    const { email, password } = validation.data
    const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
    const userAgent = request.headers.get('user-agent') || 'unknown'

    log.info('Login attempt', { email, ip, userAgent })

    // Check rate limiting by IP
    const ipRateLimit = await checkRateLimitByIP(ip, 'login')
    if (!ipRateLimit.allowed) {
      log.warn('Login blocked - IP rate limit exceeded', {
        ip,
        resetAt: ipRateLimit.resetAt
      })
      logSecurityEvent({
        type: 'rate_limit_exceeded',
        ip,
        userAgent,
        details: {
          reason: 'ip_rate_limit',
          resetAt: ipRateLimit.resetAt
        }
      })
      return NextResponse.json({
        error: 'Too many login attempts. Please try again later.',
        resetAt: ipRateLimit.resetAt.toISOString()
      }, { status: 429 })
    }

    // Check rate limiting by email
    const emailRateLimit = await checkRateLimitByEmail(email, 'login')
    if (!emailRateLimit.allowed) {
      log.warn('Login blocked - email rate limit exceeded', {
        email,
        ip,
        resetAt: emailRateLimit.resetAt
      })
      logSecurityEvent({
        type: 'rate_limit_exceeded',
        email,
        ip,
        userAgent,
        details: {
          reason: 'email_rate_limit',
          resetAt: emailRateLimit.resetAt
        }
      })
      return NextResponse.json({
        error: 'Too many login attempts for this account. Please try again later.',
        resetAt: emailRateLimit.resetAt.toISOString()
      }, { status: 429 })
    }

    // Get user from database - Check for user existence first, then active status
    let user = null
    let userExists = false
    
    try {
      // First check if user exists at all (join tenants to get company info)
      const existsResult = await executeQuery(`
        SELECT
          u.id, u.email, u.name, u.role, u.status,
          u.tenant_id as "tenantId",
          u.password_hash, u.email_verified as "emailVerified",
          u.must_change_password as "mustChangePassword", u.is_active as "isActive",
          t.company_id as "companyId",
          t.subscription_status as "subscriptionStatus",
          t.plan as "subscriptionPlan"
        FROM users u
        LEFT JOIN tenants t ON u.tenant_id = t.id
        WHERE LOWER(u.email) = LOWER($1)
      `, [email])

      log.debug('Database query result', { userCount: existsResult.rows.length })

      if (existsResult.rows.length > 0) {
        userExists = true
        const foundUser = existsResult.rows[0]
        log.debug('User found', {
          email: foundUser.email,
          role: foundUser.role,
          isActive: foundUser.isActive,
          status: foundUser.status
        })

        // Check if user needs email verification
        if (!foundUser.emailVerified && foundUser.status === 'pending_verification') {
          log.warn('Login failed - email not verified', { email, ip })
          await recordAttempt(`ip:${ip}`, 'login', false)
          await recordAttempt(`email:${email.toLowerCase()}`, 'login', false)
          logSecurityEvent({
            type: 'login_failure',
            email,
            ip,
            userAgent,
            details: { reason: 'email_not_verified' }
          })
          return NextResponse.json({
            error: "Please verify your email before logging in. Check your inbox for the verification link.",
            code: 'EMAIL_NOT_VERIFIED'
          }, { status: 403 })
        }

        // Check if user is active
        if (!foundUser.isActive) {
          log.warn('Login failed - account suspended', { email, ip })
          await recordAttempt(`ip:${ip}`, 'login', false)
          await recordAttempt(`email:${email.toLowerCase()}`, 'login', false)
          logSecurityEvent({
            type: 'login_failure',
            email,
            ip,
            userAgent,
            details: { reason: 'account_suspended' }
          })
          return NextResponse.json({
            error: "Your account has been suspended. Please contact support.",
            code: 'ACCOUNT_SUSPENDED'
          }, { status: 403 })
        }

        user = foundUser
      } else {
        log.warn('Login failed - user not found', { email, ip })
      }
    } catch (dbError) {
      log.error("Database error during login", dbError as Error, { email, ip })
      return NextResponse.json({
        error: "Database error"
      }, { status: 500 })
    }

    if (!user) {
      log.warn('Login failed - invalid credentials', { email, ip })
      await recordAttempt(`ip:${ip}`, 'login', false)
      if (email) {
        await recordAttempt(`email:${email.toLowerCase()}`, 'login', false)
      }
      logSecurityEvent({
        type: 'login_failure',
        email,
        ip,
        userAgent,
        details: { reason: 'invalid_credentials' }
      })
      return NextResponse.json({
        error: "Invalid email or password"
      }, { status: 401 })
    }

    // Password verification
    let passwordValid = false

    log.debug('Verifying password', { hasPasswordHash: !!user.password_hash })

    try {
      if (user.password_hash) {
        passwordValid = await bcrypt.compare(password, user.password_hash)
      }
    } catch (bcryptError) {
      log.error("Password verification error", bcryptError as Error, { email, ip })
      return NextResponse.json({
        error: "Authentication error"
      }, { status: 500 })
    }

    if (!passwordValid) {
      log.warn('Login failed - invalid password', { email, ip })
      await recordAttempt(`ip:${ip}`, 'login', false)
      await recordAttempt(`email:${email.toLowerCase()}`, 'login', false)

      // Update failed login attempts in database
      await executeQuery(
        `UPDATE users
         SET failed_login_attempts = COALESCE(failed_login_attempts, 0) + 1
         WHERE id = $1`,
        [user.id]
      )

      logSecurityEvent({
        type: 'login_failure',
        email,
        ip,
        userAgent,
        details: { reason: 'invalid_password' }
      })
      return NextResponse.json({
        error: "Invalid email or password"
      }, { status: 401 })
    }

    log.info('Password verification successful', { email, userId: user.id })

    // Record successful login attempt
    await recordAttempt(`ip:${ip}`, 'login', true)
    await recordAttempt(`email:${email.toLowerCase()}`, 'login', true)

    // Check if user is using default password and needs to change it
    let mustChangePassword = user.mustChangePassword || false
    let isDefaultPassword = false

    // Check if they logged in with the default password
    if (password === DEFAULT_PASSWORD) {
      log.warn('User logged in with default password - forcing password change', {
        email,
        userId: user.id
      })
      mustChangePassword = true
      isDefaultPassword = true
    }

    // Get user permissions
    let permissions: string[] = []
    try {
      const permissionsQuery = await executeQuery(
        'SELECT permission FROM user_permissions WHERE user_id = $1',
        [user.id]
      )
      permissions = permissionsQuery.rows.map((row: any) => row.permission)
    } catch (error) {
      log.error('Failed to fetch user permissions', error as Error, {
        userId: user.id
      })
    }

    // Create JWT payload with password change flags
    const sessionId = `${user.id}-${Date.now()}`
    const jwtPayload = {
      sessionId,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      companyId: user.companyId || null,
      permissions,
      subscription: user.subscriptionPlan ? {
        tier: user.subscriptionPlan,
        features: [],
      } : undefined,
    }

    // Sign access token (15 min expiry) and refresh token (7 days expiry)
    const accessToken = signJWT(jwtPayload)
    const refreshToken = signRefreshToken({
      userId: user.id,
      tenantId: user.tenantId,
    })

    // Update user login info
    try {
      await executeQuery(`
        UPDATE users
        SET last_login = CURRENT_TIMESTAMP,
            failed_login_attempts = 0
        WHERE id = $1
      `, [user.id])
    } catch (updateError) {
      log.error("Failed to update login info", updateError as Error, {
        userId: user.id,
        ip
      })
    }

    // Log successful login
    log.info('Login successful', {
      userId: user.id,
      email,
      role: user.role,
      ip,
      mustChangePassword
    })
    logSecurityEvent({
      type: 'login_success',
      userId: user.id,
      email,
      ip,
      userAgent,
      details: {
        role: user.role,
        mustChangePassword
      }
    })

    // Create response with password change info
    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        companyId: user.companyId,
        mustChangePassword: mustChangePassword,
        isDefaultPassword: isDefaultPassword
      },
      success: true
    })

    // Set secure cookies for both access and refresh tokens
    response.cookies.set("auth-token", accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 15 * 60, // 15 minutes
      path: "/",
    })

    response.cookies.set("refresh-token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    })

    // Initialize CSRF token for this session
    const csrfToken = initializeCsrfToken(response)
    log.debug('CSRF token initialized', { userId: user.id })

    return response

  } catch (error) {
    // Error occurred before log was created, create one now
    const errorLog = createRequestLogger(randomUUID())
    errorLog.error("Login handler error", error as Error)
    return NextResponse.json({
      error: "Internal server error"
    }, { status: 500 })
  }
}

export const POST = withSecurityLogging(
  loginHandler,
  "user_login_attempt",
  (request) => ({
    resourceType: "authentication",
    action: "login_attempt",
    loginMethod: "password",
    severity: "medium"
  })
)