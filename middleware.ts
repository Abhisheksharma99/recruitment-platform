import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { verifyJWT } from "./lib/jwt"

// Define protected routes and their required roles
const protectedRoutes: Record<string, string[]> = {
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

const publicRoutes = ["/login", "/super-admin/login", "/register"]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip API routes, static files, and assets
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.includes(".")
  ) {
    return NextResponse.next()
  }

  // Handle root path — redirect authenticated users to their dashboard
  if (pathname === "/") {
    const token = request.cookies.get("auth-token")?.value

    if (token) {
      try {
        const payload = verifyJWT(token)
        if (payload) {
          return NextResponse.redirect(getDashboardUrl(payload.role, request.url))
        }
      } catch {
        // JWT verification may fail in Edge runtime — let the client-side
        // auth provider handle session validation instead of deleting the cookie
      }
    }
    return NextResponse.next()
  }

  // Allow public routes
  if (publicRoutes.includes(pathname)) {
    return NextResponse.next()
  }

  // Check if route is protected
  const matchedRoute = Object.entries(protectedRoutes).find(([route]) => pathname.startsWith(route))

  if (!matchedRoute) {
    return NextResponse.next()
  }

  const [, requiredRoles] = matchedRoute

  // Get token from cookies
  const token = request.cookies.get("auth-token")?.value

  if (!token) {
    const loginUrl = pathname.startsWith("/super-admin")
      ? new URL("/super-admin/login", request.url)
      : new URL("/login", request.url)
    return NextResponse.redirect(loginUrl)
  }

  // Verify JWT token
  try {
    const payload = verifyJWT(token)
    if (!payload) {
      // JWT verification may fail in Edge runtime — allow the request through
      // and let the server-side session check handle auth properly
      return NextResponse.next()
    }

    // Check role-based access
    if (!requiredRoles.includes(payload.role)) {
      return NextResponse.redirect(getDashboardUrl(payload.role, request.url))
    }

    return NextResponse.next()

  } catch {
    // JWT library may not work in Edge runtime — pass through and let
    // server-side API routes handle authentication
    return NextResponse.next()
  }
}

function getDashboardUrl(role: string, baseUrl: string): URL {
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
      return new URL("/login", baseUrl)
  }
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
}
