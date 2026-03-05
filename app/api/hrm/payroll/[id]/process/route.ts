import { NextRequest, NextResponse } from 'next/server'
import { executeQuery } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: payrollRunId } = await params

    // Get the payroll run details
    const payrollRunResult = await executeQuery(`
      SELECT * FROM payroll_runs 
      WHERE id = $1 AND (tenant_id = $2 OR $3 = true)
    `, [payrollRunId, user.tenantId, user.role === 'super_admin'])

    if (payrollRunResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Payroll run not found' },
        { status: 404 }
      )
    }

    const payrollRun = payrollRunResult.rows[0]

    if (payrollRun.status !== 'draft') {
      return NextResponse.json(
        { error: 'Payroll run must be in draft status to process' },
        { status: 400 }
      )
    }

    // Get all active employees for this payroll run
    let employeesQuery = `
      SELECT 
        u.id,
        u.name,
        u.email,
        ep.job_title,
        ep.department_id,
        d.name as department_name,
        cp.base_salary,
        cp.pay_frequency,
        cp.overtime_rate,
        cp.bonus_eligible,
        cp.commission_rate,
        cp.currency
      FROM users u
      INNER JOIN employee_profiles ep ON u.id = ep.user_id
      LEFT JOIN departments d ON ep.department_id = d.id
      LEFT JOIN compensation_plans cp ON u.id = cp.employee_id AND cp.is_active = true
      WHERE ep.employment_status = 'active'
      AND ep.tenant_id = $1
    `
    const queryParams = [user.tenantId]

    // If payroll run is for specific department, filter by department
    if (payrollRun.department_id) {
      employeesQuery += ` AND ep.department_id = $2`
      queryParams.push(payrollRun.department_id)
    }

    const employeesResult = await executeQuery(employeesQuery, queryParams)
    const employees = employeesResult.rows

    if (employees.length === 0) {
      return NextResponse.json(
        { error: 'No active employees found for this payroll run' },
        { status: 400 }
      )
    }

    // Calculate payroll items for each employee
    let totalGrossPay = 0
    let totalTaxes = 0
    let totalDeductions = 0
    let totalNetPay = 0

    const payrollItems = []

    for (const employee of employees) {
      // Calculate gross pay based on pay frequency
      let grossPay = 0
      const baseSalary = parseFloat(employee.base_salary || '0')

      if (baseSalary > 0) {
        switch (employee.pay_frequency) {
          case 'weekly':
            grossPay = baseSalary / 52
            break
          case 'bi-weekly':
            grossPay = baseSalary / 26
            break
          case 'monthly':
            grossPay = baseSalary / 12
            break
          case 'quarterly':
            grossPay = baseSalary / 4
            break
          case 'annually':
            grossPay = baseSalary
            break
          default:
            grossPay = baseSalary / 12 // Default to monthly
        }
      }

      // Calculate taxes (simplified - in real world, this would be much more complex)
      const federalTaxRate = 0.22 // 22% federal tax rate (simplified)
      const stateTaxRate = 0.08 // 8% state tax rate (simplified)
      const socialSecurityRate = 0.062 // 6.2% Social Security
      const medicareRate = 0.0145 // 1.45% Medicare

      const federalTax = grossPay * federalTaxRate
      const stateTax = grossPay * stateTaxRate
      const socialSecurity = grossPay * socialSecurityRate
      const medicare = grossPay * medicareRate
      const totalTaxesForEmployee = federalTax + stateTax + socialSecurity + medicare

      // Calculate deductions (simplified - health insurance, retirement, etc.)
      const healthInsurance = 200 // $200 monthly health insurance (simplified)
      const retirement401k = grossPay * 0.05 // 5% 401k contribution (simplified)
      const totalDeductionsForEmployee = healthInsurance + retirement401k

      // Calculate net pay
      const netPay = grossPay - totalTaxesForEmployee - totalDeductionsForEmployee

      // Create payroll item
      const payrollItemId = `pi_${Date.now()}_${employee.id}_${Math.random().toString(36).substr(2, 6)}`

      const payrollItem = {
        id: payrollItemId,
        payroll_run_id: payrollRunId,
        employee_id: employee.id,
        gross_pay: grossPay,
        federal_tax: federalTax,
        state_tax: stateTax,
        social_security_tax: socialSecurity,
        medicare_tax: medicare,
        total_taxes: totalTaxesForEmployee,
        health_insurance: healthInsurance,
        retirement_401k: retirement401k,
        total_deductions: totalDeductionsForEmployee,
        net_pay: netPay,
        pay_period_hours: 80, // Standard 80 hours for bi-weekly (simplified)
        overtime_hours: 0,
        overtime_pay: 0,
        bonus_amount: 0,
        commission_amount: 0,
        currency: employee.currency || 'USD',
        tenant_id: user.tenantId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      payrollItems.push(payrollItem)

      totalGrossPay += grossPay
      totalTaxes += totalTaxesForEmployee
      totalDeductions += totalDeductionsForEmployee
      totalNetPay += netPay
    }

    // Insert all payroll items
    for (const item of payrollItems) {
      await executeQuery(`
        INSERT INTO payroll_items (
          id, payroll_run_id, employee_id, gross_pay, federal_tax, state_tax,
          social_security_tax, medicare_tax, total_taxes, health_insurance,
          retirement_401k, total_deductions, net_pay, pay_period_hours,
          overtime_hours, overtime_pay, bonus_amount, commission_amount,
          currency, tenant_id, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
      `, [
        item.id, item.payroll_run_id, item.employee_id, item.gross_pay,
        item.federal_tax, item.state_tax, item.social_security_tax,
        item.medicare_tax, item.total_taxes, item.health_insurance,
        item.retirement_401k, item.total_deductions, item.net_pay,
        item.pay_period_hours, item.overtime_hours, item.overtime_pay,
        item.bonus_amount, item.commission_amount, item.currency,
        item.tenant_id, item.created_at, item.updated_at
      ])
    }

    // Update payroll run with totals and mark as processing
    await executeQuery(`
      UPDATE payroll_runs 
      SET 
        status = 'processing',
        total_gross_pay = $1,
        total_taxes = $2,
        total_deductions = $3,
        total_net_pay = $4,
        processed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $5
    `, [totalGrossPay, totalTaxes, totalDeductions, totalNetPay, payrollRunId])

    // Simulate processing delay and then mark as completed
    setTimeout(async () => {
      try {
        await executeQuery(`
          UPDATE payroll_runs 
          SET 
            status = 'completed',
            approved_by = $1,
            approved_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $2
        `, [user.id, payrollRunId])
      } catch (error) {
        console.error('Error completing payroll run:', error)
      }
    }, 3000) // 3 second delay to simulate processing

    return NextResponse.json({
      success: true,
      message: 'Payroll processing started',
      data: {
        payrollRunId,
        employeeCount: employees.length,
        totalGrossPay,
        totalTaxes,
        totalDeductions,
        totalNetPay,
        status: 'processing'
      }
    })

  } catch (error) {
    console.error('Error processing payroll:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to process payroll' },
      { status: 500 }
    )
  }
}