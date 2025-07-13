"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { 
  Loader2, 
  Eye, 
  EyeOff, 
  Users, 
  Key, 
  Search,
  Plus,
  Shield,
  User,
  Building,
  Calendar,
  CheckCircle2,
  AlertCircle,
  MoreHorizontal
} from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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
}

export function SuperAdminUserManagement() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedRole, setSelectedRole] = useState("all")
  
  // Password change modal state
  const [passwordChangeModalOpen, setPasswordChangeModalOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false)
  const [passwordError, setPasswordError] = useState("")

  // Password strength indicators
  const [passwordStrength, setPasswordStrength] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  })

  // Load users
  useEffect(() => {
    loadUsers()
  }, [])

  const loadUsers = async () => {
    try {
      setLoading(true)
      // Mock data for now - replace with actual API call
      const mockUsers: User[] = [
        {
          id: "admin-1",
          email: "admin@platform.com",
          name: "Platform Admin",
          role: "admin",
          status: "active",
          isActive: true,
          lastLogin: "2024-01-15T10:30:00Z",
          createdAt: "2024-01-01T05:30:00Z",
          tenantId: "platform",
          companyId: null
        },
        {
          id: "recruiter-1",
          email: "alice@techsolutions.com",
          name: "Alice Johnson",
          role: "recruiter",
          status: "active",
          isActive: true,
          lastLogin: "2024-01-14T15:45:00Z",
          createdAt: "2024-01-01T05:30:00Z",
          tenantId: "tech-solutions",
          companyId: "comp_001"
        },
        {
          id: "candidate-1",
          email: "jane.doe@email.com",
          name: "Jane Doe",
          role: "candidate",
          status: "Applied",
          isActive: true,
          lastLogin: "2024-01-13T09:20:00Z",
          createdAt: "2024-01-01T05:30:00Z",
          tenantId: null,
          companyId: null
        }
      ]
      setUsers(mockUsers)
    } catch (error) {
      toast.error("Failed to load users")
    } finally {
      setLoading(false)
    }
  }

  // Filter users
  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = selectedRole === "all" || user.role === selectedRole
    return matchesSearch && matchesRole
  })

  // Update password strength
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

  // Open password change modal
  const openPasswordChangeModal = (user: User) => {
    setSelectedUser(user)
    setPasswordChangeModalOpen(true)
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

  // Handle password change
  const handlePasswordChange = async () => {
    if (!selectedUser) return

    setPasswordChangeLoading(true)
    setPasswordError("")

    // Validation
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
        toast.success(`Password changed for ${selectedUser.name}`)
        setPasswordChangeModalOpen(false)
        setSelectedUser(null)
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

  // Get role badge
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

  // Get status badge
  const getStatusBadge = (status: string, isActive: boolean) => {
    if (!isActive) {
      return <Badge variant="destructive">Inactive</Badge>
    }
    
    switch (status.toLowerCase()) {
      case "active":
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Active</Badge>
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

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
              <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">User Management</h1>
              <p className="text-muted-foreground">Manage all platform users and their access</p>
            </div>
          </div>
          <Button className="flex items-center space-x-2">
            <Plus className="h-4 w-4" />
            <span>Add New User</span>
          </Button>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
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
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle>All Users ({filteredUsers.length})</CardTitle>
            <CardDescription>
              Manage user accounts, passwords, and access permissions
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                {filteredUsers.map((user) => (
                  <div key={user.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center">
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
                        <h3 className="font-medium text-foreground">{user.name}</h3>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                        <div className="flex items-center space-x-2 mt-1">
                          {getRoleBadge(user.role)}
                          {getStatusBadge(user.status, user.isActive)}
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
                        <p className="text-muted-foreground">
                          Created: {new Date(user.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem 
                            onClick={() => openPasswordChangeModal(user)}
                            className="flex items-center space-x-2"
                          >
                            <Key className="h-4 w-4" />
                            <span>Change Password</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem className="flex items-center space-x-2">
                            <User className="h-4 w-4" />
                            <span>Edit Profile</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem className="flex items-center space-x-2">
                            <Calendar className="h-4 w-4" />
                            <span>View Activity</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}
                
                {filteredUsers.length === 0 && (
                  <div className="text-center py-12">
                    <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-foreground mb-2">No users found</h3>
                    <p className="text-muted-foreground">
                      {searchTerm ? "Try adjusting your search terms" : "No users match the selected filters"}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Password Change Modal */}
        <Dialog open={passwordChangeModalOpen} onOpenChange={setPasswordChangeModalOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <Key className="h-5 w-5" />
                <span>Change Password</span>
              </DialogTitle>
              <DialogDescription>
                Set a new password for {selectedUser?.name} ({selectedUser?.email})
              </DialogDescription>
            </DialogHeader>
            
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
                            <CheckCircle2 className="h-3 w-3 text-green-500 flex-shrink-0" />
                          ) : (
                            <div className="h-3 w-3 border border-muted-foreground rounded-full flex-shrink-0" />
                          )}
                          <span className={`text-xs ${
                            passwordStrength[key as keyof typeof passwordStrength] 
                              ? 'text-green-600 dark:text-green-400' 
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
                  onClick={() => setPasswordChangeModalOpen(false)}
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
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}