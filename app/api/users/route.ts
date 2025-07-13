// app/api/users/route.ts - Complete Users API matching your JSON structure
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

// Types matching your JSON structure
interface User {
  id: string
  email: string
  name: string
  role: "admin" | "recruiter" | "candidate"
  status: string
  tenantId?: string | null
  companyId?: string | null
  subscription?: {
    tier: string
    features: string[]
  } | null
  phone?: string | null
  location?: string | null
  department?: string | null
  title?: string | null
  experience?: string | null
  skills?: string[] | null
  education?: string | null
  assignedTestId?: string | null
  appliedJobs?: string[] | null
  applicationStatus?: Record<string, string> | null
  isActive?: boolean
  createdAt: string
  lastLogin?: string | null
  updatedAt?: string | null
}

interface CreateUserData {
  name: string
  email: string
  role: "admin" | "recruiter" | "candidate"
  status?: string
  tenantId?: string
  companyId?: string
  subscription?: object
  phone?: string
  location?: string
  department?: string
  title?: string
  experience?: string
  skills?: string[]
  education?: string
  assignedTestId?: string
  appliedJobs?: string[]
  applicationStatus?: object
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Complete Users API GET Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching users for admin: ${user.email}`)

    // Get query parameters for filtering
    const { searchParams } = new URL(request.url)
    const roleFilter = searchParams.get('role')
    const statusFilter = searchParams.get('status')
    const tenantFilter = searchParams.get('tenant')

    // Build dynamic query
    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    if (roleFilter && roleFilter !== 'all') {
      whereClause += ` AND role = $${paramIndex}`
      queryParams.push(roleFilter)
      paramIndex++
    }

    if (statusFilter && statusFilter !== 'all') {
      whereClause += ` AND status = $${paramIndex}`
      queryParams.push(statusFilter)
      paramIndex++
    }

    if (tenantFilter && tenantFilter !== 'all') {
      whereClause += ` AND tenant_id = $${paramIndex}`
      queryParams.push(tenantFilter)
      paramIndex++
    }

    // Query to get all users with complete information
    const result = await executeQuery(`
      SELECT 
        id, 
        email, 
        name, 
        role,
        status,
        tenant_id as "tenantId",
        company_id as "companyId",
        subscription,
        phone,
        location,
        department,
        title,
        experience,
        skills,
        education,
        assigned_test_id as "assignedTestId",
        applied_jobs as "appliedJobs",
        application_status as "applicationStatus",
        is_active as "isActive",
        created_at as "createdAt", 
        last_login as "lastLogin",
        updated_at as "updatedAt"
      FROM users 
      ${whereClause}
      ORDER BY created_at DESC
    `, queryParams)

    console.log(`Successfully fetched ${result.rows.length} users`)

    // Transform the data to ensure proper types
    const users: User[] = result.rows.map(user => ({
      ...user,
      status: user.status || 'active',
      subscription: user.subscription || null,
      skills: user.skills || null,
      appliedJobs: user.appliedJobs || null,
      applicationStatus: user.applicationStatus || null,
      isActive: user.isActive !== false, // Default to true if null
    }))

    return NextResponse.json(users)
    
  } catch (error) {
    console.error('=== Complete Users API GET Error ===')
    const dbError = error as Error
    console.error('Error type:', dbError.constructor.name)
    console.error('Error message:', dbError.message)
    
    // Specific error handling
    if (dbError.message.includes('timeout')) {
      return NextResponse.json({ 
        error: "Database connection timeout. Please try again in a moment.",
        code: "TIMEOUT"
      }, { status: 503 })
    }
    
    if (dbError.message.includes('relation "users" does not exist')) {
      return NextResponse.json({ 
        error: "Users table does not exist. Please run database migrations.",
        code: "TABLE_NOT_FOUND"
      }, { status: 500 })
    }
    
    return NextResponse.json({ 
      error: "Failed to fetch users. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Complete Users API POST Started ===')
    
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userData: CreateUserData = await request.json()
    console.log('Creating user with email:', userData.email)
    
    // Validation
    if (!userData.name || !userData.email || !userData.role) {
      return NextResponse.json({ 
        error: "Missing required fields: name, email, and role are required" 
      }, { status: 400 })
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(userData.email)) {
      return NextResponse.json({ 
        error: "Invalid email format" 
      }, { status: 400 })
    }

    // Validate role
    const allowedRoles = ['admin', 'recruiter', 'candidate']
    if (!allowedRoles.includes(userData.role)) {
      return NextResponse.json({ 
        error: `Invalid role. Must be one of: ${allowedRoles.join(', ')}` 
      }, { status: 400 })
    }

    const currentTimestamp = new Date().toISOString()
    const userId = `${userData.role}-${Date.now()}`

    // Insert new user
    const result = await executeQuery(`
      INSERT INTO users (
        id, email, name, role, status, tenant_id, company_id, subscription,
        phone, location, department, title, experience, skills, education,
        assigned_test_id, applied_jobs, application_status, is_active,
        created_at, last_login
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
      RETURNING 
        id, email, name, role, status,
        tenant_id as "tenantId", company_id as "companyId", subscription,
        phone, location, department, title, experience, skills, education,
        assigned_test_id as "assignedTestId", applied_jobs as "appliedJobs", 
        application_status as "applicationStatus", is_active as "isActive",
        created_at as "createdAt", last_login as "lastLogin", updated_at as "updatedAt"
    `, [
      userId,
      userData.email,
      userData.name,
      userData.role,
      userData.status || 'active',
      userData.tenantId || null,
      userData.companyId || null,
      userData.subscription ? JSON.stringify(userData.subscription) : null,
      userData.phone || null,
      userData.location || null,
      userData.department || null,
      userData.title || null,
      userData.experience || null,
      userData.skills ? JSON.stringify(userData.skills) : null,
      userData.education || null,
      userData.assignedTestId || null,
      userData.appliedJobs ? JSON.stringify(userData.appliedJobs) : null,
      userData.applicationStatus ? JSON.stringify(userData.applicationStatus) : null,
      true,
      currentTimestamp,
      null
    ])

    const newUser = result.rows[0]
    console.log(`Successfully created user: ${newUser.id}`)
    
    return NextResponse.json(newUser, { status: 201 })
    
  } catch (error) {
    console.error('=== Complete Users API POST Error ===')
    const dbError = error as any
    
    // Handle unique constraint violations (duplicate email)
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "A user with this email already exists",
        code: "DUPLICATE_EMAIL"
      }, { status: 409 })
    }
    
    return NextResponse.json({ 
      error: "Failed to create user. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')

    if (!userId) {
      return NextResponse.json({ 
        error: "User ID is required" 
      }, { status: 400 })
    }

    // Check if user exists first
    const checkResult = await executeQuery(
      'SELECT id, email, name FROM users WHERE id = $1', 
      [userId]
    )
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    // Delete user
    await executeQuery('DELETE FROM users WHERE id = $1', [userId])
    
    console.log(`Successfully deleted user: ${userId}`)
    return NextResponse.json({ 
      message: "User deleted successfully",
      deletedUser: checkResult.rows[0]
    })

  } catch (error) {
    console.error('Delete user error:', error)
    return NextResponse.json({ 
      error: "Failed to delete user",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')
    const updateData = await request.json()

    if (!userId) {
      return NextResponse.json({ 
        error: "User ID is required" 
      }, { status: 400 })
    }

    // Check if user exists
    const checkResult = await executeQuery(
      'SELECT id FROM users WHERE id = $1', 
      [userId]
    )
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    // Build update query dynamically
    const updateFields: string[] = []
    const updateValues: any[] = []
    let paramIndex = 1

    const allowedFields = [
      'name', 'email', 'role', 'status', 'tenant_id', 'company_id', 
      'subscription', 'phone', 'location', 'department', 'title', 
      'experience', 'skills', 'education', 'assigned_test_id', 
      'applied_jobs', 'application_status', 'is_active'
    ]
    
    for (const [key, value] of Object.entries(updateData)) {
      const dbKey = key === 'tenantId' ? 'tenant_id' :
                   key === 'companyId' ? 'company_id' :
                   key === 'assignedTestId' ? 'assigned_test_id' :
                   key === 'appliedJobs' ? 'applied_jobs' :
                   key === 'applicationStatus' ? 'application_status' :
                   key === 'isActive' ? 'is_active' : key

      if (allowedFields.includes(dbKey) && value !== undefined) {
        updateFields.push(`${dbKey} = $${paramIndex}`)
        
        // Handle JSON fields
        if (['subscription', 'skills', 'applied_jobs', 'application_status'].includes(dbKey)) {
          updateValues.push(value ? JSON.stringify(value) : null)
        } else {
          updateValues.push(value)
        }
        paramIndex++
      }
    }

    if (updateFields.length === 0) {
      return NextResponse.json({ 
        error: "No valid fields to update" 
      }, { status: 400 })
    }

    // Add updated_at
    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    updateValues.push(userId) // for WHERE clause

    const query = `
      UPDATE users 
      SET ${updateFields.join(', ')} 
      WHERE id = $${paramIndex + 1}
      RETURNING 
        id, email, name, role, status,
        tenant_id as "tenantId", company_id as "companyId", subscription,
        phone, location, department, title, experience, skills, education,
        assigned_test_id as "assignedTestId", applied_jobs as "appliedJobs", 
        application_status as "applicationStatus", is_active as "isActive",
        created_at as "createdAt", last_login as "lastLogin", updated_at as "updatedAt"
    `

    const result = await executeQuery(query, updateValues)
    
    console.log(`Successfully updated user: ${userId}`)
    return NextResponse.json(result.rows[0])

  } catch (error) {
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