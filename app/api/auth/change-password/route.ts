// /api/auth/change-password/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { verifyJWT } from "@/lib/jwt"
import bcrypt from 'bcryptjs'
import { createRequestLogger } from "@/lib/logger"
import { randomUUID } from 'crypto'
import { z } from 'zod'

// Define schema inline to avoid webpack bundling issues
const changePasswordBodySchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  confirmPassword: z.string().min(1, 'Password confirmation is required'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export async function POST(request: NextRequest): Promise<NextResponse> {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  try {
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
      log.warn('Invalid token during password change attempt')
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    // Validate request body
    const body = await request.json()
    const validation = changePasswordBodySchema.safeParse(body)
    if (!validation.success) {
      const errors = validation.error.errors.map(err => err.message).join(', ')
      return NextResponse.json({ error: errors }, { status: 400 })
    }

    const { currentPassword, newPassword } = validation.data

    log.info('Password change request', {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role
    })

    // User changing their own password
    if (!currentPassword) {
      return NextResponse.json({ error: "Current password required" }, { status: 400 })
    }

    // Get current user
    const userResult = await executeQuery(`
      SELECT id, email, name, role, password_hash FROM users WHERE id = $1
    `, [decoded.userId])

    if (userResult.rows.length === 0) {
      log.error('User not found during password change', new Error('User not found'), {
        userId: decoded.userId
      })
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const targetUser = userResult.rows[0]

    // Verify current password
    const currentPasswordValid = await bcrypt.compare(currentPassword, targetUser.password_hash)
    if (!currentPasswordValid) {
      log.warn('Incorrect current password during password change', {
        userId: targetUser.id,
        email: targetUser.email
      })
      return NextResponse.json({ error: "Current password incorrect" }, { status: 400 })
    }

    log.info('User changing own password', {
      userId: targetUser.id,
      email: targetUser.email
    })

    // Check if new password is the same as current
    const samePassword = await bcrypt.compare(newPassword, targetUser.password_hash)
    if (samePassword) {
      log.warn('New password same as current password', {
        userId: targetUser.id
      })
      return NextResponse.json({
        error: "New password must be different from current password"
      }, { status: 400 })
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
        'self_change',
        JSON.stringify({
          targetUserEmail: targetUser.email,
          targetUserRole: targetUser.role,
          changedByEmail: decoded.email,
          changedByRole: decoded.role
        })
      ])
    } catch (logError) {
      log.error("Failed to log password change", logError as Error, {
        userId: targetUser.id
      })
    }

    // If user changed their own password, invalidate all their sessions except current
    try {
      await executeQuery(`
        UPDATE user_sessions
        SET expires_at = CURRENT_TIMESTAMP
        WHERE user_id = $1 AND id != $2
      `, [targetUser.id, decoded.sessionId])
      log.info('Invalidated other sessions after password change', {
        userId: targetUser.id
      })
    } catch (sessionError) {
      log.error("Failed to invalidate sessions", sessionError as Error, {
        userId: targetUser.id
      })
    }

    log.info('Password changed successfully', {
      userId: targetUser.id,
      email: targetUser.email
    })

    return NextResponse.json({
      success: true,
      message: "Password changed successfully"
    })

  } catch (error) {
    log.error("Password change error", error as Error)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}