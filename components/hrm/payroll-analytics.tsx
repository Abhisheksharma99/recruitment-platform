'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  Area,
  AreaChart
} from 'recharts'
import {
  Download,
  FileText,
  BarChart3,
  PieChart as PieChartIcon,
  Building2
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

  const maxDeptCost = Math.max(1, ...departmentCosts.map(d => d.value))
  const totalDeptCost = departmentCosts.reduce((sum, d) => sum + d.value, 0)

  if (loading) {
    return (
 <div className={`space-y-6 ${className ?? ''}`}>
 <Skeleton className="h-8 w-56" />
 <Skeleton className="h-24 w-full rounded-lg" />
 <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className={className}>
 <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
 <h1 className="page-title">Payroll Analytics</h1>
 <p className="text-meta text-muted-foreground mt-0.5">Analyze payroll costs and trends</p>
        </div>
 <div className="flex flex-wrap gap-2">
          <Select value={timeRange} onValueChange={setTimeRange}>
 <SelectTrigger className="w-40 h-8 text-[12.5px]">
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
 <SelectTrigger className="w-40 h-8 text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              <SelectItem value="engineering">Engineering</SelectItem>
              <SelectItem value="sales">Sales</SelectItem>
              <SelectItem value="marketing">Marketing</SelectItem>
            </SelectContent>
          </Select>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]">
 <Download className="h-3.5 w-3.5 mr-1.5" />
            Export
          </Button>
        </div>
      </div>

      {/* KPI strip */}
 <div className="rounded-lg border bg-card grid grid-cols-2 md:grid-cols-4 divide-x divide-border-subtle mb-6">
        {payrollMetrics.map((metric) => (
 <div key={metric.metric} className="px-4 py-3">
 <p className="table-header-micro text-faint">{metric.metric}</p>
 <p className="text-xl font-semibold mt-1">
              {metric.metric.includes('Rate') ? `${metric.value}%` :
               metric.metric.includes('Count') ? metric.value.toLocaleString() :
               `$${metric.value.toLocaleString()}`}
            </p>
 <p className="text-meta text-muted-foreground">
              {metric.change > 0 ? '+' : ''}{metric.change}% from last period
            </p>
          </div>
        ))}
      </div>

 <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Payroll Trends</TabsTrigger>
          <TabsTrigger value="departments">Department Analysis</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

 <TabsContent value="trends" className="space-y-4">
 <div className="grid gap-4 lg:grid-cols-2">
            {/* Payroll Trends Chart */}
 <Card className="lg:col-span-2 rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
                Monthly payroll trends
 <span className="text-meta text-muted-foreground font-normal ml-2">gross pay, taxes and deductions over time</span>
              </div>
 <CardContent className="pt-4">
                <ResponsiveContainer width="100%" height={360}>
                  <AreaChart data={payrollTrends}>
 <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip
                      formatter={(value) => [`$${value.toLocaleString()}`, '']}
                      labelFormatter={(label) => `Month: ${label}`}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="grossPay"
                      stackId="1"
                      stroke="#2563eb"
                      fill="#2563eb"
                      fillOpacity={0.15}
                      name="Gross Pay"
                    />
                    <Area
                      type="monotone"
                      dataKey="taxes"
                      stackId="2"
                      stroke="#bf3229"
                      fill="#bf3229"
                      fillOpacity={0.15}
                      name="Taxes"
                    />
                    <Area
                      type="monotone"
                      dataKey="deductions"
                      stackId="3"
                      stroke="#9a6700"
                      fill="#9a6700"
                      fillOpacity={0.15}
                      name="Deductions"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Net Pay Growth */}
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
                Net pay growth
 <span className="text-meta text-muted-foreground font-normal ml-2">monthly net pay</span>
              </div>
 <CardContent className="pt-4">
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={payrollTrends}>
 <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip formatter={(value) => [`$${value.toLocaleString()}`, 'Net Pay']} />
                    <Line
                      type="monotone"
                      dataKey="netPay"
                      stroke="#0f7a41"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Tax Rate Analysis */}
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
                Tax rate analysis
 <span className="text-meta text-muted-foreground font-normal ml-2">effective tax rate by month</span>
              </div>
 <CardContent className="pt-4">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={payrollTrends}>
 <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickFormatter={(value) => `${value}%`} tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip
                      formatter={(value, name, props) => [
                        `${((props.payload.taxes / props.payload.grossPay) * 100).toFixed(1)}%`,
                        'Tax Rate'
                      ]}
                    />
                    <Bar
                      dataKey={(entry) => (entry.taxes / entry.grossPay) * 100}
                      fill="#bf3229"
                      radius={[3, 3, 0, 0]}
                      name="Tax Rate"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

 <TabsContent value="departments" className="space-y-4">
 <div className="grid gap-4 lg:grid-cols-2">
            {/* Department Cost Distribution — CSS bars */}
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
                Payroll by department
 <span className="text-meta text-muted-foreground font-normal ml-2">annual cost share</span>
              </div>
 <CardContent className="pt-4">
                {departmentCosts.length === 0 ? (
 <div className="text-center py-8">
 <Building2 className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No department cost data</p>
 <p className="text-meta text-muted-foreground mt-1">
                      Costs appear once employees with salaries are assigned to departments.
                    </p>
                  </div>
                ) : (
 <div className="space-y-3">
                    {departmentCosts.map((dept) => {
                      const share = totalDeptCost > 0 ? (dept.value / totalDeptCost) * 100 : 0
                      return (
 <div key={dept.name}>
 <div className="flex items-baseline justify-between mb-1">
 <span className="text-[12.5px] font-medium">{dept.name}</span>
 <span className="text-meta text-muted-foreground">
                              ${dept.value.toLocaleString()} · {share.toFixed(0)}%
                            </span>
                          </div>
 <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                            <div
 className="h-full rounded-full bg-primary transition-all duration-150"
                              style={{ width: `${(dept.value / maxDeptCost) * 100}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Cost per Employee by Department — CSS bars */}
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
                Cost per employee
 <span className="text-meta text-muted-foreground font-normal ml-2">average annual cost by department</span>
              </div>
 <CardContent className="pt-4">
                {departmentCosts.length === 0 ? (
 <div className="text-center py-8">
 <Building2 className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No department data</p>
 <p className="text-meta text-muted-foreground mt-1">
                      Add employees to departments to compare average cost.
                    </p>
                  </div>
                ) : (
 <div className="space-y-3">
                    {(() => {
                      const perEmployee = departmentCosts.map(d => ({
                        name: d.name,
                        avg: d.employees > 0 ? d.value / d.employees : 0,
                      }))
                      const maxAvg = Math.max(1, ...perEmployee.map(d => d.avg))
                      return perEmployee.map((dept) => (
 <div key={dept.name}>
 <div className="flex items-baseline justify-between mb-1">
 <span className="text-[12.5px] font-medium">{dept.name}</span>
 <span className="text-meta text-muted-foreground">
                              ${Math.round(dept.avg).toLocaleString()} / employee
                            </span>
                          </div>
 <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                            <div
 className="h-full rounded-full bg-violet transition-all duration-150"
                              style={{ width: `${(dept.avg / maxAvg) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Department Summary Table */}
 <Card className="lg:col-span-2 rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">Department summary</div>
 <CardContent className="p-0">
 <div className="overflow-x-auto">
 <table className="w-full text-sm">
 <thead className="bg-surface-subtle">
                      <tr>
 <th className="table-header-micro text-faint text-left px-4 py-2">Department</th>
 <th className="table-header-micro text-faint text-right px-4 py-2">Employees</th>
 <th className="table-header-micro text-faint text-right px-4 py-2">Annual cost</th>
 <th className="table-header-micro text-faint text-right px-4 py-2">Avg salary</th>
 <th className="table-header-micro text-faint text-right px-4 py-2">% of total</th>
                      </tr>
                    </thead>
 <tbody className="divide-y divide-border-subtle">
                      {departmentCosts.map((dept) => {
                        const totalPayroll = departmentCosts.reduce((sum, d) => sum + d.value, 0)
                        const percentage = totalPayroll > 0 ? (dept.value / totalPayroll) * 100 : 0
                        const avgSalary = dept.employees > 0 ? dept.value / dept.employees : 0

                        return (
 <tr key={dept.name} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="px-4 py-2.5 font-medium">{dept.name}</td>
 <td className="text-right px-4 py-2.5 text-muted-foreground">{dept.employees}</td>
 <td className="text-right px-4 py-2.5 font-mono tabular-nums">${dept.value.toLocaleString()}</td>
 <td className="text-right px-4 py-2.5 font-mono tabular-nums">${avgSalary.toLocaleString()}</td>
 <td className="text-right px-4 py-2.5 text-muted-foreground">{percentage.toFixed(1)}%</td>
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
 <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5 flex items-center gap-2">
 <FileText className="h-4 w-4 text-muted-foreground" />
                Payroll summary
              </div>
 <CardContent className="pt-4">
 <p className="text-meta text-muted-foreground mb-3">Monthly payroll summary report</p>
 <div className="space-y-2 text-[12.5px]">
 <div className="flex justify-between">
 <span className="text-muted-foreground">Format</span>
 <Badge variant="outline" className="rounded-[5px] text-[11px]">PDF, Excel</Badge>
                  </div>
 <div className="flex justify-between">
 <span className="text-muted-foreground">Frequency</span>
                    <span>Monthly</span>
                  </div>
 <div className="flex justify-between">
 <span className="text-muted-foreground">Last generated</span>
                    <span>Dec 31, 2024</span>
                  </div>
                </div>
 <Button className="w-full mt-4 h-8 text-[12.5px]" variant="outline" size="sm">
                  Generate Report
                </Button>
              </CardContent>
            </Card>

 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5 flex items-center gap-2">
 <BarChart3 className="h-4 w-4 text-muted-foreground" />
                Tax report
              </div>
 <CardContent className="pt-4">
 <p className="text-meta text-muted-foreground mb-3">Tax withholdings and compliance</p>
 <div className="space-y-2 text-[12.5px]">
 <div className="flex justify-between">
 <span className="text-muted-foreground">Format</span>
 <Badge variant="outline" className="rounded-[5px] text-[11px]">PDF, CSV</Badge>
                  </div>
 <div className="flex justify-between">
 <span className="text-muted-foreground">Frequency</span>
                    <span>Quarterly</span>
                  </div>
 <div className="flex justify-between">
 <span className="text-muted-foreground">Last generated</span>
                    <span>Q4 2024</span>
                  </div>
                </div>
 <Button className="w-full mt-4 h-8 text-[12.5px]" variant="outline" size="sm">
                  Generate Report
                </Button>
              </CardContent>
            </Card>

 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5 flex items-center gap-2">
 <PieChartIcon className="h-4 w-4 text-muted-foreground" />
                Labor cost analysis
              </div>
 <CardContent className="pt-4">
 <p className="text-meta text-muted-foreground mb-3">Department and project costs</p>
 <div className="space-y-2 text-[12.5px]">
 <div className="flex justify-between">
 <span className="text-muted-foreground">Format</span>
 <Badge variant="outline" className="rounded-[5px] text-[11px]">Excel, PDF</Badge>
                  </div>
 <div className="flex justify-between">
 <span className="text-muted-foreground">Frequency</span>
                    <span>Monthly</span>
                  </div>
 <div className="flex justify-between">
 <span className="text-muted-foreground">Last generated</span>
                    <span>Dec 30, 2024</span>
                  </div>
                </div>
 <Button className="w-full mt-4 h-8 text-[12.5px]" variant="outline" size="sm">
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
