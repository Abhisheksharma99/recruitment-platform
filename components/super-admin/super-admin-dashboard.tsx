"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  XCircle,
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
        return (
          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            Active
          </Badge>
        )
      case "trial":
        return (
          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            <Clock className="w-3 h-3 mr-1" />
            Trial
          </Badge>
        )
      case "suspended":
        return (
          <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
            <XCircle className="w-3 h-3 mr-1" />
            Suspended
          </Badge>
        )
      default:
        return <Badge className="bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200">{status}</Badge>
    }
  }

  const getPlanBadge = (plan: string) => {
    const colors = {
      free: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200",
      pro: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
      enterprise: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
    }
    return <Badge className={colors[plan as keyof typeof colors] || colors.free}>{plan.toUpperCase()}</Badge>
  }

  const getRoleBadge = (role: string) => {
    const colors = {
      admin: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
      recruiter: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
      candidate: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      super_admin: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200"
    }
    return (
      <Badge className={colors[role as keyof typeof colors] || colors.candidate}>
        {role === 'super_admin' ? 'Super Admin' : role.charAt(0).toUpperCase() + role.slice(1)}
      </Badge>
    )
  }

  const getStatusBadgeForUser = (status: string, isActive: boolean) => {
    if (!isActive) {
      return <Badge variant="destructive">Inactive</Badge>
    }
    
    switch (status.toLowerCase()) {
      case "active":
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Active</Badge>
      case "suspended":
        return <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">Suspended</Badge>
      case "applied":
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">Applied</Badge>
      case "interviewed":
        return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Interviewed</Badge>
      case "hired":
        return <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">Hired</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getCompanyBadge = (companyName: string | null) => {
    if (!companyName) {
      return <Badge variant="outline" className="text-gray-600">No Company</Badge>
    }
    return (
      <Badge className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200">
        <Building className="h-3 w-3 mr-1" />
        {companyName}
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Super Admin Dashboard</h1>
              <p className="text-gray-600 dark:text-gray-400">Monitor and manage your multi-tenant recruitment platform</p>
            </div>
            <div className="flex space-x-2">
              <ResponsiveModal open={showAddUserModal} onOpenChange={setShowAddUserModal}>
                <ResponsiveModalTrigger asChild>
                  <Button>
                    <UserPlus className="h-4 w-4 mr-2" />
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
                      <Alert className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                        <CheckCircle className="h-4 w-4" />
                        <AlertDescription className="text-green-800 dark:text-green-200">
                          User created successfully! Default password: Welcome2025!
                        </AlertDescription>
                      </Alert>
                      <div className="bg-white dark:bg-gray-900 rounded-lg p-4 border">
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

                      <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                        <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-2">
                          <Shield className="h-4 w-4 inline mr-1" />
                          Default Password
                        </h3>
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                          The user will be created with password: <code className="bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded">Welcome2025!</code>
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
              <Button variant="outline" asChild>
                <Link href="/super-admin/tenants">Manage Tenants</Link>
              </Button>
              <Button variant="outline" asChild>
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
              {/* Platform Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <Building2 className="h-8 w-8 text-blue-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Tenants</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.totalTenants}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <Users className="h-8 w-8 text-green-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Users</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.totalUsers}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <DollarSign className="h-8 w-8 text-green-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Monthly Revenue</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">${stats?.monthlyRevenue}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <TrendingUp className="h-8 w-8 text-blue-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Revenue Growth</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white">+{stats?.revenueGrowth}%</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Status Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <CheckCircle className="h-8 w-8 text-green-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Active Tenants</p>
                        <p className="text-2xl font-bold text-green-600">{stats?.activeTenants || 0}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <AlertTriangle className="h-8 w-8 text-yellow-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Trial Tenants</p>
                        <p className="text-2xl font-bold text-yellow-600">
                          {recentTenants.filter((t) => t.subscriptionStatus === "trial").length}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center">
                      <XCircle className="h-8 w-8 text-red-600" />
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Suspended</p>
                        <p className="text-2xl font-bold text-red-600">{stats?.suspendedTenants || 0}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Quick Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Button asChild className="h-20">
                  <Link href="/super-admin/tenants/new" className="flex flex-col items-center justify-center">
                    <Building2 className="h-6 w-6 mb-2" />
                    Add New Tenant
                  </Link>
                </Button>
                <Button variant="outline" asChild className="h-20">
                  <Link href="/super-admin/subscriptions" className="flex flex-col items-center justify-center">
                    <DollarSign className="h-6 w-6 mb-2" />
                    Manage Subscriptions
                  </Link>
                </Button>
                <Button variant="outline" asChild className="h-20">
                  <Link href="/super-admin/analytics" className="flex flex-col items-center justify-center">
                    <BarChart3 className="h-6 w-6 mb-2" />
                    View Analytics
                  </Link>
                </Button>
                <Button variant="outline" asChild className="h-20">
                  <Link href="/super-admin/audit-logs" className="flex flex-col items-center justify-center">
                    <Activity className="h-6 w-6 mb-2" />
                    Audit Logs
                  </Link>
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="users" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Users className="h-5 w-5 mr-2" />
                    User Management ({filteredUsers.length})
                  </CardTitle>
                  <CardDescription>Manage user accounts, passwords, and access permissions</CardDescription>
                </CardHeader>
                <CardContent>
                  {/* User Filters */}
                  <div className="flex flex-col sm:flex-row gap-4 mb-6">
                    <div className="flex-1">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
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
                    <div className="mb-4 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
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
                  <div className="space-y-4">
                    {filteredUsers.map((user) => (
                      <div key={user.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                        <div className="flex items-center space-x-4">
                          <div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                            {user.role === 'super_admin' ? (
                              <Shield className="h-5 w-5 text-purple-600" />
                            ) : user.role === 'admin' ? (
                              <Shield className="h-5 w-5 text-red-600" />
                            ) : user.role === 'recruiter' ? (
                              <Building className="h-5 w-5 text-blue-600" />
                            ) : (
                              <User className="h-5 w-5 text-green-600" />
                            )}
                          </div>
                          <div>
                            <h3 className="font-medium text-gray-900 dark:text-white">{user.name}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{user.email}</p>
                            <div className="flex items-center space-x-2 mt-1 flex-wrap gap-1">
                              {getRoleBadge(user.role)}
                              {getStatusBadgeForUser(user.status, user.isActive)}
                              {getCompanyBadge(user.companyName)}
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-4">
                          <div className="text-right text-sm">
                            <p className="font-medium">
                              {user.lastLogin 
                                ? `Last login: ${new Date(user.lastLogin).toLocaleDateString()}`
                                : "Never logged in"
                              }
                            </p>
                            <p className="text-gray-600 dark:text-gray-400">
                              Created: {new Date(user.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" size="sm" disabled={statusChangeLoading}>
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
                                    className="flex items-center space-x-2 text-orange-600"
                                    disabled={statusChangeLoading}
                                  >
                                    <Ban className="h-4 w-4" />
                                    <span>Suspend User</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    onClick={() => handleStatusChange(user, 'inactive', false)}
                                    className="flex items-center space-x-2 text-yellow-600"
                                    disabled={statusChangeLoading}
                                  >
                                    <UserX className="h-4 w-4" />
                                    <span>Deactivate User</span>
                                  </DropdownMenuItem>
                                </>
                              ) : (
                                <DropdownMenuItem 
                                  onClick={() => handleStatusChange(user, 'active', true)}
                                  className="flex items-center space-x-2 text-green-600"
                                  disabled={statusChangeLoading}
                                >
                                  <UserCheck className="h-4 w-4" />
                                  <span>Activate User</span>
                                </DropdownMenuItem>
                              )}
                              
                              {/* Delete Action */}
                              <DropdownMenuItem 
                                onClick={() => openDeleteModal(user)}
                                className="flex items-center space-x-2 text-red-600 focus:text-red-600"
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
                      <div className="text-center py-12">
                        <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No users found</h3>
                        <p className="text-gray-600 dark:text-gray-400">
                          {searchTerm ? "Try adjusting your search terms" : "No users match the selected filters"}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="tenants" className="space-y-6">
              {/* Recent Tenants */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Activity className="h-5 w-5 mr-2" />
                    Recent Tenant Activity
                  </CardTitle>
                  <CardDescription>Latest tenant registrations and status changes</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentTenants.map((tenant) => (
                      <div key={tenant.id} className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                        <div className="flex items-center space-x-4">
                          <Building2 className="h-8 w-8 text-gray-400" />
                          <div>
                            <h3 className="font-medium text-gray-900 dark:text-white">{tenant.companyName}</h3>
                            <div className="flex items-center space-x-2 text-sm text-gray-600 dark:text-gray-400">
                              <span>{tenant.usage.activeUsers} users</span>
                              <span>•</span>
                              <span>{tenant.usage.jobsPosted} jobs</span>
                              <span>•</span>
                              <span>{tenant.usage.testsAssigned} tests</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          {getStatusBadge(tenant.subscriptionStatus)}
                          {getPlanBadge(tenant.plan)}
                          <div className="text-right">
                            <p className="font-medium text-gray-900 dark:text-white">${tenant.billing.monthlyPrice}/mo</p>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{tenant.billing.paymentStatus}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 text-center">
                    <Button variant="outline" asChild>
                      <Link href="/super-admin/tenants">View All Tenants</Link>
                    </Button>
                  </div>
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
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-gray-400" />
                        )}
                      </button>
                    </div>
                    
                    {/* Password Requirements */}
                    <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border">
                      <p className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">Password Requirements:</p>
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
                              <CheckCircle2 className="h-3 w-3 text-green-500 flex-shrink-0" />
                            ) : (
                              <div className="h-3 w-3 border border-gray-400 rounded-full flex-shrink-0" />
                            )}
                            <span className={`text-xs ${
                              passwordStrength[key as keyof typeof passwordStrength] 
                                ? 'text-green-600 dark:text-green-400' 
                                : 'text-gray-600 dark:text-gray-400'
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
                          <EyeOff className="h-4 w-4 text-gray-400" />
                        ) : (
                          <Eye className="h-4 w-4 text-gray-400" />
                        )}
                      </button>
                    </div>
                    {newPassword && confirmPassword && newPassword !== confirmPassword && (
                      <p className="text-sm text-red-600">Passwords do not match</p>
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

                <div className="p-3 bg-yellow-50 dark:bg-yellow-950 rounded-lg border border-yellow-200 dark:border-yellow-800">
                  <p className="text-xs text-yellow-800 dark:text-yellow-200">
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
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-blue-50 dark:bg-blue-950 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">
                      {selectedUser?.lastLogin ? new Date(selectedUser.lastLogin).toLocaleDateString() : "Never"}
                    </div>
                    <div className="text-sm text-blue-800 dark:text-blue-200">Last Login</div>
                  </div>
                  <div className="text-center p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {selectedUser ? new Date(selectedUser.createdAt).toLocaleDateString() : ""}
                    </div>
                    <div className="text-sm text-green-800 dark:text-green-200">Account Created</div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 dark:bg-purple-950 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">
                      {selectedUser?.isActive ? "Active" : "Inactive"}
                    </div>
                    <div className="text-sm text-purple-800 dark:text-purple-200">Status</div>
                  </div>
                  <div className="text-center p-4 bg-orange-50 dark:bg-orange-950 rounded-lg">
                    <div className="text-2xl font-bold text-orange-600">
                      {selectedUser?.role.charAt(0).toUpperCase() + selectedUser?.role.slice(1)}
                    </div>
                    <div className="text-sm text-orange-800 dark:text-orange-200">Role</div>
                  </div>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle>Recent Activity</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center space-x-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                        <Calendar className="h-5 w-5 text-gray-600" />
                        <div>
                          <p className="font-medium">Account Created</p>
                          <p className="text-sm text-gray-600">{selectedUser ? new Date(selectedUser.createdAt).toLocaleString() : ""}</p>
                        </div>
                      </div>
                      {selectedUser?.lastLogin && (
                        <div className="flex items-center space-x-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                          <Activity className="h-5 w-5 text-gray-600" />
                          <div>
                            <p className="font-medium">Last Login</p>
                            <p className="text-sm text-gray-600">{new Date(selectedUser.lastLogin).toLocaleString()}</p>
                          </div>
                        </div>
                      )}
                      <div className="text-center text-gray-500 py-8">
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
                <ResponsiveModalTitle className="flex items-center space-x-2 text-red-600">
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

                <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg border border-red-200 dark:border-red-800">
                  <div className="flex items-start space-x-2">
                    <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-red-800 dark:text-red-200">Warning</h4>
                      <p className="text-sm text-red-700 dark:text-red-300 mt-1">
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