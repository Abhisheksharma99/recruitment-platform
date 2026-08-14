"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Building2,
  Users,
  DollarSign,
  CheckCircle,
  BarChart3,
  Activity,
  UserPlus,
  Key,
  Search,
  MoreHorizontal,
  Eye,
  EyeOff,
  Shield,
  User,
  Building,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  X,
  Trash2,
  UserCheck,
  UserX,
  Ban
} from "lucide-react"
import Link from "next/link"
import { useSuperAdminStats, useCreateTenant, useCreateSuperAdminUser } from "@/hooks/use-super-admin"
import { useUsers } from "@/hooks/use-users"

interface PlatformStats {
  totalTenants: number
  activeTenants: number
  suspendedTenants: number
  totalUsers: number
  totalJobs: number
  totalTests: number
  monthlyRevenue: number
  revenueGrowth: number
}

interface Tenant {
  id: string
  companyName: string
  subscriptionStatus: string
  plan: string
  usage: {
    activeUsers: number
    jobsPosted: number
    testsAssigned: number
  }
  billing: {
    monthlyPrice: number
    paymentStatus: string
  }
}

interface User {
  id: string
  email: string
  name: string
  role: string
  status: string
  isActive: boolean
  lastLogin: string | null
  createdAt: string
  tenantId: string | null
  companyId: string | null
  companyName: string | null
}

interface Company {
  id: string
  name: string
}

interface CreateUserData {
  email: string
  name: string
  role: 'admin' | 'recruiter' | 'candidate'
  tenantId?: string
  companyId?: string
  phone?: string
  location?: string
  department?: string
  title?: string
}

