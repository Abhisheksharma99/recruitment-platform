"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge"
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
  AlertTriangle,
  Loader2,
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

const AVATAR_TINTS = [
  "bg-primary-soft text-primary",
  "bg-violet-soft text-violet",
  "bg-success-soft text-success",
  "bg-warning-soft text-warning",
]

function tenantInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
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

  const getStatusBadge = (tenant: Tenant) => {
    if (tenant.billing?.paymentStatus === "overdue") {
      return <StatusBadge label="Past due" tone="danger" />
    }
    switch (tenant.subscriptionStatus) {
      case "active":
        return <StatusBadge label="Active" tone="success" />
      case "trial":
        return <StatusBadge label="Trial" tone="accent" />
      case "suspended":
        return <StatusBadge label="Suspended" tone="danger" />
      default:
        return <StatusBadge label={tenant.subscriptionStatus} tone="neutral" />
    }
  }

  const PLAN_TONES: Record<string, StatusTone> = {
    free: "neutral",
    pro: "accent",
    enterprise: "violet",
  }

  const getPlanBadge = (plan: string) => (
    <StatusBadge
      label={plan.charAt(0).toUpperCase() + plan.slice(1)}
      tone={PLAN_TONES[plan] ?? "neutral"}
    />
  )

  // Platform KPIs derived from the already-fetched tenant list
  const activeCount = tenants.filter((t) => t.subscriptionStatus === "active").length
  const trialCount = tenants.filter((t) => t.subscriptionStatus === "trial").length
  const pastDueCount = tenants.filter((t) => t.billing?.paymentStatus === "overdue").length
  const totalMrr = tenants.reduce((sum, t) => sum + (t.billing?.monthlyPrice || 0), 0)
  // TODO(design): churn % and incidents KPI cells need data not fetched on this page

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-20 w-full rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-destructive mb-2">Failed to load tenants</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title text-foreground">Tenants</h1>
          <p className="text-meta text-muted-foreground mt-0.5">Manage all companies using your platform</p>
        </div>
        <Button asChild className="h-8 text-[12.5px]">
          <Link href="/super-admin/tenants/new">
            <Plus className="h-4 w-4 mr-2" />
            Add Tenant
          </Link>
        </Button>
      </div>

      {/* Platform KPI strip */}
      <div className="flex flex-col sm:flex-row rounded-lg border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border-subtle">
        <div className="flex-1 px-4 py-3">
          <p className="table-header-micro text-faint">Tenants</p>
          <p className="text-xl font-semibold">{tenants.length}</p>
          <p className="text-meta text-muted-foreground">{activeCount} active</p>
        </div>
        <div className="flex-1 px-4 py-3">
          <p className="table-header-micro text-faint">MRR</p>
          <p className="text-xl font-semibold">${totalMrr.toLocaleString()}</p>
          <p className="text-meta text-muted-foreground">across all tenants</p>
        </div>
        <div className="flex-1 px-4 py-3">
          <p className="table-header-micro text-faint">Trials</p>
          <p className="text-xl font-semibold">{trialCount}</p>
          <p className="text-meta text-muted-foreground">in evaluation</p>
        </div>
        <div className="flex-1 px-4 py-3">
          <p className="table-header-micro text-faint">Past due</p>
          <p className="text-xl font-semibold">{pastDueCount}</p>
          <p className="text-meta text-muted-foreground">need follow-up</p>
        </div>
      </div>

      {/* Tenant table */}
      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-3.5 w-3.5" />
            <Input
              placeholder="Search tenants..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-8 text-[12.5px] rounded-md"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-36 h-8 text-[12.5px] rounded-md">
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
            <SelectTrigger className="w-36 h-8 text-[12.5px] rounded-md">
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

        {filteredTenants.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <Building2 className="h-8 w-8 text-faint mx-auto mb-3" />
            <h3 className="section-header text-foreground mb-1">No tenants found</h3>
            <p className="text-meta text-muted-foreground mb-4">No tenants match your current filters.</p>
            <Button
              variant="outline"
              className="h-8 text-[12.5px]"
              onClick={() => {
                setSearchTerm("")
                setStatusFilter("all")
                setPlanFilter("all")
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {/* TODO(design): token-use bar column needs token consumption data not fetched on this page */}
            <table className="w-full text-[13px]">
              <thead>
                <tr className="bg-surface-subtle">
                  <th className="table-header-micro text-faint text-left px-4 py-2">Tenant</th>
                  <th className="table-header-micro text-faint text-left px-4 py-2">Plan</th>
                  <th className="table-header-micro text-faint text-right px-4 py-2">Seats</th>
                  <th className="table-header-micro text-faint text-right px-4 py-2">Jobs</th>
                  <th className="table-header-micro text-faint text-right px-4 py-2">MRR</th>
                  <th className="table-header-micro text-faint text-left px-4 py-2">Last active</th>
                  <th className="table-header-micro text-faint text-left px-4 py-2">Status</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredTenants.map((tenant, index) => (
                  <tr key={tenant.id} className="hover:bg-surface-subtle transition-colors duration-150">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-medium ${AVATAR_TINTS[index % AVATAR_TINTS.length]}`}
                        >
                          {tenantInitials(tenant.companyName)}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">{tenant.companyName}</p>
                          <p className="text-meta text-muted-foreground">
                            Created {tenant.createdAt ? new Date(tenant.createdAt).toLocaleDateString() : "—"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">{getPlanBadge(tenant.plan)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      {tenant.usage?.activeUsers || 0}
                      <span className="text-faint"> / {tenant.settings?.maxUsers ?? "—"}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{tenant.usage?.jobsPosted || 0}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="tabular-nums">${tenant.billing?.monthlyPrice || 0}</span>
                      <span className="text-meta text-muted-foreground">/mo</span>
                      <p className="text-meta text-muted-foreground">
                        {tenant.billing?.nextBillingDate
                          ? `Next ${new Date(tenant.billing.nextBillingDate).toLocaleDateString()}`
                          : "—"}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {tenant.lastActive ? new Date(tenant.lastActive).toLocaleDateString() : "Never"}
                    </td>
                    <td className="px-4 py-2.5">{getStatusBadge(tenant)}</td>
                    <td className="px-2 py-2.5">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEditTenant(tenant.id)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Details
                          </DropdownMenuItem>
                          {tenant.subscriptionStatus === "active" ? (
                            <DropdownMenuItem onClick={() => handleSuspendTenant(tenant.id)} className="text-destructive">
                              <Pause className="h-4 w-4 mr-2" />
                              Suspend
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => handleActivateTenant(tenant.id)} className="text-success">
                              <Play className="h-4 w-4 mr-2" />
                              Activate
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => openDeleteModal(tenant)} className="text-destructive">
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <ResponsiveModal open={deleteModal.isOpen} onOpenChange={closeDeleteModal}>
        <ResponsiveModalContent className="sm:max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center text-destructive">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Selective Data Deletion
            </ResponsiveModalTitle>
            <ResponsiveModalDescription className="text-left">
              {deleteModal.isDeleting ? (
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    <span>Processing deletion...</span>
                  </div>
                  <div className="bg-surface-subtle rounded-lg p-3">
                    <p className="text-sm text-muted-foreground">{deleteModal.progress}</p>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Please wait while we process your selection.
                  </div>
                </div>
              ) : deleteModal.isLoadingCounts ? (
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    <span>Loading tenant details...</span>
                  </div>
                  <div className="bg-primary-soft border border-primary-soft-border rounded-lg p-3">
                    <p className="text-sm text-primary">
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

                  <div className="bg-primary-soft border border-primary-soft-border rounded-lg p-3">
                    <p className="text-sm text-primary font-medium">Choose what to delete:</p>
                    <p className="text-sm text-primary mt-1">
                      Only items with existing records are shown below and can be selected for deletion.
                    </p>
                  </div>

                  <div className="space-y-3 max-h-80 overflow-y-auto">
                    {/* Data Options - Only show items with records > 0 */}
                    <div className="space-y-3">
                      {deleteModal.dataCounts && deleteModal.dataCounts.candidates > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-surface-subtle transition-colors duration-150">
                          <Checkbox
                            id="candidates"
                            checked={deleteModal.options.candidates}
                            onCheckedChange={(checked) => updateDeletionOption('candidates', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="candidates" className="text-sm font-medium cursor-pointer">
                              Candidates
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              {deleteModal.dataCounts.candidates} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.users > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-surface-subtle transition-colors duration-150">
                          <Checkbox
                            id="users"
                            checked={deleteModal.options.users}
                            onCheckedChange={(checked) => updateDeletionOption('users', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="users" className="text-sm font-medium cursor-pointer">
                              User Accounts
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              {deleteModal.dataCounts.users} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.jobs > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-surface-subtle transition-colors duration-150">
                          <Checkbox
                            id="jobs"
                            checked={deleteModal.options.jobs}
                            onCheckedChange={(checked) => updateDeletionOption('jobs', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="jobs" className="text-sm font-medium cursor-pointer">
                              Job Postings
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              {deleteModal.dataCounts.jobs} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.applications > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-surface-subtle transition-colors duration-150">
                          <Checkbox
                            id="applications"
                            checked={deleteModal.options.applications}
                            onCheckedChange={(checked) => updateDeletionOption('applications', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="applications" className="text-sm font-medium cursor-pointer">
                              Job Applications
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              {deleteModal.dataCounts.applications} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.auditLogs > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-surface-subtle transition-colors duration-150">
                          <Checkbox
                            id="auditLogs"
                            checked={deleteModal.options.auditLogs}
                            onCheckedChange={(checked) => updateDeletionOption('auditLogs', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="auditLogs" className="text-sm font-medium cursor-pointer">
                              Audit Logs
                            </Label>
                            <p className="text-xs text-muted-foreground">
                              {deleteModal.dataCounts.auditLogs} records
                            </p>
                          </div>
                        </div>
                      )}

                      {deleteModal.dataCounts && deleteModal.dataCounts.notifications > 0 && (
                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-surface-subtle transition-colors duration-150">
                          <Checkbox
                            id="notifications"
                            checked={deleteModal.options.notifications}
                            onCheckedChange={(checked) => updateDeletionOption('notifications', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="notifications" className="text-sm font-medium cursor-pointer">
                              Notifications
                            </Label>
                            <p className="text-xs text-muted-foreground">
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
                          <p className="text-sm text-muted-foreground">
                            No data records found for this tenant.
                          </p>
                        </div>
                      )}

                      {/* Tenant and Company - These are more dangerous and always shown */}
                      <div className="border-t pt-3 mt-4">
                        <p className="text-sm font-medium text-destructive mb-3">⚠️ Dangerous Operations:</p>

                        <div className="flex items-center space-x-3 p-3 border border-destructive/20 rounded-lg hover:bg-destructive-soft transition-colors duration-150">
                          <Checkbox
                            id="tenant"
                            checked={deleteModal.options.tenant}
                            onCheckedChange={(checked) => updateDeletionOption('tenant', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="tenant" className="text-sm font-medium cursor-pointer text-destructive">
                              Delete Tenant Record
                            </Label>
                            <p className="text-xs text-destructive">
                              This will remove the tenant entirely from the system
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 p-3 border border-destructive/20 rounded-lg hover:bg-destructive-soft transition-colors duration-150 mt-2">
                          <Checkbox
                            id="company"
                            checked={deleteModal.options.company}
                            onCheckedChange={(checked) => updateDeletionOption('company', !!checked)}
                          />
                          <div className="flex-1">
                            <Label htmlFor="company" className="text-sm font-medium cursor-pointer text-destructive">
                              Delete Company Record
                            </Label>
                            <p className="text-xs text-destructive">
                              This will remove the company data entirely
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {Object.values(deleteModal.options).some(Boolean) && (
                    <div className="bg-warning-soft border border-warning/20 rounded-lg p-3">
                      <p className="text-sm text-warning font-medium">⚠️ Warning</p>
                      <p className="text-sm text-warning mt-1">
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
              <Button variant="outline" onClick={closeDeleteModal} className="h-8 text-[12.5px]">
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteTenant}
                disabled={!Object.values(deleteModal.options).some(Boolean)}
                className="h-8 text-[12.5px]"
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
