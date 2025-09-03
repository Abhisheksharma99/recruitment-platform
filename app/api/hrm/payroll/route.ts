import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { PayrollRun, PayrollRunStatus } from '@/types/payroll'

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const department = searchParams.get('department')
    const status = searchParams.get('status') as PayrollRunStatus
    const payPeriod = searchParams.get('payPeriod')
    const employee = searchParams.get('employee')
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')

    let query = `
      SELECT 
        pr.*,
        d.name as department_name,
        u.name as processed_by_name,
        u2.name as approved_by_name,
        COUNT(pi.id) as employee_count
      FROM payroll_runs pr
      LEFT JOIN departments d ON pr.department_id = d.id
      LEFT JOIN users u ON pr.processed_by = u.id
      LEFT JOIN users u2 ON pr.approved_by = u2.id
      LEFT JOIN payroll_items pi ON pr.id = pi.payroll_run_id
      WHERE 1=1
    `
    const params: any[] = []
    let paramIndex = 1

    // Tenant filtering
    if (user.role === 'admin') {
      query += ` AND pr.tenant_id = $${paramIndex}`
      params.push(user.tenantId)
      paramIndex++
    }

    if (department && department !== 'all') {
      query += ` AND pr.department_id = $${paramIndex}`
      params.push(department)
      paramIndex++
    }

    if (status) {
      query += ` AND pr.status = $${paramIndex}`
      params.push(status)
      paramIndex++
    }

    if (payPeriod) {
      query += ` AND pr.pay_period_start <= $${paramIndex} AND pr.pay_period_end >= $${paramIndex}`
      params.push(payPeriod)
      paramIndex++
    }

    if (employee) {
      query += ` AND pr.id IN (
        SELECT DISTINCT pi.payroll_run_id 
        FROM payroll_items pi 
        WHERE pi.employee_id = $${paramIndex}
      )`
      params.push(employee)
      paramIndex++
    }

    query += ` GROUP BY pr.id, d.name, u.name, u2.name
               ORDER BY pr.pay_period_start DESC 
               LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
    params.push(limit, offset)

    const result = await executeQuery(query, params)

    const payrollRuns = result.rows.map(row => ({
      id: row.id,
      payPeriodStart: row.pay_period_start,
      payPeriodEnd: row.pay_period_end,
      payDate: row.pay_date,
      departmentId: row.department_id,
      departmentName: row.department_name,
      status: row.status as PayrollRunStatus,
      totalGrossPay: parseFloat(row.total_gross_pay || '0'),
      totalTaxes: parseFloat(row.total_taxes || '0'),
      totalDeductions: parseFloat(row.total_deductions || '0'),
      totalNetPay: parseFloat(row.total_net_pay || '0'),
      employeeCount: parseInt(row.employee_count || '0'),
      processedBy: row.processed_by,
      processedByName: row.processed_by_name,
      processedAt: row.processed_at,
      approvedBy: row.approved_by,
      approvedByName: row.approved_by_name,
      approvedAt: row.approved_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      notes: row.notes
    }))

    return NextResponse.json({
      success: true,
      data: payrollRuns,
      meta: {
        total: payrollRuns.length,
        limit,
        offset,
        hasMore: payrollRuns.length === limit
      }
    })
  } catch (error) {
    console.error('Error fetching payroll runs:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch payroll runs' },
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
    if (!body.payPeriodStart || !body.payPeriodEnd || !body.payDate) {
      return NextResponse.json(
        { error: 'Pay period start, end, and pay date are required' },
        { status: 400 }
      )
    }

    const payrollRunId = `pr_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`
    const currentTimestamp = new Date().toISOString()

    const insertResult = await executeQuery(`
      INSERT INTO payroll_runs (
        id, pay_period_start, pay_period_end, pay_date, 
        department_id, status, total_gross_pay, total_taxes, 
        total_deductions, total_net_pay, processed_by, notes,
        tenant_id, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `, [
      payrollRunId,
      body.payPeriodStart,
      body.payPeriodEnd,
      body.payDate,
      body.departmentId || null,
      'draft',
      0, // total_gross_pay (calculated later)
      0, // total_taxes (calculated later)
      0, // total_deductions (calculated later)
      0, // total_net_pay (calculated later)
      user.id,
      body.notes || null,
      user.tenantId,
      currentTimestamp,
      currentTimestamp
    ])

    const newPayrollRun = insertResult.rows[0]

    // If department is specified, calculate employee count
    let employeeCount = 0
    if (body.departmentId) {
      const countResult = await executeQuery(`
        SELECT COUNT(DISTINCT ep.user_id) as count
        FROM employee_profiles ep
        WHERE ep.department_id = $1 
        AND ep.employment_status = 'active'
        AND ep.tenant_id = $2
      `, [body.departmentId, user.tenantId])
      
      employeeCount = parseInt(countResult.rows[0]?.count || '0')
    } else {
      // Count all active employees
      const countResult = await executeQuery(`
        SELECT COUNT(DISTINCT ep.user_id) as count
        FROM employee_profiles ep
        WHERE ep.employment_status = 'active'
        AND ep.tenant_id = $1
      `, [user.tenantId])
      
      employeeCount = parseInt(countResult.rows[0]?.count || '0')
    }

    return NextResponse.json({
      success: true,
      data: {
        ...newPayrollRun,
        employeeCount,
        payPeriodStart: newPayrollRun.pay_period_start,
        payPeriodEnd: newPayrollRun.pay_period_end,
        payDate: newPayrollRun.pay_date,
        departmentId: newPayrollRun.department_id,
        totalGrossPay: parseFloat(newPayrollRun.total_gross_pay || '0'),
        totalTaxes: parseFloat(newPayrollRun.total_taxes || '0'),
        totalDeductions: parseFloat(newPayrollRun.total_deductions || '0'),
        totalNetPay: parseFloat(newPayrollRun.total_net_pay || '0'),
        processedBy: newPayrollRun.processed_by,
        createdAt: newPayrollRun.created_at,
        updatedAt: newPayrollRun.updated_at
      },
      message: 'Payroll run created successfully'
    }, { status: 201 })
  } catch (error) {
    console.error('Error creating payroll run:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create payroll run' },
      { status: 500 }
    )
  }
}