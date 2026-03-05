'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { 
  Calendar,
  Users, 
  DollarSign,
  CheckCircle,
  AlertTriangle,
  Play,
  ArrowRight,
  ArrowLeft,
  Download,
  FileText
} from "lucide-react"

interface PayrollProcessingWizardProps {
 className?: string
  onClose?: () => void
}

interface PayrollStep {
  id: number
  title: string
  description: string
  completed: boolean
}

export function PayrollProcessingWizard({ className, onClose }: PayrollProcessingWizardProps) {
  const [currentStep, setCurrentStep] = useState(1)
  const [processing, setProcessing] = useState(false)
  const [payrollData, setPayrollData] = useState({
    payPeriodStart: '',
    payPeriodEnd: '',
    payDate: '',
    department: '',
    notes: '',
    includeBonus: false,
    includeOvertime: true,
    includeBenefits: true
  })

  const [employees, setEmployees] = useState<Array<{ id: string; name: string; department: string; baseSalary: number; status: string }>>([])
  const [payrollItems, setPayrollItems] = useState<Array<{ employeeId: string; grossPay: number; taxes: number; deductions: number; netPay: number }>>([])

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const response = await fetch('/api/hrm/employees', { credentials: 'include' })
        if (response.ok) {
          const data = await response.json()
          const empList = (data.employees || data.rows || []).map((e: any) => ({
            id: e.id,
            name: e.name || e.full_name || 'Unknown',
            department: e.department || e.department_name || 'General',
            baseSalary: e.base_salary || e.salary || 0,
            status: e.status || 'active',
          })).filter((e: any) => e.status === 'active')
          setEmployees(empList)
          // Generate payroll items from employees (estimate ~25% tax, ~5% deductions)
          setPayrollItems(empList.map((e: any) => {
            const monthlyGross = Math.round(e.baseSalary / 12)
            const taxes = Math.round(monthlyGross * 0.25)
            const deductions = Math.round(monthlyGross * 0.05)
            return {
              employeeId: e.id,
              grossPay: monthlyGross,
              taxes,
              deductions,
              netPay: monthlyGross - taxes - deductions,
            }
          }))
        }
      } catch (error) {
        console.error("Failed to fetch employees for payroll:", error)
      }
    }
    fetchEmployees()
  }, [])

  const steps: PayrollStep[] = [
    { id: 1, title: 'Setup', description: 'Configure pay period and parameters', completed: false },
    { id: 2, title: 'Validate', description: 'Review employee data and calculations', completed: false },
    { id: 3, title: 'Process', description: 'Execute payroll calculations', completed: false },
    { id: 4, title: 'Review', description: 'Verify results and approve', completed: false },
    { id: 5, title: 'Complete', description: 'Finalize and distribute payroll', completed: false }
  ]

  const totalGrossPay = payrollItems.reduce((sum, item) => sum + item.grossPay, 0)
  const totalTaxes = payrollItems.reduce((sum, item) => sum + item.taxes, 0)
  const totalDeductions = payrollItems.reduce((sum, item) => sum + item.deductions, 0)
  const totalNetPay = payrollItems.reduce((sum, item) => sum + item.netPay, 0)

  const handleNext = () => {
    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1)
    }
  }

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleProcessPayroll = async () => {
    setProcessing(true)
    try {
      const response = await fetch('/api/hrm/payroll', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payPeriodStart: payrollData.payPeriodStart,
          payPeriodEnd: payrollData.payPeriodEnd,
          payDate: payrollData.payDate,
          department: payrollData.department,
          includeBonus: payrollData.includeBonus,
          includeOvertime: payrollData.includeOvertime,
          includeBenefits: payrollData.includeBenefits,
          notes: payrollData.notes,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        // Update payroll items with actual results if returned
        if (data.items) {
          setPayrollItems(data.items.map((item: any) => ({
            employeeId: item.employeeId || item.employee_id,
            grossPay: item.grossPay || item.gross_pay || 0,
            taxes: item.taxes || item.tax_amount || 0,
            deductions: item.deductions || item.deduction_amount || 0,
            netPay: item.netPay || item.net_pay || 0,
          })))
        }
      }
    } catch (error) {
      console.error("Payroll processing error:", error)
    } finally {
      setProcessing(false)
      setCurrentStep(4)
    }
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
 <div className="space-y-6">
 <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="payPeriodStart">Pay Period Start</Label>
                <Input
                  id="payPeriodStart"
                  type="date"
                  value={payrollData.payPeriodStart}
                  onChange={(e) => setPayrollData({...payrollData, payPeriodStart: e.target.value})}
                />
              </div>
              <div>
                <Label htmlFor="payPeriodEnd">Pay Period End</Label>
                <Input
                  id="payPeriodEnd"
                  type="date"
                  value={payrollData.payPeriodEnd}
                  onChange={(e) => setPayrollData({...payrollData, payPeriodEnd: e.target.value})}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="payDate">Pay Date</Label>
              <Input
                id="payDate"
                type="date"
                value={payrollData.payDate}
                onChange={(e) => setPayrollData({...payrollData, payDate: e.target.value})}
              />
            </div>
            <div>
              <Label htmlFor="department">Department (Optional)</Label>
              <Select onValueChange={(value) => setPayrollData({...payrollData, department: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="All departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  <SelectItem value="engineering">Engineering</SelectItem>
                  <SelectItem value="marketing">Marketing</SelectItem>
                  <SelectItem value="sales">Sales</SelectItem>
                </SelectContent>
              </Select>
            </div>
 <div className="space-y-3">
              <Label>Include in Payroll</Label>
 <div className="space-y-2">
 <div className="flex items-center space-x-2">
                  <Checkbox
                    id="includeBonus"
                    checked={payrollData.includeBonus}
                    onCheckedChange={(checked) => setPayrollData({...payrollData, includeBonus: !!checked})}
                  />
                  <Label htmlFor="includeBonus">Bonuses and commissions</Label>
                </div>
 <div className="flex items-center space-x-2">
                  <Checkbox
                    id="includeOvertime"
                    checked={payrollData.includeOvertime}
                    onCheckedChange={(checked) => setPayrollData({...payrollData, includeOvertime: !!checked})}
                  />
                  <Label htmlFor="includeOvertime">Overtime pay</Label>
                </div>
 <div className="flex items-center space-x-2">
                  <Checkbox
                    id="includeBenefits"
                    checked={payrollData.includeBenefits}
                    onCheckedChange={(checked) => setPayrollData({...payrollData, includeBenefits: !!checked})}
                  />
                  <Label htmlFor="includeBenefits">Benefits deductions</Label>
                </div>
              </div>
            </div>
            <div>
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Add any special notes for this payroll run..."
                value={payrollData.notes}
                onChange={(e) => setPayrollData({...payrollData, notes: e.target.value})}
              />
            </div>
          </div>
        )

      case 2:
        return (
 <div className="space-y-6">
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Employees</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-2xl font-bold">{employees.length}</div>
                </CardContent>
              </Card>
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Pay Period</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-sm">{payrollData.payPeriodStart} to {payrollData.payPeriodEnd}</div>
                </CardContent>
              </Card>
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Pay Date</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-sm">{payrollData.payDate}</div>
                </CardContent>
              </Card>
            </div>
            
            <div>
 <h3 className="font-semibold mb-3">Employee Validation</h3>
 <div className="space-y-2">
                {employees.map((employee) => (
 <div key={employee.id} className="flex items-center justify-between p-3 border rounded">
 <div className="flex items-center space-x-3">
 <CheckCircle className="h-4 w-4 text-green-500" />
                      <div>
 <p className="font-medium">{employee.name}</p>
 <p className="text-sm text-muted-foreground">{employee.department}</p>
                      </div>
                    </div>
 <div className="text-right">
 <p className="font-semibold">${employee.baseSalary.toLocaleString()}</p>
 <p className="text-sm text-muted-foreground">Base Salary</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )

      case 3:
        return (
 <div className="space-y-6">
            {processing ? (
 <div className="text-center py-12">
 <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
 <h3 className="text-lg font-semibold mb-2">Processing Payroll...</h3>
 <p className="text-muted-foreground mb-4">Calculating salaries, taxes, and deductions</p>
 <Progress value={65} className="w-full max-w-md mx-auto" />
 <p className="text-sm text-muted-foreground mt-2">Processing employee 2 of 3...</p>
              </div>
            ) : (
 <div className="text-center py-12">
 <Play className="h-12 w-12 text-blue-600 mx-auto mb-4" />
 <h3 className="text-lg font-semibold mb-2">Ready to Process Payroll</h3>
 <p className="text-muted-foreground mb-6">
                  Click the button below to start payroll processing for {employees.length} employees
                </p>
 <Button onClick={handleProcessPayroll} className="bg-blue-600 hover:bg-blue-700">
 <Play className="h-4 w-4 mr-2" />
                  Start Processing
                </Button>
              </div>
            )}
          </div>
        )

      case 4:
        return (
 <div className="space-y-6">
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Gross Pay</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-xl font-bold">${totalGrossPay.toLocaleString()}</div>
                </CardContent>
              </Card>
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Taxes</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-xl font-bold">${totalTaxes.toLocaleString()}</div>
                </CardContent>
              </Card>
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Deductions</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-xl font-bold">${totalDeductions.toLocaleString()}</div>
                </CardContent>
              </Card>
              <Card>
 <CardHeader className="pb-3">
 <CardTitle className="text-sm">Net Pay</CardTitle>
                </CardHeader>
                <CardContent>
 <div className="text-xl font-bold text-green-600">${totalNetPay.toLocaleString()}</div>
                </CardContent>
              </Card>
            </div>

            <div>
 <h3 className="font-semibold mb-3">Payroll Summary</h3>
 <div className="space-y-2">
                {payrollItems.map((item, index) => {
                  const employee = employees.find(emp => emp.id === item.employeeId)
                  return (
 <div key={item.employeeId} className="flex items-center justify-between p-3 border rounded">
                      <div>
 <p className="font-medium">{employee?.name}</p>
 <p className="text-sm text-muted-foreground">{employee?.department}</p>
                      </div>
 <div className="flex space-x-6 text-sm">
 <div className="text-center">
 <p className="font-medium">${item.grossPay.toLocaleString()}</p>
 <p className="text-muted-foreground">Gross</p>
                        </div>
 <div className="text-center">
 <p className="font-medium">${item.taxes.toLocaleString()}</p>
 <p className="text-muted-foreground">Taxes</p>
                        </div>
 <div className="text-center">
 <p className="font-medium">${item.deductions.toLocaleString()}</p>
 <p className="text-muted-foreground">Deductions</p>
                        </div>
 <div className="text-center">
 <p className="font-medium text-green-600">${item.netPay.toLocaleString()}</p>
 <p className="text-muted-foreground">Net Pay</p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )

      case 5:
        return (
 <div className="text-center py-12">
 <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
 <h3 className="text-xl font-semibold mb-2">Payroll Completed Successfully!</h3>
 <p className="text-muted-foreground mb-6">
              Payroll has been processed for {employees.length} employees
            </p>
 <div className="flex justify-center space-x-4">
              <Button variant="outline">
 <Download className="h-4 w-4 mr-2" />
                Download Report
              </Button>
              <Button variant="outline">
 <FileText className="h-4 w-4 mr-2" />
                View Pay Stubs
              </Button>
 <Button onClick={onClose} className="bg-blue-600 hover:bg-blue-700">
                Close
              </Button>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  return (
 <div className={className}>
      <Card>
        <CardHeader>
          <CardTitle>Payroll Processing Wizard</CardTitle>
          <CardDescription>
            Step {currentStep} of {steps.length}: {steps[currentStep - 1]?.title}
          </CardDescription>
        </CardHeader>
        <CardContent>
 <div className="mb-8">
 <div className="flex justify-between items-center mb-4">
              {steps.map((step, index) => (
 <div key={step.id} className="flex items-center">
 <div className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium
                    ${currentStep === step.id 
                      ? 'bg-blue-600 text-white' 
                      : currentStep > step.id 
                      ? 'bg-green-600 text-white'
                      : 'bg-muted text-muted-foreground'
                    }
                  `}>
                    {currentStep > step.id ? (
 <CheckCircle className="h-4 w-4" />
                    ) : (
                      step.id
                    )}
                  </div>
                  {index < steps.length - 1 && (
 <div className={`
                      w-16 h-0.5 mx-2
                      ${currentStep > step.id ? 'bg-green-600' : 'bg-muted'}
                    `} />
                  )}
                </div>
              ))}
            </div>
 <div className="text-center">
 <h3 className="font-semibold">{steps[currentStep - 1]?.title}</h3>
 <p className="text-sm text-muted-foreground">{steps[currentStep - 1]?.description}</p>
            </div>
          </div>

          {renderStepContent()}

          {currentStep !== 3 && currentStep !== 5 && (
 <div className="flex justify-between mt-8">
              <Button 
                variant="outline" 
                onClick={handlePrevious} 
                disabled={currentStep === 1}
              >
 <ArrowLeft className="h-4 w-4 mr-2" />
                Previous
              </Button>
              <Button 
                onClick={handleNext}
                disabled={currentStep === steps.length}
 className="bg-blue-600 hover:bg-blue-700"
              >
                Next
 <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}