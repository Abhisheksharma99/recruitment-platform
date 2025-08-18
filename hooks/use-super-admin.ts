import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

// Types
interface SuperAdminStats {
  totalTenants: number
  activeTenants: number
  totalUsers: number
  activeUsers: number
  totalRevenue: number
  monthlyGrowth: number
  storageUsed: string
  totalStorage: string
  recentActivities: Array<{
    id: string
    type: string
    description: string
    timestamp: string
    tenantId?: string
    userId?: string
  }>
  tenantGrowth: Array<{
    month: string
    tenants: number
    revenue: number
  }>
}

interface CreateTenantData {
  companyName: string
  adminEmail: string
  adminName: string
  plan: string
  maxUsers?: number
  maxJobs?: number
  features?: string[]
}

// API Functions
const fetchSuperAdminStats = async (): Promise<SuperAdminStats> => {
  const response = await fetch("/api/super-admin/stats")
  if (!response.ok) {
    throw new Error(`Failed to fetch super admin stats: ${response.statusText}`)
  }
  return response.json()
}

const createTenant = async (tenantData: CreateTenantData) => {
  const response = await fetch("/api/super-admin/tenants", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(tenantData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to create tenant")
  }
  
  return response.json()
}

const createSuperAdminUser = async (userData: {
  name: string
  email: string
  role: string
  tenantId: string
}) => {
  const response = await fetch("/api/super-admin/create-user", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(userData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to create user")
  }
  
  return response.json()
}

// Query Keys
export const superAdminKeys = {
  all: ['super-admin'] as const,
  stats: () => [...superAdminKeys.all, 'stats'] as const,
  activities: () => [...superAdminKeys.all, 'activities'] as const,
}

// Hooks
export const useSuperAdminStats = () => {
  return useQuery({
    queryKey: superAdminKeys.stats(),
    queryFn: fetchSuperAdminStats,
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  })
}

export const useCreateTenant = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createTenant,
    onSuccess: (data) => {
      toast.success(`Tenant "${data.tenant.companyName}" created successfully`)
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: superAdminKeys.stats() })
      queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
    onError: (error: Error) => {
      toast.error(`Failed to create tenant: ${error.message}`)
    },
  })
}

export const useCreateSuperAdminUser = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createSuperAdminUser,
    onSuccess: (data) => {
      toast.success(`User "${data.user.name}" created successfully`)
      // Invalidate users and stats
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: superAdminKeys.stats() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to create user: ${error.message}`)
    },
  })
}