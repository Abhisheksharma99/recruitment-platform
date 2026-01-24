import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { verifySuperAdminAuth } from '@/lib/auth/super-admin-auth'
import bcrypt from 'bcryptjs'

// GET /api/super-admin/profile - Get super admin profile
export async function GET(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = authResult.user!

    // Try to get full profile from database
    let profile = null
    try {
      const result = await executeQuery(`
        SELECT
          id,
          email,
          name,
          role,
          created_at as "createdAt",
          last_login_at as "lastLoginAt",
          last_login_ip as "lastLoginIp"
        FROM users
        WHERE id = $1 AND role = 'super_admin'
      `, [user.id])

      if (result.rows.length > 0) {
        profile = result.rows[0]
      }
    } catch (error) {
      console.log('Could not fetch database profile:', error)
    }

    // If no database profile, return from JWT token
    if (!profile) {
      profile = {
        id: user.id,
        email: user.email,
        name: user.email.split('@')[0].charAt(0).toUpperCase() + user.email.split('@')[0].slice(1),
        role: 'super_admin',
        createdAt: null,
        lastLoginAt: null,
        lastLoginIp: null,
        isEnvBased: true // This super admin is env-based
      }
    }

    return NextResponse.json({ profile })
  } catch (error) {
    console.error('Error fetching super admin profile:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT /api/super-admin/profile - Update super admin profile
export async function PUT(req: NextRequest) {
  try {
    const authResult = await verifySuperAdminAuth(req)
    if (!authResult.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { name } = body
    const user = authResult.user!

    if (!name || name.trim().length === 0) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    // Try to update in database
    try {
      const result = await executeQuery(`
        UPDATE users
        SET name = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 AND role = 'super_admin'
        RETURNING id, email, name, role
      `, [name.trim(), user.id])

      if (result.rows.length > 0) {
        // Log audit
        await executeQuery(`
          INSERT INTO audit_logs (
            action, description, user_email, severity,
            ip_address, user_agent, metadata
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          'SUPER_ADMIN_PROFILE_UPDATED',
          `Super admin ${user.email} updated their profile`,
          user.email,
          'low',
          req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown',
          req.headers.get('user-agent') || 'unknown',
          JSON.stringify({ name })
        ])

        return NextResponse.json({
          success: true,
          profile: result.rows[0]
        })
      } else {
        return NextResponse.json({
          error: 'Super admin not found in database. Profile updates are not supported for env-based super admins.'
        }, { status: 400 })
      }
    } catch (error) {
      console.error('Error updating profile:', error)
      return NextResponse.json({
        error: 'Could not update profile. Super admin may not be in database.'
      }, { status: 500 })
    }
  } catch (error) {
    console.error('Error updating super admin profile:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
