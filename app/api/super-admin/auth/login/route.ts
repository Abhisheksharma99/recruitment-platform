import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { signJWT } from "@/lib/jwt"
import bcrypt from 'bcryptjs'
import { validateSuperAdminCredentials, isSuperAdminConfigured, getSuperAdminSetupInstructions } from '@/lib/auth/super-admin-auth'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { email, password } = await request.json()
    const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
    const userAgent = request.headers.get('user-agent') || 'unknown'

    console.log("Super admin login attempt:", { email, ip })

    // Input validation
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 })
    }

    // Check if super admin is configured
    if (!isSuperAdminConfigured() && process.env.NODE_ENV === 'production') {
      console.error('⚠️  Super admin password not configured in production!')
      return NextResponse.json({
        error: "Super admin not configured. Please contact system administrator.",
        setup: false
      }, { status: 503 })
    }

    // Rate limiting for super admin (stricter)
    try {
      const windowStart = new Date(Date.now() - 60 * 60 * 1000) // 1 hour
      
      const result = await executeQuery(`
        SELECT COUNT(*) as attempt_count
        FROM login_attempts 
        WHERE email = $1 AND success = false AND attempted_at > $2
      `, [email, windowStart])

      const attemptCount = parseInt(result.rows[0]?.attempt_count || '0')
      
      if (attemptCount >= 3) { // Stricter for super admin
        await executeQuery(`
          INSERT INTO login_attempts (email, ip_address, user_agent, success, failure_reason)
          VALUES ($1, $2, $3, $4, $5)
        `, [email, ip, userAgent, false, 'rate_limited'])

        return NextResponse.json({
          error: "Too many failed super admin login attempts. Account temporarily locked."
        }, { status: 429 })
      }
    } catch (rateLimitError) {
      console.log("Super admin rate limiting check failed:", rateLimitError)
    }

    // Validate super admin credentials using new auth system
    const validation = await validateSuperAdminCredentials(email, password)

    if (!validation.valid) {
      await executeQuery(`
        INSERT INTO login_attempts (email, ip_address, user_agent, success, failure_reason)
        VALUES ($1, $2, $3, $4, $5)
      `, [email, ip, userAgent, false, validation.error || 'invalid_credentials']).catch(() => {})

      console.log('❌ Super admin login failed:', validation.error)
      return NextResponse.json({ error: validation.error || "Invalid credentials" }, { status: 401 })
    }

    const superAdmin = validation.user
    console.log('✅ Super admin credentials validated:', superAdmin?.email)

    // Create session
    const sessionId = `super_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    try {
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours for super admin

      await executeQuery(`
        INSERT INTO user_sessions (
          id, user_id, refresh_token_hash, device_info, ip_address,
          user_agent, expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        sessionId,
        superAdmin!.id,
        'super_admin_hash',
        JSON.stringify({ ip, userAgent }),
        ip,
        userAgent,
        expiresAt
      ])
    } catch (sessionError) {
      console.log("Failed to create super admin session:", sessionError)
    }

    // Update last login (if exists in database)
    try {
      await executeQuery(
        'UPDATE users SET last_login_at = CURRENT_TIMESTAMP, last_login_ip = $1 WHERE id = $2',
        [ip, superAdmin!.id]
      )
    } catch (updateError) {
      // Ignore error - super admin might not be in users table if using env credentials
      console.log("Could not update super admin last login (expected if using env credentials)")
    }

    // Create JWT payload
    const jwtPayload = {
      userId: superAdmin!.id,
      email: superAdmin!.email,
      name: superAdmin!.email.split('@')[0].charAt(0).toUpperCase() + superAdmin!.email.split('@')[0].slice(1),
      role: "super_admin",
      tenantId: null,
      subscription: {
        tier: "unlimited",
        features: ["all"],
      },
      permissions: [
        "manage_tenants",
        "manage_subscriptions",
        "manage_features",
        "access_audit_logs",
        "revoke_access",
        "view_usage_stats",
        "system_maintenance",
        "manage_users",
        "view_analytics",
        "bulk_operations"
      ],
      sessionId: sessionId
    }

    // Sign JWT token
    const token = signJWT(jwtPayload)

    // Record successful login
    try {
      await executeQuery(`
        INSERT INTO login_attempts (email, ip_address, user_agent, success)
        VALUES ($1, $2, $3, $4)
      `, [email, ip, userAgent, true])
    } catch (logError) {
      console.log("Failed to log super admin success:", logError)
    }

    // Create response
    const response = NextResponse.json({
      user: jwtPayload,
      success: true,
    })

    // Set cookie
    response.cookies.set("auth-token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    })

    console.log("✅ Super admin login successful:", email)
    return response

  } catch (error) {
    console.error("Super admin login error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}