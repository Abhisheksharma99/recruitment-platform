import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { signJWT } from "@/lib/jwt"
import bcrypt from 'bcryptjs'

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

    // Get super admin data
    let superAdmin = null
    
    // Try database first
    try {
      const result = await executeQuery(`
        SELECT id, email, name, role, password_hash, is_active as "isActive"
        FROM users 
        WHERE email = $1 AND role = 'super_admin'
      `, [email])

      if (result.rows.length > 0) {
        const foundAdmin = result.rows[0]
        
        // Check if super admin is active
        if (!foundAdmin.isActive) {
          console.log('❌ FAIL: Super admin account is suspended')
          return NextResponse.json({ 
            error: "Your account has been suspended. Please reach out to administrator." 
          }, { status: 403 })
        }
        
        superAdmin = foundAdmin
      }
    } catch (dbError) {
      console.log("Database query failed, trying JSON fallback:", dbError)
    }

    // Fallback to JSON file
    if (!superAdmin) {
      try {
        const { readJsonFile } = await import("@/lib/json-db")
        const superAdminData = await readJsonFile("data/super_admin.json")
        superAdmin = superAdminData.superAdmin
      } catch (jsonError) {
        console.log("JSON file read failed:", jsonError)
      }
    }

    // Ultimate fallback for demo
    if (!superAdmin && email === "superadmin@recruitpro.com") {
      superAdmin = {
        id: "super_admin_001",
        email: "superadmin@recruitpro.com", 
        name: "Platform Administrator",
        role: "super_admin"
      }
    }

    if (!superAdmin) {
      await executeQuery(`
        INSERT INTO login_attempts (email, ip_address, user_agent, success, failure_reason)
        VALUES ($1, $2, $3, $4, $5)
      `, [email, ip, userAgent, false, 'super_admin_not_found'])
      
      return NextResponse.json({ error: "Super admin not found" }, { status: 401 })
    }

    // Password verification
    let passwordValid = false

    if (superAdmin.password_hash && superAdmin.password_hash !== 'TEMP_SUPER_ADMIN_HASH') {
      // Use bcrypt verification
      passwordValid = await bcrypt.compare(password, superAdmin.password_hash)
    } else {
      // Fallback to hardcoded password for demo
      passwordValid = (password === "superadmin123")
      
      if (passwordValid) {
        console.log("🚨 Super admin using fallback password - should update!")
      }
    }

    if (!passwordValid) {
      await executeQuery(`
        INSERT INTO login_attempts (email, ip_address, user_agent, success, failure_reason)
        VALUES ($1, $2, $3, $4, $5)
      `, [email, ip, userAgent, false, 'invalid_password'])
      
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }

    // Create session
    let sessionId = `super_fallback_${Date.now()}`
    try {
      sessionId = `super_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours for super admin

      await executeQuery(`
        INSERT INTO user_sessions (
          id, user_id, refresh_token_hash, device_info, ip_address,
          user_agent, expires_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [
        sessionId,
        superAdmin.id,
        'super_admin_hash', 
        JSON.stringify({ ip, userAgent }),
        ip,
        userAgent,
        expiresAt
      ])
    } catch (sessionError) {
      console.log("Failed to create super admin session:", sessionError)
    }

    // Update last login
    try {
      await executeQuery(
        'UPDATE users SET last_login_at = CURRENT_TIMESTAMP, last_login_ip = $1 WHERE id = $2',
        [ip, superAdmin.id]
      )
    } catch (updateError) {
      // Fallback: update JSON file if database fails
      try {
        const { readJsonFile, writeJsonFile } = await import("@/lib/json-db")
        const superAdminData = await readJsonFile("data/super_admin.json")
        superAdminData.superAdmin.lastLogin = new Date().toISOString()
        await writeJsonFile("data/super_admin.json", superAdminData)
      } catch (jsonError) {
        console.log("Could not update super admin last login:", jsonError)
      }
    }

    // Create JWT payload
    const jwtPayload = {
      userId: superAdmin.id,
      email: superAdmin.email,
      name: superAdmin.name,
      role: "super_admin",
      tenantId: null,
      subscription: {
        tier: "unlimited",
        features: ["all"],
      },
      permissions: [
        "manage_tenants",
        "manage_subscriptions",
        "access_audit_logs", 
        "revoke_access",
        "view_usage_stats",
        "system_maintenance"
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