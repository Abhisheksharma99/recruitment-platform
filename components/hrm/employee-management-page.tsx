"use client"

import React, { useState, useEffect } from 'react'
import { Plus, Search, Filter, Users, Building2, Calendar, TrendingUp, Download, MoreHorizontal, Edit, Trash2, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/components/ui/use-toast'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'

interface Employee {
  id: string
  name: string
  email: string
  role: string
  status: string
  phone?: string
  location?: string
  department: string
  title: string
  tenantId: string
  companyId?: string
  createdAt: string
  updatedAt: string
  lastLogin?: string
  
  employeeProfile?: {
    id: string
    employeeId?: string
    departmentId?: string
    jobTitle?: string
    jobLevel?: string
    employmentType?: string
    employmentStatus?: string
    hireDate?: string
    managerId?: string
    workLocation?: string
    remoteWorkEligible?: boolean
    annualLeaveDays?: number
    sickLeaveDays?: number
    leaveDaysUsed?: number
    skills?: string[]
    certifications?: any[]
    languages?: any[]
  } | null
  
  departmentName?: string
  managerName?: string
  companyName?: string
  directReportsCount: number
  pendingLeaveRequests: number
  hasEmployeeProfile: boolean
  displayTitle: string
  displayDepartment: string
  effectiveStatus: string
  canViewSensitive: boolean
}

interface EmployeeStats {
  totalEmployees: number
  activeEmployees: number
  newHiresThisMonth: number
  averageTenureYears: number
}

interface Department {
  id: string
  name: string
  description?: string
  headOfDepartment?: string
  employeeCount?: number
}

interface CreateEmployeeData {
  // User creation fields
  name: string
  email: string
  phone?: string
  // Employee profile fields
  employeeId?: string
  departmentId?: string
  jobTitle?: string
  jobLevel?: string
  employmentType?: string
  hireDate?: string
  managerId?: string
  workLocation?: string
  annualLeaveDays?: number
  sickLeaveDays?: number
  personalLeaveDays?: number
  skills?: string[]
  certifications?: any[]
  languages?: any[]
}

export default function EmployeeManagementPage() {
  const { toast } = useToast()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [stats, setStats] = useState<EmployeeStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDepartment, setSelectedDepartment] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('active')
  const [selectedJobLevel, setSelectedJobLevel] = useState('all')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)

  // Form states
  const [formData, setFormData] = useState<CreateEmployeeData>({
    name: '',
    email: '',
    phone: '',
    jobTitle: '',
    jobLevel: 'junior',
    employmentType: 'full_time',
    workLocation: '',
    annualLeaveDays: 20,
    sickLeaveDays: 10,
    personalLeaveDays: 5,
    skills: [],
    certifications: [],
    languages: []
  })

  // Fetch employees and departments
  const fetchEmployees = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        search: searchTerm,
        department: selectedDepartment,
        status: selectedStatus,
        jobLevel: selectedJobLevel,
        includeStats: 'true',
        limit: '100'
      })

      const response = await fetch(`/api/hrm/employees?${params}`)
      if (!response.ok) throw new Error('Failed to fetch employees')
      
      const data = await response.json()
      setEmployees(data.employees || [])
      setStats(data.stats)
      setCurrentUser(data.currentUser)
    } catch (error) {
      console.error('Error fetching employees:', error)
      toast({
        title: "Error",
        description: "Failed to fetch employees. Please try again.",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  const fetchDepartments = async () => {
    try {
      const response = await fetch('/api/hrm/departments?active=true')
      if (!response.ok) throw new Error('Failed to fetch departments')
      
      const data = await response.json()
      setDepartments(data.departments || [])
    } catch (error) {
      console.error('Error fetching departments:', error)
    }
  }

  useEffect(() => {
    fetchEmployees()
    fetchDepartments()
  }, [searchTerm, selectedDepartment, selectedStatus, selectedJobLevel])

  // Create new employee (user + profile)
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validation
    if (!formData.name || !formData.email || !formData.phone) {
      toast({
        title: "Error",
        description: "Name, email, and phone number are required",
        variant: "destructive"
      })
      return
    }

    try {
      // First create the user
      const userResponse = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          role: 'candidate',
          status: 'active'
        })
      })

      if (!userResponse.ok) {
        const error = await userResponse.json()
        throw new Error(error.error || 'Failed to create user')
      }

      const userData = await userResponse.json()
      const newUserId = userData.user?.id

      if (!newUserId) {
        throw new Error('Failed to get new user ID')
      }

      // Then create the employee profile
      const profileResponse = await fetch('/api/hrm/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: newUserId,
          departmentId: formData.departmentId === 'none' ? null : formData.departmentId,
          jobTitle: formData.jobTitle,
          jobLevel: formData.jobLevel,
          employmentType: formData.employmentType,
          hireDate: formData.hireDate,
          managerId: formData.managerId,
          workLocation: formData.workLocation,
          annualLeaveDays: formData.annualLeaveDays,
          sickLeaveDays: formData.sickLeaveDays,
          personalLeaveDays: formData.personalLeaveDays,
          skills: formData.skills,
          certifications: formData.certifications,
          languages: formData.languages
        })
      })

      if (!profileResponse.ok) {
        const error = await profileResponse.json()
        throw new Error(error.error || 'Failed to create employee profile')
      }

      toast({
        title: "Success",
        description: "Employee created successfully"
      })

      setShowCreateDialog(false)
      setFormData({
        name: '',
        email: '',
        phone: '',
        jobTitle: '',
        jobLevel: 'junior',
        employmentType: 'full_time',
        workLocation: '',
        annualLeaveDays: 20,
        sickLeaveDays: 10,
        personalLeaveDays: 5,
        skills: [],
        certifications: [],
        languages: []
      })
      fetchEmployees()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  // Update employee profile
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEmployee?.employeeProfile) return

    try {
      const response = await fetch(`/api/hrm/employees?id=${selectedEmployee.employeeProfile.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          departmentId: formData.departmentId === 'none' ? null : formData.departmentId
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update employee profile')
      }

      toast({
        title: "Success",
        description: "Employee profile updated successfully"
      })
      
      setShowEditDialog(false)
      setSelectedEmployee(null)
      fetchEmployees()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  // Delete/Terminate employee
  const handleTerminateEmployee = async (employee: Employee) => {
    if (!employee.employeeProfile) return

    try {
      const response = await fetch(`/api/hrm/employees?id=${employee.employeeProfile.id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to terminate employee')
      }

      toast({
        title: "Success",
        description: "Employee has been terminated"
      })
      
      fetchEmployees()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  // Get status badge variant
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active': return <Badge variant="default">Active</Badge>
      case 'inactive': return <Badge variant="secondary">Inactive</Badge>
      case 'terminated': return <Badge variant="destructive">Terminated</Badge>
      case 'on_leave': return <Badge variant="outline">On Leave</Badge>
      default: return <Badge variant="secondary">{status}</Badge>
    }
  }

  // Get employment type badge
  const getEmploymentTypeBadge = (type?: string) => {
    switch (type) {
      case 'full_time': return <Badge variant="default">Full Time</Badge>
      case 'part_time': return <Badge variant="secondary">Part Time</Badge>
      case 'contract': return <Badge variant="outline">Contract</Badge>
      case 'intern': return <Badge variant="secondary">Intern</Badge>
      default: return <Badge variant="secondary">Not Set</Badge>
    }
  }

  const canManageEmployees = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Employee Management</h1>
          <p className="text-muted-foreground">
            Manage employee profiles, departments, and HR information
          </p>
        </div>

        {canManageEmployees && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add New Employee
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Add New Employee</DialogTitle>
                <DialogDescription>
                  Create a new employee with user account and profile information
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateEmployee} className="space-y-4">
                {/* User Information */}
                <div className="space-y-3">
                  <h3 className="text-lg font-medium">User Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Enter full name"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="Enter email address"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        value={formData.phone || ''}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="Enter phone number"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="employeeId">Employee ID</Label>
                      <Input
                        id="employeeId"
                        value="Auto-generated"
                        disabled
                        placeholder="Will be auto-generated"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Job Information */}
                <div className="space-y-3">
                  <h3 className="text-lg font-medium">Job Information</h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="jobTitle">Job Title</Label>
                      <Input
                        id="jobTitle"
                        value={formData.jobTitle || ''}
                        onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                        placeholder="Enter job title"
                      />
                    </div>
                    <div>
                      <Label htmlFor="jobLevel">Job Level</Label>
                      <Select
                        value={formData.jobLevel}
                        onValueChange={(value) => setFormData({ ...formData, jobLevel: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="intern">Intern</SelectItem>
                          <SelectItem value="junior">Junior</SelectItem>
                          <SelectItem value="senior">Senior</SelectItem>
                          <SelectItem value="lead">Lead</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="director">Director</SelectItem>
                          <SelectItem value="vp">VP</SelectItem>
                          <SelectItem value="c_level">C-Level</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="employmentType">Employment Type</Label>
                      <Select
                        value={formData.employmentType}
                        onValueChange={(value) => setFormData({ ...formData, employmentType: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="full_time">Full Time</SelectItem>
                          <SelectItem value="part_time">Part Time</SelectItem>
                          <SelectItem value="contract">Contract</SelectItem>
                          <SelectItem value="intern">Intern</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="departmentId">Department</Label>
                      <Select
                        value={formData.departmentId || 'none'}
                        onValueChange={(value) => setFormData({ ...formData, departmentId: value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Department</SelectItem>
                          {departments.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="workLocation">Work Location</Label>
                    <Input
                      id="workLocation"
                      value={formData.workLocation || ''}
                      onChange={(e) => setFormData({ ...formData, workLocation: e.target.value })}
                      placeholder="Enter work location"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="annualLeaveDays">Annual Leave Days</Label>
                      <Input
                        id="annualLeaveDays"
                        type="number"
                        value={formData.annualLeaveDays || 20}
                        onChange={(e) => setFormData({ ...formData, annualLeaveDays: parseInt(e.target.value) })}
                        min="0"
                      />
                    </div>
                    <div>
                      <Label htmlFor="sickLeaveDays">Sick Leave Days</Label>
                      <Input
                        id="sickLeaveDays"
                        type="number"
                        value={formData.sickLeaveDays || 10}
                        onChange={(e) => setFormData({ ...formData, sickLeaveDays: parseInt(e.target.value) })}
                        min="0"
                      />
                    </div>
                    <div>
                      <Label htmlFor="personalLeaveDays">Personal Leave Days</Label>
                      <Input
                        id="personalLeaveDays"
                        type="number"
                        value={formData.personalLeaveDays || 5}
                        onChange={(e) => setFormData({ ...formData, personalLeaveDays: parseInt(e.target.value) })}
                        min="0"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Create Employee</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
        </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalEmployees}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Employees</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.activeEmployees}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">New Hires This Month</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.newHiresThisMonth}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Tenure (Years)</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.averageTenureYears?.toFixed(1) || '0.0'}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col space-y-4 sm:flex-row sm:space-y-0 sm:space-x-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search employees..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Department" />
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
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="terminated">Terminated</SelectItem>
                <SelectItem value="on_leave">On Leave</SelectItem>
              </SelectContent>
            </Select>
            <Select value={selectedJobLevel} onValueChange={setSelectedJobLevel}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Job Level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="intern">Intern</SelectItem>
                <SelectItem value="junior">Junior</SelectItem>
                <SelectItem value="senior">Senior</SelectItem>
                <SelectItem value="lead">Lead</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="director">Director</SelectItem>
                <SelectItem value="vp">VP</SelectItem>
                <SelectItem value="c_level">C-Level</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Employees Table */}
      <Card>
        <CardHeader>
          <CardTitle>Employees ({employees.length})</CardTitle>
          <CardDescription>
            Manage employee profiles and information
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTable
            columns={createColumns<Employee>([
              {
                key: 'employee',
                label: 'Employee',
                mobileOrder: 1,
                render: (employee) => (
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>
                        {employee.name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium">{employee.name}</div>
                      <div className="text-sm text-muted-foreground">{employee.email}</div>
                      {employee.employeeProfile?.employeeId && (
                        <div className="text-xs text-muted-foreground">ID: {employee.employeeProfile.employeeId}</div>
                      )}
                    </div>
                  </div>
                )
              },
              {
                key: 'title',
                label: 'Title',
                mobileOrder: 2,
                render: (employee) => (
                  <div>
                    <div className="font-medium">{employee.displayTitle}</div>
                    {employee.employeeProfile?.jobLevel && (
                      <div className="text-sm text-muted-foreground capitalize">
                        {employee.employeeProfile.jobLevel.replace('_', ' ')}
                      </div>
                    )}
                  </div>
                )
              },
              {
                key: 'department',
                label: 'Department',
                mobileOrder: 3,
                render: (employee) => (
                  <div>
                    <div>{employee.displayDepartment}</div>
                    {employee.managerName && (
                      <div className="text-sm text-muted-foreground">Manager: {employee.managerName}</div>
                    )}
                  </div>
                )
              },
              {
                key: 'status',
                label: 'Status',
                mobileOrder: 4,
                render: (employee) => getStatusBadge(employee.effectiveStatus)
              },
              {
                key: 'employment',
                label: 'Employment',
                mobileOrder: 5,
                render: (employee) => getEmploymentTypeBadge(employee.employeeProfile?.employmentType)
              },
              {
                key: 'reports',
                label: 'Reports',
                mobileOrder: 6,
                render: (employee) => (
                  <div className="text-sm">
                    {employee.directReportsCount > 0 ? (
                      <span className="font-medium">{employee.directReportsCount} reports</span>
                    ) : (
                      <span className="text-muted-foreground">No reports</span>
                    )}
                  </div>
                )
              },
              {
                key: 'leave',
                label: 'Leave',
                mobileOrder: 7,
                render: (employee) => (
                  employee.pendingLeaveRequests > 0 ? (
                    <Badge variant="outline">
                      {employee.pendingLeaveRequests} pending
                    </Badge>
                  ) : (
                    <span className="text-sm text-muted-foreground">None</span>
                  )
                )
              },
              ...(canManageEmployees ? [{
                key: 'actions',
                label: 'Actions',
                mobileOrder: 8,
                render: (employee: Employee) => (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>
                        <Eye className="mr-2 h-4 w-4" />
                        View Profile
                      </DropdownMenuItem>
                      {employee.hasEmployeeProfile && (
                        <>
                          <DropdownMenuItem
                            onClick={() => {
                              setSelectedEmployee(employee)
                              setFormData({
                                name: employee.name,
                                email: employee.email,
                                phone: employee.phone || '',
                                jobTitle: employee.employeeProfile?.jobTitle || '',
                                jobLevel: employee.employeeProfile?.jobLevel || 'junior',
                                employmentType: employee.employeeProfile?.employmentType || 'full_time',
                                departmentId: employee.employeeProfile?.departmentId || 'none',
                                workLocation: employee.employeeProfile?.workLocation || '',
                                annualLeaveDays: employee.employeeProfile?.annualLeaveDays || 20,
                                sickLeaveDays: employee.employeeProfile?.sickLeaveDays || 10,
                                personalLeaveDays: 5,
                                skills: employee.employeeProfile?.skills || [],
                                certifications: employee.employeeProfile?.certifications || [],
                                languages: employee.employeeProfile?.languages || []
                              })
                              setShowEditDialog(true)
                            }}
                          >
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Profile
                          </DropdownMenuItem>
                          <Separator />
                          <DropdownMenuItem
                            className="text-red-600"
                            onClick={() => handleTerminateEmployee(employee)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Terminate
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )
              }] : [])
            ])}
            data={employees}
            getRowKey={(employee) => employee.id}
            mobileCardTitle={(employee) => employee.name}
            mobileCardSubtitle={(employee) => employee.displayTitle}
            emptyMessage="No employees found matching your criteria"
          />
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Employee Profile</DialogTitle>
            <DialogDescription>
              Update employee profile information for {selectedEmployee?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-jobTitle">Job Title</Label>
                <Input
                  id="edit-jobTitle"
                  value={formData.jobTitle || ''}
                  onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                  placeholder="Enter job title"
                />
              </div>
              <div>
                <Label htmlFor="edit-jobLevel">Job Level</Label>
                <Select 
                  value={formData.jobLevel} 
                  onValueChange={(value) => setFormData({ ...formData, jobLevel: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="intern">Intern</SelectItem>
                    <SelectItem value="junior">Junior</SelectItem>
                    <SelectItem value="senior">Senior</SelectItem>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="director">Director</SelectItem>
                    <SelectItem value="vp">VP</SelectItem>
                    <SelectItem value="c_level">C-Level</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-employmentType">Employment Type</Label>
                <Select 
                  value={formData.employmentType} 
                  onValueChange={(value) => setFormData({ ...formData, employmentType: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full_time">Full Time</SelectItem>
                    <SelectItem value="part_time">Part Time</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                    <SelectItem value="intern">Intern</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-departmentId">Department</Label>
                <Select
                  value={formData.departmentId || 'none'}
                  onValueChange={(value) => setFormData({ ...formData, departmentId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Department</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="edit-workLocation">Work Location</Label>
              <Input
                id="edit-workLocation"
                value={formData.workLocation || ''}
                onChange={(e) => setFormData({ ...formData, workLocation: e.target.value })}
                placeholder="Enter work location"
              />
            </div>

            <div className="flex justify-end space-x-2">
              <Button type="button" variant="outline" onClick={() => setShowEditDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Update Profile</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}