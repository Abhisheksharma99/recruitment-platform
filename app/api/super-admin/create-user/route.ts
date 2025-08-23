// /api/super-admin/create-user/route.ts - Updated to support both admin and super-admin
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"
import { withUserActionLogging } from "@/lib/audit-middleware"
import bcrypt from 'bcryptjs'

const DEFAULT_PASSWORD = "Welcome2025!"

async function createUserHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const requestData = await request.json()
    
    console.log('👑 User creation via dashboard')
    console.log('👑 Received user data:', JSON.stringify(requestData, null, 2))
    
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
    } = requestData
    
    // Get token from cookie
    let token = request.cookies.get("auth-token")?.value
    if (!token) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 })
    }

    // Verify JWT token and check admin or super admin role
    let decoded
    try {
      decoded = verifyJWT(token)
      if (decoded.role !== 'super_admin' && decoded.role !== 'admin') {
        return NextResponse.json({ 
          error: "Admin or Super admin access required" 
        }, { status: 403 })
      }
    } catch (jwtError) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const isSuperAdmin = decoded.role === 'super_admin'
    const isAdmin = decoded.role === 'admin'

    console.log(`👑 ${isSuperAdmin ? 'Super admin' : 'Admin'} creating user:`, email, 'Role:', role, 'By:', decoded.email)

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

    // ========================================
    // CRITICAL: Handle tenant assignment based on user role
    // ========================================
    let finalTenantId = tenantId
    let finalCompanyId = companyId

    if (isAdmin) {
      // Regular admins can only create users in their own tenant
      if (!decoded.tenantId) {
        return NextResponse.json({ 
          error: "Admin user must be associated with a tenant to create users" 
        }, { status: 400 })
      }
      
      // Override any provided tenant/company with admin's own tenant/company
      finalTenantId = decoded.tenantId
      finalCompanyId = decoded.companyId || companyId
      
      console.log('🔧 Admin restricted to their tenant:', finalTenantId)
      
      // Warn if admin tried to specify a different tenant
      if (tenantId && tenantId !== decoded.tenantId) {
        console.log('⚠️ Admin attempted to create user in different tenant, overriding to their own')
      }
    } else if (isSuperAdmin) {
      // Super admins can specify any tenant, but it's required
      if (!tenantId) {
        return NextResponse.json({ 
          error: "Tenant ID is required" 
        }, { status: 400 })
      }
      
      console.log('👑 Super admin creating user in specified tenant:', tenantId)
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

    // ========================================
    // CRITICAL: Hash the default password properly
    // ========================================
    console.log('🔐 Hashing password with DEFAULT_PASSWORD:', DEFAULT_PASSWORD)
    if (!DEFAULT_PASSWORD) {
      return NextResponse.json({ 
        error: "DEFAULT_PASSWORD is not configured" 
      }, { status: 500 })
    }
    
    const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 12)
    console.log('🔐 Password hashed successfully, length:', hashedPassword.length)
    
    // Verify the hash was created properly
    if (!hashedPassword || hashedPassword.length < 50) {
      return NextResponse.json({ 
        error: "Failed to hash password properly" 
      }, { status: 500 })
    }

    // Generate user ID
    const userId = `${role}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // ========================================
    // CRITICAL: Inherit subscription from current admin
    // ========================================
    let subscription = {}
    
    // Safer JSON parsing helper function
    const safeJsonParse = (value: any) => {
      if (!value) return null
      if (typeof value === 'object') return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          console.error('JSON parse error for subscription:', value, e)
          return null
        }
      }
      return null
    }
    
    // Get current admin's subscription to inherit
    const currentUserQuery = await executeQuery(`
      SELECT subscription FROM users WHERE id = $1
    `, [decoded.userId])
    
    if (currentUserQuery.rows.length > 0 && currentUserQuery.rows[0].subscription) {
      // Inherit from current admin's subscription
      const adminSubscription = safeJsonParse(currentUserQuery.rows[0].subscription)
      if (adminSubscription) {
        subscription = adminSubscription
        console.log('💎 Inheriting subscription from current admin:', subscription.tier)
      } else {
        console.log('⚠️ Could not parse admin subscription, using fallback')
        subscription = getFallbackSubscription(role)
      }
    } else {
      // Fallback to role-based subscription if admin has no subscription
      console.log('💎 Admin has no subscription, using role-based fallback')
      subscription = getFallbackSubscription(role)
    }

    function getFallbackSubscription(role: string) {
      switch (role) {
        case 'admin':
          return {
            tier: "enterprise",
            features: [
              "basic_dashboard", "job_search", "basic_applications", "profile_management",
              "ai_resume_matching", "advanced_analytics", "culture_fit_scoring", 
              "skill_gap_analysis", "bias_detection", "next_best_action",
              "org_chart_builder", "compensation_modeling", "automated_onboarding",
              "vr_onboarding", "wellbeing_pulse", "credential_vault", "smart_scheduler"
            ],
            maxUsers: 500,
            maxJobs: 200,
            priority: "high"
          }
        case 'recruiter':
          return {
            tier: "pro", 
            features: [
              "basic_dashboard", "job_search", "basic_applications", "profile_management",
              "ai_resume_matching", "advanced_analytics", "culture_fit_scoring",
              "skill_gap_analysis", "bias_detection", "next_best_action"
            ],
            maxUsers: 100,
            maxJobs: 50,
            priority: "medium"
          }
        case 'candidate':
          return {
            tier: "free",
            features: ["job-search", "application-tracking", "profile-management"],
            maxUsers: 1,
            maxJobs: 5,
            priority: "low"
          }
        default:
          return {
            tier: "free",
            features: ["basic-access"],
            maxUsers: 1,
            maxJobs: 1,
            priority: "low"
          }
      }
    }

    console.log('💎 Setting subscription for role', role, ':', JSON.stringify(subscription, null, 2))

    // ========================================
    // CRITICAL: Create user with all required fields
    // ========================================
    console.log('📝 Inserting user into database with following critical fields:')
    console.log('   - Password Hash Length:', hashedPassword.length)
    console.log('   - Must Change Password: true')
    console.log('   - Email Verified: true') 
    console.log('   - Is Active: true')
    console.log('   - Status: active')
    console.log('   - Final Tenant ID:', finalTenantId)
    console.log('   - Final Company ID:', finalCompanyId)
    console.log('   - Subscription:', JSON.stringify(subscription))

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
      ) RETURNING id, email, name, role, status, is_active, email_verified, must_change_password, subscription, created_at
    `, [
      userId,                                    // $1: id
      email.toLowerCase().trim(),                // $2: email
      name.trim(),                              // $3: name
      role,                                     // $4: role
      'active',                                 // $5: status - EXPLICITLY SET TO ACTIVE
      true,                                     // $6: is_active - EXPLICITLY TRUE
      true,                                     // $7: email_verified - EXPLICITLY TRUE
      hashedPassword,                           // $8: password_hash - PROPERLY HASHED
      true,                                     // $9: must_change_password - EXPLICITLY TRUE
      finalTenantId || null,                    // $10: tenant_id
      finalCompanyId || null,                   // $11: company_id
      phone || null,                            // $12: phone
      location || null,                         // $13: location
      department || null,                       // $14: department
      title || null,                            // $15: title
      JSON.stringify(subscription)              // $16: subscription - PROPERLY SERIALIZED
    ])

    if (createResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Failed to create user - no rows returned" 
      }, { status: 500 })
    }

    const newUser = createResult.rows[0]
    console.log('✅ User created in database with critical fields:')
    console.log('   - ID:', newUser.id)
    console.log('   - Email:', newUser.email)
    console.log('   - Role:', newUser.role)
    console.log('   - Status:', newUser.status)
    console.log('   - Is Active:', newUser.is_active)
    console.log('   - Email Verified:', newUser.email_verified)
    console.log('   - Must Change Password:', newUser.must_change_password)
    console.log('   - Subscription:', typeof newUser.subscription === 'string' ? 'SET (JSON)' : 'MISSING')

    // ========================================
    // CRITICAL: Verify password was stored correctly
    // ========================================
    const verifyPasswordQuery = await executeQuery(
      'SELECT password_hash, must_change_password FROM users WHERE id = $1',
      [newUser.id]
    )
    
    if (verifyPasswordQuery.rows.length > 0) {
      const storedData = verifyPasswordQuery.rows[0]
      console.log('🔐 Password verification:')
      console.log('   - Stored hash length:', storedData.password_hash?.length || 'NULL')
      console.log('   - Must change password:', storedData.must_change_password)
      
      if (!storedData.password_hash || storedData.password_hash.length < 50) {
        return NextResponse.json({ 
          error: "Password was not stored correctly in database" 
        }, { status: 500 })
      }
      
      if (storedData.must_change_password !== true) {
        return NextResponse.json({ 
          error: "must_change_password was not set correctly" 
        }, { status: 500 })
      }
    }

    // Manual logging removed - now handled by audit middleware

    console.log(`✅ User created successfully: ${newUser.email} by ${decoded.email} (${decoded.role})`)
    console.log(`🔐 Default password set: ${DEFAULT_PASSWORD}`)
    console.log(`🔄 Must change password: true`)
    console.log(`💎 Subscription tier: ${subscription.tier}`)
    console.log(`🏢 Final Tenant: ${finalTenantId}, Company: ${finalCompanyId}`)

    return NextResponse.json({
      success: true,
      message: "User created successfully",
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        status: newUser.status,
        isActive: newUser.is_active,
        emailVerified: newUser.email_verified,
        mustChangePassword: newUser.must_change_password,
        tenantId: finalTenantId,
        companyId: finalCompanyId,
        createdAt: newUser.created_at,
        defaultPassword: DEFAULT_PASSWORD,
        subscription: subscription,
        passwordHashed: true,
        createdBy: {
          role: decoded.role,
          email: decoded.email
        }
      }
    }, { status: 201 })

  } catch (error) {
    console.error("❌ Create user error:", error)
    return NextResponse.json({ 
      error: "Internal server error",
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 })
  }
}

export const POST = withUserActionLogging(
  createUserHandler,
  "user_created",
  (request) => ({
    resourceType: "user",
    action: "user_account_created",
    defaultPasswordProvided: true,
    mustChangePassword: true,
    createdVia: "super-admin-dashboard"
  })
)