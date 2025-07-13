// /api/super-admin/create-user/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"
import bcrypt from 'bcryptjs'

const DEFAULT_PASSWORD = "Welcome2024!"

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { 
      email, 
      name, 
      role, 
      tenantId,
      companyId,
      phone,
      location,
      department,
      title
    } = await request.json()
    
    // Get token from cookie
    let token = request.cookies.get("auth-token")?.value
    if (!token) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 })
    }

    // Verify JWT token and check super admin role
    let decoded
    try {
      decoded = verifyJWT(token)
      if (decoded.role !== 'super_admin') {
        return NextResponse.json({ 
          error: "Super admin access required" 
        }, { status: 403 })
      }
    } catch (jwtError) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    console.log('👑 Super admin creating user:', email, 'Role:', role)

    // Input validation
    if (!email || !name || !role) {
      return NextResponse.json({ 
        error: "Email, name, and role are required" 
      }, { status: 400 })
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return NextResponse.json({ 
        error: "Invalid email format" 
      }, { status: 400 })
    }

    // Validate role
    const validRoles = ['admin', 'recruiter', 'candidate']
    if (!validRoles.includes(role)) {
      return NextResponse.json({ 
        error: "Invalid role. Must be admin, recruiter, or candidate" 
      }, { status: 400 })
    }

    // Check if user already exists
    const existingUser = await executeQuery(`
      SELECT id FROM users WHERE LOWER(email) = LOWER($1)
    `, [email])

    if (existingUser.rows.length > 0) {
      return NextResponse.json({ 
        error: "User with this email already exists" 
      }, { status: 409 })
    }

    // Hash the default password
    const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 12)

    // Generate user ID
    const userId = `${role}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Set default subscription based on role
    let subscription = {}
    switch (role) {
      case 'admin':
        subscription = {
          tier: "enterprise",
          features: ["ai-matching", "analytics", "user-management", "advanced-reporting"]
        }
        break
      case 'recruiter':
        subscription = {
          tier: "pro", 
          features: ["ai-matching", "candidate-tracking", "job-posting"]
        }
        break
      case 'candidate':
        subscription = {
          tier: "free",
          features: ["job-search", "application-tracking", "profile-management"]
        }
        break
    }

    // Create the user
    const createResult = await executeQuery(`
      INSERT INTO users (
        id, email, name, role, status, is_active,
        email_verified, password_hash, must_change_password,
        tenant_id, company_id, phone, location, department, title,
        subscription, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 
        $11, $12, $13, $14, $15, $16, 
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING id, email, name, role
    `, [
      userId,
      email.toLowerCase(),
      name,
      role,
      'active',
      true,
      true,
      hashedPassword,
      true, // Force password change on first login
      tenantId || null,
      companyId || null,
      phone || null,
      location || null,
      department || null,
      title || null,
      JSON.stringify(subscription)
    ])

    if (createResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Failed to create user" 
      }, { status: 500 })
    }

    const newUser = createResult.rows[0]

    // Log the creation
    try {
      await executeQuery(`
        INSERT INTO user_creation_log (
          created_user_id, created_by_user_id, created_at, 
          ip_address, user_agent, metadata
        ) VALUES ($1, $2, CURRENT_TIMESTAMP, $3, $4, $5)
      `, [
        newUser.id,
        decoded.userId,
        request.ip || request.headers.get('x-forwarded-for') || 'unknown',
        request.headers.get('user-agent') || 'unknown',
        JSON.stringify({
          createdUserEmail: newUser.email,
          createdUserRole: newUser.role,
          createdByEmail: decoded.email,
          defaultPassword: DEFAULT_PASSWORD,
          additionalInfo: { tenantId, companyId, department, title }
        })
      ])
    } catch (logError) {
      console.error("Failed to log user creation:", logError)
    }

    console.log(`✅ User created successfully: ${newUser.email} by ${decoded.email}`)

    return NextResponse.json({
      success: true,
      message: "User created successfully",
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        defaultPassword: DEFAULT_PASSWORD
      }
    })

  } catch (error) {
    console.error("Create user error:", error)
    return NextResponse.json({ 
      error: "Internal server error" 
    }, { status: 500 })
  }
}