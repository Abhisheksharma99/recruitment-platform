import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"

export async function GET() {
  try {
    console.log('🔍 SUPER ADMIN SESSION CHECK')
    
    const cookieStore = await cookies()
    const authToken = cookieStore.get("auth-token")

    if (!authToken) {
      console.log('❌ No auth token found')
      return NextResponse.json({ error: "No session found" }, { status: 401 })
    }

    console.log('🔍 Verifying JWT token...')
    
    // Verify JWT token
    let payload
    try {
      payload = verifyJWT(authToken.value)
      console.log('✅ JWT verified:', { userId: payload.userId, email: payload.email, role: payload.role })
    } catch (jwtError) {
      console.log('❌ JWT verification failed:', jwtError.message)
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }
    
    if (!payload || payload.role !== "super_admin") {
      console.log('❌ Not a super admin token, role:', payload?.role)
      return NextResponse.json({ error: "Invalid super admin session" }, { status: 401 })
    }

    // Get super admin data from database
    console.log('🔍 Getting super admin from database...')
    let superAdmin = null
    
    try {
      const result = await executeQuery(`
        SELECT id, email, name, role, is_active, last_login
        FROM users 
        WHERE id = $1 AND role = 'super_admin' AND is_active = true
      `, [payload.userId])

      console.log('📊 Database query returned:', result.rows.length, 'rows')

      if (result.rows.length > 0) {
        superAdmin = result.rows[0]
        console.log('✅ Super admin found in database:', superAdmin.email)
      } else {
        console.log('❌ Super admin not found in database')
      }
    } catch (dbError) {
      console.error("❌ Database error:", dbError)
      return NextResponse.json({ error: "Database error" }, { status: 500 })
    }

    if (!superAdmin) {
      console.log('❌ Super admin not found or inactive')
      return NextResponse.json({ error: "Super admin not found" }, { status: 401 })
    }

    // Enhanced: Validate session in database if sessionId exists
    if (payload.sessionId) {
      console.log('🔍 Validating session in database...')
      try {
        const sessionResult = await executeQuery(`
          SELECT expires_at 
          FROM user_sessions 
          WHERE id = $1 AND user_id = $2
        `, [payload.sessionId, payload.userId])

        if (sessionResult.rows.length > 0) {
          const session = sessionResult.rows[0]
          if (new Date(session.expires_at) < new Date()) {
            console.log('❌ Session expired')
            return NextResponse.json({ error: "Session expired" }, { status: 401 })
          }
          console.log('✅ Session is valid')
        } else {
          console.log('⚠️  Session not found in database, but allowing for compatibility')
        }
      } catch (sessionError) {
        console.log("⚠️  Session validation failed, but allowing for backward compatibility:", sessionError.message)
      }
    }

    console.log('✅ Super admin session validated successfully')

    // Return super admin data
    return NextResponse.json({
      user: {
        id: superAdmin.id,
        email: superAdmin.email,
        name: superAdmin.name,
        role: "super_admin",
        permissions: payload.permissions || [
          "manage_tenants",
          "manage_subscriptions",
          "access_audit_logs",
          "revoke_access", 
          "view_usage_stats",
          "system_maintenance",
          "manage_all_users",
          "platform_analytics"
        ],
        tenantId: null,
        subscription: {
          tier: "unlimited",
          features: ["all"]
        },
        isSuperAdmin: true
      },
    })
  } catch (error) {
    console.error("💥 Super admin session check error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}