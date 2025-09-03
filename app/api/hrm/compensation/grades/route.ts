import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { PayGrade } from '@/types/payroll'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const department = searchParams.get('department')
    const level = searchParams.get('level')
    const active = searchParams.get('active')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    let query = `
      SELECT 
        pg.*,
        d.name as department_name,
        COUNT(cp.id) as active_employees
      FROM pay_grades pg
      LEFT JOIN departments d ON pg.department_id = d.id
      LEFT JOIN compensation_plans cp ON pg.id = cp.pay_grade_id AND cp.is_active = true
      WHERE 1=1
    `
    const params: any[] = []
    let paramIndex = 1

    // Tenant filtering
    if (user.role === 'admin') {
      query += ` AND pg.tenant_id = $${paramIndex}`
      params.push(user.tenantId)
      paramIndex++
    }

    if (department && department !== 'all') {
      query += ` AND pg.department_id = $${paramIndex}`
      params.push(department)
      paramIndex++
    }

    if (level) {
      query += ` AND pg.grade_level = $${paramIndex}`
      params.push(parseInt(level))
      paramIndex++
    }

    if (active !== null) {
      const isActive = active === 'true'
      query += ` AND pg.is_active = $${paramIndex}`
      params.push(isActive)
      paramIndex++
    }

    query += ` GROUP BY pg.id, d.name
               ORDER BY pg.grade_level ASC
               LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    params.push(limit, offset)

    const result = await executeQuery(query, params)

    const payGrades = result.rows.map(row => ({
      id: row.id,
      gradeName: row.grade_name,
      gradeCode: row.grade_code,
      gradeLevel: parseInt(row.grade_level),
      minSalary: parseFloat(row.min_salary || '0'),
      midSalary: parseFloat(row.mid_salary || '0'),
      maxSalary: parseFloat(row.max_salary || '0'),
      currency: row.currency || 'USD',
      departmentId: row.department_id,
      departmentName: row.department_name,
      description: row.description,
      isActive: row.is_active || false,
      activeEmployees: parseInt(row.active_employees || '0'),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }))

    return NextResponse.json({
      success: true,
      data: payGrades,
      meta: {
        total: payGrades.length,
        limit,
        offset,
        hasMore: payGrades.length === limit
      }
    })
  } catch (error) {
    console.error('Error fetching pay grades:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch pay grades' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    
    // Validate required fields
    if (!body.gradeName || !body.gradeCode || body.gradeLevel === undefined || 
        !body.minSalary || !body.midSalary || !body.maxSalary) {
      return NextResponse.json(
        { error: 'Grade name, code, level, and salary ranges are required' },
        { status: 400 }
      )
    }

    // Validate salary ranges
    if (body.minSalary >= body.midSalary || body.midSalary >= body.maxSalary) {
      return NextResponse.json(
        { error: 'Salary ranges must be: min < mid < max' },
        { status: 400 }
      )
    }

    // Check for duplicate grade code within tenant
    const duplicateCheck = await executeQuery(`
      SELECT id FROM pay_grades 
      WHERE grade_code = $1 AND tenant_id = $2 AND is_active = true
    `, [body.gradeCode, user.tenantId])

    if (duplicateCheck.rows.length > 0) {
      return NextResponse.json(
        { error: 'Pay grade code already exists' },
        { status: 409 }
      )
    }

    const payGradeId = `grade_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`
    const currentTimestamp = new Date().toISOString()

    const insertResult = await executeQuery(`
      INSERT INTO pay_grades (
        id, grade_name, grade_code, grade_level, min_salary, mid_salary, max_salary,
        currency, department_id, description, is_active, created_by,
        tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `, [
      payGradeId,
      body.gradeName,
      body.gradeCode,
      body.gradeLevel,
      body.minSalary,
      body.midSalary,
      body.maxSalary,
      body.currency || 'USD',
      body.departmentId || null,
      body.description || '',
      true, // is_active
      user.id,
      user.tenantId,
      currentTimestamp,
      currentTimestamp
    ])

    const newPayGrade = insertResult.rows[0]

    return NextResponse.json({
      success: true,
      data: {
        id: newPayGrade.id,
        gradeName: newPayGrade.grade_name,
        gradeCode: newPayGrade.grade_code,
        gradeLevel: parseInt(newPayGrade.grade_level),
        minSalary: parseFloat(newPayGrade.min_salary),
        midSalary: parseFloat(newPayGrade.mid_salary),
        maxSalary: parseFloat(newPayGrade.max_salary),
        currency: newPayGrade.currency,
        departmentId: newPayGrade.department_id,
        description: newPayGrade.description,
        isActive: newPayGrade.is_active,
        createdAt: newPayGrade.created_at,
        updatedAt: newPayGrade.updated_at
      },
      message: 'Pay grade created successfully'
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating pay grade:', error)
    const dbError = error as any
    
    if (dbError.code === '23503') {
      return NextResponse.json(
        { error: 'Invalid department ID provided' },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { success: false, error: 'Failed to create pay grade' },
      { status: 500 }
    )
  }
}