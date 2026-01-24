// app/api/users/[id]/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// DELETE /api/users/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Delete User API Started ===')

    const currentUser = await getCurrentUser()
    if (!currentUser || (currentUser.role !== "admin" && currentUser.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: userId } = await params
    console.log(`Attempting to delete user: ${userId} by ${currentUser.email}`)

    if (!userId) {
      return NextResponse.json({ 
        error: "User ID is required" 
      }, { status: 400 })
    }

    // Check if user exists and get their info
    const checkResult = await executeQuery(`
      SELECT id, email, name, tenant_id, role FROM users WHERE id = $1
    `, [userId])
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    const userToDelete = checkResult.rows[0]

    // Prevent deletion of super admins by regular admins
    if (currentUser.role === "admin" && userToDelete.role === "super_admin") {
      return NextResponse.json({ 
        error: "Cannot delete super admin users" 
      }, { status: 403 })
    }

    // Prevent regular admins from deleting users outside their tenant
    if (currentUser.role === "admin" && userToDelete.tenant_id !== currentUser.tenantId) {
      return NextResponse.json({ 
        error: "Cannot delete users outside your tenant" 
      }, { status: 403 })
    }

    // Prevent users from deleting themselves
    if (userId === currentUser.id) {
      return NextResponse.json({ 
        error: "Cannot delete your own account" 
      }, { status: 400 })
    }

    // Delete the user
    await executeQuery('DELETE FROM users WHERE id = $1', [userId])
    
    console.log(`Successfully deleted user: ${userId} by ${currentUser.email}`)
    
    return NextResponse.json({ 
      success: true,
      message: "User deleted successfully",
      deletedUser: {
        id: userToDelete.id,
        email: userToDelete.email,
        name: userToDelete.name
      }
    })

  } catch (error) {
    console.error('=== Delete User API Error ===')
    console.error('Delete user error:', error)
    return NextResponse.json({ 
      error: "Failed to delete user",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// PUT /api/users/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    console.log('=== Update User API Started ===')

    const currentUser = await getCurrentUser()
    if (!currentUser || (currentUser.role !== "admin" && currentUser.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: userId } = await params
    const updateData = await request.json()
    
    console.log(`Attempting to update user: ${userId} by ${currentUser.email}`)
    console.log('Update data:', updateData)

    if (!userId) {
      return NextResponse.json({ 
        error: "User ID is required" 
      }, { status: 400 })
    }

    // Check if user exists
    const checkResult = await executeQuery(`
      SELECT id, tenant_id, role FROM users WHERE id = $1
    `, [userId])
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    const existingUser = checkResult.rows[0]

    // Prevent regular admins from updating users outside their tenant
    if (currentUser.role === "admin" && existingUser.tenant_id !== currentUser.tenantId) {
      return NextResponse.json({ 
        error: "Cannot update users outside your tenant" 
      }, { status: 403 })
    }

    // Prevent regular admins from updating super admin users
    if (currentUser.role === "admin" && existingUser.role === "super_admin") {
      return NextResponse.json({ 
        error: "Cannot update super admin users" 
      }, { status: 403 })
    }

    // Build update query dynamically
    const updateFields: string[] = []
    const updateValues: any[] = []
    let paramIndex = 1

    const allowedFields = [
      'name', 'email', 'role', 'status', 'phone', 'location', 
      'department', 'title', 'experience', 'education'
    ]
    
    for (const [key, value] of Object.entries(updateData)) {
      if (allowedFields.includes(key) && value !== undefined) {
        updateFields.push(`${key} = $${paramIndex}`)
        updateValues.push(value)
        paramIndex++
      }
    }

    // Handle special boolean fields
    if (updateData.isActive !== undefined) {
      updateFields.push(`is_active = $${paramIndex}`)
      updateValues.push(updateData.isActive)
      paramIndex++
    }

    if (updateFields.length === 0) {
      return NextResponse.json({ 
        error: "No valid fields to update" 
      }, { status: 400 })
    }

    // Add updated timestamp
    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    updateValues.push(userId)

    const query = `
      UPDATE users 
      SET ${updateFields.join(', ')} 
      WHERE id = $${paramIndex + 1}
      RETURNING 
        id, email, name, role, status,
        tenant_id as "tenantId", company_id as "companyId",
        phone, location, department, title, experience, education,
        is_active as "isActive", email_verified as "emailVerified",
        must_change_password as "mustChangePassword",
        created_at as "createdAt", updated_at as "updatedAt"
    `

    const result = await executeQuery(query, updateValues)
    
    if (result.rows.length === 0) {
      return NextResponse.json({ 
        error: "Failed to update user" 
      }, { status: 500 })
    }
    
    console.log(`Successfully updated user: ${userId} by ${currentUser.email}`)
    
    return NextResponse.json({
      success: true,
      message: "User updated successfully",
      user: result.rows[0]
    })

  } catch (error) {
    console.error('=== Update User API Error ===')
    console.error('Update user error:', error)
    const dbError = error as any
    
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "Email already exists",
        code: "DUPLICATE_EMAIL"
      }, { status: 409 })
    }
    
    return NextResponse.json({ 
      error: "Failed to update user",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// GET /api/users/[id] - Get single user
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const currentUser = await getCurrentUser()
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id: userId } = await params

    // Build access control
    let whereClause = "WHERE id = $1"
    const queryParams = [userId]

    // Regular admins can only access users from their tenant
    if (currentUser.role === "admin") {
      whereClause += " AND tenant_id = $2"
      queryParams.push(currentUser.tenantId ?? '')
    }

    const result = await executeQuery(`
      SELECT 
        id, email, name, role, status,
        tenant_id as "tenantId", company_id as "companyId",
        phone, location, department, title, experience, education,
        is_active as "isActive", email_verified as "emailVerified",
        must_change_password as "mustChangePassword",
        created_at as "createdAt", updated_at as "updatedAt"
      FROM users 
      ${whereClause}
    `, queryParams)

    if (result.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    return NextResponse.json({
      user: result.rows[0]
    })

  } catch (error) {
    console.error('Get user error:', error)
    return NextResponse.json({ 
      error: "Failed to fetch user",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}