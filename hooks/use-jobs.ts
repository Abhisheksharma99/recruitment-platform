import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

// Types
interface Job {
  id: string
  title: string
  description: string
  requirements: string[]
  location: string
  type: "full-time" | "part-time" | "contract" | "remote"
  salary?: {
    min: number
    max: number
    currency: string
  }
  companyId: string
  companyName?: string
  tenantId: string
  status: "draft" | "active" | "paused" | "closed"
  postedBy: string
  applicationsCount?: number
  createdAt: string
  updatedAt?: string
  closedAt?: string
}

interface JobApplication {
  id: string
  jobId: string
  candidateId: string
  candidateName: string
  candidateEmail: string
  status: "pending" | "reviewing" | "interviewed" | "offered" | "hired" | "rejected"
  appliedAt: string
  resumeUrl?: string
  coverLetter?: string
  notes?: string
}

interface CreateJobData {
  title: string
  description: string
  requirements: string[]
  location: string
  type: "full-time" | "part-time" | "contract" | "remote"
  salary?: {
    min: number
    max: number
    currency: string
  }
  companyId: string
}

// API Functions
const fetchJobs = async (params?: {
  status?: string
  type?: string
  companyId?: string
}): Promise<{ jobs: Job[]; total: number }> => {
  const searchParams = new URLSearchParams()
  if (params?.status && params.status !== 'all') {
    searchParams.append('status', params.status)
  }
  if (params?.type && params.type !== 'all') {
    searchParams.append('type', params.type)
  }
  if (params?.companyId) {
    searchParams.append('companyId', params.companyId)
  }
  
  const url = `/api/jobs${searchParams.toString() ? `?${searchParams}` : ''}`
  const response = await fetch(url)
  
  if (!response.ok) {
    throw new Error(`Failed to fetch jobs: ${response.statusText}`)
  }
  
  return response.json()
}

const fetchJobApplications = async (jobId: string): Promise<{ applications: JobApplication[]; total: number }> => {
  const response = await fetch(`/api/jobs/${jobId}/applications`)
  if (!response.ok) {
    throw new Error(`Failed to fetch job applications: ${response.statusText}`)
  }
  return response.json()
}

const createJob = async (jobData: CreateJobData) => {
  const response = await fetch("/api/jobs", {
    method: "POST",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(jobData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to create job")
  }
  
  return response.json()
}

const updateJob = async ({ 
  jobId, 
  jobData 
}: { 
  jobId: string
  jobData: Partial<CreateJobData & { status: string }> 
}) => {
  const response = await fetch(`/api/jobs/${jobId}`, {
    method: "PUT",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(jobData)
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to update job")
  }
  
  return response.json()
}

const deleteJob = async (jobId: string) => {
  const response = await fetch(`/api/jobs/${jobId}`, {
    method: "DELETE"
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to delete job")
  }
  
  return response.json()
}

const updateApplicationStatus = async ({
  applicationId,
  status,
  notes
}: {
  applicationId: string
  status: string
  notes?: string
}) => {
  const response = await fetch(`/api/applications/${applicationId}/status`, {
    method: "PUT",
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ status, notes })
  })
  
  if (!response.ok) {
    const errorData = await response.json()
    throw new Error(errorData.error || "Failed to update application status")
  }
  
  return response.json()
}

// Query Keys
export const jobKeys = {
  all: ['jobs'] as const,
  lists: () => [...jobKeys.all, 'list'] as const,
  list: (filters: { status?: string; type?: string; companyId?: string }) => 
    [...jobKeys.lists(), filters] as const,
  details: () => [...jobKeys.all, 'detail'] as const,
  detail: (id: string) => [...jobKeys.details(), id] as const,
  applications: (id: string) => [...jobKeys.detail(id), 'applications'] as const,
}

export const applicationKeys = {
  all: ['applications'] as const,
  lists: () => [...applicationKeys.all, 'list'] as const,
  details: () => [...applicationKeys.all, 'detail'] as const,
  detail: (id: string) => [...applicationKeys.details(), id] as const,
}

// Hooks
export const useJobs = (filters?: { status?: string; type?: string; companyId?: string }) => {
  return useQuery({
    queryKey: jobKeys.list(filters || {}),
    queryFn: () => fetchJobs(filters),
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export const useJobApplications = (jobId: string) => {
  return useQuery({
    queryKey: jobKeys.applications(jobId),
    queryFn: () => fetchJobApplications(jobId),
    enabled: !!jobId,
    staleTime: 3 * 60 * 1000, // 3 minutes
  })
}

export const useCreateJob = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: createJob,
    onSuccess: (data) => {
      toast.success(`Job "${data.job.title}" created successfully`)
      queryClient.invalidateQueries({ queryKey: jobKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to create job: ${error.message}`)
    },
  })
}

export const useUpdateJob = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: updateJob,
    onSuccess: (data, variables) => {
      toast.success("Job updated successfully")
      queryClient.invalidateQueries({ queryKey: jobKeys.lists() })
      queryClient.setQueryData(
        jobKeys.detail(variables.jobId),
        data
      )
    },
    onError: (error: Error) => {
      toast.error(`Failed to update job: ${error.message}`)
    },
  })
}

export const useDeleteJob = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: deleteJob,
    onSuccess: (data) => {
      toast.success(`Job "${data.deletedJob.title}" deleted successfully`)
      queryClient.invalidateQueries({ queryKey: jobKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete job: ${error.message}`)
    },
  })
}

export const useUpdateApplicationStatus = () => {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: updateApplicationStatus,
    onSuccess: (data, variables) => {
      toast.success("Application status updated successfully")
      // Invalidate job applications and application lists
      queryClient.invalidateQueries({ queryKey: jobKeys.all })
      queryClient.invalidateQueries({ queryKey: applicationKeys.lists() })
    },
    onError: (error: Error) => {
      toast.error(`Failed to update application status: ${error.message}`)
    },
  })
}