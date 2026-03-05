import { NextRequest, NextResponse } from 'next/server'
import { PayrollRun } from '@/types/payroll'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const payrollRun: PayrollRun = {
      id,
      payPeriodStart: '2024-01-01',
      payPeriodEnd: '2024-01-15',
      payDate: '2024-01-20',
      departmentId: 'dept_001',
      status: 'completed',
      totalGrossPay: 125000,
      totalTaxes: 25000,
      totalDeductions: 5000,
      totalNetPay: 95000,
      employeeCount: 50,
      processedBy: 'hr_001',
      processedAt: '2024-01-18T10:00:00Z',
      approvedBy: 'mgr_001',
      approvedAt: '2024-01-19T15:30:00Z',
      createdAt: '2024-01-15T09:00:00Z',
      updatedAt: '2024-01-19T15:30:00Z'
    }

    return NextResponse.json({
      success: true,
      data: payrollRun
    })
  } catch (error) {
    console.error('Error fetching payroll run:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch payroll run' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await request.json()

    const updatedPayrollRun: PayrollRun = {
      id,
      payPeriodStart: body.payPeriodStart,
      payPeriodEnd: body.payPeriodEnd,
      payDate: body.payDate,
      departmentId: body.departmentId,
      status: body.status,
      totalGrossPay: body.totalGrossPay,
      totalTaxes: body.totalTaxes,
      totalDeductions: body.totalDeductions,
      totalNetPay: body.totalNetPay,
      employeeCount: body.employeeCount,
      processedBy: body.processedBy,
      processedAt: body.processedAt,
      approvedBy: body.approvedBy,
      approvedAt: body.approvedAt,
      createdAt: body.createdAt,
      updatedAt: new Date().toISOString()
    }

    return NextResponse.json({
      success: true,
      data: updatedPayrollRun,
      message: 'Payroll run updated successfully'
    })
  } catch (error) {
    console.error('Error updating payroll run:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update payroll run' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    return NextResponse.json({
      success: true,
      message: 'Payroll run deleted successfully'
    })
  } catch (error) {
    console.error('Error deleting payroll run:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete payroll run' },
      { status: 500 }
    )
  }
}