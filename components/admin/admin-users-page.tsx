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
  Crown,
  Settings,
  Loader2,
  AlertCircle,
  CheckCircle,
  Filter,
  UserPlus,
  Shield,
  Eye
} from "lucide-react"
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
      return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400">
          Inactive
        </span>
      )
    }
    
    switch (status) {
      case 'active':
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400">
            Active
          </span>
        )
      case 'pending':
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400">
            Pending
          </span>
        )
      case 'inactive':
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400">
            Inactive
          </span>
        )
      default:
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground dark:bg-card dark:text-muted-foreground">
            {status}
          </span>
        )
    }
  }

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
 <Shield className="w-3 h-3 mr-1" />
            Admin
          </span>
        )
      case 'recruiter':
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400">
 <Users className="w-3 h-3 mr-1" />
            Recruiter
          </span>
        )
      case 'candidate':
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground dark:bg-card dark:text-muted-foreground">
 <Eye className="w-3 h-3 mr-1" />
            Candidate
          </span>
        )
      default:
        return (
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground dark:bg-card dark:text-muted-foreground">
            {role}
          </span>
        )
    }
  }

  // Cool loading component
  const LoadingSpinner = () => (
 <div className="flex items-center justify-center py-12">
     
 <div className="ml-4">
 <div className="flex space-x-1">
         
 <div className="relative">
 <div className="w-12 h-12 rounded-full border-4 border-border"></div>
 <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-4 border-blue-500 border-t-transparent animate-spin"></div>
      </div>
      <br/>
 <p className="text-sm text-muted-foreground mt-2">Loading users...</p>
        </div>
      </div>
    </div>
  )

  return (
 <div className="min-h-screen bg-muted p-6">
 <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
 <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
 <div className="space-y-2">
 <div className="flex items-center gap-3">
              {currentUser.role === 'super_admin' ? (
 <div className="p-2 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-lg">
 <Crown className="h-6 w-6 text-white" />
                </div>
              ) : (
 <div className="p-2 bg-gradient-to-br from-primary to-primary/80 rounded-lg">
 <Settings className="h-6 w-6 text-white" />
                </div>
              )}
              <div>
 <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                  Users Management
                </h1>
 <p className="text-muted-foreground">
                  {currentUser.role === 'super_admin' 
                    ? 'Manage users across all tenants'
                    : 'Manage users in your organization'
                  }
                </p>
              </div>
            </div>
            
 <div className="flex flex-wrap items-center gap-2">
 <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400 border dark:border-blue-800/50">
                {currentUser.role === 'super_admin' ? 'Super Admin' : 'Admin'}
              </span>
              {/* {currentUser.tenantId && (
 <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-muted text-foreground dark:bg-card dark:text-muted-foreground border ">
 <Building className="h-3 w-3 mr-1" />
                  Tenant: {currentUser.tenantId}
                </span>
              )} */}
            </div>
          </div>
          
          <button 
            onClick={handleCreateUser}
 className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-white rounded-lg font-medium transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105"
          >
 <UserPlus className="h-5 w-5" />
            Add User
          </button>
        </div>

        {/* Success/Error Messages */}
        {successMessage && (
 <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
 <div className="flex items-center">
 <CheckCircle className="h-5 w-5 text-green-500 dark:text-green-400 mr-3" />
 <span className="text-green-800 dark:text-green-300">{successMessage}</span>
            </div>
          </div>
        )}

        {error && (
 <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
 <div className="flex items-center">
 <AlertCircle className="h-5 w-5 text-red-500 dark:text-red-400 mr-3" />
 <span className="text-red-800 dark:text-red-300">{error}</span>
            </div>
          </div>
        )}

        {/* Filters and Search */}
 <div className="bg-white dark:bg-card border border-border rounded-xl shadow-sm p-6">
 <h3 className="text-lg font-semibold text-foreground mb-4">Search & Filter</h3>
 <div className="flex flex-col lg:flex-row gap-4">
 <div className="flex-1">
 <div className="relative">
 <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search by name, email, department, or title..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full pl-10 pr-3 py-3 bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-foreground placeholder:text-muted-foreground"
                />
              </div>
            </div>
            
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
 className="px-4 py-3 bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-foreground"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="recruiter">Recruiter</option>
              <option value="candidate">Candidate</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
 className="px-4 py-3 bg-muted border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-foreground"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Users Table */}
 <div className="bg-white dark:bg-card border border-border rounded-xl shadow-sm overflow-hidden">
 <div className="px-6 py-4 border-b border-border bg-muted/50">
 <div className="flex items-center justify-between">
 <div className="flex items-center gap-3">
 <Users className="h-5 w-5 text-muted-foreground" />
 <h2 className="text-lg font-semibold text-foreground">All Users</h2>
 <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
                  {filteredUsers.length} of {users.length}
                </span>
              </div>
            </div>
 <p className="text-sm text-muted-foreground mt-1">
              {searchQuery || roleFilter !== 'all' || statusFilter !== 'all' 
                ? 'Filtered results' 
                : 'Complete list of users in your organization'
              }
            </p>
          </div>

 <div className="overflow-x-auto">
            {loading ? (
              <LoadingSpinner />
            ) : filteredUsers.length === 0 ? (
 <div className="text-center py-12">
 <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
 <Users className="h-8 w-8 text-muted-foreground" />
                </div>
 <h3 className="text-lg font-medium text-foreground mb-2">
                  {users.length === 0 ? 'No users found' : 'No users match your filters'}
                </h3>
 <p className="text-muted-foreground mb-6">
                  {users.length === 0 
                    ? 'Get started by creating your first user.'
                    : 'Try adjusting your search or filter criteria.'
                  }
                </p>
                {users.length === 0 && (
                  <button 
                    onClick={handleCreateUser}
 className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                  >
 <Plus className="h-4 w-4" />
                    Add User
                  </button>
                )}
              </div>
            ) : (
 <table className="min-w-full divide-y divide-border">
 <thead className="bg-muted/50">
                  <tr>
 <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">User</th>
 <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</th>
 <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</th>
 <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Details</th>
 <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Created</th>
 <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
 <tbody className="bg-white dark:bg-card divide-y divide-border">
                  {filteredUsers.map((user) => {
                    console.log('Rendering user:', user) // Debug log
                    return (
 <tr key={user.id} className="hover:bg-muted/50 transition-colors">
 <td className="px-6 py-4 whitespace-nowrap">
 <div className="space-y-1">
 <div className="font-medium text-foreground">{user.name}</div>
 <div className="text-sm text-muted-foreground flex items-center gap-1">
 <Mail className="h-3 w-3" />
                            {user.email}
                          </div>
                          {user.mustChangePassword && (
 <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400">
                              Must change password
                            </span>
                          )}
                        </div>
                      </td>
                      
 <td className="px-6 py-4 whitespace-nowrap">
 <div className="space-y-1">
                          {getRoleBadge(user.role)}
                          {user.subscription && (
 <div className="text-xs text-muted-foreground">
                              {user.subscription.tier}
                            </div>
                          )}
                        </div>
                      </td>
                      
 <td className="px-6 py-4 whitespace-nowrap">
 <div className="space-y-1">
                          {getStatusBadge(user.status, user.isActive)}
                          {!user.emailVerified && (
 <div className="text-xs text-amber-600 dark:text-amber-400">
                              Email not verified
                            </div>
                          )}
                        </div>
                      </td>
                      
 <td className="px-6 py-4 whitespace-nowrap">
 <div className="space-y-1 text-sm text-muted-foreground">
                          {user.title && (
 <div className="flex items-center gap-1">
 <Building className="h-3 w-3" />
                              {user.title}
                            </div>
                          )}
                          {user.department && (
 <div className="text-xs text-muted-foreground">
                              {user.department}
                            </div>
                          )}
                          {user.location && (
 <div className="flex items-center gap-1">
 <MapPin className="h-3 w-3" />
                              {user.location}
                            </div>
                          )}
                          {user.phone && (
 <div className="flex items-center gap-1">
 <Phone className="h-3 w-3" />
                              {user.phone}
                            </div>
                          )}
                        </div>
                      </td>
                      
 <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      
 <td className="px-6 py-4 whitespace-nowrap">
 <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditUser(user)}
 className="p-2 text-primary hover:text-primary/80 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                            title="Edit user"
                          >
 <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal(user)}
 className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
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
    </div>
  )
}