import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { signJWT } from "@/lib/jwt"
import bcrypt from 'bcryptjs'

const DEFAULT_PASSWORD = "Welcome2024!"

export async function POST(request: NextRequest): Promise<NextResponse> {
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

    // Get user from database - SIMPLE QUERY
    let user = null
    
    try {
      const result = await executeQuery(`
        SELECT 
          id, email, name, role, status, 
          tenant_id as "tenantId", company_id as "companyId", subscription,
          password_hash, email_verified as "emailVerified", 
          must_change_password as "mustChangePassword"
        FROM users 
        WHERE LOWER(email) = LOWER($1) 
        AND is_active = true
      `, [email])

      console.log('📊 Database returned:', result.rows.length, 'users')

      if (result.rows.length > 0) {
        user = result.rows[0]
        console.log('✅ User found:', user.email, user.role)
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
      console.log('❌ FAIL: User not found')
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