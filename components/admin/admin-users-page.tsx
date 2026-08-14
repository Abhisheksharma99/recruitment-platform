"use client"

import { useState, useEffect } from "react"
import { UserModal } from "../super-admin/modals/AddUserModal"
import {
  Plus,
  Users,
  Search,
  Edit,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Building,
  Loader2,
  AlertCircle,
  CheckCircle,
  Filter,
  UserPlus
} from "lucide-react"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalFooter
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"

interface User {
  id: string
  email: string
  name: string
  role: 'admin' | 'recruiter' | 'candidate'
  status: 'active' | 'inactive' | 'pending'
  isActive: boolean
  emailVerified: boolean
  mustChangePassword: boolean
  tenantId?: string
  companyId?: string
  phone?: string
  location?: string
  department?: string
  title?: string
  subscription?: {
    tier: string
    features: string[]
  }
  createdAt: string
  updatedAt: string
}

interface CurrentUser {
  id: string
  email: string
  name: string
  role: 'admin' | 'super_admin'
  tenantId?: string
  companyId?: string
}

export default function AdminUsersPage() {
  // State management
  const [users, setUsers] = useState<User[]>([])
  const [filteredUsers, setFilteredUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<string>("all")

  // Modal state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  
  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [userToDelete, setUserToDelete] = useState<User | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  // Success/error state
  const [successMessage, setSuccessMessage] = useState("")

  // Current user state - will be set from API response
  const [currentUser, setCurrentUser] = useState<CurrentUser>({
    id: "admin",
    email: "admin@company.com", 
    name: "Admin User",
    role: "admin", // Default, will be updated from API
    tenantId: "default_tenant",
    companyId: "default_company"
  })

  // Fetch data on component mount
  useEffect(() => {
    fetchUsers()
  }, [])

  // Filter users when search or filters change
  useEffect(() => {
    filterUsers()
  }, [users, searchQuery, roleFilter, statusFilter])

  const fetchUsers = async () => {
    setLoading(true)
    setError("")
    try {
      const response = await fetch('/api/users', {
        credentials: 'include'
      })
      if (response.ok) {
        const data = await response.json()
        console.log('Fetched users data:', data)
        
        // Handle both old and new response formats
        const usersArray = data.users || data || []
        setUsers(usersArray)
        
        // Update current user info if provided
        if (data.currentUser) {
          console.log('Current user info:', data.currentUser)
          setCurrentUser(prev => ({
            ...prev,
            role: data.currentUser.role,
            tenantId: data.currentUser.tenantId,
            companyId: data.currentUser.companyId
          }))
        }
      } else {
        const errorData = await response.json()
        setError(errorData.error || "Failed to fetch users")
      }
    } catch (error) {
      console.error('Failed to fetch users:', error)
      setError("Failed to fetch users")
    } finally {
      setLoading(false)
    }
  }

  const filterUsers = () => {
    let filtered = users

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(user => 
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.department?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.title?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    // Role filter
    if (roleFilter !== "all") {
      filtered = filtered.filter(user => user.role === roleFilter)
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(user => user.status === statusFilter)
    }

    setFilteredUsers(filtered)
  }

  const handleCreateUser = () => {
    setEditingUser(null)
    setShowEditModal(false)
    setShowCreateModal(true)
    setSuccessMessage("")
  }

  const handleEditUser = (user: User) => {
    setEditingUser(user)
    setShowCreateModal(false)
    setShowEditModal(true)
    setSuccessMessage("")
  }

  const handleModalSuccess = (user: any) => {
    // Show success message
    setSuccessMessage(`User ${editingUser ? 'updated' : 'created'} successfully!`)
    
    // Refresh the users list
    fetchUsers()
    
    // For edits, close modal immediately
    if (editingUser) {
      setShowEditModal(false)
      setEditingUser(null)
    }
    // For creates, the modal handles its own state
    
    // Clear success message after 5 seconds
    setTimeout(() => setSuccessMessage(""), 5000)
  }

  const handleModalClose = () => {
    setShowCreateModal(false)
    setShowEditModal(false)
    setEditingUser(null)
  }

  // Open delete modal
  const openDeleteModal = (user: User) => {
    setUserToDelete(user)
    setShowDeleteModal(true)
  }

  // Handle delete confirmation
  const handleDeleteUser = async () => {
    if (!userToDelete) return

    setDeleteLoading(true)

    try {
      console.log('Deleting user:', userToDelete.id)
      const response = await fetch(`/api/users/${userToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()
      console.log('Delete response:', data)

      if (response.ok) {
        setSuccessMessage(`User ${userToDelete.name} deleted successfully!`)
        setShowDeleteModal(false)
        setUserToDelete(null)
        fetchUsers() // Refresh the list
        setTimeout(() => setSuccessMessage(""), 5000)
      } else {
        setError(data.error || "Failed to delete user")
        setTimeout(() => setError(""), 5000)
      }
    } catch (error) {
      console.error('Failed to delete user:', error)
      setError("Failed to delete user")
      setTimeout(() => setError(""), 5000)
    } finally {
      setDeleteLoading(false)
    }
  }

  const getStatusBadge = (status: string, isActive: boolean) => {
    if (!isActive) {
      return <StatusBadge tone="neutral" label="Inactive" />
    }

    switch (status) {
      case 'active':
        return <StatusBadge label="Active" />
      case 'pending':
        return <StatusBadge label="Pending" />
      case 'inactive':
        return <StatusBadge tone="neutral" label="Inactive" />
      default:
        return <StatusBadge tone="neutral" label={status} />
    }
  }

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return <StatusBadge tone="accent" label="Admin" />
      case 'recruiter':
        return <StatusBadge tone="violet" label="Recruiter" />
      case 'candidate':
        return <StatusBadge tone="neutral" label="Candidate" />
      default:
        return <StatusBadge tone="neutral" label={role} />
    }
  }

  const LoadingSpinner = () => (
 <div className="space-y-2 px-4 py-4">
 <Skeleton className="h-10 w-full" />
 <Skeleton className="h-10 w-full" />
 <Skeleton className="h-10 w-full" />
 <Skeleton className="h-10 w-full" />
    </div>
  )

  return (
 <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
 <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
 <h1 className="page-title">Users</h1>
 <p className="text-[12.5px] text-muted-foreground">
              {currentUser.role === 'super_admin'
                ? 'Manage users across all tenants'
                : 'Manage users in your organization'
              }
            </p>
          </div>

          <Button onClick={handleCreateUser} className="h-8 text-[12.5px]">
 <UserPlus className="h-4 w-4 mr-2" />
            Add User
          </Button>
        </div>

        {/* Success/Error Messages */}
        {successMessage && (
 <div className="bg-success-soft border border-success/20 rounded-lg p-3">
 <div className="flex items-center">
 <CheckCircle className="h-4 w-4 text-success mr-2.5 shrink-0" />
 <span className="text-[12.5px] text-success">{successMessage}</span>
            </div>
          </div>
        )}

        {error && (
 <div className="bg-destructive-soft border border-destructive/20 rounded-lg p-3">
 <div className="flex items-center">
 <AlertCircle className="h-4 w-4 text-destructive mr-2.5 shrink-0" />
 <span className="text-[12.5px] text-destructive">{error}</span>
            </div>
          </div>
        )}

        {/* Users Table */}
 <div className="bg-card border rounded-lg overflow-hidden">
 <div className="px-4 py-2.5 border-b space-y-0.5">
 <div className="flex items-center gap-2">
 <h2 className="section-header">All users</h2>
 <span className="text-meta text-faint tabular-nums">
                {filteredUsers.length} of {users.length}
              </span>
            </div>
 <p className="text-meta text-muted-foreground">
              {searchQuery || roleFilter !== 'all' || statusFilter !== 'all'
                ? 'Filtered results'
                : 'Complete list of users in your organization'
              }
            </p>
          </div>

          {/* Filters and Search */}
 <div className="flex flex-col lg:flex-row gap-3 border-b border-border-subtle px-4 py-3">
 <div className="flex-1">
 <div className="relative">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search by name, email, department, or title..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full h-8 pl-10 pr-3 text-[12.5px] bg-card border rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-foreground placeholder:text-muted-foreground"
                />
              </div>
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
 className="h-8 px-2.5 text-[12.5px] bg-card border rounded-md focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="recruiter">Recruiter</option>
              <option value="candidate">Candidate</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
 className="h-8 px-2.5 text-[12.5px] bg-card border rounded-md focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

 <div className="overflow-x-auto">
            {loading ? (
              <LoadingSpinner />
            ) : filteredUsers.length === 0 ? (
 <div className="flex flex-col items-center justify-center gap-1.5 py-12 text-center">
 <Users className="h-8 w-8 text-faint" />
 <h3 className="text-[13px] font-medium text-foreground">
                  {users.length === 0 ? 'No users found' : 'No users match your filters'}
                </h3>
 <p className="text-meta text-muted-foreground">
                  {users.length === 0
                    ? 'Get started by creating your first user.'
                    : 'Try adjusting your search or filter criteria.'
                  }
                </p>
                {users.length === 0 && (
 <Button onClick={handleCreateUser} variant="outline" className="mt-2 h-8 text-[12.5px]">
 <Plus className="h-4 w-4 mr-2" />
                    Add User
                  </Button>
                )}
              </div>
            ) : (
 <table className="min-w-full border-collapse text-[13px]">
                <thead>
 <tr className="bg-surface-subtle">
 <th className="table-header-micro text-faint text-left py-2.5 px-4">User</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Role</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Status</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Details</th>
 <th className="table-header-micro text-faint text-left py-2.5 px-4">Created</th>
 <th className="table-header-micro text-faint text-right py-2.5 px-4">Actions</th>
                  </tr>
                </thead>
 <tbody className="divide-y divide-border-subtle">
                  {filteredUsers.map((user, index) => {
                    return (
 <tr key={user.id} className="hover:bg-surface-subtle transition-colors duration-150">
 <td className="py-2.5 px-4 whitespace-nowrap">
 <div className="flex items-center gap-3">
                          <span
                            aria-hidden
 className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
 ["bg-primary-soft text-primary", "bg-violet-soft text-violet", "bg-success-soft text-success", "bg-warning-soft text-warning"][index % 4]
                            }`}
                          >
                            {(user.name || "?")
                              .split(" ")
                              .map((part) => part[0])
                              .filter(Boolean)
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()}
                          </span>
 <div className="space-y-0.5">
 <div className="font-medium text-foreground">{user.name}</div>
 <div className="text-meta text-muted-foreground flex items-center gap-1">
 <Mail className="h-3 w-3 text-faint" />
                              {user.email}
                            </div>
                            {user.mustChangePassword && (
                              <StatusBadge tone="warning" label="Must change password" />
                            )}
                          </div>
                        </div>
                      </td>

 <td className="py-2.5 px-4 whitespace-nowrap">
 <div className="space-y-1">
                          {getRoleBadge(user.role)}
                          {user.subscription && (
 <div className="text-meta text-muted-foreground">
                              {user.subscription.tier}
                            </div>
                          )}
                        </div>
                      </td>

 <td className="py-2.5 px-4 whitespace-nowrap">
 <div className="space-y-1">
                          {getStatusBadge(user.status, user.isActive)}
                          {!user.emailVerified && (
 <div className="text-meta text-warning">
                              Email not verified
                            </div>
                          )}
                        </div>
                      </td>

 <td className="py-2.5 px-4 whitespace-nowrap">
 <div className="space-y-0.5 text-meta text-muted-foreground">
                          {user.title && (
 <div className="flex items-center gap-1">
 <Building className="h-3 w-3 text-faint" />
                              {user.title}
                            </div>
                          )}
                          {user.department && (
                            <div>
                              {user.department}
                            </div>
                          )}
                          {user.location && (
 <div className="flex items-center gap-1">
 <MapPin className="h-3 w-3 text-faint" />
                              {user.location}
                            </div>
                          )}
                          {user.phone && (
 <div className="flex items-center gap-1">
 <Phone className="h-3 w-3 text-faint" />
                              {user.phone}
                            </div>
                          )}
                        </div>
                      </td>

 <td className="py-2.5 px-4 whitespace-nowrap text-meta text-muted-foreground font-mono tabular-nums">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>

 <td className="py-2.5 px-4 whitespace-nowrap text-right">
 <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleEditUser(user)}
 className="p-2 text-muted-foreground hover:text-primary hover:bg-surface-subtle rounded-md transition-colors duration-150"
                            title="Edit user"
                          >
 <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal(user)}
 className="p-2 text-muted-foreground hover:text-destructive hover:bg-surface-subtle rounded-md transition-colors duration-150"
                            title="Delete user"
                          >
 <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )})}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Create User Modal */}
        <UserModal
          isOpen={showCreateModal}
          onClose={handleModalClose}
          onSuccess={handleModalSuccess}
          isEdit={false}
          mode="standalone"
          currentUserRole={currentUser.role}
          currentUserTenant={currentUser.tenantId}
          currentUserCompany={currentUser.companyId}
        />

        {/* Edit User Modal */}
        <UserModal
          isOpen={showEditModal}
          onClose={handleModalClose}
          onSuccess={handleModalSuccess}
          isEdit={true}
          existingUser={editingUser}
          mode="standalone"
          currentUserRole={currentUser.role}
          currentUserTenant={currentUser.tenantId}
          currentUserCompany={currentUser.companyId}
        />

        {/* Delete Confirmation Modal */}
        <ResponsiveModal open={showDeleteModal} onOpenChange={setShowDeleteModal}>
 <ResponsiveModalContent className="sm:max-w-md">
            <ResponsiveModalHeader>
 <ResponsiveModalTitle className="flex items-center space-x-2 text-red-600">
 <Trash2 className="h-5 w-5" />
                <span>Delete User</span>
              </ResponsiveModalTitle>
              <ResponsiveModalDescription>
                Are you sure you want to delete {userToDelete?.name} ({userToDelete?.email})?
                This action cannot be undone.
              </ResponsiveModalDescription>
            </ResponsiveModalHeader>
            
 <div className="space-y-4">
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

 <ResponsiveModalFooter className="flex space-x-2">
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
                  onClick={() => setShowDeleteModal(false)}
                  disabled={deleteLoading}
 className="flex-1"
                >
                  Cancel
                </Button>
              </ResponsiveModalFooter>
            </div>
          </ResponsiveModalContent>
        </ResponsiveModal>
      </div>
  )
}