"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Building2,
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Pause,
  Play,
  Users,
  Briefcase,
  ClipboardList,
  DollarSign,
  Calendar,
  AlertTriangle,
  Loader2,
  X,
} from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useTenants, useTenantDataCounts, useDeleteTenantData, useSuspendTenant, useActivateTenant } from "@/hooks/use-tenants"

interface Tenant {
  id: string
  companyName: string
  subscriptionStatus: string
  plan: string
  createdAt: string
  lastActive: string
  admins: string[]
  recruiters: string[]
  candidates: string[]
  settings: {
    maxUsers: number
    maxJobs: number
    featuresEnabled: string[]
  }
  billing?: {
    monthlyPrice: number
    nextBillingDate: string
    paymentStatus: string
  }
  usage?: {
    activeUsers: number
    jobsPosted: number
    testsAssigned: number
    storageUsed: string
  }
}

interface DeletionOptions {
  candidates: boolean
  users: boolean
  jobs: boolean
  applications: boolean
  auditLogs: boolean
  notifications: boolean
  tenant: boolean
  company: boolean
}

interface DeleteModalState {
  isOpen: boolean
  tenant: Tenant | null
  isDeleting: boolean
  isLoadingCounts: boolean
  progress: string
  options: DeletionOptions
  dataCounts: {
    candidates: number
    users: number
    jobs: number
    applications: number
    auditLogs: number
    notifications: number
  } | null
}

