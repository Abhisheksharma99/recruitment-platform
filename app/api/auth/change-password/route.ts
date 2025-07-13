// /api/auth/change-password/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const { 
      currentPassword, 
      newPassword, 
      confirmPassword,
      targetUserId, // For super admin changing other users' passwords
      targetUserEmail // Alternative way to specify target user
    } = await request.json()
    
    // Get token from cookie
    let token = request.cookies.get("auth-token")?.value
    if (!token) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 })
    }

    // Verify JWT token
    let decoded
    try {
      decoded = verifyJWT(token)
    } catch (jwtError) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    console.log('🔄 Password change request from:', decoded.email, 'Role:', decoded.role)

    // Validation
    if (!newPassword || !confirmPassword) {
      return NextResponse.json({ error: "New password and confirmation required" }, { status: 400 })
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: "Passwords don't match" }, { status: 400 })
    }

    if (newPassword.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 })
    }

    // Password strength validation
    const hasUpperCase = /[A-Z]/.test(newPassword)
    const hasLowerCase = /[a-z]/.test(newPassword)
    const hasNumbers = /\d/.test(newPassword)
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(newPassword)

    if (!hasUpperCase || !hasLowerCase || !hasNumbers || !hasSpecialChar) {
      return NextResponse.json({ 
        error: "Password must contain uppercase, lowercase, number, and special character" 
      }, { status: 400 })
    }

    // Determine target user
    let targetUser = null
    let isSuperAdminChangingOther = false

    if (targetUserId || targetUserEmail) {
      // Super admin changing another user's password
      if (decoded.role !== 'super_admin') {
        return NextResponse.json({ 
          error: "Only super admin can change other users' passwords" 
        }, { status: 403 })
      }

      console.log('👑 Super admin changing password for:', targetUserId || targetUserEmail)
      isSuperAdminChangingOther = true

      // Get target user
      const targetQuery = targetUserId 
        ? 'SELECT id, email, name, role FROM users WHERE id = $1'
        : 'SELECT id, email, name, role FROM users WHERE LOWER(email) = LOWER($1)'
      
      const targetResult = await executeQuery(targetQuery, [targetUserId || targetUserEmail])

      if (targetResult.rows.length === 0) {
        return NextResponse.json({ error: "Target user not found" }, { status: 404 })
      }

      targetUser = targetResult.rows[0]
      console.log('🎯 Target user found:', targetUser.email, targetUser.role)

    } else {
      // User changing their own password
      if (!currentPassword) {
        return NextResponse.json({ error: "Current password required" }, { status: 400 })
      }

      // Get current user
      const userResult = await executeQuery(`
        SELECT id, email, name, role, password_hash FROM users WHERE id = $1
      `, [decoded.userId])

      if (userResult.rows.length === 0) {
        return NextResponse.json({ error: "User not found" }, { status: 404 })
      }

      targetUser = userResult.rows[0]

      // Verify current password
      const currentPasswordValid = await bcrypt.compare(currentPassword, targetUser.password_hash)
      if (!currentPasswordValid) {
        return NextResponse.json({ error: "Current password incorrect" }, { status: 400 })
      }

      console.log('🔄 User changing own password:', targetUser.email)
    }

    // Check if new password is the same as current
    if (!isSuperAdminChangingOther) {
      const samePassword = await bcrypt.compare(newPassword, targetUser.password_hash)
      if (samePassword) {
        return NextResponse.json({ 
          error: "New password must be different from current password" 
        }, { status: 400 })
      }
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    // Update password
    const updateResult = await executeQuery(`
      UPDATE users 
      SET 
        password_hash = $1, 
        must_change_password = false, 
        updated_at = CURRENT_TIMESTAMP,
        password_changed_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [hashedPassword, targetUser.id])

    if (updateResult.rowCount === 0) {
      return NextResponse.json({ error: "Failed to update password" }, { status: 500 })
    }

    // Log password change
    try {
      await executeQuery(`
        INSERT INTO password_changes (
          user_id, changed_by_user_id, changed_at, ip_address, user_agent, 
          change_type, metadata
        ) VALUES ($1, $2, CURRENT_TIMESTAMP, $3, $4, $5, $6)
      `, [
        targetUser.id,
        decoded.userId,
        request.ip || request.headers.get('x-forwarded-for') || 'unknown',
        request.headers.get('user-agent') || 'unknown',
        isSuperAdminChangingOther ? 'admin_change' : 'self_change',
        JSON.stringify({
          targetUserEmail: targetUser.email,
          targetUserRole: targetUser.role,
          changedByEmail: decoded.email,
          changedByRole: decoded.role
        })
      ])
    } catch (logError) {
      console.error("Failed to log password change:", logError)
    }

    // If super admin changed another user's password, invalidate their sessions
    if (isSuperAdminChangingOther) {
      try {
        await executeQuery(`
          UPDATE user_sessions 
          SET expires_at = CURRENT_TIMESTAMP 
          WHERE user_id = $1
        `, [targetUser.id])
        console.log('🔒 Invalidated all sessions for target user')
      } catch (sessionError) {
        console.error("Failed to invalidate target user sessions:", sessionError)
      }
    } else {
      // If user changed their own password, invalidate all their sessions except current
      try {
        await executeQuery(`
          UPDATE user_sessions 
          SET expires_at = CURRENT_TIMESTAMP 
          WHERE user_id = $1 AND id != $2
        `, [targetUser.id, decoded.sessionId])
        console.log('🔒 Invalidated other sessions for current user')
      } catch (sessionError) {
        console.error("Failed to invalidate sessions:", sessionError)
      }
    }

    console.log(`✅ Password changed successfully for: ${targetUser.email}`)

    return NextResponse.json({
      success: true,
      message: isSuperAdminChangingOther 
        ? `Password changed for ${targetUser.email}` 
        : "Password changed successfully",
      targetUser: isSuperAdminChangingOther ? {
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.name,
        role: targetUser.role
      } : undefined
    })

  } catch (error) {
    console.error("Password change error:", error)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}