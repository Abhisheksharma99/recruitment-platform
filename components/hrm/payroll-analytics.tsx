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

  // Mock data for analytics
  const payrollTrends = [
    { month: 'Jan', grossPay: 450000, netPay: 350000, taxes: 90000, deductions: 10000 },
    { month: 'Feb', grossPay: 465000, netPay: 362000, taxes: 93000, deductions: 10000 },
    { month: 'Mar', grossPay: 480000, netPay: 374000, taxes: 96000, deductions: 10000 },
    { month: 'Apr', grossPay: 495000, netPay: 386000, taxes: 99000, deductions: 10000 },
    { month: 'May', grossPay: 510000, netPay: 398000, taxes: 102000, deductions: 10000 },
    { month: 'Jun', grossPay: 525000, netPay: 410000, taxes: 105000, deductions: 10000 },
    { month: 'Jul', grossPay: 540000, netPay: 422000, taxes: 108000, deductions: 10000 },
    { month: 'Aug', grossPay: 555000, netPay: 434000, taxes: 111000, deductions: 10000 },
    { month: 'Sep', grossPay: 570000, netPay: 446000, taxes: 114000, deductions: 10000 },
    { month: 'Oct', grossPay: 585000, netPay: 458000, taxes: 117000, deductions: 10000 },
    { month: 'Nov', grossPay: 600000, netPay: 470000, taxes: 120000, deductions: 10000 },
    { month: 'Dec', grossPay: 615000, netPay: 482000, taxes: 123000, deductions: 10000 },
  ]

  const departmentCosts = [
    { name: 'Engineering', value: 2400000, employees: 45 },
    { name: 'Sales', value: 1800000, employees: 32 },
    { name: 'Marketing', value: 1200000, employees: 25 },
    { name: 'HR', value: 800000, employees: 15 },
    { name: 'Finance', value: 600000, employees: 12 },
  ]

  const payrollMetrics = [
    { metric: 'Total Annual Payroll', value: 6800000, change: 8.5, trend: 'up' },
    { metric: 'Average Salary', value: 82000, change: 3.2, trend: 'up' },
    { metric: 'Employee Count', value: 129, change: 12.8, trend: 'up' },
    { metric: 'Tax Rate', value: 20.5, change: -0.8, trend: 'down' },
  ]

  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6']

  return (
    <div className={className}>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payroll Analytics</h1>
          <p className="text-gray-600">Analyze payroll costs and trends</p>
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