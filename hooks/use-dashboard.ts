import { useQuery } from "@tanstack/react-query"

// Types for different dashboard data
interface AdminDashboardStats {
  totalUsers: number
  activeUsers: number
  totalJobs: number
  activeJobs: number
  totalApplications: number
  pendingApplications: number
  totalCandidates: number
  activeCandidates: number
  recentActivities: Array<{
    id: string
    type: string
    description: string
    timestamp: string
    userId?: string
    jobId?: string
  }>
}

interface RecruiterDashboardStats {
  myJobs: number
  activeJobs: number
  totalApplications: number
  pendingReviews: number
  scheduledInterviews: number
  recentApplications: Array<{
    id: string
    candidateName: string
    jobTitle: string
    status: string
    appliedAt: string
  }>
}

interface CandidateDashboardStats {
  appliedJobs: number
  interviewsScheduled: number
  applicationsInReview: number
  offersReceived: number
  recentApplications: Array<{
    id: string
    jobTitle: string
    companyName: string
    status: string
    appliedAt: string
  }>
  recommendedJobs: Array<{
    id: string
    title: string
    companyName: string
    location: string
    matchScore: number
  }>
}

// API Functions
const fetchAdminDashboard = async (): Promise<AdminDashboardStats> => {
  const response = await fetch("/api/dashboard/admin")
  if (!response.ok) {
    throw new Error(`Failed to fetch admin dashboard: ${response.statusText}`)
  }
  return response.json()
}

const fetchRecruiterDashboard = async (): Promise<RecruiterDashboardStats> => {
  const response = await fetch("/api/dashboard/recruiter")
  if (!response.ok) {
    throw new Error(`Failed to fetch recruiter dashboard: ${response.statusText}`)
  }
  return response.json()
}

const fetchCandidateDashboard = async (): Promise<CandidateDashboardStats> => {
  const response = await fetch("/api/dashboard/candidate")
  if (!response.ok) {
    throw new Error(`Failed to fetch candidate dashboard: ${response.statusText}`)
  }
  return response.json()
}

// Query Keys
export const dashboardKeys = {
  all: ['dashboard'] as const,
  admin: () => [...dashboardKeys.all, 'admin'] as const,
  recruiter: () => [...dashboardKeys.all, 'recruiter'] as const,
  candidate: () => [...dashboardKeys.all, 'candidate'] as const,
}

// Hooks
export const useAdminDashboard = () => {
  return useQuery({
    queryKey: dashboardKeys.admin(),
    queryFn: fetchAdminDashboard,
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  })
}

export const useRecruiterDashboard = () => {
  return useQuery({
    queryKey: dashboardKeys.recruiter(),
    queryFn: fetchRecruiterDashboard,
    staleTime: 3 * 60 * 1000, // 3 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  })
}

export const useCandidateDashboard = () => {
  return useQuery({
    queryKey: dashboardKeys.candidate(),
    queryFn: fetchCandidateDashboard,
    staleTime: 3 * 60 * 1000, // 3 minutes
    refetchInterval: 10 * 60 * 1000, // Refetch every 10 minutes
  })
}