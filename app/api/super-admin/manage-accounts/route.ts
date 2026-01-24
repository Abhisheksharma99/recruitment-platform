// app/api/super-admin/manage-accounts/route.ts - Manage super admin accounts
import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'
import bcrypt from 'bcryptjs'

// GET /api/super-admin/manage-accounts - List all super admin accounts
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get all super admin accounts from database
    const result = await executeQuery(`
      SELECT
        id, email, name, role, is_active,
        created_at as "createdAt",
        updated_at as "updatedAt",
        last_login_at as "lastLoginAt"
      FROM users
      WHERE role = 'super_admin'
      ORDER BY created_at DESC
    `)

    return NextResponse.json({
      success: true,
      accounts: result.rows
    })
  } catch (error) {
    console.error('Error fetching super admin accounts:', error)
    return NextResponse.json({
      error: 'Failed to fetch accounts'
    }, { status: 500 })
  }
}

// POST /api/super-admin/manage-accounts - Update super admin account
export async function POST(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { action, userId, email, newPassword, isActive } = body

    if (!action) {
      return NextResponse.json({
        error: 'Action is required'
      }, { status: 400 })
    }

    switch (action) {
      case 'reset_password':
        return await resetPassword(userId, email, newPassword)

      case 'toggle_active':
        return await toggleActive(userId, isActive)

      case 'delete_account':
        return await deleteAccount(userId, authResult.user!.id)

      default:
        return NextResponse.json({
          error: `Invalid action: ${action}`
        }, { status: 400 })
    }
  } catch (error) {
    console.error('Error managing account:', error)
    return NextResponse.json({
      error: 'Failed to manage account'
    }, { status: 500 })
  }
}

async function resetPassword(userId: string, email: string, newPassword: string) {
  try {
    if (!newPassword || newPassword.length < 8) {
      return NextResponse.json({
        error: 'Password must be at least 8 characters long'
      }, { status: 400 })
    }

    // Find user by ID or email
    let user
    if (userId) {
      const result = await executeQuery(
        'SELECT id, email, role FROM users WHERE id = $1',
        [userId]
      )
      user = result.rows[0]
    } else if (email) {
      const result = await executeQuery(
        'SELECT id, email, role FROM users WHERE email = $1',
        [email]
      )
      user = result.rows[0]
    } else {
      return NextResponse.json({
        error: 'Either userId or email is required'
      }, { status: 400 })
    }

    if (!user) {
      return NextResponse.json({
        error: 'User not found'
      }, { status: 404 })
    }

    if (user.role !== 'super_admin') {
      return NextResponse.json({
        error: 'User is not a super admin'
      }, { status: 400 })
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    // Update password
    await executeQuery(`
      UPDATE users
      SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `, [hashedPassword, user.id])

    console.log(`✅ Password reset for super admin: ${user.email}`)

    return NextResponse.json({
      success: true,
      message: `Password reset successfully for ${user.email}`
    })
  } catch (error) {
    console.error('Error resetting password:', error)
    return NextResponse.json({
      error: 'Failed to reset password'
    }, { status: 500 })
  }
}

async function toggleActive(userId: string, isActive: boolean) {
  try {
    if (!userId) {
      return NextResponse.json({
        error: 'userId is required'
      }, { status: 400 })
    }

    await executeQuery(`
      UPDATE users
      SET is_active = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND role = 'super_admin'
    `, [isActive, userId])

    return NextResponse.json({
      success: true,
      message: `Account ${isActive ? 'activated' : 'deactivated'} successfully`
    })
  } catch (error) {
    console.error('Error toggling active status:', error)
    return NextResponse.json({
      error: 'Failed to update account status'
    }, { status: 500 })
  }
}

async function deleteAccount(userId: string, currentUserId: string) {
  try {
    if (!userId) {
      return NextResponse.json({
        error: 'userId is required'
      }, { status: 400 })
    }

    // Prevent deleting your own account
    if (userId === currentUserId) {
      return NextResponse.json({
        error: 'Cannot delete your own account'
      }, { status: 400 })
    }

    // Check if this is the last super admin
    const countResult = await executeQuery(
      'SELECT COUNT(*) as count FROM users WHERE role = $1 AND is_active = true',
      ['super_admin']
    )

    if (parseInt(countResult.rows[0].count) <= 1) {
      return NextResponse.json({
        error: 'Cannot delete the last active super admin account'
      }, { status: 400 })
    }

    // Delete the account
    await executeQuery(
      'DELETE FROM users WHERE id = $1 AND role = $2',
      [userId, 'super_admin']
    )

    return NextResponse.json({
      success: true,
      message: 'Account deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting account:', error)
    return NextResponse.json({
      error: 'Failed to delete account'
    }, { status: 500 })
  }
}
