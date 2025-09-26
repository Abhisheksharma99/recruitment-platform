// app/api/users/route.ts - Updated with Company Name
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging, withDataChangeLogging } from "@/lib/audit-middleware"
import bcrypt from 'bcryptjs'

const DEFAULT_PASSWORD = "Welcome2025!"

// Types
interface User {
  id: string
  email: string
  name: string
  role: "admin" | "recruiter" | "candidate" | "employee"
  status: string
  tenantId?: string | null
  companyId?: string | null
  companyName?: string | null // Added company name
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
  emailVerified?: boolean
  mustChangePassword?: boolean
  createdAt: string
  lastLogin?: string | null
  updatedAt?: string | null
}

interface CreateUserData {
  name: string
  email: string
  role: "admin" | "recruiter" | "candidate" | "employee"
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
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Users API GET Started ===')
    
    // Check authentication
    const user = await getCurrentUser()
    console.log(user, 'is trying to fetch users')
    if (!user) {
      console.log('Unauthorized access attempt')
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching users for user: ${user.email} with role: ${user.role}`)

    // Get query parameters for filtering
    const { searchParams } = new URL(request.url)
    const roleFilter = searchParams.get('role')
    const statusFilter = searchParams.get('status')

    // Build dynamic query based on user role
    let whereClause = "WHERE 1=1"
    const queryParams: any[] = []
    let paramIndex = 1

    // CRITICAL: Exclude current user from results
    whereClause += ` AND u.id != $${paramIndex}`
    queryParams.push(user.id)
    paramIndex++

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all users (except themselves)
      console.log('Super admin accessing all users')
    } else if (user.role === "admin") {
      // Admin can only see users from their tenant (except themselves and super admins)
      whereClause += ` AND u.tenant_id = $${paramIndex} AND u.role != 'super_admin'`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin accessing users from tenant: ${user.tenantId}`)
    } else {
      // Other roles can only see themselves (but we already excluded current user, so return empty)
      whereClause += ` AND 1=0` // This will return no results
      console.log('Non-admin user cannot access user list')
    }

    // Apply additional filters
    if (roleFilter && roleFilter !== 'all') {
      whereClause += ` AND u.role = $${paramIndex}`
      queryParams.push(roleFilter)
      paramIndex++
    }

    if (statusFilter && statusFilter !== 'all') {
      whereClause += ` AND u.status = $${paramIndex}`
      queryParams.push(statusFilter)
      paramIndex++
    }

    // Updated query to include company name with LEFT JOIN
    const result = await executeQuery(`
      SELECT 
        u.id, 
        u.email, 
        u.name, 
        u.role,
        u.status,
        u.tenant_id as "tenantId",
        u.company_id as "companyId",
        c.name as "companyName",
        u.subscription,
        u.phone,
        u.location,
        u.department,
        u.title,
        u.experience,
        u.skills,
        u.education,
        u.assigned_test_id as "assignedTestId",
        u.applied_jobs as "appliedJobs",
        u.application_status as "applicationStatus",
        u.is_active as "isActive",
        u.email_verified as "emailVerified",
        u.must_change_password as "mustChangePassword",
        u.created_at as "createdAt", 
        u.last_login as "lastLogin",
        u.updated_at as "updatedAt"
      FROM users u
      LEFT JOIN companies c ON u.company_id = c.id
      ${whereClause}
      ORDER BY u.created_at DESC
    `, queryParams)

    console.log(`Successfully fetched ${result.rows.length} users for ${user.role}`)

    // Safer JSON parsing helper function
    const safeJsonParse = (value: any) => {
      if (!value) return null
      if (typeof value === 'object') return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          console.error('JSON parse error for value:', value, e)
          return null
        }
      }
      return null
    }

    // Transform the data to ensure proper types
    const users: User[] = result.rows.map(user => ({
      ...user,
      status: user.status || 'active',
      subscription: safeJsonParse(user.subscription),
      skills: safeJsonParse(user.skills),
      appliedJobs: safeJsonParse(user.appliedJobs),
      applicationStatus: safeJsonParse(user.applicationStatus),
      isActive: user.isActive !== false, // Default to true if null
    }))

    return NextResponse.json({ 
      users,
      total: users.length,
      currentUser: {
        role: user.role,
        tenantId: user.tenantId,
        companyId: user.companyId
      }
    })
    
  } catch (error) {
    console.error('=== Users API GET Error ===')
    const dbError = error as Error
    console.error('Error type:', dbError.constructor.name)
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch users. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

async function createUserHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Users API POST Started ===')
    
    const user = await getCurrentUser()
    console.log(user, 'is trying to create a new user')
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userData: CreateUserData = await request.json()
    console.log('Creating user with data:', userData)
    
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

    // Determine tenant and company IDs
    let tenantId = userData.tenantId
    let companyId = userData.companyId

    // If not provided and user is not super_admin, use current user's tenant/company
    if (!tenantId && user.role !== "super_admin") {
      tenantId = user.tenantId
    }
    if (!companyId && user.role !== "super_admin") {
      companyId = user.companyId
    }

    // Validate that tenant/company IDs are provided for super_admin
    if (user.role === "super_admin" && !tenantId) {
      return NextResponse.json({ 
        error: "Tenant ID is required when creating users as super admin" 
      }, { status: 400 })
    }

    // Check if user email already exists
    const existingUser = await executeQuery(
      'SELECT id FROM users WHERE LOWER(email) = LOWER($1)', 
      [userData.email]
    )
    
    if (existingUser.rows.length > 0) {
      return NextResponse.json({ 
        error: "A user with this email already exists",
        code: "DUPLICATE_EMAIL"
      }, { status: 409 })
    }

    // Hash the default password
    const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 12)

    // Generate user ID
    const userId = `${userData.role}_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Set default subscription based on role
    let subscription = userData.subscription || {}
    if (!userData.subscription) {
      switch (userData.role) {
        case 'admin':
          subscription = {
            tier: "enterprise",
            features: ["ai-matching", "analytics", "user-management", "advanced-reporting"]
          }
          break
        case 'recruiter':
          subscription = {
            tier: "pro", 
            features: ["ai-matching", "candidate-tracking", "job-posting"]
          }
          break
        case 'candidate':
          subscription = {
            tier: "free",
            features: ["job-search", "application-tracking", "profile-management"]
          }
          break
      }
    }

    const currentTimestamp = new Date().toISOString()

    // Insert new user with all required fields
    const result = await executeQuery(`
      INSERT INTO users (
        id, email, name, role, status, is_active,
        email_verified, password_hash, must_change_password,
        tenant_id, company_id, phone, location, department, title,
        experience, skills, education, assigned_test_id, applied_jobs, 
        application_status, subscription, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
      RETURNING 
        id, email, name, role, status,
        tenant_id as "tenantId", company_id as "companyId", 
        phone, location, department, title, experience, skills, education,
        assigned_test_id as "assignedTestId", applied_jobs as "appliedJobs", 
        application_status as "applicationStatus", is_active as "isActive",
        email_verified as "emailVerified", must_change_password as "mustChangePassword",
        subscription, created_at as "createdAt", last_login as "lastLogin", updated_at as "updatedAt"
    `, [
      userId,
      userData.email.toLowerCase(),
      userData.name,
      userData.role,
      'active',
      true, // is_active
      true, // email_verified
      hashedPassword, // password_hash
      true, // must_change_password
      tenantId,
      companyId,
      userData.phone || null,
      userData.location || null,
      userData.department || null,
      userData.title || null,
      userData.experience || null,
      userData.skills ? JSON.stringify(userData.skills) : null,
      userData.education || null,
      null, // assigned_test_id
      null, // applied_jobs
      null, // application_status
      JSON.stringify(subscription),
      currentTimestamp,
      currentTimestamp
    ])

    const newUser = result.rows[0]
    console.log(`Successfully created user: ${newUser.id}`)

    // Manual logging removed - now handled by audit middleware
    
    return NextResponse.json({
      success: true,
      message: "User created successfully",
      user: {
        ...newUser,
        defaultPassword: DEFAULT_PASSWORD
      }
    }, { status: 201 })
    
  } catch (error) {
    console.error('=== Users API POST Error ===')
    const dbError = error as any
    
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "A user with this email already exists",
        code: "DUPLICATE_EMAIL"
      }, { status: 409 })
    }
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Invalid tenant or company ID provided",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Failed to create user. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

async function deleteUserHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')

    if (!userId) {
      return NextResponse.json({ 
        error: "User ID is required" 
      }, { status: 400 })
    }

    const checkResult = await executeQuery(
      'SELECT id, email, name FROM users WHERE id = $1', 
      [userId]
    )
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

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

async function updateUserHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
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

    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    updateValues.push(userId)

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

// Export handlers with audit logging middleware
export const POST = withUserActionLogging(
  createUserHandler,
  "user_created",
  (request) => ({
    resourceType: "user",
    action: "user_account_created",
    defaultPasswordProvided: true,
    mustChangePassword: true,
    createdVia: "admin-dashboard"
  })
)

export const DELETE = withUserActionLogging(
  deleteUserHandler,
  "user_deleted",
  (request) => {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')
    return {
      resourceType: "user",
      resourceId: userId,
      action: "user_account_deleted",
      severity: "high"
    }
  }
)

export const PUT = withDataChangeLogging(
  updateUserHandler,
  "user_updated",
  (request) => {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')
    return {
      resourceType: "user",
      resourceId: userId,
      action: "user_profile_updated"
    }
  }
)