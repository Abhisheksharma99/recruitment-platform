import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

// Types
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
  billing: {
    monthlyPrice: number
    nextBillingDate: string
    paymentStatus: string
  }
  usage: {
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

// API Functions
const fetchTenants = async (): Promise<{ tenants: Tenant[]; total: number }> => {
  const response = await fetch("/api/super-admin/tenants")
  if (!response.ok) {
    throw new Error(`Failed to fetch tenants: ${response.statusText}`)
  }
  return response.json()
}

const fetchTenantDataCounts = async (tenantId: string) => {
  const response = await fetch(`/api/super-admin/tenants/${tenantId}/data-counts`)
  if (!response.ok) {
    throw new Error(`Failed to fetch tenant data counts: ${response.statusText}`)
  }
  return response.json()
}

const deleteTenantData = async ({ 
  tenantId, 
  options 
}: { 
  tenantId: string
  options: DeletionOptions 
}) => {
  const response = await fetch(`/api/super-admin/tenants/${tenantId}/edit`, {
    method: "DELETE",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ options })
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to delete tenant data")
  }
  
  return response.json()
}

const suspendTenant = async (tenantId: string) => {
  const response = await fetch(`/api/super-admin/tenants/${tenantId}/suspend`, {
    method: "POST",
  })
  
  if (!response.ok) {
    throw new Error("Failed to suspend tenant")
  }
  
  return response.json()
}

const activateTenant = async (tenantId: string) => {
  const response = await fetch(`/api/super-admin/tenants/${tenantId}/activate`, {
    method: "POST",
  })
  
  if (!response.ok) {
    throw new Error("Failed to activate tenant")
  }
  
  return response.json()
}

// Query Keys
export const tenantKeys = {
  all: ['tenants'] as const,
  lists: () => [...tenantKeys.all, 'list'] as const,
  list: (filters: string) => [...tenantKeys.lists(), { filters }] as const,
  details: () => [...tenantKeys.all, 'detail'] as const,
  detail: (id: string) => [...tenantKeys.details(), id] as const,
  dataCounts: (id: string) => [...tenantKeys.detail(id), 'data-counts'] as const,
}

// Hooks
export const useTenants = () => {
  return useQuery({
    queryKey: tenantKeys.lists(),
    queryFn: fetchTenants,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export const useTenantDataCounts = (tenantId: string) => {
  return useQuery({
    queryKey: tenantKeys.dataCounts(tenantId),
    queryFn: () => fetchTenantDataCounts(tenantId),
    enabled: !!tenantId,
    staleTime: 2 * 60 * 1000, // 2 minutes
  })
}

export const useDeleteTenantData = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: deleteTenantData,
    onSuccess: (data, variables) => {
      toast.success(`Selected data for tenant deleted successfully`)
      // Invalidate and refetch tenants list
      queryClient.invalidateQueries({ queryKey: tenantKeys.lists() })
      // Invalidate the specific tenant's data counts
      queryClient.invalidateQueries({ 
        queryKey: tenantKeys.dataCounts(variables.tenantId) 
      })
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`)
    },
  })
}

export const useSuspendTenant = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: suspendTenant,
    onSuccess: () => {
      toast.success("Tenant suspended successfully")
      queryClient.invalidateQueries({ queryKey: tenantKeys.lists() })
    },
    onError: () => {
      toast.error("Failed to suspend tenant")
    },
  })
}

export const useActivateTenant = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: activateTenant,
    onSuccess: () => {
      toast.success("Tenant activated successfully")
      queryClient.invalidateQueries({ queryKey: tenantKeys.lists() })
    },
    onError: () => {
      toast.error("Failed to activate tenant")
    },
  })
}