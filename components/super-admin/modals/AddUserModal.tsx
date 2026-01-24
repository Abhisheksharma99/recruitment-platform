"use client"

import { useState, useEffect } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  User,
  Mail,
  Phone,
  MapPin,
  Shield,
  Building,
  Briefcase,
  CheckCircle,
  AlertCircle,
  Loader2,
  Crown,
  Settings
} from "lucide-react"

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

interface Tenant {
  id: string
  companyId: string
  companyName: string
  plan: string
  subscriptionStatus: string
}

interface UserModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (user: any) => void
  isEdit?: boolean
  existingUser?: any
  tenantId?: string  // When provided, auto-assigns and hides the field
  companyId?: string // When provided, auto-assigns
  mode?: 'standalone' | 'tenant-creation' // Different modes for different contexts
  currentUserRole?: 'admin' | 'super_admin' // Role of the current logged-in user
  currentUserTenant?: string // Tenant of the current logged-in user (for admins)
  currentUserCompany?: string // Company of the current logged-in user (for admins)
}

export function UserModal({ 
  isOpen, 
  onClose, 
  onSuccess, 
  isEdit = false, 
  existingUser = null,
  tenantId,
  companyId,
  mode = 'standalone',
  currentUserRole = 'admin',
  currentUserTenant,
  currentUserCompany
}: UserModalProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [createdUser, setCreatedUser] = useState<any>(null)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [loadingTenants, setLoadingTenants] = useState(false)
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)
  
  const [formData, setFormData] = useState<CreateUserData>({
    email: "",
    name: "",
    role: "candidate",
    tenantId: tenantId || currentUserTenant || "",
    companyId: companyId || currentUserCompany || "",
    phone: "",
    location: "",
    department: "",
    title: ""
  })

  // Determine if current user is super admin
  const isSuperAdmin = currentUserRole === 'super_admin'
  const isAdmin = currentUserRole === 'admin'

  // Fetch tenants for dropdown (only for super admin in standalone mode)
  useEffect(() => {
    if (mode === 'standalone' && isOpen && isSuperAdmin) {
      fetchTenants()
    }
  }, [mode, isOpen, isSuperAdmin])

  // Reset form when modal opens/closes or when tenantId/companyId changes
  useEffect(() => {
    if (isEdit && existingUser) {
      setFormData({
        email: existingUser.email || "",
        name: existingUser.name || "",
        role: existingUser.role || "candidate",
        tenantId: existingUser.tenantId || tenantId || currentUserTenant || "",
        companyId: existingUser.companyId || companyId || currentUserCompany || "",
        phone: existingUser.phone || "",
        location: existingUser.location || "",
        department: existingUser.department || "",
        title: existingUser.title || ""
      })
    } else {
      setFormData({
        email: "",
        name: "",
        role: "candidate",
        tenantId: tenantId || currentUserTenant || "",
        companyId: companyId || currentUserCompany || "",
        phone: "",
        location: "",
        department: "",
        title: ""
      })
    }
    setError("")
    setSuccess(false)
    setCreatedUser(null)
    setSelectedTenant(null)
  }, [isOpen, isEdit, existingUser, tenantId, companyId, currentUserTenant, currentUserCompany])

  const fetchTenants = async () => {
    setLoadingTenants(true)
    try {
      const response = await fetch('/api/super-admin/tenants', {
        credentials: 'include'
      })
      
      if (response.ok) {
        const data = await response.json()
        setTenants(data.tenants || [])
      } else {
        console.error('Failed to fetch tenants')
      }
    } catch (error) {
      console.error('Error fetching tenants:', error)
    } finally {
      setLoadingTenants(false)
    }
  }

  const handleInputChange = (field: keyof CreateUserData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
    setError("")
  }

  const handleTenantSelect = (tenantId: string) => {
    const tenant = tenants.find(t => t.id === tenantId)
    if (tenant) {
      setSelectedTenant(tenant)
      setFormData(prev => ({
        ...prev,
        tenantId: tenant.id,
        companyId: tenant.companyId
      }))
    }
  }

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const validateForm = () => {
    if (!formData.email || !formData.name || !formData.role) {
      setError("Name, email, and role are required")
      return false
    }

    if (!validateEmail(formData.email)) {
      setError("Please enter a valid email address")
      return false
    }

    // For super admin in standalone mode, tenant selection is required
    if (mode === 'standalone' && isSuperAdmin && !formData.tenantId) {
      setError("Please select a tenant")
      return false
    }

    // For regular admin, tenant is automatically set to their tenant
    if (isAdmin && !formData.tenantId) {
      setError("Tenant assignment is required")
      return false
    }

    // Job title is required for candidate and recruiter roles
    if ((formData.role === 'candidate' || formData.role === 'recruiter') && !formData.title?.trim()) {
      setError("Job title is required for candidates and recruiters")
      return false
    }

    return true
  }

  const handleSubmit = async () => {
    if (!validateForm()) return

    setLoading(true)
    setError("")

    try {
      let url, method, submitData

      if (isEdit) {
        // EDITING existing user - use the users/[id] API
        url = `/api/users/${existingUser.id}`
        method = 'PUT'
        submitData = {
          name: formData.name,
          email: formData.email,
          role: formData.role,
          phone: formData.phone,
          location: formData.location,
          department: formData.department,
          title: formData.title,
          isActive: true // You might want to make this configurable
        }
      } else {
        // CREATING new user - use existing super-admin endpoint (now supports both admin and super-admin)
        url = '/api/super-admin/create-user'
        method = 'POST'
        submitData = {
          ...formData,
          // Override with provided tenantId/companyId if in tenant creation mode
          ...(tenantId && { tenantId }),
          ...(companyId && { companyId })
        }
      }

      console.log(`Using endpoint: ${url} for ${currentUserRole} - API handles role restrictions internally`)
      console.log('Submit data:', submitData)

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(submitData)
      })

      const data = await response.json()
      console.log(`${isEdit ? 'Edit' : 'Create'} response:`, data)

      if (response.ok) {
        if (isEdit) {
          // Handle edit response - new API returns { success, message, user }
          onSuccess(data.user || data)
          onClose()
        } else {
          // Handle create response
          setSuccess(true)
          setCreatedUser(data.user || data)
          onSuccess(data.user || data)
        }
      } else {
        setError(data.error || `Failed to ${isEdit ? 'update' : 'create'} user`)
      }
    } catch (error) {
      console.error(`${isEdit ? 'Update' : 'Create'} user error:`, error)
      setError(`Failed to ${isEdit ? 'update' : 'create'} user. Please try again.`)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateAnother = () => {
    setSuccess(false)
    setCreatedUser(null)
    setFormData({
      email: "",
      name: "",
      role: "candidate",
      tenantId: tenantId || currentUserTenant || "",
      companyId: companyId || currentUserCompany || "",
      phone: "",
      location: "",
      department: "",
      title: ""
    })
    setSelectedTenant(null)
  }

  // Determine if job title should be shown
  const shouldShowJobTitle = formData.role === 'candidate' || formData.role === 'recruiter'

  // Determine if tenant selection should be shown
  const shouldShowTenantSelection = mode === 'standalone' && isSuperAdmin

  // Get current tenant info for display
  const getCurrentTenantDisplay = () => {
    if (selectedTenant) return selectedTenant.companyName
    if (currentUserCompany && !isSuperAdmin) {
      // For regular admins, show their tenant (you might want to fetch this name)
      return `Current Tenant (${currentUserCompany})`
    }
    return null
  }

  return (
    <ResponsiveModal open={isOpen} onOpenChange={onClose}>
      <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <ResponsiveModalHeader>
          <ResponsiveModalTitle className="flex items-center gap-2">
            {isSuperAdmin ? (
              <Crown className="h-5 w-5 text-yellow-500" />
            ) : (
              <Settings className="h-5 w-5 text-blue-500" />
            )}
            {isEdit ? 'Edit User' : 'Add New User'}
            {!isEdit && (
              <span className="text-sm font-normal text-gray-500">
                ({isSuperAdmin ? 'Super Admin' : 'Admin'})
              </span>
            )}
          </ResponsiveModalTitle>
          <ResponsiveModalDescription>
            {isEdit 
              ? `Update user information for ${existingUser?.name}`
              : mode === 'tenant-creation' 
                ? 'Add a user to this tenant with a default password'
                : isSuperAdmin
                  ? 'Create a new user account with default password (any tenant)'
                  : 'Create a new user account in your tenant with default password'
            }
          </ResponsiveModalDescription>
        </ResponsiveModalHeader>

        {success && createdUser && !isEdit ? (
          <div className="space-y-6">
            <Alert className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
              <CheckCircle className="h-4 w-4" />
              <AlertDescription className="text-green-800 dark:text-green-200">
                User {isEdit ? 'updated' : 'created'} successfully! 
                {!isEdit && ' Default password: Welcome2025!'}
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
                <div>
                  <Label>Role</Label>
                  <p className="font-medium">{createdUser.role}</p>
                </div>
                <div>
                  <Label>Status</Label>
                  <p className="font-medium">{createdUser.status || 'Active'}</p>
                </div>
                {(selectedTenant || getCurrentTenantDisplay()) && (
                  <div className="col-span-2">
                    <Label>Tenant</Label>
                    <p className="font-medium">{selectedTenant?.companyName || getCurrentTenantDisplay()}</p>
                  </div>
                )}
                <div className="col-span-2">
                  <Label>Subscription Tier</Label>
                  <p className="font-medium">{createdUser.subscription?.tier || 'N/A'}</p>
                </div>
              </div>
            </div>
            
            <div className="flex space-x-2">
              {mode !== 'tenant-creation' && (
                <Button onClick={handleCreateAnother} variant="outline">
                  Create Another User
                </Button>
              )}
              <Button onClick={onClose} className="flex-1">
                {mode === 'tenant-creation' ? 'Continue' : 'Done'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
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
                  onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
                  placeholder="John Doe"
                  required
                  disabled={loading}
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
                  onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
                  placeholder="john.doe@company.com"
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">
                <Shield className="h-4 w-4 inline mr-1" />
                Role *
              </Label>
              <Select 
                value={formData.role} 
                onValueChange={(value) => handleInputChange('role', value as 'admin' | 'recruiter' | 'candidate')}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="candidate">Candidate</SelectItem>
                  <SelectItem value="recruiter">Recruiter</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Tenant Selection - Only for super admin in standalone mode */}
            {shouldShowTenantSelection && (
              <div className="space-y-2">
                <Label htmlFor="tenant">
                  <Building className="h-4 w-4 inline mr-1" />
                  Tenant *
                </Label>
                {loadingTenants ? (
                  <div className="flex items-center space-x-2 p-3 border rounded-md">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Loading tenants...</span>
                  </div>
                ) : (
                  <Select 
                    value={selectedTenant?.id || ""} 
                    onValueChange={handleTenantSelect}
                    disabled={loading}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a tenant" />
                    </SelectTrigger>
                    <SelectContent>
                      {tenants.map((tenant) => (
                        <SelectItem key={tenant.id} value={tenant.id}>
                          <div className="flex flex-col">
                            <span className="font-medium">{tenant.companyName}</span>
                            <span className="text-xs text-gray-500">
                              {tenant.plan.toUpperCase()} • {tenant.subscriptionStatus}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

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
                  disabled={loading}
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
                  disabled={loading}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="department">
                  <Building className="h-4 w-4 inline mr-1" />
                  Department
                </Label>
                <Input
                  id="department"
                  value={formData.department}
                  onChange={(e) => handleInputChange('department', e.target.value)}
                  placeholder="Engineering"
                  disabled={loading}
                />
              </div>
              {shouldShowJobTitle && (
                <div className="space-y-2">
                  <Label htmlFor="title">
                    <Briefcase className="h-4 w-4 inline mr-1" />
                    Job Title *
                  </Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    placeholder={formData.role === 'candidate' ? "Software Engineer" : "Senior Recruiter"}
                    disabled={loading}
                    required
                  />
                </div>
              )}
            </div>

            {/* Info box about tenant assignment */}
            {mode === 'tenant-creation' && (
              <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-2">
                  <Building className="h-4 w-4 inline mr-1" />
                  Automatic Assignment
                </h3>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  This user will be automatically assigned to the tenant being created. Tenant and company IDs will be set automatically.
                </p>
              </div>
            )}

            {/* Admin restriction notice */}
            {isAdmin && mode === 'standalone' && (
              <div className="p-4 bg-amber-50 dark:bg-amber-950 rounded-lg border border-amber-200 dark:border-amber-800">
                <h3 className="font-medium text-amber-800 dark:text-amber-200 mb-2">
                  <Settings className="h-4 w-4 inline mr-1" />
                  Admin Restriction
                </h3>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  As an admin, you can only create users within your own tenant. The user will be automatically assigned to your tenant.
                </p>
              </div>
            )}

            {/* Selected tenant info for super admin */}
            {shouldShowTenantSelection && selectedTenant && (
              <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
                <h3 className="font-medium text-green-800 dark:text-green-200 mb-2">
                  <Building className="h-4 w-4 inline mr-1" />
                  Selected Tenant
                </h3>
                <div className="text-sm text-green-700 dark:text-green-300">
                  <p><strong>Company:</strong> {selectedTenant.companyName}</p>
                  <p><strong>Plan:</strong> {selectedTenant.plan.toUpperCase()}</p>
                  <p><strong>Status:</strong> {selectedTenant.subscriptionStatus}</p>
                </div>
              </div>
            )}

            {/* Default password info */}
            <div className="p-4 bg-yellow-50 dark:bg-yellow-950 rounded-lg border border-yellow-200 dark:border-yellow-800">
              <h3 className="font-medium text-yellow-800 dark:text-yellow-200 mb-2">
                <Shield className="h-4 w-4 inline mr-1" />
                Default Password
              </h3>
              <p className="text-sm text-yellow-700 dark:text-yellow-300">
                {isEdit 
                  ? 'User password will remain unchanged unless reset separately.'
                  : <>The user will be created with password: <code className="bg-yellow-100 dark:bg-yellow-900 px-2 py-1 rounded">Welcome2025!</code> and will be required to change it on first login.</>
                }
              </p>
            </div>

            <div className="flex space-x-2">
              <Button 
                onClick={handleSubmit}
                className="flex-1" 
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading 
                  ? (isEdit ? "Updating..." : "Creating...") 
                  : (isEdit ? "Update User" : "Create User Account")
                }
              </Button>
              <Button 
                variant="outline" 
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}