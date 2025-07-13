import { cookies } from "next/headers"
import { verifyJWT } from "./jwt"

export async function getCurrentUser() {
  try {
    const cookieStore = await cookies()
    
    // Look for auth-token instead of session
    const authToken = cookieStore.get("auth-token")
    console.log("Auth token cookie:", !!authToken)
    
    if (!authToken) {
      console.log("No auth-token cookie found")
      return null
    }

    // Verify and decode the JWT token
    const payload = verifyJWT(authToken.value)
    
    if (!payload) {
      console.log("Invalid or expired JWT token")
      return null
    }

    console.log("JWT payload:", { email: payload.email, role: payload.role })

    // For super admin, return the payload directly
    if (payload.role === "super_admin") {
      return {
        id: "super_admin_1", // Static ID for super admin
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: null,
        subscription: null,
        permissions: payload.permissions || ["platform.manage", "tenants.manage"]
      }
    }

    // For regular users, you can either:
    // Option 1: Return data from JWT payload (recommended)
    if (payload.userId) {
      return {
        id: payload.userId,
        email: payload.email,
        name: payload.name,
        role: payload.role,
        tenantId: payload.tenantId || null,
        subscription: payload.subscription || null,
        permissions: payload.permissions || []
      }
    }

    // Option 2: If you need to look up additional data from JSON file
    // Uncomment this section if you need user data from the JSON file
    /*
    const { readJsonFile } = await import("./json-db")
    const usersData = await readJsonFile("data/users.json")
    const user = usersData.users.find((u: any) => u.email === payload.email)

    if (!user) {
      console.log("User not found in database")
      return null
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId,
      subscription: user.subscription,
    }
    */

    console.log("User payload does not contain userId")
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
    } catch (dbError) {
      // Fallback: check if permission is in user's permissions array
      return user.permissions?.includes(permission) || false
    }
  } catch (error) {
    console.error("Permission check error:", error)
    return false
  }
}
