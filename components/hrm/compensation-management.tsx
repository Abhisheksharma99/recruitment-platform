'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { 
  DollarSign, 
  Users, 
  TrendingUp, 
  Plus,
  Edit,
  Trash2,
  Award,
  Target,
  BarChart3
} from "lucide-react"
import { CompensationPlan, PayGrade } from '@/types/payroll'

interface CompensationManagementProps {
  className?: string
}

export function CompensationManagement({ className }: CompensationManagementProps) {
  const [compensationPlans, setCompensationPlans] = useState<CompensationPlan[]>([])
  const [payGrades, setPayGrades] = useState<PayGrade[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [departments, setDepartments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isGradeDialogOpen, setIsGradeDialogOpen] = useState(false)
  const [formData, setFormData] = useState({
    // Compensation Plan Form
    employeeId: '',
    planName: '',
    payGradeId: 'none',
    baseSalary: '',
    payFrequency: 'monthly',
    overtimeRate: '1.5',
    bonusEligible: false,
    commissionRate: '0',
    effectiveDate: new Date().toISOString().split('T')[0],
    // Pay Grade Form
    gradeName: '',
    gradeCode: '',
    gradeLevel: '',
    minSalary: '',
    midSalary: '',
    maxSalary: '',
    departmentId: 'all',
    description: ''
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [compensationResponse, gradesResponse, employeesResponse, departmentsResponse] = await Promise.all([
        fetch('/api/hrm/compensation'),
        fetch('/api/hrm/compensation/grades'),
        fetch('/api/hrm/employees'),
        fetch('/api/hrm/departments')
      ])

      const [compensationData, gradesData, employeesData, departmentsData] = await Promise.all([
        compensationResponse.json(),
        gradesResponse.json(),
        employeesResponse.json(),
        departmentsResponse.json()
      ])

      if (compensationData.success) {
        setCompensationPlans(compensationData.data)
      } else {
        setCompensationPlans([])
      }

      if (gradesData.success) {
        setPayGrades(gradesData.data)
      } else {
        setPayGrades([])
      }

      if (employeesData.employees) {
        setEmployees(employeesData.employees)
      } else {
        setEmployees([])
      }

      if (departmentsData.success) {
        setDepartments(departmentsData.data)
      } else {
        setDepartments([])
      }
    } catch (error) {
      console.error('Error fetching compensation data:', error)
      setCompensationPlans([])
      setPayGrades([])
      setEmployees([])
      setDepartments([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreateCompensationPlan = async () => {
    try {
      const response = await fetch('/api/hrm/compensation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId: formData.employeeId,
          planName: formData.planName,
          payGradeId: formData.payGradeId === 'none' ? null : formData.payGradeId,
          baseSalary: parseFloat(formData.baseSalary),
          payFrequency: formData.payFrequency,
          overtimeRate: parseFloat(formData.overtimeRate),
          bonusEligible: formData.bonusEligible,
          commissionRate: parseFloat(formData.commissionRate),
          effectiveDate: formData.effectiveDate
        }),
      })

      const data = await response.json()
      if (data.success) {
        setIsCreateDialogOpen(false)
        setFormData({
          ...formData,
          employeeId: '',
          planName: '',
          payGradeId: 'none',
          baseSalary: '',
          payFrequency: 'monthly',
          overtimeRate: '1.5',
          bonusEligible: false,
          commissionRate: '0',
          effectiveDate: new Date().toISOString().split('T')[0]
        })
        await fetchData()
      } else {
        console.error('Failed to create compensation plan:', data.error)
      }
    } catch (error) {
      console.error('Error creating compensation plan:', error)
    }
  }

  const handleCreatePayGrade = async () => {
    try {
      const response = await fetch('/api/hrm/compensation/grades', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          gradeName: formData.gradeName,
          gradeCode: formData.gradeCode,
          gradeLevel: parseInt(formData.gradeLevel),
          minSalary: parseFloat(formData.minSalary),
          midSalary: parseFloat(formData.midSalary),
          maxSalary: parseFloat(formData.maxSalary),
          departmentId: formData.departmentId === 'all' ? null : formData.departmentId,
          description: formData.description
        }),
      })

      const data = await response.json()
      if (data.success) {
        setIsGradeDialogOpen(false)
        setFormData({
          ...formData,
          gradeName: '',
          gradeCode: '',
          gradeLevel: '',
          minSalary: '',
          midSalary: '',
          maxSalary: '',
          departmentId: 'all',
          description: ''
        })
        await fetchData()
      } else {
        console.error('Failed to create pay grade:', data.error)
      }
    } catch (error) {
      console.error('Error creating pay grade:', error)
    }
  }

  const averageSalary = compensationPlans.reduce((sum, plan) => sum + plan.baseSalary, 0) / compensationPlans.length || 0
  const totalCompensationBudget = compensationPlans.reduce((sum, plan) => sum + plan.baseSalary, 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Compensation Management</h1>
          <p className="text-gray-600">Manage salary structures and compensation plans</p>
        </div>
        <div className="flex space-x-2">
          <ResponsiveModal open={isGradeDialogOpen} onOpenChange={setIsGradeDialogOpen}>
            <ResponsiveModalTrigger asChild>
              <Button variant="outline">
                <Award className="h-4 w-4 mr-2" />
                Manage Pay Grades
              </Button>
            </ResponsiveModalTrigger>
            <ResponsiveModalContent>
              <ResponsiveModalHeader>
                <ResponsiveModalTitle>Create Pay Grade</ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  Define a new pay grade with salary ranges
                </ResponsiveModalDescription>
              </ResponsiveModalHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="gradeName">Grade Name</Label>
                  <Input 
                    id="gradeName" 
                    placeholder="e.g., Senior Software Engineer"
                    value={formData.gradeName}
                    onChange={(e) => setFormData({...formData, gradeName: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="gradeCode">Grade Code</Label>
                    <Input 
                      id="gradeCode" 
                      placeholder="e.g., L3"
                      value={formData.gradeCode}
                      onChange={(e) => setFormData({...formData, gradeCode: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="gradeLevel">Level</Label>
                    <Input 
                      id="gradeLevel" 
                      type="number" 
                      placeholder="3"
                      value={formData.gradeLevel}
                      onChange={(e) => setFormData({...formData, gradeLevel: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="gradeDepartment">Department (Optional)</Label>
                  <Select value={formData.departmentId} onValueChange={(value) => setFormData({...formData, departmentId: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {departments.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="minSalary">Min Salary</Label>
                    <Input 
                      id="minSalary" 
                      type="number" 
                      placeholder="100000"
                      value={formData.minSalary}
                      onChange={(e) => setFormData({...formData, minSalary: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="midSalary">Mid Salary</Label>
                    <Input 
                      id="midSalary" 
                      type="number" 
                      placeholder="125000"
                      value={formData.midSalary}
                      onChange={(e) => setFormData({...formData, midSalary: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="maxSalary">Max Salary</Label>
                    <Input 
                      id="maxSalary" 
                      type="number" 
                      placeholder="150000"
                      value={formData.maxSalary}
                      onChange={(e) => setFormData({...formData, maxSalary: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="gradeDescription">Description</Label>
                  <Input 
                    id="gradeDescription" 
                    placeholder="Description of this pay grade"
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                  />
                </div>
              </div>
              <ResponsiveModalFooter>
                <Button onClick={handleCreatePayGrade} disabled={!formData.gradeName || !formData.gradeCode || !formData.gradeLevel || !formData.minSalary || !formData.midSalary || !formData.maxSalary}>
                  Create Pay Grade
                </Button>
              </ResponsiveModalFooter>
            </ResponsiveModalContent>
          </ResponsiveModal>
          
          <ResponsiveModal open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <ResponsiveModalTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4 mr-2" />
                New Compensation Plan
              </Button>
            </ResponsiveModalTrigger>
            <ResponsiveModalContent>
              <ResponsiveModalHeader>
                <ResponsiveModalTitle>Create Compensation Plan</ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  Set up compensation for an employee
                </ResponsiveModalDescription>
              </ResponsiveModalHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="employee">Employee</Label>
                  <Select value={formData.employeeId} onValueChange={(value) => setFormData({...formData, employeeId: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((employee) => (
                        <SelectItem key={employee.id} value={employee.id}>
                          {employee.name} - {employee.displayTitle || 'No Title'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="planName">Plan Name</Label>
                  <Input 
                    id="planName" 
                    placeholder="Employee Compensation Plan"
                    value={formData.planName}
                    onChange={(e) => setFormData({...formData, planName: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="payGrade">Pay Grade (Optional)</Label>
                  <Select value={formData.payGradeId} onValueChange={(value) => setFormData({...formData, payGradeId: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select pay grade" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Pay Grade</SelectItem>
                      {payGrades.map((grade) => (
                        <SelectItem key={grade.id} value={grade.id}>
                          {grade.gradeName} ({grade.gradeCode}) - ${grade.minSalary.toLocaleString()} - ${grade.maxSalary.toLocaleString()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="baseSalary">Base Salary</Label>
                    <Input 
                      id="baseSalary" 
                      type="number" 
                      placeholder="120000"
                      value={formData.baseSalary}
                      onChange={(e) => setFormData({...formData, baseSalary: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="payFrequency">Pay Frequency</Label>
                    <Select value={formData.payFrequency} onValueChange={(value) => setFormData({...formData, payFrequency: value})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select frequency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="bi-weekly">Bi-weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="annually">Annually</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="overtimeRate">Overtime Rate</Label>
                    <Input 
                      id="overtimeRate" 
                      type="number" 
                      step="0.1"
                      placeholder="1.5"
                      value={formData.overtimeRate}
                      onChange={(e) => setFormData({...formData, overtimeRate: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label htmlFor="commissionRate">Commission Rate (%)</Label>
                    <Input 
                      id="commissionRate" 
                      type="number" 
                      step="0.1"
                      placeholder="0"
                      value={formData.commissionRate}
                      onChange={(e) => setFormData({...formData, commissionRate: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="effectiveDate">Effective Date</Label>
                  <Input 
                    id="effectiveDate" 
                    type="date"
                    value={formData.effectiveDate}
                    onChange={(e) => setFormData({...formData, effectiveDate: e.target.value})}
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="bonusEligible"
                    checked={formData.bonusEligible}
                    onChange={(e) => setFormData({...formData, bonusEligible: e.target.checked})}
                  />
                  <Label htmlFor="bonusEligible">Bonus Eligible</Label>
                </div>
              </div>
              <ResponsiveModalFooter>
                <Button onClick={handleCreateCompensationPlan} disabled={!formData.employeeId || !formData.baseSalary || !formData.effectiveDate}>
                  Create Plan
                </Button>
              </ResponsiveModalFooter>
            </ResponsiveModalContent>
          </ResponsiveModal>
        </div>
      </div>

      <div className="grid gap-6 mb-8 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Budget</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalCompensationBudget.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              Annual compensation budget
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Salary</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${averageSalary.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              Across all employees
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Plans</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{compensationPlans.length}</div>
            <p className="text-xs text-muted-foreground">
              Current compensation plans
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pay Grades</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{payGrades.length}</div>
            <p className="text-xs text-muted-foreground">
              Defined salary structures
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="plans" className="space-y-4">
        <TabsList>
          <TabsTrigger value="plans">Compensation Plans</TabsTrigger>
          <TabsTrigger value="grades">Pay Grades</TabsTrigger>
          <TabsTrigger value="analytics">Pay Equity</TabsTrigger>
        </TabsList>

        <TabsContent value="plans" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Compensation Plans</CardTitle>
              <CardDescription>
                Manage individual employee compensation plans
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {compensationPlans.map((plan) => (
                  <div key={plan.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div>
                        <p className="font-medium">{plan.planName}</p>
                        <p className="text-sm text-gray-500">
                          {plan.payFrequency} • Effective: {new Date(plan.effectiveDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="font-semibold">${plan.baseSalary.toLocaleString()}</p>
                        <p className="text-sm text-gray-500">Base Salary</p>
                      </div>
                      <Badge className={plan.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                        {plan.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      <div className="flex space-x-1">
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="grades" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pay Grades</CardTitle>
              <CardDescription>
                Salary structures and pay grade definitions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {payGrades.map((grade) => (
                  <div key={grade.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div>
                        <p className="font-medium">{grade.gradeName}</p>
                        <p className="text-sm text-gray-500">
                          Level {grade.gradeLevel} • {grade.gradeCode}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="font-semibold">
                          ${grade.minSalary.toLocaleString()} - ${grade.maxSalary.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-500">
                          Mid: ${grade.midSalary.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex space-x-1">
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pay Equity Analysis</CardTitle>
              <CardDescription>
                Monitor pay equity and compensation trends
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Pay equity analytics coming soon</p>
                <p className="text-sm">Monitor compensation fairness and market competitiveness</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}