export function SuperAdminDashboard() {
  // TanStack Query hooks
  const { data: stats, isLoading: statsLoading } = useSuperAdminStats()
  const { data: usersData, isLoading: usersLoading } = useUsers()
  const createUserMutation = useCreateSuperAdminUser()
  
  // Extract data with fallbacks
  const users = usersData?.users || []
  const recentTenants: Tenant[] = [] // We'll get this from stats or separate query if needed
  const companies: Company[] = [] // We'll need to add this to a hook if needed
  
  const loading = statsLoading || usersLoading
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedRole, setSelectedRole] = useState("all")
  const [selectedCompany, setSelectedCompany] = useState("all")
  
  // Add User Modal State
  const [showAddUserModal, setShowAddUserModal] = useState(false)
  const [addUserLoading, setAddUserLoading] = useState(false)
  const [addUserError, setAddUserError] = useState("")
  const [addUserSuccess, setAddUserSuccess] = useState(false)
  const [createdUser, setCreatedUser] = useState<any>(null)
  
  const [formData, setFormData] = useState<CreateUserData>({
    email: "",
    name: "",
    role: "candidate",
    tenantId: "",
    companyId: "",
    phone: "",
    location: "",
    department: "",
    title: ""
  })

  // Password Change Modal State
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false)
  const [passwordError, setPasswordError] = useState("")
  const [showEditUserModal,setShowEditUserModal] = useState(false);
  const [showUserActivityModal, setShowUserActivityModal] = useState(false)

  // Delete confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)

  // Status change loading
  const [statusChangeLoading, setStatusChangeLoading] = useState(false)

  const [passwordStrength, setPasswordStrength] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  })


  const handleInputChange = (field: keyof CreateUserData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
    setAddUserError("")
  }

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const handleAddUser = async () => {
    setAddUserLoading(true)
    setAddUserError("")

    if (!formData.email || !formData.name || !formData.role) {
      setAddUserError("Email, name, and role are required")
      setAddUserLoading(false)
      return
    }

    if (!validateEmail(formData.email)) {
      setAddUserError("Please enter a valid email address")
      setAddUserLoading(false)
      return
    }

    try {
      const response = await fetch('/api/super-admin/create-user', {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (response.ok) {
        setAddUserSuccess(true)
        setCreatedUser(data.user)
        
        // Refresh data
        await refreshData()
        
        // Reset form
        setFormData({
          email: "",
          name: "",
          role: "candidate",
          tenantId: "",
          companyId: "",
          phone: "",
          location: "",
          department: "",
          title: ""
        })
      } else {
        setAddUserError(data.error || "Failed to create user")
      }
    } catch (error) {
      console.error('Create user error:', error)
      setAddUserError("Failed to create user. Please try again.")
    } finally {
      setAddUserLoading(false)
    }
  }

  const updatePasswordStrength = (password: string) => {
    setPasswordStrength({
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /\d/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password)
    })
  }

  const handleNewPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const password = e.target.value
    setNewPassword(password)
    updatePasswordStrength(password)
    setPasswordError("")
  }

  const isPasswordValid = Object.values(passwordStrength).every(Boolean)

  const openPasswordChangeModal = (user: User) => {
    setSelectedUser(user)
    setShowPasswordModal(true)
    setNewPassword("")
    setConfirmPassword("")
    setPasswordError("")
    setPasswordStrength({
      length: false,
      uppercase: false,
      lowercase: false,
      number: false,
      special: false
    })
  }

  const openEditUserModal = (user: User) => {
    setSelectedUser(user)
    setFormData({
      email: user.email,
      name: user.name,
      role: user.role as 'admin' | 'recruiter' | 'candidate',
      tenantId: user.tenantId || "",
      companyId: user.companyId || "",
      phone: "",
      location: "",
      department: "",
      title: ""
    })
    setShowEditUserModal(true)
  }

  const handleEditUser = async () => {
    if (!selectedUser) return

    setAddUserLoading(true)
    setAddUserError("")

    try {
      const response = await fetch(`/api/users/${selectedUser.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (response.ok) {
        // Refresh data
        await refreshData()
        
        setShowEditUserModal(false)
        setSelectedUser(null)
      } else {
        setAddUserError(data.error || "Failed to update user")
      }
    } catch (error) {
      console.error('Update user error:', error)
      setAddUserError("Failed to update user. Please try again.")
    } finally {
      setAddUserLoading(false)
    }
  }

  const openUserActivityModal = (user: User) => {
    setSelectedUser(user)
    setShowUserActivityModal(true)
  }

  // Handle delete user
  const handleDeleteUser = async () => {
    if (!selectedUser) return

    setDeleteLoading(true)

    try {
      const response = await fetch(`/api/users/${selectedUser.id}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()

      if (response.ok) {
        // Refresh data after successful deletion
        await refreshData()
        setDeleteModalOpen(false)
        setSelectedUser(null)
      } else {
        setAddUserError(data.error || "Failed to delete user")
      }
    } catch (error) {
      console.error('Delete user error:', error)
      setAddUserError("Failed to delete user. Please try again.")
    } finally {
      setDeleteLoading(false)
    }
  }

  // Handle status change (activate/deactivate/suspend)
  const handleStatusChange = async (user: User, newStatus: string, isActive: boolean) => {
    setStatusChangeLoading(true)

    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          status: newStatus,
          isActive: isActive
        })
      })

      const data = await response.json()

      if (response.ok) {
        // Refresh data after successful status change
        await refreshData()
      } else {
        setAddUserError(data.error || "Failed to update user status")
      }
    } catch (error) {
      console.error('Status change error:', error)
      setAddUserError("Failed to update user status. Please try again.")
    } finally {
      setStatusChangeLoading(false)
    }
  }

  // Open delete confirmation modal
  const openDeleteModal = (user: User) => {
    setSelectedUser(user)
    setDeleteModalOpen(true)
  }

  const handlePasswordChange = async () => {
    if (!selectedUser) return

    setPasswordChangeLoading(true)
    setPasswordError("")

    if (!newPassword || !confirmPassword) {
      setPasswordError("Both password fields are required")
      setPasswordChangeLoading(false)
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match")
      setPasswordChangeLoading(false)
      return
    }

    if (!isPasswordValid) {
      setPasswordError("Please ensure password meets all requirements")
      setPasswordChangeLoading(false)
      return
    }

    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          newPassword,
          confirmPassword
        })
      })

      const data = await response.json()

      if (response.ok) {
        setShowPasswordModal(false)
        setSelectedUser(null)
        setNewPassword("")
        setConfirmPassword("")
        setPasswordStrength({
          length: false,
          uppercase: false,
          lowercase: false,
          number: false,
          special: false
        })
      } else {
        setPasswordError(data.error || "Failed to change password")
      }
    } catch (error) {
      console.error('Password change error:', error)
      setPasswordError("Failed to change password. Please try again.")
    } finally {
      setPasswordChangeLoading(false)
    }
  }

  // FIXED: Added defensive programming to ensure users is always an array
  const filteredUsers = Array.isArray(users) ? users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = selectedRole === "all" || user.role === selectedRole
    const matchesCompany = selectedCompany === "all" || user.companyId === selectedCompany
    return matchesSearch && matchesRole && matchesCompany
  }) : []

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <StatusBadge tone="success" label="Active" />
      case "trial":
        return <StatusBadge tone="accent" label="Trial" />
      case "suspended":
        return <StatusBadge tone="danger" label="Suspended" />
      default:
        return <StatusBadge tone="neutral" label={status} />
    }
  }

  const getPlanBadge = (plan: string) => {
    const tones = {
      free: "neutral",
      pro: "accent",
      enterprise: "violet",
    } as const
    const label = plan.charAt(0).toUpperCase() + plan.slice(1)
    return <StatusBadge tone={tones[plan as keyof typeof tones] || "neutral"} label={label} />
  }

  const getRoleBadge = (role: string) => {
    const tones = {
      admin: "danger",
      recruiter: "accent",
      candidate: "success",
      super_admin: "violet",
    } as const
    return (
      <StatusBadge
        tone={tones[role as keyof typeof tones] || "neutral"}
        label={role === 'super_admin' ? 'Super Admin' : role.charAt(0).toUpperCase() + role.slice(1)}
      />
    )
  }

  const getStatusBadgeForUser = (status: string, isActive: boolean) => {
    if (!isActive) {
      return <StatusBadge tone="neutral" label="Inactive" />
    }

    switch (status.toLowerCase()) {
      case "active":
        return <StatusBadge tone="success" label="Active" />
      case "suspended":
        return <StatusBadge tone="warning" label="Suspended" />
      case "applied":
        return <StatusBadge tone="accent" label="Applied" />
      case "interviewed":
        return <StatusBadge tone="violet" label="Interviewed" />
      case "hired":
        return <StatusBadge tone="success" label="Hired" />
      default:
        return <StatusBadge tone="neutral" label={status} />
    }
  }

  const getCompanyBadge = (companyName: string | null) => {
    if (!companyName) {
 return <span className="text-meta text-faint">No company</span>
    }
    return (
 <span className="inline-flex items-center gap-1 text-meta text-muted-foreground">
 <Building className="h-3 w-3" />
        {companyName}
      </span>
    )
  }

  if (loading) {
    return (
 <div className="min-h-screen bg-background">
 <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
 <div className="space-y-2">
 <Skeleton className="h-6 w-64" />
 <Skeleton className="h-4 w-96" />
          </div>
 <Skeleton className="h-24 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
        </main>
      </div>
    )
  }

  return (
 <div className="min-h-screen bg-background">
 <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
 <div className="space-y-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
 <h1 className="page-title text-foreground">Super Admin Dashboard</h1>
 <p className="text-meta text-muted-foreground mt-0.5">Monitor and manage your multi-tenant recruitment platform</p>
            </div>
 <div className="flex flex-wrap items-center gap-2">
              <ResponsiveModal open={showAddUserModal} onOpenChange={setShowAddUserModal}>
                <ResponsiveModalTrigger asChild>
 <Button className="h-8 text-[12.5px]">
 <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                    Add New User
                  </Button>
                </ResponsiveModalTrigger>
 <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <ResponsiveModalHeader>
                    <ResponsiveModalTitle>Add New User</ResponsiveModalTitle>
                    <ResponsiveModalDescription>
                      Create a new user account with default password
                    </ResponsiveModalDescription>
                  </ResponsiveModalHeader>
                  {addUserSuccess && createdUser ? (
 <div className="space-y-6">
 <Alert className="border-success/20 bg-success-soft">
 <CheckCircle className="h-4 w-4 text-success" />
 <AlertDescription className="text-success">
                          User created successfully! Default password: Welcome2025!
                        </AlertDescription>
                      </Alert>
 <div className="bg-card rounded-lg p-4 border">
 <h3 className="font-medium mb-2">User Details</h3>
 <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <Label>Name</Label>
 <p className="font-medium">{createdUser.name}</p>
                          </div>
                          <div>
                            <Label>Email</Label>
 <p className="font-medium">{createdUser.email}</p>
                          </div>
                        </div>
                      </div>
                      <Button onClick={() => {
                        setAddUserSuccess(false)
                        setCreatedUser(null)
                      }}>
                        Create Another User
                      </Button>
                    </div>
                  ) : (
 <div className="space-y-6">
                      {addUserError && (
                        <Alert variant="destructive">
 <AlertCircle className="h-4 w-4" />
                          <AlertDescription>{addUserError}</AlertDescription>
                        </Alert>
                      )}

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
                          <Label htmlFor="name">
 <User className="h-4 w-4 inline mr-1" />
                            Full Name *
                          </Label>
                          <Input
                            id="name"
                            value={formData.name}
                            onChange={(e) => handleInputChange('name', e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleAddUser()}
                            placeholder="John Doe"
                            required
                          />
                        </div>
 <div className="space-y-2">
                          <Label htmlFor="email">
 <Mail className="h-4 w-4 inline mr-1" />
                            Email Address *
                          </Label>
                          <Input
                            id="email"
                            type="email"
                            value={formData.email}
                            onChange={(e) => handleInputChange('email', e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleAddUser()}
                            placeholder="john.doe@company.com"
                            required
                          />
                        </div>
                      </div>

 <div className="space-y-2">
                        <Label htmlFor="role">
 <Shield className="h-4 w-4 inline mr-1" />
                          Role *
                        </Label>
                        <select
                          id="role"
                          value={formData.role}
                          onChange={(e) => handleInputChange('role', e.target.value as 'admin' | 'recruiter' | 'candidate')}
 className="w-full h-10 px-3 rounded-md border border-input bg-background"
                          required
                        >
                          <option value="candidate">Candidate</option>
                          <option value="recruiter">Recruiter</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
                          <Label htmlFor="phone">
 <Phone className="h-4 w-4 inline mr-1" />
                            Phone Number
                          </Label>
                          <Input
                            id="phone"
                            type="tel"
                            value={formData.phone}
                            onChange={(e) => handleInputChange('phone', e.target.value)}
                            placeholder="+1 (555) 123-4567"
                          />
                        </div>
 <div className="space-y-2">
                          <Label htmlFor="location">
 <MapPin className="h-4 w-4 inline mr-1" />
                            Location
                          </Label>
                          <Input
                            id="location"
                            value={formData.location}
                            onChange={(e) => handleInputChange('location', e.target.value)}
                            placeholder="San Francisco, CA"
                          />
                        </div>
                      </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
                          <Label htmlFor="tenantId">
 <Building className="h-4 w-4 inline mr-1" />
                            Tenant ID
                          </Label>
                          <Input
                            id="tenantId"
                            value={formData.tenantId}
                            onChange={(e) => handleInputChange('tenantId', e.target.value)}
                            placeholder="tech-company"
                          />
                        </div>
 <div className="space-y-2">
                          <Label htmlFor="title">
 <Briefcase className="h-4 w-4 inline mr-1" />
                            Job Title
                          </Label>
                          <Input
                            id="title"
                            value={formData.title}
                            onChange={(e) => handleInputChange('title', e.target.value)}
                            placeholder="Software Engineer"
                          />
                        </div>
                      </div>

 <div className="p-4 bg-primary-soft rounded-lg border border-primary-soft-border">
 <h3 className="font-medium text-primary mb-2 text-[13px]">
 <Shield className="h-4 w-4 inline mr-1" />
                          Default Password
                        </h3>
 <p className="text-sm text-primary/90">
 The user will be created with password: <code className="bg-primary/10 px-2 py-1 rounded-[5px]">Welcome2025!</code>
                        </p>
                      </div>

                      <Button 
                        onClick={handleAddUser}
 className="w-full" 
                        disabled={addUserLoading}
                      >
 {addUserLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {addUserLoading ? "Creating User..." : "Create User Account"}
                      </Button>
                    </div>
                  )}
                </ResponsiveModalContent>
              </ResponsiveModal>
              <Button variant="outline" asChild className="h-8 text-[12.5px]">
                <Link href="/super-admin/tenants">Manage Tenants</Link>
              </Button>
              <Button variant="outline" asChild className="h-8 text-[12.5px]">
                <Link href="/super-admin/audit-logs">View Audit Logs</Link>
              </Button>
            </div>
          </div>

 <Tabs defaultValue="overview" className="space-y-6">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="users">User Management</TabsTrigger>
              <TabsTrigger value="tenants">Tenant Activity</TabsTrigger>
            </TabsList>

 <TabsContent value="overview" className="space-y-6">
              {/* Platform KPI strip */}
              {/* TODO(design): churn % cell — no churn metric in SuperAdminStats yet */}
 <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-px rounded-lg border bg-border-subtle overflow-hidden">
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Tenants</p>
 <p className="text-xl font-semibold text-foreground mt-1">{stats?.totalTenants}</p>
 <p className="text-meta text-muted-foreground">platform-wide</p>
                </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Active</p>
 <p className="text-xl font-semibold text-foreground mt-1">{stats?.activeTenants || 0}</p>
 <p className="text-meta text-muted-foreground">tenants in good standing</p>
                </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Users</p>
 <p className="text-xl font-semibold text-foreground mt-1">{stats?.totalUsers}</p>
 <p className="text-meta text-muted-foreground">across all tenants</p>
                </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">MRR</p>
 <p className="text-xl font-semibold text-foreground mt-1">${stats?.monthlyRevenue}</p>
 <p className="text-meta text-success">+{stats?.revenueGrowth}% vs last month</p>
                </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Trials</p>
 <p className="text-xl font-semibold text-foreground mt-1">
                    {recentTenants.filter((t) => t.subscriptionStatus === "trial").length}
                  </p>
 <p className="text-meta text-muted-foreground">in trial period</p>
                </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Suspended</p>
 <p className="text-xl font-semibold text-foreground mt-1">{stats?.suspendedTenants || 0}</p>
 <p className="text-meta text-muted-foreground">need attention</p>
                </div>
              </div>

              {/* Quick Actions */}
 <div className="flex flex-wrap gap-2">
 <Button variant="outline" asChild className="h-8 text-[12.5px]">
 <Link href="/super-admin/tenants/new">
 <Building2 className="h-3.5 w-3.5 mr-1.5" />
                    Add New Tenant
                  </Link>
                </Button>
 <Button variant="outline" asChild className="h-8 text-[12.5px]">
 <Link href="/super-admin/subscriptions">
 <DollarSign className="h-3.5 w-3.5 mr-1.5" />
                    Manage Subscriptions
                  </Link>
                </Button>
 <Button variant="outline" asChild className="h-8 text-[12.5px]">
 <Link href="/super-admin/analytics">
 <BarChart3 className="h-3.5 w-3.5 mr-1.5" />
                    View Analytics
                  </Link>
                </Button>
 <Button variant="outline" asChild className="h-8 text-[12.5px]">
 <Link href="/super-admin/audit-logs">
 <Activity className="h-3.5 w-3.5 mr-1.5" />
                    Audit Logs
                  </Link>
                </Button>
              </div>
            </TabsContent>

 <TabsContent value="users" className="space-y-6">
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5 flex items-center justify-between">
                  <span>User Management ({filteredUsers.length})</span>
 <span className="text-meta font-normal text-muted-foreground hidden sm:inline">Accounts, passwords, and access</span>
                </div>
 <CardContent className="p-0">
                  {/* User Filters */}
 <div className="flex flex-col sm:flex-row gap-3 px-4 py-3 border-b border-border-subtle">
 <div className="flex-1">
 <div className="relative">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Search users by name or email..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
 className="pl-10"
                        />
                      </div>
                    </div>
 <div className="sm:w-48">
                      <select
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value)}
 className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      >
                        <option value="all">All Roles</option>
                        <option value="admin">Admin</option>
                        <option value="recruiter">Recruiter</option>
                        <option value="candidate">Candidate</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </div>
 <div className="sm:w-48">
                      <select
                        value={selectedCompany}
                        onChange={(e) => setSelectedCompany(e.target.value)}
 className="w-full h-10 px-3 rounded-md border border-input bg-background"
                      >
                        <option value="all">All Companies</option>
                        {companies.map((company) => (
                          <option key={company.id} value={company.id}>
                            {company.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Filter Summary */}
                  {(selectedRole !== "all" || selectedCompany !== "all" || searchTerm) && (
 <div className="px-4 py-2 border-b border-border-subtle flex items-center gap-2 text-meta text-muted-foreground flex-wrap">
                      <span>Active filters:</span>
                      {searchTerm && (
 <Badge variant="secondary" className="text-xs">
                          Search: "{searchTerm}"
                        </Badge>
                      )}
                      {selectedRole !== "all" && (
 <Badge variant="secondary" className="text-xs">
                          Role: {selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)}
                        </Badge>
                      )}
                      {selectedCompany !== "all" && (
 <Badge variant="secondary" className="text-xs">
                          Company: {companies.find(c => c.id === selectedCompany)?.name || "Unknown"}
                        </Badge>
                      )}
                      <Button 
                        variant="ghost" 
                        size="sm" 
 className="h-6 px-2 text-xs"
                        onClick={() => {
                          setSearchTerm("")
                          setSelectedRole("all")
                          setSelectedCompany("all")
                        }}
                      >
                        Clear all
                      </Button>
                    </div>
                  )}

                  {/* Users List */}
 <div className="divide-y divide-border-subtle">
                    {filteredUsers.map((user) => (
 <div key={user.id} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150">
 <div className="flex items-center gap-3 min-w-0">
 <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
                            user.role === 'super_admin' ? 'bg-violet-soft text-violet'
                              : user.role === 'admin' ? 'bg-destructive-soft text-destructive'
                              : user.role === 'recruiter' ? 'bg-primary-soft text-primary'
                              : 'bg-success-soft text-success'
                          }`}>
                            {(user.name.charAt(0) + (user.name.split(" ")[1]?.charAt(0) ?? "")).toUpperCase()}
                          </div>
 <div className="min-w-0">
 <h3 className="text-[13px] font-medium text-foreground truncate">{user.name}</h3>
 <p className="text-meta text-muted-foreground truncate">{user.email}</p>
 <div className="flex items-center mt-1 flex-wrap gap-1.5">
                              {getRoleBadge(user.role)}
                              {getStatusBadgeForUser(user.status, user.isActive)}
                              {getCompanyBadge(user.companyName)}
                            </div>
                          </div>
                        </div>

 <div className="flex items-center gap-3 shrink-0">
 <div className="text-right hidden md:block">
 <p className="text-meta text-foreground">
                              {user.lastLogin
                                ? `Last login: ${new Date(user.lastLogin).toLocaleDateString()}`
                                : "Never logged in"
                              }
                            </p>
 <p className="text-meta text-faint">
                              Created: {new Date(user.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
 <Button variant="ghost" size="sm" disabled={statusChangeLoading} className="h-8 w-8 p-0">
 <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
 <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem 
                                onClick={() => openPasswordChangeModal(user)}
 className="flex items-center space-x-2"
                              >
 <Key className="h-4 w-4" />
                                <span>Change Password</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => openEditUserModal(user)}
 className="flex items-center space-x-2"
                              >
 <User className="h-4 w-4" />
                                <span>Edit Profile</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => openUserActivityModal(user)}
 className="flex items-center space-x-2"
                              >
 <Calendar className="h-4 w-4" />
                                <span>View Activity</span>
                              </DropdownMenuItem>
                              
                              {/* Status Actions */}
                              {user.isActive ? (
                                <>
                                  <DropdownMenuItem 
                                    onClick={() => handleStatusChange(user, 'suspended', false)}
 className="flex items-center space-x-2 text-warning"
                                    disabled={statusChangeLoading}
                                  >
 <Ban className="h-4 w-4" />
                                    <span>Suspend User</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    onClick={() => handleStatusChange(user, 'inactive', false)}
 className="flex items-center space-x-2 text-warning"
                                    disabled={statusChangeLoading}
                                  >
 <UserX className="h-4 w-4" />
                                    <span>Deactivate User</span>
                                  </DropdownMenuItem>
                                </>
                              ) : (
                                <DropdownMenuItem 
                                  onClick={() => handleStatusChange(user, 'active', true)}
 className="flex items-center space-x-2 text-success"
                                  disabled={statusChangeLoading}
                                >
 <UserCheck className="h-4 w-4" />
                                  <span>Activate User</span>
                                </DropdownMenuItem>
                              )}
                              
                              {/* Delete Action */}
                              <DropdownMenuItem 
                                onClick={() => openDeleteModal(user)}
 className="flex items-center space-x-2 text-destructive focus:text-destructive"
                                disabled={statusChangeLoading}
                              >
 <Trash2 className="h-4 w-4" />
                                <span>Delete User</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                    
                    {filteredUsers.length === 0 && (
 <div className="text-center py-12 px-4">
 <Users className="h-8 w-8 text-faint mx-auto mb-3" />
 <h3 className="text-[13px] font-medium text-foreground mb-1">No users found</h3>
 <p className="text-meta text-muted-foreground mb-3">
                          {searchTerm ? "Try adjusting your search terms" : "No users match the selected filters"}
                        </p>
                        <Button
                          variant="outline"
 className="h-8 text-[12.5px]"
                          onClick={() => {
                            setSearchTerm("")
                            setSelectedRole("all")
                            setSelectedCompany("all")
                          }}
                        >
                          Clear filters
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

 <TabsContent value="tenants" className="space-y-6">
              {/* Recent Tenants */}
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">Recent Tenant Activity</div>
 <CardContent className="p-0">
 <div className="divide-y divide-border-subtle">
                    {recentTenants.map((tenant) => (
 <div key={tenant.id} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150">
 <div className="flex items-center gap-3 min-w-0">
 <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center text-[11px] font-semibold shrink-0">
                            {tenant.companyName.charAt(0).toUpperCase()}
                          </div>
 <div className="min-w-0">
 <h3 className="text-[13px] font-medium text-foreground truncate">{tenant.companyName}</h3>
 <div className="flex items-center gap-1.5 text-meta text-muted-foreground">
                              <span>{tenant.usage.activeUsers} users</span>
                              <span>·</span>
                              <span>{tenant.usage.jobsPosted} jobs</span>
                              <span>·</span>
                              <span>{tenant.usage.testsAssigned} tests</span>
                            </div>
                          </div>
                        </div>
 <div className="flex items-center gap-3 shrink-0">
                          {getStatusBadge(tenant.subscriptionStatus)}
                          {getPlanBadge(tenant.plan)}
 <div className="text-right">
 <p className="text-[13px] font-medium text-foreground">${tenant.billing.monthlyPrice}/mo</p>
 <p className="text-meta text-muted-foreground">{tenant.billing.paymentStatus}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                    {recentTenants.length === 0 && (
 <div className="text-center py-12 px-4">
 <Building2 className="h-8 w-8 text-faint mx-auto mb-3" />
 <h3 className="text-[13px] font-medium text-foreground mb-1">No recent tenant activity</h3>
 <p className="text-meta text-muted-foreground mb-3">New registrations and status changes will appear here.</p>
 <Button variant="outline" asChild className="h-8 text-[12.5px]">
                          <Link href="/super-admin/tenants">View All Tenants</Link>
                        </Button>
                      </div>
                    )}
                  </div>
                  {recentTenants.length > 0 && (
 <div className="border-t border-border-subtle px-4 py-2.5 text-center">
 <Button variant="outline" asChild className="h-8 text-[12.5px]">
                        <Link href="/super-admin/tenants">View All Tenants</Link>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Password Change Modal */}
          <ResponsiveModal open={showPasswordModal} onOpenChange={setShowPasswordModal}>
 <ResponsiveModalContent className="sm:max-w-md">
              <ResponsiveModalHeader>
 <ResponsiveModalTitle className="flex items-center space-x-2">
 <Key className="h-5 w-5" />
                  <span>Change Password</span>
                </ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  Set a new password for {selectedUser?.name} ({selectedUser?.email})
                </ResponsiveModalDescription>
              </ResponsiveModalHeader>
              
 <div className="space-y-6">
                {passwordError && (
                  <Alert variant="destructive">
 <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{passwordError}</AlertDescription>
                  </Alert>
                )}

 <div className="space-y-4">
 <div className="space-y-2">
 <Label htmlFor="newPassword" className="text-sm font-medium">
                      New Password
                    </Label>
 <div className="relative">
                      <Input
                        id="newPassword"
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={handleNewPasswordChange}
                        placeholder="Enter new password"
 className="pr-10"
                        disabled={passwordChangeLoading}
                      />
                      <button
                        type="button"
 className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        disabled={passwordChangeLoading}
                      >
                        {showNewPassword ? (
 <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
 <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                    
                    {/* Password Requirements */}
 <div className="mt-3 p-3 bg-muted rounded-lg border">
 <p className="text-xs font-medium text-muted-foreground mb-2">Password Requirements:</p>
 <div className="grid grid-cols-1 gap-1">
                        {[
                          { key: 'length', text: 'At least 8 characters' },
                          { key: 'uppercase', text: 'One uppercase letter' },
                          { key: 'lowercase', text: 'One lowercase letter' },
                          { key: 'number', text: 'One number' },
                          { key: 'special', text: 'One special character' }
                        ].map(({ key, text }) => (
 <div key={key} className="flex items-center space-x-2">
                            {passwordStrength[key as keyof typeof passwordStrength] ? (
 <CheckCircle2 className="h-3 w-3 text-success flex-shrink-0" />
                            ) : (
 <div className="h-3 w-3 border border-border rounded-full flex-shrink-0" />
                            )}
 <span className={`text-xs ${
                              passwordStrength[key as keyof typeof passwordStrength]
                                ? 'text-success'
                                : 'text-muted-foreground'
                            }`}>
                              {text}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

 <div className="space-y-2">
 <Label htmlFor="confirmPassword" className="text-sm font-medium">
                      Confirm New Password
                    </Label>
 <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value)
                          setPasswordError("")
                        }}
                        placeholder="Confirm new password"
 className="pr-10"
                        disabled={passwordChangeLoading}
                      />
                      <button
                        type="button"
 className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        disabled={passwordChangeLoading}
                      >
                        {showConfirmPassword ? (
 <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
 <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                    {newPassword && confirmPassword && newPassword !== confirmPassword && (
 <p className="text-sm text-destructive">Passwords do not match</p>
                    )}
                  </div>
                </div>

 <div className="flex space-x-2">
                  <Button 
                    onClick={handlePasswordChange}
                    disabled={passwordChangeLoading || !isPasswordValid || newPassword !== confirmPassword}
 className="flex-1"
                  >
 {passwordChangeLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {passwordChangeLoading ? "Changing..." : "Change Password"}
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setShowPasswordModal(false)}
                    disabled={passwordChangeLoading}
                  >
                    Cancel
                  </Button>
                </div>

 <div className="p-3 bg-warning-soft rounded-lg border border-warning/20">
 <p className="text-xs text-warning">
                    <strong>Note:</strong> The user will be logged out of all sessions and must log in with the new password.
                  </p>
                </div>
              </div>
            </ResponsiveModalContent>
          </ResponsiveModal>

          {/* Edit User Modal */}
          <ResponsiveModal open={showEditUserModal} onOpenChange={setShowEditUserModal}>
 <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <ResponsiveModalHeader>
                <ResponsiveModalTitle>Edit User Profile</ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  Update user information for {selectedUser?.name}
                </ResponsiveModalDescription>
              </ResponsiveModalHeader>
              
 <div className="space-y-6">
                {addUserError && (
                  <Alert variant="destructive">
 <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{addUserError}</AlertDescription>
                  </Alert>
                )}

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
                    <Label htmlFor="editName">
 <User className="h-4 w-4 inline mr-1" />
                      Full Name *
                    </Label>
                    <Input
                      id="editName"
                      value={formData.name}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      placeholder="John Doe"
                      required
                    />
                  </div>
 <div className="space-y-2">
                    <Label htmlFor="editEmail">
 <Mail className="h-4 w-4 inline mr-1" />
                      Email Address *
                    </Label>
                    <Input
                      id="editEmail"
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                      placeholder="john.doe@company.com"
                      required
                    />
                  </div>
                </div>

 <div className="space-y-2">
                  <Label htmlFor="editRole">
 <Shield className="h-4 w-4 inline mr-1" />
                    Role *
                  </Label>
                  <select
                    id="editRole"
                    value={formData.role}
                    onChange={(e) => handleInputChange('role', e.target.value as 'admin' | 'recruiter' | 'candidate')}
 className="w-full h-10 px-3 rounded-md border border-input bg-background"
                    required
                  >
                    <option value="candidate">Candidate</option>
                    <option value="recruiter">Recruiter</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

 <div className="grid grid-cols-2 gap-4">
 <div className="space-y-2">
                    <Label htmlFor="editTenantId">
 <Building className="h-4 w-4 inline mr-1" />
                      Tenant ID
                    </Label>
                    <Input
                      id="editTenantId"
                      value={formData.tenantId}
                      onChange={(e) => handleInputChange('tenantId', e.target.value)}
                      placeholder="tech-company"
                    />
                  </div>
 <div className="space-y-2">
                    <Label htmlFor="editTitle">
 <Briefcase className="h-4 w-4 inline mr-1" />
                      Job Title
                    </Label>
                    <Input
                      id="editTitle"
                      value={formData.title}
                      onChange={(e) => handleInputChange('title', e.target.value)}
                      placeholder="Software Engineer"
                    />
                  </div>
                </div>

 <div className="flex space-x-2">
                  <Button 
                    onClick={handleEditUser}
                    disabled={addUserLoading}
 className="flex-1"
                  >
 {addUserLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {addUserLoading ? "Updating..." : "Update User"}
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setShowEditUserModal(false)}
                    disabled={addUserLoading}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </ResponsiveModalContent>
          </ResponsiveModal>

          {/* User Activity Modal */}
          <ResponsiveModal open={showUserActivityModal} onOpenChange={setShowUserActivityModal}>
 <ResponsiveModalContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <ResponsiveModalHeader>
                <ResponsiveModalTitle>User Activity</ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  Activity history for {selectedUser?.name} ({selectedUser?.email})
                </ResponsiveModalDescription>
              </ResponsiveModalHeader>
              
 <div className="space-y-6">
 <div className="grid grid-cols-2 md:grid-cols-4 gap-px rounded-lg border bg-border-subtle overflow-hidden">
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Last Login</p>
 <p className="text-xl font-semibold text-foreground mt-1">
                      {selectedUser?.lastLogin ? new Date(selectedUser.lastLogin).toLocaleDateString() : "Never"}
                    </p>
                  </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Account Created</p>
 <p className="text-xl font-semibold text-foreground mt-1">
                      {selectedUser ? new Date(selectedUser.createdAt).toLocaleDateString() : ""}
                    </p>
                  </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Status</p>
 <p className="text-xl font-semibold text-foreground mt-1">
                      {selectedUser?.isActive ? "Active" : "Inactive"}
                    </p>
                  </div>
 <div className="bg-card px-4 py-3">
 <p className="table-header-micro text-faint">Role</p>
 <p className="text-xl font-semibold text-foreground mt-1">
                      {selectedUser?.role.charAt(0).toUpperCase() + selectedUser?.role.slice(1)}
                    </p>
                  </div>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle>Recent Activity</CardTitle>
                  </CardHeader>
                  <CardContent>
 <div className="space-y-4">
 <div className="flex items-center space-x-4 p-3 bg-muted rounded-lg">
 <Calendar className="h-5 w-5 text-muted-foreground" />
                        <div>
 <p className="font-medium">Account Created</p>
 <p className="text-sm text-muted-foreground">{selectedUser ? new Date(selectedUser.createdAt).toLocaleString() : ""}</p>
                        </div>
                      </div>
                      {selectedUser?.lastLogin && (
 <div className="flex items-center space-x-4 p-3 bg-muted rounded-lg">
 <Activity className="h-5 w-5 text-muted-foreground" />
                          <div>
 <p className="font-medium">Last Login</p>
 <p className="text-sm text-muted-foreground">{new Date(selectedUser.lastLogin).toLocaleString()}</p>
                          </div>
                        </div>
                      )}
 <div className="text-center text-muted-foreground py-8">
 <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>Detailed activity logs will be implemented with audit trail functionality</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Button 
                  variant="outline" 
                  onClick={() => setShowUserActivityModal(false)}
 className="w-full"
                >
                  Close
                </Button>
              </div>
            </ResponsiveModalContent>
          </ResponsiveModal>

          {/* Delete Confirmation Modal */}
          <ResponsiveModal open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
 <ResponsiveModalContent className="sm:max-w-md">
              <ResponsiveModalHeader>
 <ResponsiveModalTitle className="flex items-center space-x-2 text-destructive">
 <Trash2 className="h-5 w-5" />
                  <span>Delete User</span>
                </ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  Are you sure you want to delete {selectedUser?.name} ({selectedUser?.email})?
                  This action cannot be undone.
                </ResponsiveModalDescription>
              </ResponsiveModalHeader>
              
 <div className="space-y-4">
                {addUserError && (
                  <Alert variant="destructive">
 <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{addUserError}</AlertDescription>
                  </Alert>
                )}

 <div className="p-4 bg-destructive-soft rounded-lg border border-destructive/20">
 <div className="flex items-start space-x-2">
 <AlertCircle className="h-5 w-5 text-destructive mt-0.5 flex-shrink-0" />
                    <div>
 <h4 className="font-medium text-destructive">Warning</h4>
 <p className="text-sm text-destructive/90 mt-1">
                        This will permanently delete the user account and all associated data. 
                        The user will lose access to the platform immediately.
                      </p>
                    </div>
                  </div>
                </div>

 <div className="flex space-x-2">
                  <Button 
                    variant="destructive"
                    onClick={handleDeleteUser}
                    disabled={deleteLoading}
 className="flex-1"
                  >
 {deleteLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {deleteLoading ? "Deleting..." : "Delete User"}
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setDeleteModalOpen(false)}
                    disabled={deleteLoading}
 className="flex-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </ResponsiveModalContent>
          </ResponsiveModal>
        </div>
      </main>
    </div>
  )
}