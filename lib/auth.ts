import { cookies } from "next/headers"
import { verifyJWT } from "./jwt"

export async function getCurrentUser() {
  try {
    const cookieStore = await cookies()
    const authToken = cookieStore.get("auth-token")

    if (!authToken) {
      return null
    }

    const payload = verifyJWT(authToken.value)

    if (!payload) {
      return null
    }

    // For super admin, return the payload directly
    if (payload.role === "super_admin") {
      return {
        id: "super_admin_1",
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: null,
        subscription: null,
        permissions: payload.permissions || ["platform.manage", "tenants.manage"]
      }
    }

    // Return data from JWT payload
    if (payload.userId) {
      return {
        id: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenantId || null,
        companyId: payload.companyId || null,
        subscription: payload.subscription || null,
        permissions: payload.permissions || []
      }
    }

    return null

  } catch (error) {
    console.error("Get current user error:", error)
    return null
  }
}

export async function requireAuth(allowedRoles?: string[]) {
  const user = await getCurrentUser()

  if (!user) {
    throw new Error("Authentication required")
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new Error("Insufficient permissions")
  }

  return user
}

export async function requireSuperAdmin() {
  return requireAuth(["super_admin"])
}

export async function requireAdmin() {
  return requireAuth(["admin", "super_admin"])
}

export async function requireRecruiter() {
  return requireAuth(["recruiter", "admin", "super_admin"])
}

// Enhanced permission check (works with database if available)
export async function userHasPermission(permission: string): Promise<boolean> {
  try {
    const user = await getCurrentUser()
    if (!user) return false

    // Super admin has all permissions
    if (user.role === "super_admin") return true

    // Try database check if available
    try {
      const { executeQuery } = await import("./db")
      const result = await executeQuery(
        'SELECT user_has_permission($1, $2) as has_permission',
        [user.id, permission]
      )
      return result.rows[0]?.has_permission || false
    } catch {
      // Fallback: check if permission is in user's permissions array
      return user.permissions?.includes(permission) || false
    }
  } catch (error) {
    console.error("Permission check error:", error)
    return false
  }
}
