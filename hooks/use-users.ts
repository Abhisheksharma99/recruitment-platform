import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

// Types
interface User {
  id: string
  email: string
  name: string
  role: "admin" | "recruiter" | "candidate"
  status: string
  tenantId?: string | null
  companyId?: string | null
  companyName?: string | null
  subscription?: {
    tier: string
    features: string[]
  } | null
  phone?: string | null
  location?: string | null
  department?: string | null
  title?: string | null
  experience?: string | null
  skills?: string[] | null
  education?: string | null
  assignedTestId?: string | null
  appliedJobs?: string[] | null
  applicationStatus?: Record<string, string> | null
  isActive?: boolean
  emailVerified?: boolean
  mustChangePassword?: boolean
  createdAt: string
  lastLogin?: string | null
  updatedAt?: string | null
}

interface CreateUserData {
  name: string
  email: string
  role: "admin" | "recruiter" | "candidate"
  status?: string
  tenantId?: string
  companyId?: string
  subscription?: object
  phone?: string
  location?: string
  department?: string
  title?: string
  experience?: string
  skills?: string[]
  education?: string
}

interface UsersResponse {
  users: User[]
  total: number
  currentUser: {
    role: string
    tenantId: string | null
    companyId: string | null
  }
}

// API Functions
const fetchUsers = async (params?: {
  role?: string
  status?: string
}): Promise<UsersResponse> => {
  const searchParams = new URLSearchParams()
  if (params?.role && params.role !== 'all') {
    searchParams.append('role', params.role)
  }
  if (params?.status && params.status !== 'all') {
    searchParams.append('status', params.status)
  }
  
  const url = `/api/users${searchParams.toString() ? `?${searchParams}` : ''}`
  const response = await fetch(url)
  
  if (!response.ok) {
    throw new Error(`Failed to fetch users: ${response.statusText}`)
  }
  
  return response.json()
}

const createUser = async (userData: CreateUserData) => {
  const response = await fetch("/api/users", {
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

const updateUser = async ({ 
  userId, 
  userData 
}: { 
  userId: string
  userData: Partial<CreateUserData & { isActive: boolean }> 
}) => {
  const response = await fetch(`/api/users?id=${userId}`, {
    method: "PUT",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(userData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to update user")
  }
  
  return response.json()
}

const deleteUser = async (userId: string) => {
  const response = await fetch(`/api/users?id=${userId}`, {
    method: "DELETE"
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to delete user")
  }
  
  return response.json()
}

// Query Keys
export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: { role?: string; status?: string }) => 
    [...userKeys.lists(), filters] as const,
  details: () => [...userKeys.all, 'detail'] as const,
  detail: (id: string) => [...userKeys.details(), id] as const,
}

// Hooks
export const useUsers = (filters?: { role?: string; status?: string }) => {
  return useQuery({
    queryKey: userKeys.list(filters || {}),
    queryFn: () => fetchUsers(filters),
    staleTime: 3 * 60 * 1000, // 3 minutes
  })
}

export const useCreateUser = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createUser,
    onSuccess: (data) => {
      toast.success(`User "${data.user.name}" created successfully`)
      // Invalidate all user lists
      queryClient.invalidateQueries({ queryKey: userKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to create user: ${error.message}`)
    },
  })
}

export const useUpdateUser = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: updateUser,
    onSuccess: (data, variables) => {
      toast.success("User updated successfully")
      // Invalidate all user lists
      queryClient.invalidateQueries({ queryKey: userKeys.lists() })
      // Update the specific user detail if it exists
      queryClient.setQueryData(
        userKeys.detail(variables.userId),
        data
      )
    },
    onError: (error: Error) => {
      toast.error(`Failed to update user: ${error.message}`)
    },
  })
}

export const useDeleteUser = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: deleteUser,
    onSuccess: (data) => {
      toast.success(`User "${data.deletedUser.name}" deleted successfully`)
      // Invalidate all user lists
      queryClient.invalidateQueries({ queryKey: userKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete user: ${error.message}`)
    },
  })
}

export const useToggleUserStatus = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      updateUser({ userId, userData: { isActive } }),
    onSuccess: (data, variables) => {
      const action = variables.isActive ? "activated" : "suspended"
      toast.success(`User ${action} successfully`)
      queryClient.invalidateQueries({ queryKey: userKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to update user status: ${error.message}`)
    },
  })
}