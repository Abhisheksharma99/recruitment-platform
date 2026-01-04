// app/api/hrm/employees/route.ts - Enhanced Employee Management API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging, withDataChangeLogging } from "@/lib/audit-middleware"

// GET - Fetch employees with comprehensive filtering and role-based access
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Enhanced Employees API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching employees for user: ${user.email} with role: ${user.role}`)

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const department = searchParams.get('department') || 'all'
    const employmentStatus = searchParams.get('status') || 'active'
    const jobLevel = searchParams.get('jobLevel') || 'all'
    const managerId = searchParams.get('managerId') || 'all'
    const search = searchParams.get('search') || ''
    const includeStats = searchParams.get('includeStats') === 'true'
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    // Enhanced query with comprehensive employee data
    let baseQuery = `
      SELECT 
        -- Basic employee info
        u.id,
        u.email,
        u.name,
        u.role,
        u.status,
        u.phone,
        u.location,
        u.department,
        u.title,
        u.tenant_id as "tenantId",
        u.company_id as "companyId",
        u.created_at as "createdAt",
        u.updated_at as "updatedAt",
        u.last_login as "lastLogin",
        
        -- Employee profile data (if exists)
        ep.id as "employeeProfileId",
        ep.employee_id as "employeeId",
        ep.department_id as "departmentId",
        ep.job_title as "jobTitle",
        ep.job_level as "jobLevel",
        ep.employment_type as "employmentType",
        ep.employment_status as "employmentStatus",
        ep.hire_date as "hireDate",
        ep.manager_id as "managerId",
        ep.work_location as "workLocation",
        ep.remote_work_eligible as "remoteWorkEligible",
        ep.annual_leave_days as "annualLeaveDays",
        ep.sick_leave_days as "sickLeaveDays",
        ep.personal_leave_days as "personalLeaveDays",
        ep.skills,
        ep.certifications,
        ep.languages,
        
        -- Department information
        d.name as "departmentName",
        d.location as "departmentLocation",
        
        -- Manager information
        mu.name as "managerName",
        mu.email as "managerEmail",
        
        -- Company information
        c.name as "companyName",
        
        -- Direct reports count
        (
          SELECT COUNT(*) 
          FROM employee_profiles ep2 
          WHERE ep2.manager_id = u.id AND ep2.employment_status = 'active'
        ) as "directReportsCount",
        
        -- Active time off requests
        (
          SELECT COUNT(*) 
          FROM time_off_requests tor 
          WHERE tor.employee_id = ep.id AND tor.status = 'pending'
        ) as "pendingLeaveRequests",
        
        -- Performance review status
        (
          SELECT status
          FROM employee_reviews er 
          WHERE er.employee_id = ep.id 
          ORDER BY er.review_period_end DESC 
          LIMIT 1
        ) as "lastReviewStatus"
        
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN users mu ON ep.manager_id = mu.id
      LEFT JOIN companies c ON u.company_id = c.id
      WHERE u.role IN ('admin', 'recruiter', 'hr_manager', 'employee')
      AND u.role != 'candidate'
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all employees
      console.log('Super admin accessing all employees')
    } else if (user.role === "admin") {
      // Admin can see employees in their tenant
      baseQuery += ` AND u.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Admin accessing employees from tenant: ${user.tenantId}`)
    } else if (user.role === "recruiter") {
      // Recruiter can see employees in their tenant (limited to basic info)
      baseQuery += ` AND u.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`Recruiter accessing employees from tenant: ${user.tenantId}`)
    } else {
      // Other roles can only see their own profile
      baseQuery += ` AND u.id = $${paramIndex}`
      queryParams.push(user.id)
      paramIndex++
      console.log(`User accessing own employee profile: ${user.id}`)
    }

    // Apply filters
    if (department !== 'all') {
      baseQuery += ` AND (u.department = $${paramIndex} OR ep.department_id = $${paramIndex})`
      queryParams.push(department)
      paramIndex++
    }

    // Filter by employment status (prioritize employee profile status)
    if (employmentStatus !== 'all') {
      if (employmentStatus === 'active') {
        baseQuery += ` AND (
          (ep.employment_status = 'active' OR (ep.employment_status IS NULL AND u.status = 'active'))
        )`
      } else {
        baseQuery += ` AND (ep.employment_status = $${paramIndex} OR (ep.employment_status IS NULL AND u.status = $${paramIndex}))`
        queryParams.push(employmentStatus)
        paramIndex++
      }
    }

    if (jobLevel !== 'all') {
      baseQuery += ` AND ep.job_level = $${paramIndex}`
      queryParams.push(jobLevel)
      paramIndex++
    }

    if (managerId !== 'all') {
      baseQuery += ` AND ep.manager_id = $${paramIndex}`
      queryParams.push(managerId)
      paramIndex++
    }

    if (search) {
      baseQuery += ` AND (
        LOWER(u.name) LIKE LOWER($${paramIndex}) OR
        LOWER(u.email) LIKE LOWER($${paramIndex}) OR
        LOWER(ep.employee_id) LIKE LOWER($${paramIndex}) OR
        LOWER(ep.job_title) LIKE LOWER($${paramIndex}) OR
        LOWER(u.title) LIKE LOWER($${paramIndex})
      )`
      queryParams.push(`%${search}%`)
      paramIndex++
    }

    // Add ordering and pagination
    baseQuery += ` ORDER BY u.name ASC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    queryParams.push(limit, offset)

    console.log('Executing enhanced employees query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Helper function to safely parse JSON
    const safeJsonParse = (value: any) => {
      if (!value) return []
      if (Array.isArray(value)) return value
      if (typeof value === 'object') return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          console.warn('JSON parse error for value:', value)
          return []
        }
      }
      return []
    }

    // Transform the data to a comprehensive employee format
    const employees = result.rows.map(row => ({
      // User basic info
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      status: row.status,
      phone: row.phone,
      location: row.location,
      department: row.department,
      title: row.title,
      tenantId: row.tenantId,
      companyId: row.companyId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      lastLogin: row.lastLogin,
      
      // Employee profile info
      employeeProfile: row.employeeProfileId ? {
        id: row.employeeProfileId,
        employeeId: row.employeeId,
        departmentId: row.departmentId,
        jobTitle: row.jobTitle,
        jobLevel: row.jobLevel,
        employmentType: row.employmentType,
        employmentStatus: row.employmentStatus,
        hireDate: row.hireDate,
        managerId: row.managerId,
        workLocation: row.workLocation,
        remoteWorkEligible: row.remoteWorkEligible,
        annualLeaveDays: row.annualLeaveDays,
        sickLeaveDays: row.sickLeaveDays,
        personalLeaveDays: row.personalLeaveDays,
        skills: safeJsonParse(row.skills),
        certifications: safeJsonParse(row.certifications),
        languages: safeJsonParse(row.languages)
      } : null,
      
      // Related information
      departmentName: row.departmentName,
      departmentLocation: row.departmentLocation,
      managerName: row.managerName,
      managerEmail: row.managerEmail,
      companyName: row.companyName,
      directReportsCount: parseInt(row.directReportsCount) || 0,
      pendingLeaveRequests: parseInt(row.pendingLeaveRequests) || 0,
      lastReviewStatus: row.lastReviewStatus,
      
      // Computed fields
      hasEmployeeProfile: !!row.employeeProfileId,
      displayTitle: row.jobTitle || row.title || 'No Title',
      displayDepartment: row.departmentName || row.department || 'No Department',
      effectiveStatus: row.employmentStatus || row.status || 'active',
      
      // For role-based data filtering
      canViewSensitive: user.role === 'admin' || user.role === 'super_admin'
    }))

    // Get statistics if requested (only for admin/super_admin)
    let stats = undefined
    if (includeStats && (user.role === 'admin' || user.role === 'super_admin')) {
      try {
        const statsQuery = `
          SELECT 
            COUNT(DISTINCT u.id) as total_employees,
            COUNT(DISTINCT u.id) FILTER (WHERE u.status = 'active' AND (ep.employment_status IS NULL OR ep.employment_status = 'active')) as active_employees,
            COUNT(DISTINCT u.id) FILTER (WHERE ep.hire_date >= DATE_TRUNC('month', CURRENT_DATE)) as new_hires_this_month,
            ROUND(AVG(EXTRACT(YEAR FROM AGE(CURRENT_DATE, COALESCE(ep.hire_date, u.created_at::date)))), 1) as avg_tenure_years
          FROM users u
          LEFT JOIN employee_profiles ep ON u.id = ep.user_id
          WHERE u.role IN ('admin', 'recruiter', 'hr_manager', 'employee')
          AND u.role != 'candidate'
          ${user.role === 'admin' ? 'AND u.tenant_id = $1' : ''}
        `
        
        const statsParams = user.role === 'admin' ? [user.tenantId] : []
        const statsResult = await executeQuery(statsQuery, statsParams)
        
        if (statsResult.rows.length > 0) {
          const row = statsResult.rows[0]
          stats = {
            totalEmployees: parseInt(row.total_employees) || 0,
            activeEmployees: parseInt(row.active_employees) || 0,
            newHiresThisMonth: parseInt(row.new_hires_this_month) || 0,
            averageTenureYears: parseFloat(row.avg_tenure_years) || 0
          }
        }
      } catch (statsError) {
        console.warn('Error fetching employee stats:', statsError)
      }
    }

    console.log(`Successfully fetched ${employees.length} employees`)

    return NextResponse.json({
      employees,
      stats,
      pagination: {
        limit,
        offset,
        total: employees.length,
        hasMore: employees.length === limit
      },
      currentUser: {
        role: user.role,
        tenantId: user.tenantId
      }
    })

  } catch (error) {
    console.error('=== Enhanced Employees API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    return NextResponse.json({ 
      error: "Failed to fetch employees. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new employee profile for existing user
async function createEmployeeProfileHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Create Employee Profile API Started ===')
    
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const employeeData = await request.json()
    console.log('Creating employee profile with data:', employeeData)
    
    // Validation
    if (!employeeData.userId) {
      return NextResponse.json({ 
        error: "User ID is required" 
      }, { status: 400 })
    }

    // Check if user exists and doesn't already have an employee profile
    const existingCheck = await executeQuery(`
      SELECT u.id, u.name, u.email, ep.id as profile_id
      FROM users u 
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      WHERE u.id = $1
    `, [employeeData.userId])

    if (existingCheck.rows.length === 0) {
      return NextResponse.json({ 
        error: "User not found" 
      }, { status: 404 })
    }

    if (existingCheck.rows[0].profile_id) {
      return NextResponse.json({ 
        error: "Employee profile already exists for this user" 
      }, { status: 409 })
    }

    // Generate employee profile ID
    const profileId = `emp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Set defaults and validate tenant
    const tenantId = user.role === 'super_admin' ? (employeeData.tenantId || user.tenantId) : user.tenantId

    // Auto-generate unique employee ID for this tenant
    let employeeId = employeeData.employeeId
    if (!employeeId) {
      // Get the highest employee number for this tenant
      const maxEmployeeResult = await executeQuery(`
        SELECT employee_id
        FROM employee_profiles
        WHERE tenant_id = $1 AND employee_id ~ '^EMP[0-9]+$'
        ORDER BY CAST(SUBSTRING(employee_id FROM 4) AS INTEGER) DESC
        LIMIT 1
      `, [tenantId])

      let nextNumber = 1
      if (maxEmployeeResult.rows.length > 0) {
        const lastId = maxEmployeeResult.rows[0].employee_id
        const lastNumber = parseInt(lastId.substring(3)) // Remove 'EMP' prefix
        nextNumber = lastNumber + 1
      }

      // Format with leading zeros (EMP001, EMP002, etc.)
      employeeId = `EMP${nextNumber.toString().padStart(3, '0')}`
    }

    // Create employee profile
    const insertResult = await executeQuery(`
      INSERT INTO employee_profiles (
        id, user_id, employee_id, department_id, job_title, job_level,
        employment_type, employment_status, hire_date, manager_id, work_location,
        remote_work_eligible, annual_leave_days, sick_leave_days, personal_leave_days,
        skills, certifications, languages, tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
      RETURNING *
    `, [
      profileId,
      employeeData.userId,
      employeeId,
      employeeData.departmentId || null,
      employeeData.jobTitle || null,
      employeeData.jobLevel || 'junior',
      employeeData.employmentType || 'full_time',
      'active',
      employeeData.hireDate || currentTimestamp.split('T')[0],
      employeeData.managerId || null,
      employeeData.workLocation || null,
      employeeData.remoteWorkEligible || false,
      employeeData.annualLeaveDays || 20,
      employeeData.sickLeaveDays || 10,
      employeeData.personalLeaveDays || 5,
      employeeData.skills ? JSON.stringify(employeeData.skills) : '[]',
      employeeData.certifications ? JSON.stringify(employeeData.certifications) : '[]',
      employeeData.languages ? JSON.stringify(employeeData.languages) : '[]',
      tenantId,
      currentTimestamp,
      currentTimestamp
    ])

    const newProfile = insertResult.rows[0]
    console.log(`Successfully created employee profile: ${newProfile.id}`)

    return NextResponse.json({
      success: true,
      message: "Employee profile created successfully",
      employeeProfile: newProfile
    }, { status: 201 })
    
  } catch (error) {
    console.error('=== Create Employee Profile API Error ===')
    const dbError = error as any
    
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "Employee profile already exists for this user",
        code: "DUPLICATE_PROFILE"
      }, { status: 409 })
    }
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Invalid user, department, or manager ID provided",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Failed to create employee profile. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// PUT - Update employee profile
async function updateEmployeeProfileHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('id')
    const updateData = await request.json()

    if (!employeeId) {
      return NextResponse.json({ 
        error: "Employee ID is required" 
      }, { status: 400 })
    }

    // Check if employee profile exists and user has permission
    let checkQuery = `
      SELECT ep.id, ep.user_id, u.name 
      FROM employee_profiles ep
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE ep.id = $1
    `
    const checkParams = [employeeId]

    // Role-based access control for updates
    if (user.role === "admin") {
      checkQuery += ` AND ep.tenant_id = $2`
      checkParams.push(user.tenantId || '')
    } else if (user.role !== "super_admin") {
      // Non-admin users can only update their own profile
      checkQuery += ` AND ep.user_id = $2`
      checkParams.push(user.id)
    }

    const checkResult = await executeQuery(checkQuery, checkParams)
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Employee profile not found or access denied" 
      }, { status: 404 })
    }

    // Build update query dynamically
    const updateFields: string[] = []
    const updateValues: any[] = []
    let paramIndex = 1

    const allowedFields = [
      'employeeId', 'departmentId', 'jobTitle', 'jobLevel', 'employmentType', 'employmentStatus',
      'hireDate', 'terminationDate', 'probationEndDate', 'managerId', 'workLocation', 
      'remoteWorkEligible', 'workSchedule', 'annualLeaveDays', 'sickLeaveDays', 
      'personalLeaveDays', 'skills', 'certifications', 'languages', 'emergencyContactName',
      'emergencyContactPhone', 'emergencyContactEmail', 'emergencyContactRelationship'
    ]
    
    for (const [key, value] of Object.entries(updateData)) {
      if (allowedFields.includes(key) && value !== undefined) {
        const dbKey = key === 'employeeId' ? 'employee_id' :
                     key === 'departmentId' ? 'department_id' :
                     key === 'jobTitle' ? 'job_title' :
                     key === 'jobLevel' ? 'job_level' :
                     key === 'employmentType' ? 'employment_type' :
                     key === 'employmentStatus' ? 'employment_status' :
                     key === 'hireDate' ? 'hire_date' :
                     key === 'terminationDate' ? 'termination_date' :
                     key === 'probationEndDate' ? 'probation_end_date' :
                     key === 'managerId' ? 'manager_id' :
                     key === 'workLocation' ? 'work_location' :
                     key === 'remoteWorkEligible' ? 'remote_work_eligible' :
                     key === 'workSchedule' ? 'work_schedule' :
                     key === 'annualLeaveDays' ? 'annual_leave_days' :
                     key === 'sickLeaveDays' ? 'sick_leave_days' :
                     key === 'personalLeaveDays' ? 'personal_leave_days' :
                     key === 'emergencyContactName' ? 'emergency_contact_name' :
                     key === 'emergencyContactPhone' ? 'emergency_contact_phone' :
                     key === 'emergencyContactEmail' ? 'emergency_contact_email' :
                     key === 'emergencyContactRelationship' ? 'emergency_contact_relationship' : key

        updateFields.push(`${dbKey} = $${paramIndex}`)
        
        if (['skills', 'certifications', 'languages'].includes(key)) {
          updateValues.push(value ? JSON.stringify(value) : '[]')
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
    updateValues.push(employeeId)

    const updateQuery = `
      UPDATE employee_profiles 
      SET ${updateFields.join(', ')} 
      WHERE id = $${paramIndex + 1}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)
    
    console.log(`Successfully updated employee profile: ${employeeId}`)
    return NextResponse.json({
      success: true,
      message: "Employee profile updated successfully",
      employeeProfile: result.rows[0]
    })

  } catch (error) {
    console.error('Update employee profile error:', error)
    const dbError = error as any
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Invalid department or manager ID provided",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Failed to update employee profile",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// DELETE - Remove employee profile (soft delete by changing status)
async function deleteEmployeeProfileHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('id')
    const hardDelete = searchParams.get('hard') === 'true'

    if (!employeeId) {
      return NextResponse.json({ 
        error: "Employee ID is required" 
      }, { status: 400 })
    }

    // Check if employee profile exists
    const checkResult = await executeQuery(`
      SELECT ep.id, ep.user_id, u.name, u.email
      FROM employee_profiles ep
      LEFT JOIN users u ON ep.user_id = u.id
      WHERE ep.id = $1 ${user.role === 'admin' ? 'AND ep.tenant_id = $2' : ''}
    `, user.role === 'admin' ? [employeeId, user.tenantId] : [employeeId])
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Employee profile not found" 
      }, { status: 404 })
    }

    const employee = checkResult.rows[0]

    if (hardDelete) {
      // Hard delete - completely remove the profile (dangerous!)
      await executeQuery('DELETE FROM employee_profiles WHERE id = $1', [employeeId])
      
      console.log(`Hard deleted employee profile: ${employeeId}`)
      return NextResponse.json({ 
        message: "Employee profile permanently deleted",
        deletedEmployee: employee
      })
    } else {
      // Soft delete - change employment status to terminated
      const terminationDate = new Date().toISOString().split('T')[0]
      
      await executeQuery(`
        UPDATE employee_profiles 
        SET employment_status = 'terminated', 
            termination_date = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `, [terminationDate, employeeId])
      
      console.log(`Soft deleted (terminated) employee profile: ${employeeId}`)
      return NextResponse.json({ 
        message: "Employee profile marked as terminated",
        terminatedEmployee: employee,
        terminationDate
      })
    }

  } catch (error) {
    console.error('Delete employee profile error:', error)
    return NextResponse.json({ 
      error: "Failed to delete employee profile",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Export handlers with audit logging middleware
export const POST = withUserActionLogging(
  createEmployeeProfileHandler,
  "employee_profile_created",
  (request) => ({
    resourceType: "employee_profile",
    action: "employee_profile_created"
  })
)

export const PUT = withDataChangeLogging(
  updateEmployeeProfileHandler,
  "employee_profile_updated",
  (request) => {
    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('id')
    return {
      resourceType: "employee_profile",
      resourceId: employeeId,
      action: "employee_profile_updated"
    }
  }
)

export const DELETE = withUserActionLogging(
  deleteEmployeeProfileHandler,
  "employee_profile_deleted",
  (request) => {
    const { searchParams } = new URL(request.url)
    const employeeId = searchParams.get('id')
    const hardDelete = searchParams.get('hard') === 'true'
    return {
      resourceType: "employee_profile",
      resourceId: employeeId,
      action: hardDelete ? "employee_profile_hard_deleted" : "employee_profile_terminated",
      severity: hardDelete ? "critical" : "high"
    }
  }
)