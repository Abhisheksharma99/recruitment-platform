import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

// Types
interface Company {
  id: string
  name: string
  email: string
  phone?: string
  website?: string
  industry?: string
  size?: string
  location?: string
  description?: string
  logo?: string
  tenantId: string
  createdAt: string
  updatedAt?: string
}

interface CreateCompanyData {
  name: string
  email: string
  phone?: string
  website?: string
  industry?: string
  size?: string
  location?: string
  description?: string
  tenantId?: string
}

// API Functions
const fetchCompanies = async (): Promise<{ companies: Company[]; total: number }> => {
  const response = await fetch("/api/companies")
  if (!response.ok) {
    throw new Error(`Failed to fetch companies: ${response.statusText}`)
  }
  return response.json()
}

const createCompany = async (companyData: CreateCompanyData) => {
  const response = await fetch("/api/companies", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(companyData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to create company")
  }
  
  return response.json()
}

const updateCompany = async ({ 
  companyId, 
  companyData 
}: { 
  companyId: string
  companyData: Partial<CreateCompanyData> 
}) => {
  const response = await fetch(`/api/companies?id=${companyId}`, {
    method: "PUT",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(companyData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to update company")
  }
  
  return response.json()
}

const deleteCompany = async (companyId: string) => {
  const response = await fetch(`/api/companies?id=${companyId}`, {
    method: "DELETE"
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to delete company")
  }
  
  return response.json()
}

// Query Keys
export const companyKeys = {
  all: ['companies'] as const,
  lists: () => [...companyKeys.all, 'list'] as const,
  list: (filters: Record<string, any>) => [...companyKeys.lists(), filters] as const,
  details: () => [...companyKeys.all, 'detail'] as const,
  detail: (id: string) => [...companyKeys.details(), id] as const,
}

// Hooks
export const useCompanies = () => {
  return useQuery({
    queryKey: companyKeys.lists(),
    queryFn: fetchCompanies,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export const useCreateCompany = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createCompany,
    onSuccess: (data) => {
      toast.success(`Company "${data.company.name}" created successfully`)
      queryClient.invalidateQueries({ queryKey: companyKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to create company: ${error.message}`)
    },
  })
}

export const useUpdateCompany = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: updateCompany,
    onSuccess: (data, variables) => {
      toast.success("Company updated successfully")
      queryClient.invalidateQueries({ queryKey: companyKeys.lists() })
      queryClient.setQueryData(
        companyKeys.detail(variables.companyId),
        data
      )
    },
    onError: (error: Error) => {
      toast.error(`Failed to update company: ${error.message}`)
    },
  })
}

export const useDeleteCompany = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: deleteCompany,
    onSuccess: (data) => {
      toast.success(`Company "${data.deletedCompany.name}" deleted successfully`)
      queryClient.invalidateQueries({ queryKey: companyKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete company: ${error.message}`)
    },
  })
}