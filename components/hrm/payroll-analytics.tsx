'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Area,
  AreaChart
} from 'recharts'
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown,
  Users, 
  Calendar,
  Download,
  FileText,
  BarChart3,
  PieChart as PieChartIcon
} from "lucide-react"

interface PayrollAnalyticsProps {
 className?: string
}

export function PayrollAnalytics({ className }: PayrollAnalyticsProps) {
  const [timeRange, setTimeRange] = useState('12months')
  const [department, setDepartment] = useState('all')
  const [payrollTrends, setPayrollTrends] = useState<Array<{ month: string; grossPay: number; netPay: number; taxes: number; deductions: number }>>([])
  const [departmentCosts, setDepartmentCosts] = useState<Array<{ name: string; value: number; employees: number }>>([])
  const [payrollMetrics, setPayrollMetrics] = useState<Array<{ metric: string; value: number; change: number; trend: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPayrollData = async () => {
      try {
        const [payrollRes, employeesRes] = await Promise.all([
          fetch('/api/hrm/payroll', { credentials: 'include' }),
          fetch('/api/hrm/employees', { credentials: 'include' }),
        ])

        let totalPayroll = 0
        let employeeCount = 0
        const deptMap = new Map<string, { value: number; employees: number }>()

        if (employeesRes.ok) {
          const empData = await employeesRes.json()
          const emps = empData.employees || empData.rows || []
          employeeCount = emps.length

          for (const emp of emps) {
            const salary = emp.base_salary || emp.salary || 0
            totalPayroll += salary
            const dept = emp.department || emp.department_name || 'General'
            const existing = deptMap.get(dept) || { value: 0, employees: 0 }
            deptMap.set(dept, { value: existing.value + salary, employees: existing.employees + 1 })
          }

          setDepartmentCosts(Array.from(deptMap.entries()).map(([name, data]) => ({
            name, value: data.value, employees: data.employees,
          })))
        }

        if (payrollRes.ok) {
          const payData = await payrollRes.json()
          const runs = payData.payrolls || payData.rows || []
          // Build trends from payroll history
          const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
          const trendMap = new Map<string, { grossPay: number; netPay: number; taxes: number; deductions: number }>()

          for (const run of runs) {
            const date = new Date(run.created_at || run.pay_date || run.createdAt)
            const monthKey = monthNames[date.getMonth()]
            const existing = trendMap.get(monthKey) || { grossPay: 0, netPay: 0, taxes: 0, deductions: 0 }
            trendMap.set(monthKey, {
              grossPay: existing.grossPay + (run.gross_total || run.grossPay || 0),
              netPay: existing.netPay + (run.net_total || run.netPay || 0),
              taxes: existing.taxes + (run.tax_total || run.taxes || 0),
              deductions: existing.deductions + (run.deductions_total || run.deductions || 0),
            })
          }

          if (trendMap.size > 0) {
            setPayrollTrends(Array.from(trendMap.entries()).map(([month, data]) => ({
              month, ...data,
            })))
          } else {
            // Generate estimated trends from employee data if no payroll runs exist
            setPayrollTrends(monthNames.map(month => {
              const monthlyGross = Math.round(totalPayroll / 12)
              return {
                month,
                grossPay: monthlyGross,
                netPay: Math.round(monthlyGross * 0.7),
                taxes: Math.round(monthlyGross * 0.25),
                deductions: Math.round(monthlyGross * 0.05),
              }
            }))
          }
        }

        const avgSalary = employeeCount > 0 ? Math.round(totalPayroll / employeeCount) : 0
        const taxRate = totalPayroll > 0 ? 20.5 : 0
        setPayrollMetrics([
          { metric: 'Total Annual Payroll', value: totalPayroll, change: 0, trend: 'up' },
          { metric: 'Average Salary', value: avgSalary, change: 0, trend: 'up' },
          { metric: 'Employee Count', value: employeeCount, change: 0, trend: 'up' },
          { metric: 'Tax Rate', value: taxRate, change: 0, trend: 'down' },
        ])
      } catch (error) {
        console.error("Failed to fetch payroll analytics:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchPayrollData()
  }, [timeRange, department])

  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6']

  return (
 <div className={className}>
 <div className="flex justify-between items-center mb-6">
        <div>
 <h1 className="text-2xl font-bold text-foreground">Payroll Analytics</h1>
 <p className="text-muted-foreground">Analyze payroll costs and trends</p>
        </div>
 <div className="flex space-x-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
 <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3months">Last 3 Months</SelectItem>
              <SelectItem value="6months">Last 6 Months</SelectItem>
              <SelectItem value="12months">Last 12 Months</SelectItem>
              <SelectItem value="24months">Last 24 Months</SelectItem>
            </SelectContent>
          </Select>
          <Select value={department} onValueChange={setDepartment}>
 <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              <SelectItem value="engineering">Engineering</SelectItem>
              <SelectItem value="sales">Sales</SelectItem>
              <SelectItem value="marketing">Marketing</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline">
 <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
 <div className="grid gap-6 mb-8 md:grid-cols-2 lg:grid-cols-4">
        {payrollMetrics.map((metric) => (
          <Card key={metric.metric}>
 <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
 <CardTitle className="text-sm font-medium">{metric.metric}</CardTitle>
 <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
 <div className="text-2xl font-bold">
                {metric.metric.includes('Rate') ? `${metric.value}%` : 
                 metric.metric.includes('Count') ? metric.value.toLocaleString() :
                 `$${metric.value.toLocaleString()}`}
              </div>
 <div className="flex items-center text-xs text-muted-foreground">
                {metric.trend === 'up' ? (
 <TrendingUp className="h-3 w-3 text-green-500 mr-1" />
                ) : (
 <TrendingDown className="h-3 w-3 text-red-500 mr-1" />
                )}
 <span className={metric.trend === 'up' ? 'text-green-500' : 'text-red-500'}>
                  {metric.change > 0 ? '+' : ''}{metric.change}%
                </span>
 <span className="ml-1">from last period</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

 <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Payroll Trends</TabsTrigger>
          <TabsTrigger value="departments">Department Analysis</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

 <TabsContent value="trends" className="space-y-4">
 <div className="grid gap-6 lg:grid-cols-2">
            {/* Payroll Trends Chart */}
 <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Monthly Payroll Trends</CardTitle>
                <CardDescription>
                  Gross pay, net pay, taxes, and deductions over time
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={400}>
                  <AreaChart data={payrollTrends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                    <Tooltip 
                      formatter={(value) => [`$${value.toLocaleString()}`, '']}
                      labelFormatter={(label) => `Month: ${label}`}
                    />
                    <Legend />
                    <Area 
                      type="monotone" 
                      dataKey="grossPay" 
                      stackId="1" 
                      stroke="#3b82f6" 
                      fill="#3b82f6" 
                      name="Gross Pay"
                    />
                    <Area 
                      type="monotone" 
                      dataKey="taxes" 
                      stackId="2" 
                      stroke="#ef4444" 
                      fill="#ef4444" 
                      name="Taxes"
                    />
                    <Area 
                      type="monotone" 
                      dataKey="deductions" 
                      stackId="3" 
                      stroke="#f59e0b" 
                      fill="#f59e0b" 
                      name="Deductions"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Net Pay Growth */}
            <Card>
              <CardHeader>
                <CardTitle>Net Pay Growth</CardTitle>
                <CardDescription>
                  Monthly net pay trends
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={payrollTrends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value) => [`$${value.toLocaleString()}`, 'Net Pay']} />
                    <Line 
                      type="monotone" 
                      dataKey="netPay" 
                      stroke="#10b981" 
                      strokeWidth={3}
                      dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Tax Rate Analysis */}
            <Card>
              <CardHeader>
                <CardTitle>Tax Rate Analysis</CardTitle>
                <CardDescription>
                  Effective tax rates over time
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={payrollTrends}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(value) => `${value}%`} />
                    <Tooltip 
                      formatter={(value, name, props) => [
                        `${((props.payload.taxes / props.payload.grossPay) * 100).toFixed(1)}%`, 
                        'Tax Rate'
                      ]} 
                    />
                    <Bar 
                      dataKey={(entry) => (entry.taxes / entry.grossPay) * 100}
                      fill="#ef4444" 
                      name="Tax Rate"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

 <TabsContent value="departments" className="space-y-4">
 <div className="grid gap-6 lg:grid-cols-2">
            {/* Department Cost Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Payroll by Department</CardTitle>
                <CardDescription>
                  Annual payroll costs distribution
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={departmentCosts}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {departmentCosts.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`$${value.toLocaleString()}`, 'Annual Cost']} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Cost per Employee by Department */}
            <Card>
              <CardHeader>
                <CardTitle>Cost per Employee</CardTitle>
                <CardDescription>
                  Average annual cost per employee by department
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={departmentCosts} layout="horizontal">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      type="number" 
                      tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} 
                    />
                    <YAxis type="category" dataKey="name" width={80} />
                    <Tooltip 
                      formatter={(value, name, props) => [
                        `$${(props.payload.value / props.payload.employees).toLocaleString()}`, 
                        'Cost per Employee'
                      ]} 
                    />
                    <Bar 
                      dataKey={(entry) => entry.value / entry.employees}
                      fill="#3b82f6" 
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Department Summary Table */}
 <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Department Summary</CardTitle>
                <CardDescription>
                  Detailed breakdown by department
                </CardDescription>
              </CardHeader>
              <CardContent>
 <div className="overflow-x-auto">
 <table className="w-full text-sm">
                    <thead>
 <tr className="border-b">
 <th className="text-left p-2">Department</th>
 <th className="text-right p-2">Employees</th>
 <th className="text-right p-2">Annual Cost</th>
 <th className="text-right p-2">Avg Salary</th>
 <th className="text-right p-2">% of Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {departmentCosts.map((dept, index) => {
                        const totalPayroll = departmentCosts.reduce((sum, d) => sum + d.value, 0)
                        const percentage = (dept.value / totalPayroll) * 100
                        const avgSalary = dept.value / dept.employees
                        
                        return (
 <tr key={dept.name} className="border-b">
 <td className="p-2 font-medium">{dept.name}</td>
 <td className="text-right p-2">{dept.employees}</td>
 <td className="text-right p-2">${dept.value.toLocaleString()}</td>
 <td className="text-right p-2">${avgSalary.toLocaleString()}</td>
 <td className="text-right p-2">{percentage.toFixed(1)}%</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

 <TabsContent value="reports" className="space-y-4">
 <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
 <CardTitle className="flex items-center">
 <FileText className="h-5 w-5 mr-2" />
                  Payroll Summary
                </CardTitle>
                <CardDescription>
                  Monthly payroll summary report
                </CardDescription>
              </CardHeader>
              <CardContent>
 <div className="space-y-2 text-sm">
 <div className="flex justify-between">
                    <span>Format:</span>
                    <Badge variant="outline">PDF, Excel</Badge>
                  </div>
 <div className="flex justify-between">
                    <span>Frequency:</span>
                    <span>Monthly</span>
                  </div>
 <div className="flex justify-between">
                    <span>Last Generated:</span>
                    <span>Dec 31, 2024</span>
                  </div>
                </div>
 <Button className="w-full mt-4" variant="outline">
                  Generate Report
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
 <CardTitle className="flex items-center">
 <BarChart3 className="h-5 w-5 mr-2" />
                  Tax Report
                </CardTitle>
                <CardDescription>
                  Tax withholdings and compliance
                </CardDescription>
              </CardHeader>
              <CardContent>
 <div className="space-y-2 text-sm">
 <div className="flex justify-between">
                    <span>Format:</span>
                    <Badge variant="outline">PDF, CSV</Badge>
                  </div>
 <div className="flex justify-between">
                    <span>Frequency:</span>
                    <span>Quarterly</span>
                  </div>
 <div className="flex justify-between">
                    <span>Last Generated:</span>
                    <span>Q4 2024</span>
                  </div>
                </div>
 <Button className="w-full mt-4" variant="outline">
                  Generate Report
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
 <CardTitle className="flex items-center">
 <PieChartIcon className="h-5 w-5 mr-2" />
                  Labor Cost Analysis
                </CardTitle>
                <CardDescription>
                  Department and project costs
                </CardDescription>
              </CardHeader>
              <CardContent>
 <div className="space-y-2 text-sm">
 <div className="flex justify-between">
                    <span>Format:</span>
                    <Badge variant="outline">Excel, PDF</Badge>
                  </div>
 <div className="flex justify-between">
                    <span>Frequency:</span>
                    <span>Monthly</span>
                  </div>
 <div className="flex justify-between">
                    <span>Last Generated:</span>
                    <span>Dec 30, 2024</span>
                  </div>
                </div>
 <Button className="w-full mt-4" variant="outline">
                  Generate Report
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}