import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"

export async function POST(): Promise<NextResponse> {
  try {
    const cookieStore = await cookies()
    const authToken = cookieStore.get("auth-token")

    if (authToken) {
      try {
        const payload = verifyJWT(authToken.value)
        
        // Invalidate session for both regular users and super admin
        if (payload && payload.sessionId) {
          try {
            await executeQuery(
              'UPDATE user_sessions SET is_active = false WHERE id = $1',
              [payload.sessionId]
            )
            console.log('Session invalidated:', payload.sessionId)
          } catch (error) {
            console.error('Session invalidation error:', error)
          }
        }
      } catch (jwtError) {
        console.log("JWT verification failed during logout:", jwtError)
      }
    }

    // Create response and clear cookie
    const response = NextResponse.json({ 
      success: true, 
      message: "Logged out successfully" 
    })

    response.cookies.set("auth-token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    })

    return response

  } catch (error) {
    console.error("Logout error:", error)
    return NextResponse.json({ 
      error: "Internal server error" 
    }, { status: 500 })
  }
}