import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { executeQuery } from "@/lib/db"
import { verifyJWT, decodeJWT } from "@/lib/jwt"
import { blacklistToken } from "@/lib/token-blacklist"
import { clearCsrfToken } from "@/lib/csrf"

export async function POST(): Promise<NextResponse> {
  try {
    const cookieStore = await cookies()
    const authToken = cookieStore.get("auth-token")
    const refreshToken = cookieStore.get("refresh-token")

    // Blacklist tokens if they exist
    const blacklistPromises: Promise<void>[] = []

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
          } catch (error) {
            console.error('Session invalidation error:', error)
          }
        }

        // Blacklist the access token
        const decoded = decodeJWT(authToken.value)
        if (decoded && decoded.exp) {
          const expiresAt = new Date(decoded.exp * 1000)
          blacklistPromises.push(blacklistToken(authToken.value, expiresAt))
        }
      } catch (jwtError) {
        console.error("JWT verification failed during logout:", jwtError)
      }
    }

    // Blacklist refresh token if it exists
    if (refreshToken) {
      try {
        // Refresh tokens expire in 7 days
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        blacklistPromises.push(blacklistToken(refreshToken.value, expiresAt))
      } catch (error) {
        console.error('Failed to blacklist refresh token:', error)
      }
    }

    // Wait for all blacklist operations
    await Promise.all(blacklistPromises)

    // Create response and clear cookies
    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully"
    })

    response.cookies.set("auth-token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 0,
      path: "/",
    })

    response.cookies.set("refresh-token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 0,
      path: "/",
    })

    // Clear CSRF token
    clearCsrfToken(response)

    return response

  } catch (error) {
    console.error("Logout error:", error)

    // Even if blacklisting fails, clear cookies
    const response = NextResponse.json({
      success: true,
      message: "Logged out successfully"
    })

    response.cookies.delete("auth-token")
    response.cookies.delete("refresh-token")

    return response
  }
}
