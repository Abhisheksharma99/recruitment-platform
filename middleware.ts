import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { verifyJWT } from "./lib/jwt"
import { isTokenBlacklisted } from "./lib/token-blacklist"

// Define protected routes and their required roles
const protectedRoutes = {
  "/dashboard/admin": ["admin"],
  "/dashboard/recruiter": ["recruiter"],
  "/dashboard/candidate": ["candidate"],
  "/super-admin/tenants": ["super_admin"],
  "/super-admin/subscriptions": ["super_admin"],
  "/super-admin/analytics": ["super_admin"],
  "/super-admin/audit-logs": ["super_admin"],
  "/super-admin": ["super_admin"],
  "/admin": ["admin"],
  "/recruiter": ["recruiter"],
  "/candidate": ["candidate"],
  "/tests": ["admin", "recruiter", "candidate"],
  "/ai": ["admin", "recruiter"],
  "/hrm": ["admin", "recruiter"],
  "/vr-onboarding": ["admin", "recruiter"],
  "/wellbeing": ["admin", "recruiter"],
  "/credentials": ["candidate"],
  "/scheduling": ["admin", "recruiter"],
  "/leads": ["admin", "recruiter"],
  "/dashboard": ["admin", "recruiter", "candidate", "super_admin"],
}

const publicRoutes = ["/login", "/super-admin/login"]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  console.log(`🔍 Middleware checking: ${pathname}`)

  // ✅ IMPROVED: More comprehensive API route exclusion
  if (
    pathname.startsWith("/api/") || 
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.includes(".")  // Exclude any file with extension
  ) {
    console.log(`✅ Excluded route: ${pathname}`)
    return NextResponse.next()
  }

  // Handle root path specifically
  if (pathname === "/") {
    console.log(`🏠 Root path detected, checking authentication...`)
    
    const token = request.cookies.get("auth-token")?.value
    console.log(`🔑 Token on root: ${!!token}`)
    
    if (token) {
      try {
        const payload = verifyJWT(token)
        if (payload) {
          console.log(`✅ Authenticated user (${payload.role}) on root, redirecting to dashboard`)
          const dashboardUrl = getDashboardUrl(payload.role, request.url)
          console.log(`🔄 Redirecting to: ${dashboardUrl.pathname}`)
          return NextResponse.redirect(dashboardUrl)
        } else {
          console.log(`❌ Invalid token on root, clearing cookie and showing login`)
          const response = NextResponse.next()
          response.cookies.delete("auth-token")
          return response
        }
      } catch (jwtError) {
        console.log(`❌ JWT verification error on root:`, jwtError.message)
        const response = NextResponse.next()
        response.cookies.delete("auth-token")
        return response
      }
    } else {
      console.log(`❌ No token on root, showing login page`)
      return NextResponse.next()
    }
  }

  // Allow other public routes
  if (publicRoutes.includes(pathname)) {
    console.log(`✅ Public route allowed: ${pathname}`)
    return NextResponse.next()
  }

  // Check if route is protected
  const matchedRoute = Object.entries(protectedRoutes).find(([route]) => pathname.startsWith(route))
  
  if (!matchedRoute) {
    console.log(`✅ Unprotected route: ${pathname}`)
    return NextResponse.next()
  }

  const [matchedPath, requiredRoles] = matchedRoute
  console.log(`🛡️ Protected route matched: ${matchedPath}, Required roles: ${requiredRoles}`)

  // Get token from cookies
  const token = request.cookies.get("auth-token")?.value
  console.log(`🔑 Token exists: ${!!token}`)

  if (!token) {
    const loginUrl = pathname.startsWith("/super-admin")
      ? new URL("/super-admin/login", request.url)
      : new URL("/login", request.url)
    console.log(`❌ No token, redirecting to: ${loginUrl.pathname}`)
    return NextResponse.redirect(loginUrl)
  }

  // Verify JWT token with error handling
  try {
    // TODO: Add token blacklist check after database migration
    // const isBlacklisted = await isTokenBlacklisted(token)

    const payload = verifyJWT(token)
    if (!payload) {
      console.log(`❌ Invalid token, clearing and redirecting`)
      const loginUrl = pathname.startsWith("/super-admin")
        ? new URL("/super-admin/login", request.url)
        : new URL("/login", request.url)
      const response = NextResponse.redirect(loginUrl)
      response.cookies.delete("auth-token")
      response.cookies.delete("refresh-token")
      return response
    }

    console.log(`👤 User role: ${payload.role}`)

    // Check role-based access
    if (!requiredRoles.includes(payload.role)) {
      const dashboardUrl = getDashboardUrl(payload.role, request.url)
      console.log(`❌ Role mismatch, redirecting ${payload.role} to: ${dashboardUrl.pathname}`)
      return NextResponse.redirect(dashboardUrl)
    }

    console.log(`✅ Access granted to: ${pathname}`)
    return NextResponse.next()
    
  } catch (jwtError) {
    console.log(`❌ JWT verification error:`, jwtError.message)
    const loginUrl = pathname.startsWith("/super-admin")
      ? new URL("/super-admin/login", request.url)
      : new URL("/login", request.url)
    const response = NextResponse.redirect(loginUrl)
    response.cookies.delete("auth-token")
    return response
  }
}

function getDashboardUrl(role: string, baseUrl: string): URL {
  console.log(`🎯 getDashboardUrl called with role: "${role}"`)
  
  switch (role) {
    case "admin":
      return new URL("/dashboard/admin", baseUrl)
    case "recruiter":
      return new URL("/dashboard/recruiter", baseUrl)
    case "candidate":
      return new URL("/dashboard/candidate", baseUrl)
    case "super_admin":
    case "superadmin":
      return new URL("/super-admin", baseUrl)
    default:
      console.log('⚠️ Unknown role:', role)
      return new URL("/login", baseUrl)
  }
} 

export const config = {
  // ✅ IMPROVED: More specific matcher to exclude API routes
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Any file with an extension (images, etc.)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
}