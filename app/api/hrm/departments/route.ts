// app/api/hrm/departments/route.ts - Departments Management API
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { withUserActionLogging, withDataChangeLogging } from "@/lib/audit-middleware"
import type { Department, CreateDepartmentData, UpdateDepartmentData } from "@/types/employee"

// GET - Fetch departments with hierarchy and employee counts
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Departments API GET Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.log(`Fetching departments for user: ${user.email} with role: ${user.role}`)

    // Parse query parameters
    const { searchParams } = new URL(request.url)
    const parentDepartment = searchParams.get('parent') || 'all'
    const isActive = searchParams.get('active') !== 'false' // Default to true
    const search = searchParams.get('search') || ''
    const includeStats = searchParams.get('includeStats') === 'true'

    // Build query with role-based access control
    let baseQuery = `
      SELECT 
        d.id,
        d.name,
        d.description,
        d.head_of_department as "headOfDepartment",
        d.parent_department as "parentDepartment",
        d.budget,
        d.cost_center as "costCenter",
        d.location,
        d.tenant_id as "tenantId",
        d.is_active as "isActive",
        d.created_at as "createdAt",
        d.updated_at as "updatedAt",
        
        -- Head of department information
        hod.name as "headOfDepartmentName",
        hod.email as "headOfDepartmentEmail",
        
        -- Parent department information
        pd.name as "parentDepartmentName",
        
        -- Employee count
        (
          SELECT COUNT(*) 
          FROM employee_profiles ep 
          WHERE ep.department_id = d.id AND ep.employment_status = 'active'
        ) as "employeeCount",
        
        -- Sub-departments count
        (
          SELECT COUNT(*) 
          FROM departments d2 
          WHERE d2.parent_department = d.id AND d2.is_active = true
        ) as "subDepartmentCount",
        
        -- Total budget including sub-departments
        (
          SELECT COALESCE(SUM(d3.budget), 0) + COALESCE(d.budget, 0)
          FROM departments d3 
          WHERE d3.parent_department = d.id AND d3.is_active = true
        ) as "totalBudget"
        
      FROM departments d
      LEFT JOIN users hod ON d.head_of_department = hod.id
      LEFT JOIN departments pd ON d.parent_department = pd.id
      WHERE 1=1
    `

    const queryParams: any[] = []
    let paramIndex = 1

    // Role-based access control
    if (user.role === "super_admin") {
      // Super admin can see all departments
      console.log('Super admin accessing all departments')
    } else {
      // All other roles can see departments in their tenant
      baseQuery += ` AND d.tenant_id = $${paramIndex}`
      queryParams.push(user.tenantId)
      paramIndex++
      console.log(`User accessing departments from tenant: ${user.tenantId}`)
    }

    // Apply filters
    if (isActive) {
      baseQuery += ` AND d.is_active = true`
    }

    if (parentDepartment !== 'all') {
      if (parentDepartment === 'root') {
        baseQuery += ` AND d.parent_department IS NULL`
      } else {
        baseQuery += ` AND d.parent_department = $${paramIndex}`
        queryParams.push(parentDepartment)
        paramIndex++
      }
    }

    if (search) {
      baseQuery += ` AND (
        LOWER(d.name) LIKE LOWER($${paramIndex}) OR
        LOWER(d.description) LIKE LOWER($${paramIndex}) OR
        LOWER(d.cost_center) LIKE LOWER($${paramIndex})
      )`
      queryParams.push(`%${search}%`)
      paramIndex++
    }

    baseQuery += ` ORDER BY d.name ASC`

    console.log('Executing departments query...')
    const result = await executeQuery(baseQuery, queryParams)

    // Transform the data
    const departments: Department[] = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      headOfDepartment: row.headOfDepartment,
      parentDepartment: row.parentDepartment,
      budget: parseFloat(row.budget) || undefined,
      costCenter: row.costCenter,
      location: row.location,
      tenantId: row.tenantId,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      
      // Computed fields
      headOfDepartmentName: row.headOfDepartmentName,
      parentDepartmentName: row.parentDepartmentName,
      employeeCount: parseInt(row.employeeCount) || 0
    }))

    // Get department hierarchy if requested
    let departmentHierarchy: Department[] | undefined

    if (parentDepartment === 'all' || parentDepartment === 'root') {
      // Build department hierarchy
      const buildHierarchy = (depts: Department[], parentId: string | null = null): Department[] => {
        return depts
          .filter(dept => dept.parentDepartment === parentId)
          .map(dept => ({
            ...dept,
            subDepartments: buildHierarchy(depts, dept.id)
          }))
      }

      departmentHierarchy = buildHierarchy(departments, null)
    }

    // Get statistics if requested (only for admin/super_admin)
    let stats = undefined
    if (includeStats && (user.role === 'admin' || user.role === 'super_admin')) {
      try {
        const statsQuery = `
          SELECT 
            COUNT(*) as total_departments,
            COUNT(*) FILTER (WHERE is_active = true) as active_departments,
            COUNT(*) FILTER (WHERE parent_department IS NULL) as root_departments,
            ROUND(AVG(
              (SELECT COUNT(*) FROM employee_profiles ep WHERE ep.department_id = d.id AND ep.employment_status = 'active')
            ), 1) as avg_employees_per_dept,
            SUM(budget) as total_budget
          FROM departments d
          WHERE ${user.role === 'admin' ? 'd.tenant_id = $1' : '1=1'}
        `
        
        const statsParams = user.role === 'admin' ? [user.tenantId] : []
        const statsResult = await executeQuery(statsQuery, statsParams)
        
        if (statsResult.rows.length > 0) {
          const row = statsResult.rows[0]
          stats = {
            totalDepartments: parseInt(row.total_departments) || 0,
            activeDepartments: parseInt(row.active_departments) || 0,
            rootDepartments: parseInt(row.root_departments) || 0,
            averageEmployeesPerDepartment: parseFloat(row.avg_employees_per_dept) || 0,
            totalBudget: parseFloat(row.total_budget) || 0
          }
        }
      } catch (statsError) {
        console.warn('Error fetching department stats:', statsError)
      }
    }

    console.log(`Successfully fetched ${departments.length} departments`)

    return NextResponse.json({
      departments,
      departmentHierarchy,
      stats,
      currentUser: {
        role: user.role,
        tenantId: user.tenantId
      }
    })

  } catch (error) {
    console.error('=== Departments API GET Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    
    return NextResponse.json({ 
      error: "Failed to fetch departments. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// POST - Create new department
async function createDepartmentHandler(request: NextRequest): Promise<NextResponse> {
  try {
    console.log('=== Create Department API Started ===')
    
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const departmentData: CreateDepartmentData = await request.json()
    console.log('Creating department with data:', departmentData)
    
    // Validation
    if (!departmentData.name) {
      return NextResponse.json({ 
        error: "Department name is required" 
      }, { status: 400 })
    }

    // Check if department name already exists in the same tenant and parent
    const existingCheck = await executeQuery(`
      SELECT id FROM departments 
      WHERE LOWER(name) = LOWER($1) 
      AND tenant_id = $2 
      AND COALESCE(parent_department, '') = COALESCE($3, '')
    `, [departmentData.name, user.tenantId, departmentData.parentDepartment || ''])

    if (existingCheck.rows.length > 0) {
      return NextResponse.json({ 
        error: "A department with this name already exists in the same parent department" 
      }, { status: 409 })
    }

    // Validate parent department exists if provided
    if (departmentData.parentDepartment) {
      const parentCheck = await executeQuery(`
        SELECT id FROM departments WHERE id = $1 AND tenant_id = $2
      `, [departmentData.parentDepartment, user.tenantId])

      if (parentCheck.rows.length === 0) {
        return NextResponse.json({ 
          error: "Parent department not found" 
        }, { status: 404 })
      }
    }

    // Validate head of department exists if provided
    if (departmentData.headOfDepartment) {
      const hodCheck = await executeQuery(`
        SELECT id FROM users WHERE id = $1 AND tenant_id = $2
      `, [departmentData.headOfDepartment, user.tenantId])

      if (hodCheck.rows.length === 0) {
        return NextResponse.json({ 
          error: "Head of department user not found" 
        }, { status: 404 })
      }
    }

    // Generate department ID
    const departmentId = `dept_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Create department
    const insertResult = await executeQuery(`
      INSERT INTO departments (
        id, name, description, head_of_department, parent_department,
        budget, cost_center, location, tenant_id, is_active, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `, [
      departmentId,
      departmentData.name,
      departmentData.description || null,
      departmentData.headOfDepartment || null,
      departmentData.parentDepartment || null,
      departmentData.budget || null,
      departmentData.costCenter || null,
      departmentData.location || null,
      user.tenantId,
      true,
      currentTimestamp,
      currentTimestamp
    ])

    const newDepartment = insertResult.rows[0]
    console.log(`Successfully created department: ${newDepartment.id}`)

    return NextResponse.json({
      success: true,
      message: "Department created successfully",
      department: newDepartment
    }, { status: 201 })
    
  } catch (error) {
    console.error('=== Create Department API Error ===')
    const dbError = error as any
    
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "A department with this name already exists",
        code: "DUPLICATE_NAME"
      }, { status: 409 })
    }
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Invalid parent department or head of department ID provided",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Failed to create department. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// PUT - Update department
async function updateDepartmentHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const departmentId = searchParams.get('id')
    const updateData: UpdateDepartmentData = await request.json()

    if (!departmentId) {
      return NextResponse.json({ 
        error: "Department ID is required" 
      }, { status: 400 })
    }

    // Check if department exists and user has permission
    let checkQuery = `
      SELECT id, name FROM departments WHERE id = $1
    `
    const checkParams = [departmentId]

    if (user.role === "admin") {
      checkQuery += ` AND tenant_id = $2`
      checkParams.push(user.tenantId || '')
    }

    const checkResult = await executeQuery(checkQuery, checkParams)
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Department not found or access denied" 
      }, { status: 404 })
    }

    // Build update query dynamically
    const updateFields: string[] = []
    const updateValues: any[] = []
    let paramIndex = 1

    const allowedFields = [
      'name', 'description', 'headOfDepartment', 'parentDepartment',
      'budget', 'costCenter', 'location', 'isActive'
    ]
    
    for (const [key, value] of Object.entries(updateData)) {
      if (allowedFields.includes(key) && value !== undefined) {
        const dbKey = key === 'headOfDepartment' ? 'head_of_department' :
                     key === 'parentDepartment' ? 'parent_department' :
                     key === 'costCenter' ? 'cost_center' :
                     key === 'isActive' ? 'is_active' : key

        updateFields.push(`${dbKey} = $${paramIndex}`)
        updateValues.push(value)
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
    updateValues.push(departmentId)

    const updateQuery = `
      UPDATE departments 
      SET ${updateFields.join(', ')} 
      WHERE id = $${paramIndex + 1}
      RETURNING *
    `

    const result = await executeQuery(updateQuery, updateValues)
    
    console.log(`Successfully updated department: ${departmentId}`)
    return NextResponse.json({
      success: true,
      message: "Department updated successfully",
      department: result.rows[0]
    })

  } catch (error) {
    console.error('Update department error:', error)
    const dbError = error as any
    
    if (dbError.code === '23505') {
      return NextResponse.json({ 
        error: "A department with this name already exists",
        code: "DUPLICATE_NAME"
      }, { status: 409 })
    }
    
    if (dbError.code === '23503') {
      return NextResponse.json({ 
        error: "Invalid parent department or head of department ID provided",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Failed to update department",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// DELETE - Remove department (with validation)
async function deleteDepartmentHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const departmentId = searchParams.get('id')
    const force = searchParams.get('force') === 'true'

    if (!departmentId) {
      return NextResponse.json({ 
        error: "Department ID is required" 
      }, { status: 400 })
    }

    // Check if department exists
    const checkResult = await executeQuery(`
      SELECT d.id, d.name,
        (SELECT COUNT(*) FROM employee_profiles ep WHERE ep.department_id = d.id) as employee_count,
        (SELECT COUNT(*) FROM departments d2 WHERE d2.parent_department = d.id) as sub_dept_count
      FROM departments d 
      WHERE d.id = $1 ${user.role === 'admin' ? 'AND d.tenant_id = $2' : ''}
    `, user.role === 'admin' ? [departmentId, user.tenantId] : [departmentId])
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Department not found" 
      }, { status: 404 })
    }

    const department = checkResult.rows[0]
    const employeeCount = parseInt(department.employee_count)
    const subDeptCount = parseInt(department.sub_dept_count)

    // Check if department has employees or sub-departments
    if (!force && (employeeCount > 0 || subDeptCount > 0)) {
      return NextResponse.json({
        error: "Cannot delete department",
        message: `Department has ${employeeCount} employees and ${subDeptCount} sub-departments. Use force=true to delete anyway.`,
        code: "DEPARTMENT_HAS_DEPENDENCIES",
        dependencies: {
          employees: employeeCount,
          subDepartments: subDeptCount
        }
      }, { status: 409 })
    }

    if (force) {
      // Force delete - move employees to null department and delete sub-departments
      await executeQuery(`
        UPDATE employee_profiles 
        SET department_id = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE department_id = $1
      `, [departmentId])

      await executeQuery(`
        UPDATE departments 
        SET parent_department = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE parent_department = $1
      `, [departmentId])
    }

    // Delete the department
    await executeQuery('DELETE FROM departments WHERE id = $1', [departmentId])
    
    console.log(`Successfully deleted department: ${departmentId}`)
    return NextResponse.json({ 
      message: force ? "Department force deleted successfully" : "Department deleted successfully",
      deletedDepartment: department
    })

  } catch (error) {
    console.error('Delete department error:', error)
    return NextResponse.json({ 
      error: "Failed to delete department",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Export handlers with audit logging middleware
export const POST = withUserActionLogging(
  createDepartmentHandler,
  "department_created",
  (request) => ({
    resourceType: "department",
    action: "department_created"
  })
)

export const PUT = withDataChangeLogging(
  updateDepartmentHandler,
  "department_updated",
  (request) => {
    const { searchParams } = new URL(request.url)
    const departmentId = searchParams.get('id')
    return {
      resourceType: "department",
      resourceId: departmentId,
      action: "department_updated"
    }
  }
)

export const DELETE = withUserActionLogging(
  deleteDepartmentHandler,
  "department_deleted",
  (request) => {
    const { searchParams } = new URL(request.url)
    const departmentId = searchParams.get('id')
    const force = searchParams.get('force') === 'true'
    return {
      resourceType: "department",
      resourceId: departmentId,
      action: force ? "department_force_deleted" : "department_deleted",
      severity: force ? "high" : "medium"
    }
  }
)