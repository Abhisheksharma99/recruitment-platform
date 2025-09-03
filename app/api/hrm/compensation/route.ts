import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { CompensationPlan, PayGrade } from '@/types/payroll'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin' && user.role !== 'candidate')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const type = searchParams.get('type')
    const employee = searchParams.get('employee')
    const department = searchParams.get('department')
    const active = searchParams.get('active')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    let query = `
      SELECT 
        cp.*,
        u.name as employee_name,
        u.email as employee_email,
        ep.job_title,
        ep.department_id,
        d.name as department_name,
        pg.grade_name,
        pg.grade_code
      FROM compensation_plans cp
      LEFT JOIN users u ON cp.employee_id = u.id
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN pay_grades pg ON cp.pay_grade_id = pg.id
      WHERE 1=1
    `
    const params: any[] = []
    let paramIndex = 1

    // Role-based filtering
    if (user.role === 'admin') {
      query += ` AND cp.tenant_id = $${paramIndex}`
      params.push(user.tenantId)
      paramIndex++
    } else if (user.role === 'candidate') {
      // Candidates can only see their own compensation
      query += ` AND cp.employee_id = $${paramIndex}`
      params.push(user.id)
      paramIndex++
    }

    if (employee) {
      query += ` AND cp.employee_id = $${paramIndex}`
      params.push(employee)
      paramIndex++
    }

    if (department && department !== 'all') {
      query += ` AND ep.department_id = $${paramIndex}`
      params.push(department)
      paramIndex++
    }

    if (active !== null) {
      const isActive = active === 'true'
      query += ` AND cp.is_active = $${paramIndex}`
      params.push(isActive)
      paramIndex++
    }

    query += ` ORDER BY cp.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    params.push(limit, offset)

    const result = await executeQuery(query, params)

    const compensationPlans = result.rows.map(row => ({
      id: row.id,
      employeeId: row.employee_id,
      employeeName: row.employee_name,
      employeeEmail: row.employee_email,
      planName: row.plan_name,
      jobTitle: row.job_title,
      departmentName: row.department_name,
      payGradeId: row.pay_grade_id,
      gradeName: row.grade_name,
      gradeCode: row.grade_code,
      baseSalary: parseFloat(row.base_salary || '0'),
      currency: row.currency || 'USD',
      payFrequency: row.pay_frequency,
      overtimeRate: parseFloat(row.overtime_rate || '0'),
      bonusEligible: row.bonus_eligible || false,
      commissionRate: parseFloat(row.commission_rate || '0'),
      effectiveDate: row.effective_date,
      endDate: row.end_date,
      isActive: row.is_active || false,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      notes: row.notes
    }))

    return NextResponse.json({
      success: true,
      data: compensationPlans,
      meta: {
        total: compensationPlans.length,
        limit,
        offset,
        hasMore: compensationPlans.length === limit
      }
    })
  } catch (error) {
    console.error('Error fetching compensation plans:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch compensation plans' },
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
    if (!body.employeeId || !body.baseSalary || !body.effectiveDate) {
      return NextResponse.json(
        { error: 'Employee ID, base salary, and effective date are required' },
        { status: 400 }
      )
    }

    // Check if employee exists
    const employeeCheck = await executeQuery(`
      SELECT u.id, u.name, u.email, ep.job_title
      FROM users u
      LEFT JOIN employee_profiles ep ON u.id = ep.user_id
      WHERE u.id = $1 AND u.tenant_id = $2
    `, [body.employeeId, user.tenantId])

    if (employeeCheck.rows.length === 0) {
      return NextResponse.json(
        { error: 'Employee not found' },
        { status: 404 }
      )
    }

    const employee = employeeCheck.rows[0]
    const compensationId = `comp_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`
    const currentTimestamp = new Date().toISOString()

    // End any existing active compensation plans for this employee
    await executeQuery(`
      UPDATE compensation_plans 
      SET is_active = false, 
          end_date = $1,
          updated_at = $2
      WHERE employee_id = $3 
      AND is_active = true
      AND tenant_id = $4
    `, [body.effectiveDate, currentTimestamp, body.employeeId, user.tenantId])

    // Create new compensation plan
    const insertResult = await executeQuery(`
      INSERT INTO compensation_plans (
        id, employee_id, plan_name, pay_grade_id, base_salary, currency,
        pay_frequency, overtime_rate, bonus_eligible, commission_rate,
        effective_date, end_date, is_active, notes, created_by,
        tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING *
    `, [
      compensationId,
      body.employeeId,
      body.planName || `${employee.name} - Compensation Plan`,
      body.payGradeId || null,
      body.baseSalary,
      body.currency || 'USD',
      body.payFrequency || 'monthly',
      body.overtimeRate || 1.5,
      body.bonusEligible || false,
      body.commissionRate || 0,
      body.effectiveDate,
      body.endDate || null,
      true, // is_active
      body.notes || null,
      user.id,
      user.tenantId,
      currentTimestamp,
      currentTimestamp
    ])

    const newCompensationPlan = insertResult.rows[0]

    return NextResponse.json({
      success: true,
      data: {
        ...newCompensationPlan,
        employeeName: employee.name,
        employeeEmail: employee.email,
        jobTitle: employee.job_title,
        baseSalary: parseFloat(newCompensationPlan.base_salary),
        overtimeRate: parseFloat(newCompensationPlan.overtime_rate),
        commissionRate: parseFloat(newCompensationPlan.commission_rate),
        payFrequency: newCompensationPlan.pay_frequency,
        payGradeId: newCompensationPlan.pay_grade_id,
        effectiveDate: newCompensationPlan.effective_date,
        endDate: newCompensationPlan.end_date,
        isActive: newCompensationPlan.is_active,
        createdAt: newCompensationPlan.created_at,
        updatedAt: newCompensationPlan.updated_at
      },
      message: 'Compensation plan created successfully'
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating compensation plan:', error)
    const dbError = error as any
    
    if (dbError.code === '23503') {
      return NextResponse.json(
        { error: 'Invalid employee ID or pay grade ID provided' },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { success: false, error: 'Failed to create compensation plan' },
      { status: 500 }
    )
  }
}