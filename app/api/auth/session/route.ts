import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 USER SESSION CHECK')
    
    const token = request.cookies.get("auth-token")?.value

    if (!token) {
      console.log('❌ No auth token found')
      return NextResponse.json({ error: "No token found", message: "Please log in" }, { status: 401 })
    }

    console.log('🔍 Verifying JWT token...')
    
    // Verify JWT token
    let payload
    try {
      payload = verifyJWT(token)
      console.log('✅ JWT verified:', { userId: payload.userId, email: payload.email, role: payload.role })
    } catch (jwtError) {
      console.log('❌ JWT verification failed:', jwtError.message)
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    if (!payload) {
      console.log('❌ No payload in token')
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    // Get user data from database
    console.log('🔍 Getting user from database...')
    let user = null
    
    try {
      const result = await executeQuery(`
        SELECT 
          id, email, name, role, status,
          tenant_id as "tenantId", company_id as "companyId", 
          subscription, is_active, must_change_password as "mustChangePassword"
        FROM users 
        WHERE id = $1 AND is_active = true
      `, [payload.userId])

      console.log('📊 Database query returned:', result.rows.length, 'rows')

      if (result.rows.length > 0) {
        user = result.rows[0]
        
        // Parse subscription JSON if it's a string
        if (user.subscription && typeof user.subscription === 'string') {
          try {
            user.subscription = JSON.parse(user.subscription)
            console.log('✅ Parsed subscription JSON:', user.subscription)
          } catch (parseError) {
            console.error('❌ Failed to parse subscription JSON:', parseError)
            user.subscription = null
          }
        }
        
        console.log('✅ User found in database:', user.email, user.role, 'Tier:', user.subscription?.tier)
      } else {
        console.log('❌ User not found in database')
      }
    } catch (dbError) {
      console.error("❌ Database error:", dbError)
      
      // Fallback: try to use JWT payload data if database fails
      console.log('🔄 Using JWT payload as fallback')
      user = {
        id: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenantId,
        companyId: payload.companyId,
        subscription: payload.subscription,
        is_active: true,
        mustChangePassword: payload.mustChangePassword || false
      }
    }

    if (!user) {
      console.log('❌ User not found')
      return NextResponse.json({ error: "User not found" }, { status: 401 })
    }

    // Validate session in database if sessionId exists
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

    console.log('✅ User session validated successfully')

    // Return user data
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        companyId: user.companyId,
        subscription: user.subscription,
        permissions: payload.permissions || [],
        mustChangePassword: user.mustChangePassword || false,
        isDefaultPassword: payload.isDefaultPassword || false
      },
    })
  } catch (error) {
    console.error("💥 Session check error:", error)
    return NextResponse.json({ error: "Session invalid" }, { status: 500 })
  }
}