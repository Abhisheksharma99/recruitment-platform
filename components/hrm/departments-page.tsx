"use client"

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { Plus, Search, Building2, Users, DollarSign, Trash2, Edit, MoreHorizontal, Eye, Network } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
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
 <div className={`border-l-2 border-border-subtle ${level > 0 ? 'ml-4' : ''}`}>
 <div className="flex items-center justify-between px-3 py-2.5 hover:bg-surface-subtle rounded-md transition-colors duration-150">
 <div className="flex-1">
 <div className="flex items-center space-x-3">
 <Building2 className="h-4 w-4 text-primary shrink-0" />
              <div>
 <h3 className="text-[13.5px] font-medium">{dept.name}</h3>
                {dept.description && (
 <p className="text-meta text-muted-foreground">{dept.description}</p>
                )}
 <div className="flex items-center flex-wrap gap-x-4 gap-y-0.5 mt-0.5">
 <div className="flex items-center space-x-1">
 <Users className="h-3.5 w-3.5 text-faint" />
 <span className="text-meta text-muted-foreground">
                      {dept.employeeCount || 0} employees
                    </span>
                  </div>
                  {dept.budget && (
 <div className="flex items-center space-x-1">
 <DollarSign className="h-3.5 w-3.5 text-faint" />
 <span className="text-meta text-muted-foreground">
                        ${dept.budget.toLocaleString()}
                      </span>
                    </div>
                  )}
                  {dept.headOfDepartmentName && (
 <div className="text-meta text-muted-foreground">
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

  // Avatar initials on rotating soft tints (no image assets)
  const avatarTints = [
    'bg-primary-soft text-primary',
    'bg-violet-soft text-violet',
    'bg-success-soft text-success',
    'bg-warning-soft text-warning',
  ]
  const getInitials = (name: string) =>
    name
      .split(' ')
      .map(part => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase()

  const maxHeadcount = Math.max(1, ...departments.map(d => d.employeeCount || 0))

  if (loading) {
    return (
 <div className="container mx-auto p-6 space-y-6">
 <Skeleton className="h-8 w-56" />
 <Skeleton className="h-24 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
 <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
 <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
 <h1 className="page-title">Departments</h1>
 <p className="text-meta text-muted-foreground mt-0.5">
            Manage organizational departments and hierarchy
          </p>
        </div>
 <div className="flex flex-wrap items-center gap-2">
          <Select value={viewMode} onValueChange={(value: 'list' | 'hierarchy') => setViewMode(value)}>
 <SelectTrigger className="w-[140px] h-8 text-[12.5px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="list">List View</SelectItem>
              <SelectItem value="hierarchy">Hierarchy View</SelectItem>
            </SelectContent>
          </Select>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]" asChild>
 <Link href="/ai/org-chart-builder">
 <Network className="mr-1.5 h-3.5 w-3.5" />
              Org chart
            </Link>
          </Button>
          {canManageDepartments && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
 <Button size="sm" className="h-8 text-[12.5px]">
 <Plus className="mr-1.5 h-3.5 w-3.5" />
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

      {/* KPI strip */}
      {stats && (
 <div className="rounded-lg border bg-card grid grid-cols-2 md:grid-cols-4 divide-x divide-border-subtle">
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Total departments</p>
 <p className="text-xl font-semibold mt-1">{stats.totalDepartments}</p>
 <p className="text-meta text-muted-foreground">across the organization</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Active</p>
 <p className="text-xl font-semibold mt-1">{stats.activeDepartments}</p>
 <p className="text-meta text-muted-foreground">currently operating</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Avg employees</p>
 <p className="text-xl font-semibold mt-1">{stats.averageEmployeesPerDepartment.toFixed(1)}</p>
 <p className="text-meta text-muted-foreground">per department</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Total budget</p>
 <p className="text-xl font-semibold mt-1">${stats.totalBudget.toLocaleString()}</p>
 <p className="text-meta text-muted-foreground">allocated annually</p>
          </div>
        </div>
      )}

      {/* Filters */}
 <div className="flex flex-col gap-2 sm:flex-row">
 <div className="flex-1">
 <div className="relative">
 <Search className="absolute left-2.5 top-2 h-4 w-4 text-faint" />
            <Input
              placeholder="Search departments..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
 className="pl-8 h-8 text-[12.5px] rounded-md"
            />
          </div>
        </div>
        {viewMode === 'list' && (
          <Select value={selectedParent} onValueChange={setSelectedParent}>
 <SelectTrigger className="w-[180px] h-8 text-[12.5px]">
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

      {/* Departments Display */}
      {/* TODO(design): growth bar, open roles and attrition % columns — no growth,
          requisition or attrition data is returned by /api/hrm/departments */}
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">
          {viewMode === 'hierarchy' ? 'Department hierarchy' : `Departments (${departments.length})`}
 <span className="text-meta text-muted-foreground font-normal ml-2">
            {viewMode === 'hierarchy'
              ? 'organizational structure and reporting lines'
              : 'manage departments and their information'
            }
          </span>
        </div>
 <CardContent className={viewMode === 'hierarchy' ? 'pt-4' : 'p-0'}>
          {viewMode === 'hierarchy' ? (
 <div className="space-y-1">
              {departmentHierarchy.length > 0 ? (
                departmentHierarchy.map((dept) => (
                  <DepartmentTreeItem key={dept.id} dept={dept} />
                ))
              ) : (
 <div className="text-center py-8">
 <Network className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No department hierarchy found</p>
 <p className="text-meta text-muted-foreground mt-1">
                    Assign parent departments to build the reporting structure.
                  </p>
                </div>
              )}
            </div>
          ) : (
 <div className="overflow-x-auto">
 <table className="w-full text-sm">
 <thead className="bg-surface-subtle">
                  <tr>
 <th className="table-header-micro text-faint text-left px-4 py-2">Department</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Head</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Headcount</th>
 <th className="table-header-micro text-faint text-right px-4 py-2">Budget</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Location</th>
 <th className="table-header-micro text-faint text-left px-4 py-2">Parent</th>
                    {canManageDepartments && (
 <th className="table-header-micro text-faint text-right px-4 py-2"><span className="sr-only">Actions</span></th>
                    )}
                  </tr>
                </thead>
 <tbody className="divide-y divide-border-subtle">
                  {departments.map((dept, index) => (
 <tr key={dept.id} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="px-4 py-2.5">
 <div className="flex items-center gap-2.5">
 <Building2 className="h-4 w-4 text-primary shrink-0" />
                          <div>
 <p className="font-medium leading-tight">{dept.name}</p>
                            {dept.description && (
 <p className="text-meta text-muted-foreground truncate max-w-[260px]">{dept.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
 <td className="px-4 py-2.5">
                        {dept.headOfDepartmentName ? (
 <div className="flex items-center gap-2">
 <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold shrink-0 ${avatarTints[index % avatarTints.length]}`}>
                              {getInitials(dept.headOfDepartmentName)}
                            </span>
 <span className="whitespace-nowrap">{dept.headOfDepartmentName}</span>
                          </div>
                        ) : (
 <span className="text-faint">—</span>
                        )}
                      </td>
 <td className="px-4 py-2.5">
 <div className="flex items-center gap-2">
 <span className="font-medium tabular-nums w-6 text-right">{dept.employeeCount || 0}</span>
 <div className="h-1.5 w-20 rounded-full bg-surface-subtle overflow-hidden shrink-0">
                            <div
 className="h-full rounded-full bg-primary"
                              style={{ width: `${((dept.employeeCount || 0) / maxHeadcount) * 100}%` }}
                            />
                          </div>
                        </div>
                      </td>
 <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {dept.budget ? `$${dept.budget.toLocaleString()}` : <span className="text-faint font-sans">—</span>}
                      </td>
 <td className="px-4 py-2.5 text-muted-foreground">{dept.location || <span className="text-faint">—</span>}</td>
 <td className="px-4 py-2.5 text-muted-foreground">{dept.parentDepartmentName || <span className="text-faint">—</span>}</td>
                      {canManageDepartments && (
 <td className="px-4 py-2.5 text-right">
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
 className="text-destructive"
                                onClick={() => handleDeleteDepartment(dept)}
                              >
 <Trash2 className="mr-2 h-4 w-4" />
                                Delete Department
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'list' && departments.length === 0 && (
 <div className="text-center py-10 px-4">
 <Building2 className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No departments found</p>
 <p className="text-meta text-muted-foreground mt-1">
                Nothing matches your search or filters. Try clearing them or create a department.
              </p>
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