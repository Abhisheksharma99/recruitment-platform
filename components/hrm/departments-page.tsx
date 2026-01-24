"use client"

import React, { useState, useEffect } from 'react'
import { Plus, Search, Building2, Users, DollarSign, Trash2, Edit, MoreHorizontal, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/use-toast'

interface Department {
  id: string
  name: string
  description?: string
  headOfDepartment?: string
  parentDepartment?: string
  budget?: number
  costCenter?: string
  location?: string
  tenantId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  headOfDepartmentName?: string
  parentDepartmentName?: string
  employeeCount?: number
  subDepartments?: Department[]
}

interface DepartmentStats {
  totalDepartments: number
  activeDepartments: number
  rootDepartments: number
  averageEmployeesPerDepartment: number
  totalBudget: number
}

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface CreateDepartmentData {
  name: string
  description?: string
  headOfDepartment?: string
  parentDepartment?: string
  budget?: number
  costCenter?: string
  location?: string
}

export default function DepartmentsPage() {
  const { toast } = useToast()
  const [departments, setDepartments] = useState<Department[]>([])
  const [departmentHierarchy, setDepartmentHierarchy] = useState<Department[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [stats, setStats] = useState<DepartmentStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedParent, setSelectedParent] = useState('all')
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [viewMode, setViewMode] = useState<'list' | 'hierarchy'>('list')

  // Form states
  const [formData, setFormData] = useState<CreateDepartmentData>({
    name: '',
    description: '',
    headOfDepartment: '',
    parentDepartment: '',
    budget: undefined,
    costCenter: '',
    location: ''
  })

  // Fetch departments
  const fetchDepartments = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        search: searchTerm,
        parent: selectedParent,
        includeStats: 'true',
        active: 'true'
      })

      const response = await fetch(`/api/hrm/departments?${params}`)
      if (!response.ok) throw new Error('Failed to fetch departments')
      
      const data = await response.json()
      setDepartments(data.departments || [])
      setDepartmentHierarchy(data.departmentHierarchy || [])
      setStats(data.stats)
      setCurrentUser(data.currentUser)
    } catch (error) {
      console.error('Error fetching departments:', error)
      toast({
        title: "Error",
        description: "Failed to fetch departments. Please try again.",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  // Fetch users for department heads
  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users?role=admin&role=recruiter')
      if (!response.ok) throw new Error('Failed to fetch users')
      
      const data = await response.json()
      setUsers(data.users || [])
    } catch (error) {
      console.error('Error fetching users:', error)
    }
  }

  useEffect(() => {
    fetchDepartments()
    fetchUsers()
  }, [searchTerm, selectedParent])

  // Create department
  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await fetch('/api/hrm/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create department')
      }

      toast({
        title: "Success",
        description: "Department created successfully"
      })
      
      setShowCreateDialog(false)
      setFormData({
        name: '',
        description: '',
        headOfDepartment: '',
        parentDepartment: '',
        budget: undefined,
        costCenter: '',
        location: ''
      })
      fetchDepartments()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  // Update department
  const handleUpdateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDepartment) return

    try {
      const response = await fetch(`/api/hrm/departments?id=${selectedDepartment.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to update department')
      }

      toast({
        title: "Success",
        description: "Department updated successfully"
      })
      
      setShowEditDialog(false)
      setSelectedDepartment(null)
      fetchDepartments()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  // Delete department
  const handleDeleteDepartment = async (department: Department) => {
    try {
      const response = await fetch(`/api/hrm/departments?id=${department.id}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Failed to delete department')
      }

      toast({
        title: "Success",
        description: "Department deleted successfully"
      })
      
      fetchDepartments()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      })
    }
  }

  // Render department tree (recursive component)
  const DepartmentTreeItem = ({ dept, level = 0 }: { dept: Department; level?: number }) => {
    const canManageDepartments = currentUser?.role === 'admin' || currentUser?.role === 'super_admin'

    return (
      <div className={`border-l-2 border-gray-200 ${level > 0 ? 'ml-4' : ''}`}>
        <div className="flex items-center justify-between p-4 hover:bg-gray-50 rounded-lg">
          <div className="flex-1">
            <div className="flex items-center space-x-3">
              <Building2 className="h-5 w-5 text-blue-600" />
              <div>
                <h3 className="font-medium">{dept.name}</h3>
                {dept.description && (
                  <p className="text-sm text-muted-foreground">{dept.description}</p>
                )}
                <div className="flex items-center space-x-4 mt-1">
                  <div className="flex items-center space-x-1">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      {dept.employeeCount || 0} employees
                    </span>
                  </div>
                  {dept.budget && (
                    <div className="flex items-center space-x-1">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">
                        ${dept.budget.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {dept.headOfDepartmentName && (
                    <div className="text-sm text-muted-foreground">
                      Head: {dept.headOfDepartmentName}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          
          {canManageDepartments && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem>
                  <Eye className="mr-2 h-4 w-4" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setSelectedDepartment(dept)
                    setFormData({
                      name: dept.name,
                      description: dept.description || '',
                      headOfDepartment: dept.headOfDepartment || '',
                      parentDepartment: dept.parentDepartment || '',
                      budget: dept.budget,
                      costCenter: dept.costCenter || '',
                      location: dept.location || ''
                    })
                    setShowEditDialog(true)
                  }}
                >
                  <Edit className="mr-2 h-4 w-4" />
                  Edit Department
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-red-600"
                  onClick={() => handleDeleteDepartment(dept)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Department
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        
        {dept.subDepartments && dept.subDepartments.length > 0 && (
          <div className="ml-4">
            {dept.subDepartments.map((subDept) => (
              <DepartmentTreeItem key={subDept.id} dept={subDept} level={level + 1} />
            ))}
          </div>
        )}
      </div>
    )
  }

  const canManageDepartments = currentUser?.role === 'admin' || currentUser?.role === 'super_admin'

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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Department Management</h1>
          <p className="text-muted-foreground">
            Manage organizational departments and hierarchy
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Select value={viewMode} onValueChange={(value: 'list' | 'hierarchy') => setViewMode(value)}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="list">List View</SelectItem>
              <SelectItem value="hierarchy">Hierarchy View</SelectItem>
            </SelectContent>
          </Select>
          {canManageDepartments && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Department
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Create Department</DialogTitle>
                  <DialogDescription>
                    Create a new department in your organization
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateDepartment} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">Department Name</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Enter department name"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="costCenter">Cost Center</Label>
                      <Input
                        id="costCenter"
                        value={formData.costCenter}
                        onChange={(e) => setFormData({ ...formData, costCenter: e.target.value })}
                        placeholder="Enter cost center"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Enter department description"
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="headOfDepartment">Head of Department</Label>
                      <Select
                        value={formData.headOfDepartment || "none"}
                        onValueChange={(value) => setFormData({ ...formData, headOfDepartment: value === "none" ? "" : value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select head of department" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Head Assigned</SelectItem>
                          {users.map((user) => (
                            <SelectItem key={user.id} value={user.id}>
                              {user.name} ({user.email})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="parentDepartment">Parent Department</Label>
                      <Select
                        value={formData.parentDepartment || "none"}
                        onValueChange={(value) => setFormData({ ...formData, parentDepartment: value === "none" ? "" : value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select parent department" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Parent (Root Department)</SelectItem>
                          {departments.map((dept) => (
                            <SelectItem key={dept.id} value={dept.id}>
                              {dept.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="budget">Budget</Label>
                      <Input
                        id="budget"
                        type="number"
                        value={formData.budget || ''}
                        onChange={(e) => setFormData({ ...formData, budget: parseFloat(e.target.value) || undefined })}
                        placeholder="Enter budget amount"
                        min="0"
                        step="0.01"
                      />
                    </div>
                    <div>
                      <Label htmlFor="location">Location</Label>
                      <Input
                        id="location"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        placeholder="Enter location"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                      Cancel
                    </Button>
                    <Button type="submit">Create Department</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Departments</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalDepartments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Departments</CardTitle>
              <Building2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.activeDepartments}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Employees</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.averageEmployeesPerDepartment.toFixed(1)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Budget</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats.totalBudget.toLocaleString()}</div>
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
                  placeholder="Search departments..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            {viewMode === 'list' && (
              <Select value={selectedParent} onValueChange={setSelectedParent}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Parent Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  <SelectItem value="root">Root Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Departments Display */}
      <Card>
        <CardHeader>
          <CardTitle>
            {viewMode === 'hierarchy' ? 'Department Hierarchy' : `Departments (${departments.length})`}
          </CardTitle>
          <CardDescription>
            {viewMode === 'hierarchy' 
              ? 'Organizational structure and reporting lines'
              : 'Manage departments and their information'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {viewMode === 'hierarchy' ? (
            <div className="space-y-2">
              {departmentHierarchy.length > 0 ? (
                departmentHierarchy.map((dept) => (
                  <DepartmentTreeItem key={dept.id} dept={dept} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  No department hierarchy found
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {departments.map((dept) => (
                <Card key={dept.id} className="relative">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-2">
                        <Building2 className="h-5 w-5 text-blue-600" />
                        <CardTitle className="text-lg">{dept.name}</CardTitle>
                      </div>
                      {canManageDepartments && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedDepartment(dept)
                                setFormData({
                                  name: dept.name,
                                  description: dept.description || '',
                                  headOfDepartment: dept.headOfDepartment || '',
                                  parentDepartment: dept.parentDepartment || '',
                                  budget: dept.budget,
                                  costCenter: dept.costCenter || '',
                                  location: dept.location || ''
                                })
                                setShowEditDialog(true)
                              }}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              Edit Department
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => handleDeleteDepartment(dept)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete Department
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                    {dept.description && (
                      <CardDescription>{dept.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Employees</span>
                        <Badge variant="outline">{dept.employeeCount || 0}</Badge>
                      </div>
                      {dept.headOfDepartmentName && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Head</span>
                          <span className="font-medium">{dept.headOfDepartmentName}</span>
                        </div>
                      )}
                      {dept.budget && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Budget</span>
                          <span className="font-medium">${dept.budget.toLocaleString()}</span>
                        </div>
                      )}
                      {dept.location && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Location</span>
                          <span className="font-medium">{dept.location}</span>
                        </div>
                      )}
                      {dept.parentDepartmentName && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Parent</span>
                          <span className="font-medium">{dept.parentDepartmentName}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          
          {departments.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              No departments found matching your criteria
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
            <DialogDescription>
              Update department information for {selectedDepartment?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateDepartment} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-name">Department Name</Label>
                <Input
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter department name"
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit-costCenter">Cost Center</Label>
                <Input
                  id="edit-costCenter"
                  value={formData.costCenter}
                  onChange={(e) => setFormData({ ...formData, costCenter: e.target.value })}
                  placeholder="Enter cost center"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter department description"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-headOfDepartment">Head of Department</Label>
                <Select 
                  value={formData.headOfDepartment || "none"}
                  onValueChange={(value) => setFormData({ ...formData, headOfDepartment: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select head of department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Head Assigned</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name} ({user.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-parentDepartment">Parent Department</Label>
                <Select
                  value={formData.parentDepartment || "none"}
                  onValueChange={(value) => setFormData({ ...formData, parentDepartment: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select parent department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Parent (Root Department)</SelectItem>
                    {departments
                      .filter(dept => dept.id !== selectedDepartment?.id) // Prevent self-reference
                      .map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-budget">Budget</Label>
                <Input
                  id="edit-budget"
                  type="number"
                  value={formData.budget || ''}
                  onChange={(e) => setFormData({ ...formData, budget: parseFloat(e.target.value) || undefined })}
                  placeholder="Enter budget amount"
                  min="0"
                  step="0.01"
                />
              </div>
              <div>
                <Label htmlFor="edit-location">Location</Label>
                <Input
                  id="edit-location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Enter location"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2">
              <Button type="button" variant="outline" onClick={() => setShowEditDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Update Department</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}