export function SuperAdminTenantsPage() {
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [planFilter, setPlanFilter] = useState("all")
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    isOpen: false,
    tenant: null,
    isDeleting: false,
    isLoadingCounts: false,
    progress: "",
    options: {
      candidates: true,
      users: true,
      jobs: true,
      applications: true,
      auditLogs: true,
      notifications: true,
      tenant: false,
      company: false
    },
    dataCounts: null
  })
  const router = useRouter()

  // TanStack Query hooks
  const { data: tenantsData, isLoading, error } = useTenants()
  const deleteTenantDataMutation = useDeleteTenantData()
  const suspendTenantMutation = useSuspendTenant()
  const activateTenantMutation = useActivateTenant()
  
  // Data counts query for the selected tenant
  const { 
    data: dataCounts, 
    isLoading: isLoadingCounts,
    error: dataCountsError
  } = useTenantDataCounts(deleteModal.tenant?.id || "")

  const tenants = tenantsData?.tenants || []

  // Update modal state when data counts are loaded
  useEffect(() => {
    if (deleteModal.tenant && dataCounts && !isLoadingCounts) {
      const hasData = dataCounts.candidates > 0 || dataCounts.users > 0 || dataCounts.jobs > 0 || 
                     dataCounts.applications > 0 || dataCounts.auditLogs > 0 || dataCounts.notifications > 0
      
      setDeleteModal(prev => ({ 
        ...prev, 
        isLoadingCounts: false,
        dataCounts: dataCounts,
        options: {
          candidates: dataCounts.candidates > 0,
          users: dataCounts.users > 0,
          jobs: dataCounts.jobs > 0,
          applications: dataCounts.applications > 0,
          auditLogs: dataCounts.auditLogs > 0,
          notifications: dataCounts.notifications > 0,
          tenant: !hasData, // Auto-select tenant deletion if no data exists
          company: false
        }
      }))
    }
    
    if (dataCountsError && deleteModal.tenant) {
      setDeleteModal(prev => ({ 
        ...prev, 
        isLoadingCounts: false,
        dataCounts: {
          candidates: 0,
          users: 0,
          jobs: 0,
          applications: 0,
          auditLogs: 0,
          notifications: 0
        },
        options: {
          ...prev.options,
          tenant: true // Auto-select tenant if API fails
        }
      }))
    }
  }, [dataCounts, isLoadingCounts, dataCountsError, deleteModal.tenant])

  const handleSuspendTenant = (tenantId: string) => {
    suspendTenantMutation.mutate(tenantId)
  }

  const handleActivateTenant = (tenantId: string) => {
    activateTenantMutation.mutate(tenantId)
  }

  const handleEditTenant = (tenantId: string) => {
    router.push(`/super-admin/tenants/${tenantId}/edit`)
  }

  const openDeleteModal = (tenant: Tenant) => {
    // Open modal with loading state
    setDeleteModal({
      isOpen: true,
      tenant,
      isDeleting: false,
      isLoadingCounts: true,
      progress: "",
      options: {
        candidates: false,
        users: false,
        jobs: false,
        applications: false,
        auditLogs: false,
        notifications: false,
        tenant: false,
        company: false
      },
      dataCounts: null
    })
  }

  const closeDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      tenant: null,
      isDeleting: false,
      isLoadingCounts: false,
      progress: "",
      options: {
        candidates: true,
        users: true,
        jobs: true,
        applications: true,
        auditLogs: true,
        notifications: true,
        tenant: false,
        company: false
      },
      dataCounts: null
    })
  }

  const updateDeletionOption = (option: keyof DeletionOptions, value: boolean) => {
    setDeleteModal(prev => ({
      ...prev,
      options: { ...prev.options, [option]: value }
    }))
  }

  const handleDeleteTenant = () => {
    if (!deleteModal.tenant) return

    // Check if at least one option is selected
    const hasSelection = Object.values(deleteModal.options).some(Boolean)
    if (!hasSelection) {
      toast.error("Please select at least one item to delete")
      return
    }

    setDeleteModal(prev => ({ ...prev, isDeleting: true, progress: "Initializing selective deletion..." }))

    // Create dynamic progress messages based on selected options
    const progressMessages = ["Initializing selective deletion..."]
    
    if (deleteModal.options.candidates) progressMessages.push("Deleting candidates...")
    if (deleteModal.options.auditLogs) progressMessages.push("Removing audit logs...")
    if (deleteModal.options.users) progressMessages.push("Deleting user accounts...")
    if (deleteModal.options.jobs) progressMessages.push("Removing job postings...")
    if (deleteModal.options.applications) progressMessages.push("Deleting applications...")
    if (deleteModal.options.notifications) progressMessages.push("Cleaning up notifications...")
    if (deleteModal.options.tenant) progressMessages.push("Deleting tenant record...")
    if (deleteModal.options.company) progressMessages.push("Removing company data...")
    
    progressMessages.push("Finalizing deletion...")

    let messageIndex = 0
    const progressInterval = setInterval(() => {
      if (messageIndex < progressMessages.length - 1) {
        messageIndex++
        setDeleteModal(prev => ({ ...prev, progress: progressMessages[messageIndex] }))
      }
    }, 1000)

    deleteTenantDataMutation.mutate(
      { 
        tenantId: deleteModal.tenant.id, 
        options: deleteModal.options 
      },
      {
        onSuccess: () => {
          clearInterval(progressInterval)
          setDeleteModal(prev => ({ ...prev, progress: "Deletion completed successfully!" }))
          
          setTimeout(() => {
            closeDeleteModal()
          }, 1000)
        },
        onError: () => {
          clearInterval(progressInterval)
          setDeleteModal(prev => ({ ...prev, isDeleting: false, progress: "" }))
        }
      }
    )
  }

  const filteredTenants = tenants.filter((tenant) => {
    const matchesSearch = tenant.companyName.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === "all" || tenant.subscriptionStatus === statusFilter
    const matchesPlan = planFilter === "all" || tenant.plan === planFilter
    return matchesSearch && matchesStatus && matchesPlan
  })

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-800">Active</Badge>
      case "trial":
        return <Badge className="bg-blue-100 text-blue-800">Trial</Badge>
      case "suspended":
        return <Badge className="bg-red-100 text-red-800">Suspended</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">{status}</Badge>
    }
  }

  const getPlanBadge = (plan: string) => {
    const colors = {
      free: "bg-gray-100 text-gray-800",
      pro: "bg-blue-100 text-blue-800",
      enterprise: "bg-purple-100 text-purple-800",
    }
    return <Badge className={colors[plan as keyof typeof colors] || colors.free}>{plan.toUpperCase()}</Badge>
  }

  const getPaymentStatusIcon = (status: string) => {
    switch (status) {
      case "paid":
        return <DollarSign className="h-4 w-4 text-green-600" />
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-red-600" />
      case "trial":
        return <Calendar className="h-4 w-4 text-blue-600" />
      default:
        return <DollarSign className="h-4 w-4 text-gray-600" />
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 mb-2">Failed to load tenants</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Tenant Management</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage all companies using your platform</p>
        </div>
        <Button asChild>
          <Link href="/super-admin/tenants/new">
            <Plus className="h-4 w-4 mr-2" />
            Add Tenant
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search tenants..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="trial">Trial</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
              </SelectContent>
            </Select>
            <Select value={planFilter} onValueChange={setPlanFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Plans</SelectItem>
                <SelectItem value="free">Free</SelectItem>
                <SelectItem value="pro">Pro</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tenants List */}
      <div className="space-y-4">
        {filteredTenants.map((tenant) => (
          <Card key={tenant.id}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <Building2 className="h-10 w-10 text-gray-400" />
                  <div>
                    <h3 className="text-lg font-semibold">{tenant.companyName}</h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <div className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        {tenant.usage?.activeUsers || 0} users
                      </div>
                      <div className="flex items-center">
                        <Briefcase className="h-4 w-4 mr-1" />
                        {tenant.usage?.jobsPosted || 0} jobs
                      </div>
                      <div className="flex items-center">
                        <ClipboardList className="h-4 w-4 mr-1" />
                        {tenant.usage?.testsAssigned || 0} tests
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <div className="flex items-center space-x-2">
                      {getStatusBadge(tenant.subscriptionStatus)}
                      {getPlanBadge(tenant.plan)}
                    </div>
                    <div className="flex items-center mt-1 text-sm text-gray-600">
                      {tenant.billing && getPaymentStatusIcon(tenant.billing.paymentStatus)}
                      <span className="ml-1">${tenant.billing?.monthlyPrice || 0}/mo</span>
                    </div>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onClick={() => handleEditTenant(tenant.id)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit Details
                      </DropdownMenuItem>
                      {tenant.subscriptionStatus === "active" ? (
                        <DropdownMenuItem onClick={() => handleSuspendTenant(tenant.id)} className="text-red-600">
                          <Pause className="h-4 w-4 mr-2" />
                          Suspend
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onClick={() => handleActivateTenant(tenant.id)} className="text-green-600">
                          <Play className="h-4 w-4 mr-2" />
                          Activate
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => openDeleteModal(tenant)} className="text-red-600">
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Usage Details */}
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Storage Used</p>
                  <p className="font-medium">{tenant.usage?.storageUsed || '0 MB'}</p>
                </div>
                <div>
                  <p className="text-gray-600">Last Active</p>
                  <p className="font-medium">{tenant.lastActive ? new Date(tenant.lastActive).toLocaleDateString() : 'Never'}</p>
                </div>
                <div>
                  <p className="text-gray-600">Created</p>
                  <p className="font-medium">{tenant.createdAt ? new Date(tenant.createdAt).toLocaleDateString() : 'Unknown'}</p>
                </div>
                <div>
                  <p className="text-gray-600">Next Billing</p>
                  <p className="font-medium">{tenant.billing?.nextBillingDate ? new Date(tenant.billing.nextBillingDate).toLocaleDateString() : 'N/A'}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredTenants.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No tenants found</h3>
            <p className="text-gray-600">No tenants match your current filters.</p>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Modal */}
      <ResponsiveModal open={deleteModal.isOpen} onOpenChange={closeDeleteModal}>
        <ResponsiveModalContent className="sm:max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center text-red-600">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Selective Data Deletion
            </ResponsiveModalTitle>
            <ResponsiveModalDescription className="text-left">
              {deleteModal.isDeleting ? (
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    <span>Processing deletion...</span>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-sm text-gray-700">{deleteModal.progress}</p>
                  </div>
                  <div className="text-xs text-gray-500">
                    Please wait while we process your selection.
                  </div>
                </div>
              ) : deleteModal.isLoadingCounts ? (
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    <span>Loading tenant details...</span>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-sm text-blue-800">
                      Please wait while we analyze the tenant's data to determine what can be deleted.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p>
                    Select which data to delete for{" "}
                    <span className="font-semibold">{deleteModal.tenant?.companyName}</span>:
                  </p>
                  
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-sm text-blue-800 font-medium">Choose what to delete:</p>
                    <p className="text-sm text-blue-700 mt-1">
                      Only items with existing records are shown below and can be selected for deletion.
                    </p>
                  </div>

                  <div className="space-y-3 max-h-80 overflow-y-auto">
                    {/* Data Options - Only show items with records > 0 */}
                    <div className="space-y-3">
                      {deleteModal.dataCounts && deleteModal.dataCounts.candidates > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id="candidates"
                            checked={deleteModal.options.candidates}
                            onCheckedChange={(checked) => updateDeletionOption('candidates', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="candidates" className="text-sm font-medium cursor-pointer">
                              Candidates
                            </Label>
                            <p className="text-xs text-gray-600">
                              {deleteModal.dataCounts.candidates} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.users > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id="users"
                            checked={deleteModal.options.users}
                            onCheckedChange={(checked) => updateDeletionOption('users', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="users" className="text-sm font-medium cursor-pointer">
                              User Accounts
                            </Label>
                            <p className="text-xs text-gray-600">
                              {deleteModal.dataCounts.users} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.jobs > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id="jobs"
                            checked={deleteModal.options.jobs}
                            onCheckedChange={(checked) => updateDeletionOption('jobs', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="jobs" className="text-sm font-medium cursor-pointer">
                              Job Postings
                            </Label>
                            <p className="text-xs text-gray-600">
                              {deleteModal.dataCounts.jobs} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.applications > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id="applications"
                            checked={deleteModal.options.applications}
                            onCheckedChange={(checked) => updateDeletionOption('applications', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="applications" className="text-sm font-medium cursor-pointer">
                              Job Applications
                            </Label>
                            <p className="text-xs text-gray-600">
                              {deleteModal.dataCounts.applications} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.auditLogs > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id="auditLogs"
                            checked={deleteModal.options.auditLogs}
                            onCheckedChange={(checked) => updateDeletionOption('auditLogs', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="auditLogs" className="text-sm font-medium cursor-pointer">
                              Audit Logs
                            </Label>
                            <p className="text-xs text-gray-600">
                              {deleteModal.dataCounts.auditLogs} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.notifications > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                          <Checkbox
                            id="notifications"
                            checked={deleteModal.options.notifications}
                            onCheckedChange={(checked) => updateDeletionOption('notifications', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="notifications" className="text-sm font-medium cursor-pointer">
                              Notifications
                            </Label>
                            <p className="text-xs text-gray-600">
                              {deleteModal.dataCounts.notifications} records
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Show message if no data exists */}
                      {deleteModal.dataCounts && 
                       deleteModal.dataCounts.candidates === 0 && 
                       deleteModal.dataCounts.users === 0 && 
                       deleteModal.dataCounts.jobs === 0 && 
                       deleteModal.dataCounts.applications === 0 && 
                       deleteModal.dataCounts.auditLogs === 0 && 
                       deleteModal.dataCounts.notifications === 0 && (
                        <div className="text-center py-4">
                          <p className="text-sm text-gray-600">
                            No data records found for this tenant.
                          </p>
                        </div>
                      )}

                      {/* Tenant and Company - These are more dangerous and always shown */}
                      <div className="border-t pt-3 mt-4">
                        <p className="text-sm font-medium text-red-600 mb-3">⚠️ Dangerous Operations:</p>
                        
                        <div className="flex items-center space-x-3 p-3 border border-red-200 rounded-lg hover:bg-red-50">
                          <Checkbox
                            id="tenant"
                            checked={deleteModal.options.tenant}
                            onCheckedChange={(checked) => updateDeletionOption('tenant', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="tenant" className="text-sm font-medium cursor-pointer text-red-700">
                              Delete Tenant Record
                            </Label>
                            <p className="text-xs text-red-600">
                              This will remove the tenant entirely from the system
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 p-3 border border-red-200 rounded-lg hover:bg-red-50 mt-2">
                          <Checkbox
                            id="company"
                            checked={deleteModal.options.company}
                            onCheckedChange={(checked) => updateDeletionOption('company', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="company" className="text-sm font-medium cursor-pointer text-red-700">
                              Delete Company Record
                            </Label>
                            <p className="text-xs text-red-600">
                              This will remove the company data entirely
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {Object.values(deleteModal.options).some(Boolean) && (
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                      <p className="text-sm text-yellow-800 font-medium">⚠️ Warning</p>
                      <p className="text-sm text-yellow-700 mt-1">
                        Selected data will be permanently deleted and cannot be recovered.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>
          {!deleteModal.isDeleting && !deleteModal.isLoadingCounts && deleteModal.dataCounts && (
            <ResponsiveModalFooter className="flex space-x-2">
              <Button variant="outline" onClick={closeDeleteModal}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteTenant}
                disabled={!Object.values(deleteModal.options).some(Boolean)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Selected Items
              </Button>
            </ResponsiveModalFooter>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}