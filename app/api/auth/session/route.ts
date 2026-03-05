import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get("auth-token")?.value

    if (!token) {
      return NextResponse.json({ error: "No token found", message: "Please log in" }, { status: 401 })
    }

    // Verify JWT token
    const payload = verifyJWT(token)

    if (!payload) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    // Get user data from database (join tenants for company info)
    let user = null

    try {
      const result = await executeQuery(`
        SELECT
          u.id, u.email, u.name, u.role, u.status,
          u.tenant_id as "tenantId",
          u.is_active, u.must_change_password as "mustChangePassword",
          t.company_id as "companyId",
          t.subscription_status as "subscriptionStatus",
          t.plan as "subscriptionPlan"
        FROM users u
        LEFT JOIN tenants t ON u.tenant_id = t.id
        WHERE u.id = $1 AND u.is_active = true
      `, [payload.userId])

      if (result.rows.length > 0) {
        user = result.rows[0]
      }
    } catch (dbError) {
      console.error("Database error in session check:", dbError)

      // Fallback: use JWT payload data if database fails
      user = {
        id: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenantId,
        companyId: null,
        subscriptionPlan: payload.subscription?.tier || null,
        is_active: true,
        mustChangePassword: false
      }
    }

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 401 })
    }

    // Validate session in database if sessionId exists
    if (payload.sessionId) {
      try {
        const sessionResult = await executeQuery(`
          SELECT expires_at
          FROM user_sessions
          WHERE id = $1 AND user_id = $2
        `, [payload.sessionId, payload.userId])

        if (sessionResult.rows.length > 0) {
          const session = sessionResult.rows[0]
          if (new Date(session.expires_at) < new Date()) {
            return NextResponse.json({ error: "Session expired" }, { status: 401 })
          }
        }
        // If session not found in DB, allow for backward compatibility
      } catch {
        // Session validation failed — allow for backward compatibility
      }
    }

    // Return user data
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantId: user.tenantId,
        companyId: user.companyId || null,
        subscription: user.subscriptionPlan ? {
          tier: user.subscriptionPlan,
          features: [],
        } : payload.subscription || null,
        permissions: payload.permissions || [],
        mustChangePassword: user.mustChangePassword || false,
      },
    })
  } catch (error) {
    console.error("Session check error:", error)
    return NextResponse.json({ error: "Session invalid" }, { status: 500 })
  }
}
