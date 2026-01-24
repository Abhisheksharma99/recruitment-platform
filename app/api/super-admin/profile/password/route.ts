import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth, validateSuperAdminCredentials } from '@/lib/auth/super-admin-auth'
import bcrypt from 'bcryptjs'
import fs from 'fs'
import path from 'path'

// POST /api/super-admin/profile/password - Change super admin password
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { currentPassword, newPassword, confirmPassword } = body
    const user = authResult.user!

    // Validation
    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json({
        error: 'All fields are required'
      }, { status: 400 })
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json({
        error: 'New password and confirm password do not match'
      }, { status: 400 })
    }

    // Password strength validation
    if (newPassword.length < 8) {
      return NextResponse.json({
        error: 'Password must be at least 8 characters long'
      }, { status: 400 })
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/
    if (!passwordRegex.test(newPassword)) {
      return NextResponse.json({
        error: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'
      }, { status: 400 })
    }

    // Verify current password
    const validation = await validateSuperAdminCredentials(user.email, currentPassword)
    if (!validation.valid) {
      return NextResponse.json({
        error: 'Current password is incorrect'
      }, { status: 401 })
    }

    // Check if this is a database-backed super admin
    try {
      const userResult = await executeQuery(`
        SELECT id, email, password_hash
        FROM users
        WHERE id = $1 AND role = 'super_admin'
      `, [user.id])

      if (userResult.rows.length > 0) {
        // Database-backed super admin - update password in database
        const hashedPassword = await bcrypt.hash(newPassword, 12)

        await executeQuery(`
          UPDATE users
          SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
          WHERE id = $2 AND role = 'super_admin'
        `, [hashedPassword, user.id])

        // Log audit
        try {
          await executeQuery(`
            INSERT INTO audit_logs (
              id, action, by_user, user_name, severity,
              ip_address, user_agent, details
            ) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7)
          `, [
            'SUPER_ADMIN_PASSWORD_CHANGED',
            user.email,
            user.email.split('@')[0],
            'high',
            req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
            req.headers.get('user-agent') || 'unknown',
            JSON.stringify({ userId: user.id, action: 'password_changed' })
          ])
        } catch (auditError) {
          console.error('Failed to log audit (non-critical):', auditError)
        }

        return NextResponse.json({
          success: true,
          message: 'Password changed successfully'
        })
      } else {
        // Environment-based super admin - need to update .env file
        return NextResponse.json({
          success: false,
          requiresEnvUpdate: true,
          message: 'You are using an environment-based super admin account. To change your password, please update the SUPER_ADMIN_PASSWORD in your .env file and restart the application.',
          instructions: [
            '1. Open your .env file',
            '2. Update SUPER_ADMIN_PASSWORD with your new password',
            '3. Save the file',
            '4. Restart the application: npm run dev or npm start',
            '5. Login with your new password'
          ]
        }, { status: 200 })
      }
    } catch (error) {
      console.error('Error changing password:', error)
      return NextResponse.json({
        error: 'Failed to change password',
        details: String(error)
      }, { status: 500 })
    }
  } catch (error) {
    console.error('Error in password change:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST /api/super-admin/profile/password/create-db-account - Create database-backed super admin from env
export async function PUT(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { password } = body
    const user = authResult.user!

    // Validation
    if (!password) {
      return NextResponse.json({ error: 'Password is required' }, { status: 400 })
    }

    // Password strength validation
    if (password.length < 8) {
      return NextResponse.json({
        error: 'Password must be at least 8 characters long'
      }, { status: 400 })
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/
    if (!passwordRegex.test(password)) {
      return NextResponse.json({
        error: 'Password must contain uppercase, lowercase, number, and special character'
      }, { status: 400 })
    }

    // Check if super admin already exists in database
    const existingResult = await executeQuery(`
      SELECT id FROM users WHERE email = $1
    `, [user.email])

    if (existingResult.rows.length > 0) {
      return NextResponse.json({
        error: 'Super admin account already exists in database'
      }, { status: 400 })
    }

    // Create database-backed super admin
    const hashedPassword = await bcrypt.hash(password, 12)

    const result = await executeQuery(`
      INSERT INTO users (
        id, email, password_hash, name, role, is_active, created_at, updated_at
      ) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING id, email, name, role
    `, [
      user.email,
      hashedPassword,
      user.email.split('@')[0].charAt(0).toUpperCase() + user.email.split('@')[0].slice(1),
      'super_admin',
      true
    ])

    // Log audit
    try {
      await executeQuery(`
        INSERT INTO audit_logs (
          id, action, by_user, user_name, severity,
          ip_address, user_agent, details
        ) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7)
      `, [
        'SUPER_ADMIN_DB_ACCOUNT_CREATED',
        user.email,
        user.email.split('@')[0],
        'critical',
        req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
        req.headers.get('user-agent') || 'unknown',
        JSON.stringify({
          newUserId: result.rows[0].id,
          action: 'Created database-backed super admin account'
        })
      ])
    } catch (auditError) {
      console.error('Failed to log audit (non-critical):', auditError)
    }

    return NextResponse.json({
      success: true,
      message: 'Database-backed super admin account created successfully. You can now change your password anytime.',
      user: result.rows[0]
    })
  } catch (error) {
    console.error('Error creating DB account:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
