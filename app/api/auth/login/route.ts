import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { signJWT } from "@/lib/jwt"
import { withSecurityLogging } from "@/lib/audit-middleware"
import bcrypt from 'bcryptjs'

const DEFAULT_PASSWORD = "Welcome2025!"

async function loginHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const { email, password } = await request.json()
    const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown'
    const userAgent = request.headers.get('user-agent') || 'unknown'

    console.log('🔍 LOGIN ATTEMPT:')
    console.log('📧 Email:', email)
    console.log('🔑 Password:', password)

    // Input validation
    if (!email || !password) {
      return NextResponse.json({ 
        error: "Email and password are required" 
      }, { status: 400 })
    }

    // Get user from database - Check for user existence first, then active status
    let user = null
    let userExists = false
    
    try {
      // First check if user exists at all
      const existsResult = await executeQuery(`
        SELECT 
          id, email, name, role, status, 
          tenant_id as "tenantId", company_id as "companyId", subscription,
          password_hash, email_verified as "emailVerified", 
          must_change_password as "mustChangePassword", is_active as "isActive"
        FROM users 
        WHERE LOWER(email) = LOWER($1)
      `, [email])

      console.log('📊 Database returned:', existsResult.rows.length, 'users')

      if (existsResult.rows.length > 0) {
        userExists = true
        const foundUser = existsResult.rows[0]
        console.log('✅ User found:', foundUser.email, foundUser.role, 'isActive:', foundUser.isActive, 'status:', foundUser.status)

        // Check if user needs email verification
        if (!foundUser.emailVerified && foundUser.status === 'pending_verification') {
          console.log('❌ FAIL: Email not verified')
          return NextResponse.json({
            error: "Please verify your email before logging in. Check your inbox for the verification link.",
            code: 'EMAIL_NOT_VERIFIED'
          }, { status: 403 })
        }

        // Check if user is active
        if (!foundUser.isActive) {
          console.log('❌ FAIL: User account is suspended')
          // This will be logged by the middleware as a security event
          return NextResponse.json({
            error: "Your account has been suspended. Please contact support.",
            code: 'ACCOUNT_SUSPENDED'
          }, { status: 403 })
        }

        user = foundUser
      } else {
        console.log('❌ No user found for:', email)
      }
    } catch (dbError) {
      console.error("❌ Database error:", dbError)
      return NextResponse.json({ 
        error: "Database error" 
      }, { status: 500 })
    }

    if (!user) {
      console.log('❌ FAIL: User not found or inactive')
      // This will be logged by the middleware as a failed authentication
      return NextResponse.json({ 
        error: "Invalid email or password" 
      }, { status: 401 })
    }

    // Password verification - SIMPLE BCRYPT CHECK
    let passwordValid = false
    
    console.log('🔑 Checking password...')
    console.log('🔒 Hash exists:', !!user.password_hash)
    
    try {
      if (user.password_hash) {
        passwordValid = await bcrypt.compare(password, user.password_hash)
        console.log('🔒 Password valid:', passwordValid)
      }
    } catch (bcryptError) {
      console.error("❌ Bcrypt error:", bcryptError)
      return NextResponse.json({ 
        error: "Authentication error" 
      }, { status: 500 })
    }

    if (!passwordValid) {
      console.log('❌ FAIL: Invalid password')
      // This will be logged by the middleware as a failed authentication
      return NextResponse.json({ 
        error: "Invalid email or password" 
      }, { status: 401 })
    }

    console.log('✅ Password verification successful!')

    // Check if user is using default password and needs to change it
    let mustChangePassword = user.mustChangePassword || false
    let isDefaultPassword = false

    // Check if they logged in with the default password
    if (password === DEFAULT_PASSWORD) {
      console.log('🔄 User logged in with default password - will force password change')
      mustChangePassword = true
      isDefaultPassword = true
    }

    // Create JWT payload with password change flags
    const jwtPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      companyId: user.companyId,
      subscription: user.subscription,
      mustChangePassword: mustChangePassword,
      isDefaultPassword: isDefaultPassword,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60) // 7 days
    }

    // Sign JWT token
    const token = signJWT(jwtPayload)

    // Update user login info
    try {
      await executeQuery(`
        UPDATE users 
        SET last_login = CURRENT_TIMESTAMP, 
            last_login_ip = $2,
            failed_login_attempts = 0
        WHERE id = $1
      `, [user.id, ip])
    } catch (updateError) {
      console.error("Failed to update login info:", updateError)
    }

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

    // Set secure cookie
    response.cookies.set("auth-token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    })

    console.log(`✅ LOGIN SUCCESS for ${user.email}`)
    console.log(`🔄 Must change password: ${mustChangePassword}`)
    console.log(`🔑 Is default password: ${isDefaultPassword}`)
    return response

  } catch (error) {
    console.error("💥 LOGIN ERROR:", error)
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