// app/api/auth/verify-email/route.ts - Email verification endpoint
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { EmailService } from "@/lib/email"
import { withUserActionLogging } from "@/lib/audit-middleware"
import { createRequestLogger } from "@/lib/logger"
import { randomUUID } from 'crypto'
import { z } from 'zod'

const verifyEmailQuerySchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
  email: z.string().email('Invalid email address'),
})

async function verifyEmailHandler(request: NextRequest): Promise<NextResponse> {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  try {
    const { searchParams } = new URL(request.url)
    const queryParams = {
      token: searchParams.get('token'),
      email: searchParams.get('email')
    }

    // Validate query parameters
    const validation = verifyEmailQuerySchema.safeParse(queryParams)
    if (!validation.success) {
      return NextResponse.json({
        error: "Missing or invalid verification token or email",
        code: 'MISSING_PARAMETERS'
      }, { status: 400 })
    }

    const { token, email } = validation.data

    log.info('Email verification attempt', {
      email,
      tokenPreview: token.substring(0, 10) + '...'
    })

    // Find user with matching token and email
    const userResult = await executeQuery(`
      SELECT 
        id, email, name, status, email_verified, 
        email_verification_token, email_verification_expires,
        tenant_id, company_id, subscription
      FROM users 
      WHERE LOWER(email) = LOWER($1) 
        AND email_verification_token = $2
        AND email_verification_expires > CURRENT_TIMESTAMP
    `, [email, token])

    if (userResult.rows.length === 0) {
      log.warn('Invalid or expired verification token', { email })
      return NextResponse.json({
        error: "Invalid or expired verification link. Please request a new verification email.",
        code: 'INVALID_TOKEN'
      }, { status: 400 })
    }

    const user = userResult.rows[0]

    if (user.email_verified) {
      log.info('Email already verified', { email, userId: user.id })
      return NextResponse.json({
        message: "Email is already verified. You can now sign in to your account.",
        alreadyVerified: true,
        loginUrl: '/login'
      })
    }

    log.info('Verifying email for user', { userId: user.id, email })

    // Start transaction
    await executeQuery('BEGIN')

    try {
      // 1. Update user status to verified and active
      await executeQuery(`
        UPDATE users SET 
          email_verified = true,
          is_active = true,
          status = 'active',
          email_verification_token = NULL,
          email_verification_expires = NULL,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [user.id])

      // 2. Activate the tenant and trial subscription
      await executeQuery(`
        UPDATE tenants SET 
          subscription_status = 'trial_active',
          last_active = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [user.tenant_id])

      // 3. Update usage statistics
      await executeQuery(`
        UPDATE tenants SET 
          usage = jsonb_set(
            COALESCE(usage, '{}'),
            '{activeUsers}',
            '1'
          )
        WHERE id = $1
      `, [user.tenant_id])

      // 4. Update user's subscription to active
      const updatedSubscription = {
        ...user.subscription || {},
        isActive: true,
        activatedAt: new Date().toISOString()
      }

      await executeQuery(`
        UPDATE users SET subscription = $1 WHERE id = $2
      `, [JSON.stringify(updatedSubscription), user.id])

      // 5. Log the verification event
      await executeQuery(`
        INSERT INTO user_verification_log (
          user_id, email, verification_type, status, 
          verified_at, ip_address, user_agent
        ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5, $6)
      `, [
        user.id,
        user.email,
        'email_registration',
        'success',
        getClientIP(request),
        request.headers.get('user-agent') || 'unknown'
      ])

      // Commit transaction before sending welcome email
      await executeQuery('COMMIT')

      log.info('Email verified successfully', {
        userId: user.id,
        email: user.email,
        tenantId: user.tenant_id
      })

      // 6. Send welcome email
      const companyResult = await executeQuery(`
        SELECT name FROM companies WHERE id = $1
      `, [user.company_id])

      const companyName = companyResult.rows[0]?.name || 'Your Company'
      const loginUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login`

      const welcomeEmailSent = await EmailService.sendWelcomeEmail({
        to: user.email,
        name: user.name,
        companyName,
        loginUrl
      })

      if (!welcomeEmailSent) {
        log.warn('Welcome email failed to send', {
          userId: user.id,
          email: user.email
        })
      }

      return NextResponse.json({
        success: true,
        message: "Email verified successfully! Your free trial is now active.",
        data: {
          userId: user.id,
          email: user.email,
          name: user.name,
          companyName,
          trialActive: true,
          loginUrl,
          welcomeEmailSent
        }
      })

    } catch (innerError) {
      await executeQuery('ROLLBACK')
      throw innerError
    }

  } catch (error) {
    log.error("Email verification error", error as Error)

    return NextResponse.json({
      error: "Email verification failed. Please try again or contact support.",
      code: 'VERIFICATION_ERROR',
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Resend verification email endpoint
async function resendVerificationHandler(request: NextRequest): Promise<NextResponse> {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  try {
    const body = await request.json()
    const { email } = body

    if (!email) {
      return NextResponse.json({
        error: "Email address is required",
        code: 'MISSING_EMAIL'
      }, { status: 400 })
    }

    log.info('Resending verification email', { email })

    // Find unverified user
    const userResult = await executeQuery(`
      SELECT id, email, name, email_verified, company_id
      FROM users 
      WHERE LOWER(email) = LOWER($1) AND email_verified = false
    `, [email])

    if (userResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "No unverified account found with this email address",
        code: 'USER_NOT_FOUND'
      }, { status: 404 })
    }

    const user = userResult.rows[0]

    // Generate new verification token
    const newToken = EmailService.generateVerificationToken()
    const newExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Update token in database
    await executeQuery(`
      UPDATE users SET 
        email_verification_token = $1,
        email_verification_expires = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
    `, [newToken, newExpiry, user.id])

    // Get company name
    const companyResult = await executeQuery(`
      SELECT name FROM companies WHERE id = $1
    `, [user.company_id])

    const companyName = companyResult.rows[0]?.name || 'Your Company'

    // Send new verification email
    const emailSent = await EmailService.sendVerificationEmail({
      to: user.email,
      name: user.name,
      verificationToken: newToken,
      companyName
    })

    if (!emailSent) {
      log.error('Failed to send verification email', new Error('Email send failed'), {
        email
      })
      return NextResponse.json({
        error: "Failed to send verification email. Please try again later.",
        code: 'EMAIL_SEND_ERROR'
      }, { status: 500 })
    }

    log.info('Verification email resent successfully', { email })

    return NextResponse.json({
      success: true,
      message: "Verification email sent! Please check your inbox and spam folder."
    })

  } catch (error) {
    log.error("Resend verification error", error as Error)

    return NextResponse.json({
      error: "Failed to resend verification email. Please try again.",
      code: 'RESEND_ERROR',
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const realIP = request.headers.get('x-real-ip')
  
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  
  if (realIP) {
    return realIP
  }
  
  return 'unknown'
}

export const GET = withUserActionLogging(
  verifyEmailHandler,
  "email_verified",
  (request) => ({
    resourceType: "user",
    action: "email_verification",
    method: "GET"
  })
)

export const POST = withUserActionLogging(
  resendVerificationHandler,
  "verification_email_resent",
  (request) => ({
    resourceType: "user",
    action: "resend_verification_email",
    method: "POST"
  })
)