// Enhanced Pipeline Page with Optimistic Drag & Drop and Fixed Stage Assignment
"use client"

import { useState, useEffect, ComponentType } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CandidateDetailsModal } from "../candidate/candidate-details-modal"
import { MessagingComponent } from "./recruiter-messages-page"
import { toast } from "sonner"
import {
  Users,
  Calendar,
  MessageSquare,
  Eye,
  ChevronRight,
  Plus,
  Filter,
  Mail,
  Phone,
  Edit,
  Save,
  X,
  Clock,
  Star,
  Download,
  AlertCircle,
  RefreshCw,
  GripVertical,
  Briefcase,
  MapPin,
  Brain,
  TrendingUp,
  Award,
  Target
} from "lucide-react"

// Import only the pure utilities from rbac.ts
import { 
  User, 
  UserRole, 
  hasPermission, 
  canAccessFeature, 
  getUserPermissions 
} from "@/lib/rbac"

// Import your actual auth implementation
import { useAuth } from "../providers/auth-provider"

// React hook for permissions (inline)
function usePermissions() {
  const { user: currentUser, loading: authLoading, isAuthenticated } = useAuth()

  return {
    user: currentUser,
    loading: authLoading,
    isAuthenticated,
    hasPermission: (resource: string, action: string) => 
      hasPermission(currentUser, resource, action),
    canAccessFeature: (feature: string) => 
      canAccessFeature(currentUser, feature),
    getUserPermissions: () => 
      getUserPermissions(currentUser),
    isAdmin: currentUser?.role === 'admin' || currentUser?.role === 'super_admin',
    isSuperAdmin: currentUser?.role === 'super_admin',
    isRecruiter: currentUser?.role === 'recruiter',
    isHiringManager: currentUser?.role === 'hiring_manager'
  }
}

// Permission Gate component (inline)
interface PermissionGateProps {
  children: React.ReactNode
  resource?: string
  action?: string
  role?: UserRole[]
  fallback?: React.ReactNode
}

function PermissionGate({
  children,
  resource,
  action,
  role,
  fallback = null
}: PermissionGateProps) {
  const { user, hasPermission } = usePermissions()

  if (!user) {
    return <>{fallback}</>
  }

  // Check permission
  if (resource && action && !hasPermission(resource, action)) {
    return <>{fallback}</>
  }

  // Check role
  if (role && !role.includes(user.role)) {
    return <>{fallback}</>
  }

  return <>{children}</>
}

// HOC for protecting routes (inline)
interface ProtectedRouteProps {
  requiredPermission?: {
    resource: string
    action: string
  }
  requiredRole?: UserRole[]
  fallback?: ComponentType
}

function withPermissions<T extends object>(
  Component: ComponentType<T>,
  options: ProtectedRouteProps
) {
  return function ProtectedComponent(props: T) {
    const { user, hasPermission } = usePermissions()

    if (!user) {
      if (options.fallback) {
        const Fallback = options.fallback
        return <Fallback />
      }
      return (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <h3 className="text-lg font-medium text-gray-900">Authentication Required</h3>
            <p className="text-gray-600 mt-1">Please log in to access this page</p>
          </div>
        </div>
      )
    }

    if (options.requiredPermission) {
      const { resource, action } = options.requiredPermission
      if (!hasPermission(resource, action)) {
        return (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <h3 className="text-lg font-medium text-gray-900">Access Denied</h3>
              <p className="text-gray-600 mt-1">You don't have permission to access this resource</p>
            </div>
          </div>
        )
      }
    }

    if (options.requiredRole && !options.requiredRole.includes(user.role)) {
      return (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <h3 className="text-lg font-medium text-gray-900">Access Denied</h3>
            <p className="text-gray-600 mt-1">Your role doesn't have access to this feature</p>
          </div>
        </div>
      )
    }

    return <Component {...props} />
  }
}

interface Candidate {
  id: string
  name: string
  email: string
  phone?: string
  title: string
  avatar?: string
  appliedDate: string
  jobTitle: string
  stage: string
  // Removed rating field
  notes: string
  nextAction: string
  nextActionDate?: string
  resumeUrl?: string
  status: string
  skills: string[]
  experience: string
  location: string
  starred?: boolean
  applicationId?: string
  jobId?: string
}

interface PipelineStage {
  id: string
  name: string
  candidates: Candidate[]
  color: string
  allowedActions: string[]
}

interface AvailableJob {
  id: string
  title: string
  companyName?: string
  location?: string
  type?: string
  department?: string
  status?: string
}

interface PipelineStats {
  total: number
  byStage: Record<string, number>
}

const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  toast[type](message)
}

// Simple drag and drop implementation without external libraries
function DraggableCandidate({ 
  candidate, 
  onDragStart, 
  onDragEnd, 
  canViewDetails, 
  canSendMessages, 
  onViewDetails, 
  onSendEmail, 
  onOpenMessaging,
  onStarCandidate,
  onDownloadResume,
  onOpenJobAssignment
}: {
  candidate: Candidate
  onDragStart: (candidateId: string, sourceStage: string) => void
  onDragEnd: () => void
  canViewDetails: boolean
  canSendMessages: boolean
  onViewDetails: (candidate: Candidate) => void
  onSendEmail: (candidate: Candidate) => void
  onOpenMessaging: (candidate: Candidate) => void
  onStarCandidate: (candidateId: string) => void
  onDownloadResume: (candidate: Candidate) => void
  onOpenJobAssignment: (candidate: Candidate) => void
}) {
  return (
    <Card
      className="cursor-move hover:shadow-lg dark:hover:shadow-gray-900/20 transition-all duration-200 bg-white dark:bg-gray-800 border-l-4 border-l-blue-500 dark:border-l-blue-400 border-gray-200 dark:border-gray-700"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('candidateId', candidate.id)
        e.dataTransfer.setData('sourceStage', candidate.stage)
        onDragStart(candidate.id, candidate.stage)
      }}
      onDragEnd={onDragEnd}
    >
      <CardContent className="p-4">
        <div className="flex items-start space-x-3">
          <div className="flex-shrink-0">
            <Avatar className="h-12 w-12 ring-2 ring-gray-100 dark:ring-gray-600">
              <AvatarImage src={candidate.avatar || "/placeholder.svg"} />
              <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                {candidate.name.split(" ").map((n) => n[0]).join("")}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-sm truncate text-gray-900 dark:text-white">
                  {candidate.name}
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                  {candidate.title}
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium truncate mt-1">
                  {candidate.jobTitle}
                </p>
              </div>
              <div className="flex items-center space-x-1 ml-2">
                {/* Removed star functionality */}
                <GripVertical className="h-4 w-4 text-gray-400 dark:text-gray-500" />
              </div>
            </div>

            {/* Skills */}
            <div className="mt-2 space-y-2">
              
              {/* Skills - Show only first 2 */}
              {candidate.skills && candidate.skills.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {candidate.skills.slice(0, 2).map((skill) => (
                    <Badge key={skill} variant="secondary" className="text-xs px-1 py-0 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                      {skill}
                    </Badge>
                  ))}
                  {candidate.skills.length > 2 && (
                    <Badge variant="secondary" className="text-xs px-1 py-0 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                      +{candidate.skills.length - 2}
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {/* Location and Experience */}
            <div className="mt-2 space-y-1">
              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                <MapPin className="h-3 w-3 mr-1" />
                <span className="truncate">{candidate.location}</span>
              </div>
              <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                <Briefcase className="h-3 w-3 mr-1" />
                <span>{candidate.experience}</span>
              </div>
            </div>

            {/* Next Action */}
            {candidate.nextAction && (
              <div className="mt-2 p-2 bg-gray-50 dark:bg-gray-700 rounded text-xs border border-gray-100 dark:border-gray-600">
                <p className="text-gray-700 dark:text-gray-300 font-medium">
                  Next: {candidate.nextAction}
                </p>
                {candidate.nextActionDate && (
                  <div className="flex items-center mt-1 text-orange-600 dark:text-orange-400">
                    <Calendar className="h-3 w-3 mr-1" />
                    <span>{new Date(candidate.nextActionDate).toLocaleDateString()}</span>
                  </div>
                )}
                {/* Add assign job button for unassigned candidates */}
                {candidate.stage === 'unassigned' && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-2 w-full text-xs border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-600"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenJobAssignment(candidate)
                    }}
                  >
                    <Briefcase className="h-3 w-3 mr-1" />
                    Assign to Job
                  </Button>
                )}
              </div>
            )}

            {/* Applied Date */}
            <div className="mt-3 flex justify-between items-center">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                Applied {new Date(candidate.appliedDate).toLocaleDateString()}
              </span>
              <div className="flex space-x-1">
                {canViewDetails && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 hover:bg-gray-100 dark:hover:bg-gray-700"
                    onClick={(e) => {
                      e.stopPropagation()
                      onViewDetails(candidate)
                    }}
                    title="View Details"
                  >
                    <Eye className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                  </Button>
                )}
                {canSendMessages && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 hover:bg-gray-100 dark:hover:bg-gray-700"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenMessaging(candidate)
                    }}
                    title="Send Message"
                  >
                    <MessageSquare className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                  </Button>
                )}
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 hover:bg-gray-100 dark:hover:bg-gray-700"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSendEmail(candidate)
                  }}
                  title="Send Email"
                >
                  <Mail className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                </Button>
                {candidate.resumeUrl && (
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 hover:bg-gray-100 dark:hover:bg-gray-700"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDownloadResume(candidate)
                    }}
                    title="Download Resume"
                  >
                    <Download className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function DroppableStage({ 
  stage, 
  onDrop, 
  onDragOver, 
  canManagePipeline, 
  canViewDetails,
  canSendMessages,
  onViewDetails, 
  onSendEmail, 
  onOpenMessaging,
  onStarCandidate,
  onDownloadResume,
  onOpenJobAssignment,
  draggedCandidate,
  onDragStart,
  onDragEnd
}: {
  stage: PipelineStage
  onDrop: (stageId: string, candidateId: string, sourceStage: string) => void
  onDragOver: (e: React.DragEvent) => void
  canManagePipeline: boolean
  canViewDetails: boolean
  canSendMessages: boolean
  onViewDetails: (candidate: Candidate) => void
  onSendEmail: (candidate: Candidate) => void
  onOpenMessaging: (candidate: Candidate) => void
  onStarCandidate: (candidateId: string) => void
  onDownloadResume: (candidate: Candidate) => void
  onOpenJobAssignment: (candidate: Candidate) => void
  draggedCandidate: string | null
  onDragStart: (candidateId: string, sourceStage: string) => void
  onDragEnd: () => void
}) {
  const [isDragOver, setIsDragOver] = useState(false)

  return (
    <Card 
      className={`${stage.color} dark:bg-gray-800 border-2 transition-all duration-200 ${
        isDragOver ? 'border-blue-500 shadow-lg scale-105 dark:shadow-gray-900/30' : 'dark:border-gray-700'
      }`}
      onDrop={(e) => {
        e.preventDefault()
        setIsDragOver(false)
        const candidateId = e.dataTransfer.getData('candidateId')
        const sourceStage = e.dataTransfer.getData('sourceStage')
        if (candidateId && canManagePipeline) {
          onDrop(stage.id, candidateId, sourceStage)
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        if (canManagePipeline) {
          setIsDragOver(true)
          onDragOver(e)
        }
      }}
      onDragLeave={() => setIsDragOver(false)}
    >
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center justify-between">
          <span className="font-semibold text-gray-900 dark:text-white">{stage.name}</span>
          <Badge variant="secondary" className="bg-white/70 dark:bg-gray-700/70 text-gray-900 dark:text-gray-100">
            {stage.candidates.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[calc(100vh-300px)] min-h-[500px]">
          <div className="space-y-3 p-4">
            {stage.candidates.length === 0 ? (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No candidates in this stage</p>
                {canManagePipeline && (
                  <p className="text-xs mt-1">Drag candidates here to move them</p>
                )}
              </div>
            ) : (
              stage.candidates.map((candidate) => (
                <div 
                  key={`${stage.id}-${candidate.id}`}
                  className={`transition-opacity duration-200 ${
                    draggedCandidate === candidate.id ? 'opacity-50' : ''
                  }`}
                >
                  <DraggableCandidate
                    candidate={candidate}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    canViewDetails={canViewDetails}
                    canSendMessages={canSendMessages}
                    onViewDetails={onViewDetails}
                    onSendEmail={onSendEmail}
                    onOpenMessaging={onOpenMessaging}
                    onStarCandidate={onStarCandidate}
                    onDownloadResume={onDownloadResume}
                    onOpenJobAssignment={onOpenJobAssignment}
                  />
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}

function PipelinePage() {
  const { user, hasPermission, isAdmin, isRecruiter, loading: authLoading, isAuthenticated } = usePermissions()
  
  const [pipeline, setPipeline] = useState<PipelineStage[]>([])
  const [availableJobs, setAvailableJobs] = useState<AvailableJob[]>([])
  const [stats, setStats] = useState<PipelineStats>({ total: 0, byStage: {} })
  const [selectedJob, setSelectedJob] = useState("all")
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [selectedCandidateForDetails, setSelectedCandidateForDetails] = useState<Candidate | null>(null)
  const [selectedCandidateForMessaging, setSelectedCandidateForMessaging] = useState<Candidate | null>(null)
  const [selectedCandidateForJobAssignment, setSelectedCandidateForJobAssignment] = useState<Candidate | null>(null)
  
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false)
  const [isNotesDialogOpen, setIsNotesDialogOpen] = useState(false)
  const [isMessagingOpen, setIsMessagingOpen] = useState(false)
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false)
  const [isJobAssignmentOpen, setIsJobAssignmentOpen] = useState(false)
  
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draggedCandidate, setDraggedCandidate] = useState<string | null>(null)
  const [selectedJobForMove, setSelectedJobForMove] = useState<string>("")
  const [jobSearchTerm, setJobSearchTerm] = useState("")
  const [allJobs, setAllJobs] = useState<AvailableJob[]>([])
  const [loadingJobs, setLoadingJobs] = useState(false)
  
  // Permissions
  const canManagePipeline = hasPermission('pipeline', 'manage')
  const canSendMessages = hasPermission('messages', 'send')
  const canViewDetails = hasPermission('candidates', 'read')

  useEffect(() => {
    if (isAuthenticated) {
      fetchPipelineData()
    }
  }, [selectedJob, searchTerm, isAuthenticated])

  const fetchAllJobs = async () => {
    setLoadingJobs(true)
    try {
      const response = await fetch('/api/jobs')
      
      if (!response.ok) {
        throw new Error(`Failed to fetch jobs: ${response.status}`)
      }
      
      const jobsData = await response.json()
      // Handle different response formats from jobs API
      const jobs = jobsData?.jobs || jobsData || []
      setAllJobs(Array.isArray(jobs) ? jobs : [])
      console.log(`Fetched ${Array.isArray(jobs) ? jobs.length : 0} jobs for assignment`)
    } catch (error) {
      console.error('Failed to fetch jobs:', error)
      showToast('Failed to load jobs', 'error')
      setAllJobs([])
    } finally {
      setLoadingJobs(false)
    }
  }

  const fetchPipelineData = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (selectedJob !== 'all') params.append('job', selectedJob)
      if (searchTerm) params.append('search', searchTerm)
      
      const response = await fetch(`/api/candidates/pipeline?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error(`Failed to fetch pipeline data: ${response.status}`)
      }
      
      const data = await response.json()
      setPipeline(data.stages || [])
      setAvailableJobs(data.availableJobs || [])
      setStats(data.stats || { total: 0, byStage: {} })
    } catch (error) {
      console.error('Failed to fetch pipeline data:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to load pipeline'
      setError(errorMessage)
      showToast(errorMessage, 'error')
    } finally {
      setLoading(false)
    }
  }

  // OPTIMISTIC UPDATE: Move candidate immediately, then sync with API
  const handleMoveCandidate = async (toStageId: string, candidateId: string, fromStageId: string) => {
    if (!canManagePipeline) {
      showToast('You do not have permission to move candidates', 'error')
      return
    }

    if (fromStageId === toStageId) {
      return // No need to move if it's the same stage
    }

    // Find the candidate to move
    const candidate = pipeline
      .flatMap(stage => stage.candidates)
      .find(c => c.id === candidateId)

    if (!candidate) {
      showToast('Candidate not found', 'error')
      return
    }

    // Special handling for moving from unassigned stage
    if (fromStageId === 'unassigned' && toStageId !== 'unassigned') {
      if (!candidate?.jobId && (availableJobs.length > 0 || allJobs.length > 0)) {
        // Need to assign a job first
        setSelectedCandidateForJobAssignment(candidate)
        setIsJobAssignmentOpen(true)
        // Fetch jobs if not already loaded
        if (allJobs.length === 0) {
          fetchAllJobs()
        }
        return
      }
    }

    // STEP 1: Immediate optimistic update
    const originalPipeline = [...pipeline]
    
    setPipeline((prevPipeline) => {
      const newPipeline = prevPipeline.map((stage) => ({
        ...stage,
        candidates: stage.candidates.filter((c) => c.id !== candidateId),
      }))

      const updatedCandidate = {
        ...candidate,
        stage: toStageId,
        status: toStageId
      }

      const targetStage = newPipeline.find((stage) => stage.id === toStageId)
      if (targetStage) {
        targetStage.candidates.push(updatedCandidate)
      }

      return newPipeline
    })

    // Update stats optimistically
    setStats(prevStats => {
      const newStats = { ...prevStats }
      if (newStats.byStage[fromStageId]) {
        newStats.byStage[fromStageId]--
      }
      newStats.byStage[toStageId] = (newStats.byStage[toStageId] || 0) + 1
      return newStats
    })

    // STEP 2: Make API call in background
    try {
      const response = await fetch('/api/candidates/pipeline/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          candidateId, 
          fromStage: fromStageId, 
          toStage: toStageId,
          jobId: candidate?.jobId || selectedJobForMove || availableJobs[0]?.id || allJobs[0]?.id
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to move candidate')
      }

      const result = await response.json()
      
      // STEP 3: Update with server response data if needed
      setPipeline((prevPipeline) => {
        const newPipeline = prevPipeline.map((stage) => ({
          ...stage,
          candidates: stage.candidates.map((c) => 
            c.id === candidateId ? { ...c, ...result.candidate, stage: toStageId } : c
          ),
        }))
        return newPipeline
      })

      showToast(`Candidate moved to ${toStageId} successfully`)
    } catch (error) {
      console.error('Failed to move candidate:', error)
      
      // STEP 4: Revert optimistic update on error
      setPipeline(originalPipeline)
      setStats(prevStats => {
        const newStats = { ...prevStats }
        if (newStats.byStage[toStageId]) {
          newStats.byStage[toStageId]--
        }
        newStats.byStage[fromStageId] = (newStats.byStage[fromStageId] || 0) + 1
        return newStats
      })
      
      showToast(error instanceof Error ? error.message : 'Failed to move candidate', 'error')
    }
  }

  const handleAssignJobToCandidate = async (candidateId: string, jobId: string) => {
    try {
      const response = await fetch(`/api/candidates/${candidateId}/assign-job`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ jobId, initialStatus: 'applied' })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to assign job')
      }

      const result = await response.json()
      
      // Update local state - move candidate from unassigned to applied
      setPipeline((prevPipeline) => {
        const newPipeline = prevPipeline.map((stage) => ({
          ...stage,
          candidates: stage.candidates.filter((c) => c.id !== candidateId),
        }))

        // Find the job title from allJobs
        const assignedJob = allJobs.find(j => j.id === jobId)
        
        // Update candidate data
        const updatedCandidate = pipeline
          .flatMap(stage => stage.candidates)
          .find(c => c.id === candidateId)

        if (updatedCandidate) {
          const newCandidateData = {
            ...updatedCandidate,
            stage: 'applied',
            status: 'applied',
            jobTitle: assignedJob?.title || 'Assigned Job',
            jobId: jobId,
            applicationId: result.assignment.applicationId,
            nextAction: 'Schedule phone screening'
          }

          // Add to applied stage
          const appliedStage = newPipeline.find(stage => stage.id === 'applied')
          if (appliedStage) {
            appliedStage.candidates.push(newCandidateData)
          }
        }

        return newPipeline
      })

      // Update stats
      setStats(prevStats => {
        const newStats = { ...prevStats }
        if (newStats.byStage.unassigned) {
          newStats.byStage.unassigned--
        }
        newStats.byStage.applied = (newStats.byStage.applied || 0) + 1
        return newStats
      })

      showToast(`Candidate assigned to "${result.assignment.jobTitle}" successfully`)
      setIsJobAssignmentOpen(false)
      setSelectedCandidateForJobAssignment(null)
    } catch (error) {
      console.error('Failed to assign job:', error)
      showToast(error instanceof Error ? error.message : 'Failed to assign job', 'error')
    }
  }

  const handleOpenJobAssignment = (candidate: Candidate) => {
    setSelectedCandidateForJobAssignment(candidate)
    setIsJobAssignmentOpen(true)
    setJobSearchTerm("")
    setSelectedJobForMove("")
    // Fetch jobs when modal opens
    fetchAllJobs()
  }

  // Filter jobs based on search term
  const filteredJobs = allJobs.filter(job =>
    job.title.toLowerCase().includes(jobSearchTerm.toLowerCase()) ||
    (job.companyName && job.companyName.toLowerCase().includes(jobSearchTerm.toLowerCase())) ||
    (job.location && job.location.toLowerCase().includes(jobSearchTerm.toLowerCase()))
  )

  const handleViewDetails = async (candidate: Candidate) => {
    try {
      // Fetch detailed candidate information from the API
      const response = await fetch(`/api/candidates/${candidate.id}`, {
        credentials: 'include'
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch candidate details')
      }
      
      const detailedCandidate = await response.json()
      
      // Ensure the detailed candidate has all required fields for the modal
      const modalCandidate = {
        ...detailedCandidate,
        // Map any missing fields from the pipeline data
        phone: detailedCandidate.phone || candidate.phone || '',
        education: detailedCandidate.education || 'Not specified',
        availability: detailedCandidate.availability || 'Available',
        salaryExpectation: detailedCandidate.salaryExpectation || 'Negotiable',
        notes: detailedCandidate.notes || candidate.notes || '',
        appliedJobs: detailedCandidate.appliedJobs || [candidate.jobTitle] || [],
        interviewHistory: detailedCandidate.interviews || [],
        applicationHistory: detailedCandidate.applications || []
      }
      
      setSelectedCandidateForDetails(modalCandidate)
      setIsDetailsDialogOpen(true)
    } catch (error) {
      console.error("Failed to fetch candidate details:", error)
      showToast("Failed to load candidate details", 'error')
      
      // Fallback to using pipeline data if API call fails
      setSelectedCandidateForDetails({
        ...candidate,
        education: 'Not specified',
        availability: 'Available', 
        salaryExpectation: 'Negotiable',
        notes: candidate.notes || '',
        appliedJobs: [candidate.jobTitle],
        interviewHistory: [],
        applicationHistory: []
      })
      setIsDetailsDialogOpen(true)
    }
  }

  const handleSendEmail = (candidate: Candidate) => {
    const subject = encodeURIComponent(`Regarding your application for ${candidate.jobTitle}`)
    const body = encodeURIComponent(`Dear ${candidate.name},\n\nI hope this email finds you well.\n\nBest regards,\n${user?.name || 'Recruitment Team'}`)
    window.open(`mailto:${candidate.email}?subject=${subject}&body=${body}`, '_blank')
  }

  const handleOpenMessaging = (candidate: Candidate) => {
    setSelectedCandidateForMessaging(candidate)
    setIsMessagingOpen(true)
  }

  const handleUpdateCandidate = (updatedCandidate: Candidate) => {
    setPipeline(prev => prev.map(stage => ({
      ...stage,
      candidates: stage.candidates.map(c => 
        c.id === updatedCandidate.id ? updatedCandidate : c
      )
    })))
    showToast('Candidate updated successfully!')
  }

  const handleDeleteCandidate = async (candidateId: string) => {
    try {
      console.log('Attempting to delete candidate from pipeline:', candidateId)
      
      const response = await fetch(`/api/candidates/${candidateId}`, {
        method: 'DELETE',
        credentials: 'include'
      })

      const data = await response.json()

      if (!response.ok) {
        const errorMessage = data.error || 'Failed to delete candidate'
        throw new Error(errorMessage)
      }

      // Successfully deleted - update UI
      setPipeline(prev => prev.map(stage => ({
        ...stage,
        candidates: stage.candidates.filter(c => c.id !== candidateId)
      })))
      setStats(prev => ({ ...prev, total: prev.total - 1 }))
      
      showToast(data.message || 'Candidate deleted successfully!')
      console.log('Successfully deleted candidate from pipeline:', candidateId)
    } catch (error) {
      console.error('Failed to delete candidate:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete candidate'
      showToast(errorMessage, 'error')
    }
  }

  const handleStarCandidate = async (candidateId: string) => {
    try {
      const candidate = pipeline.flatMap(stage => stage.candidates).find(c => c.id === candidateId)
      if (!candidate) return

      const action = candidate.starred ? 'unstar' : 'star'

      const response = await fetch('/api/candidates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ candidateId, action }),
      })

      if (!response.ok) {
        throw new Error('Failed to update candidate')
      }

      // Update local state immediately for better UX
      setPipeline(prev => prev.map(stage => ({
        ...stage,
        candidates: stage.candidates.map(c =>
          c.id === candidateId ? { ...c, starred: !c.starred } : c
        )
      })))

      showToast(`Candidate ${action}red successfully`)
    } catch (error) {
      console.error("Failed to star/unstar candidate:", error)
      showToast("Failed to update candidate", 'error')
    }
  }

  const handleDownloadResume = async (candidate: Candidate) => {
    if (!candidate.resumeUrl) {
      showToast('No resume available for download', 'error')
      return
    }

    try {
      // Use the download API for all resume downloads
      const filename = `${candidate.name.replace(/\s+/g, '_')}_resume.pdf`
      const downloadUrl = `/api/candidates/download-resume?url=${encodeURIComponent(candidate.resumeUrl)}&filename=${encodeURIComponent(filename)}`
      
      // Create a temporary link and click it to trigger download
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)

      showToast('Resume download started!')
    } catch (error) {
      console.error('Download failed:', error)
      showToast('Failed to download resume', 'error')
    }
  }

  const handleScheduleInterview = (candidate: Candidate) => {
    // This would typically open a calendar scheduling interface
    showToast('Interview scheduling feature coming soon!')
  }

  const handleDragStart = (candidateId: string, sourceStage: string) => {
    setDraggedCandidate(candidateId)
  }

  const handleDragEnd = () => {
    setDraggedCandidate(null)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const getTotalCandidates = () => stats.total

  const getInProcessCandidates = () => {
    return (stats.byStage.applied || 0) + 
           (stats.byStage.screening || 0) + 
           (stats.byStage.technical || 0) + 
           (stats.byStage.final || 0)
  }

  const getUnassignedCount = () => stats.byStage.unassigned || 0

  const getOffersExtended = () => stats.byStage.offer || 0

  const getHiredCount = () => stats.byStage.hired || 0

  if (authLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Authentication Required</h3>
            <p className="text-gray-600 mt-1">Please log in to access this page</p>
          </div>
        </div>
      </div>
    )
  }

  if (!['admin', 'recruiter', 'super_admin', 'hiring_manager'].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Access Denied</h3>
            <p className="text-gray-600 mt-1">You don't have permission to access the pipeline</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <div>
            <h3 className="text-lg font-medium text-gray-900">Failed to load pipeline</h3>
            <p className="text-gray-600 mt-1">{error}</p>
            <Button onClick={fetchPipelineData} className="mt-4">
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center">
            <Users className="h-8 w-8 mr-3 text-blue-600" />
            Recruitment Pipeline
            <Button
              variant="outline"
              size="sm"
              className="ml-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border-blue-200 dark:border-blue-800 hover:from-blue-100 hover:to-purple-100 dark:hover:from-blue-900/30 dark:hover:to-purple-900/30"
              onClick={() => {
                // Generate AI insights for pipeline
                toast.success('AI Pipeline insights coming soon!')
              }}
            >
              <Brain className="h-4 w-4 mr-2 text-blue-600" />
              AI Insights
            </Button>
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Track candidates through your hiring process with AI-powered insights and drag & drop
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <Input
            placeholder="Search candidates..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full sm:w-64"
          />
          <Select value={selectedJob} onValueChange={setSelectedJob}>
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Filter by job" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Jobs</SelectItem>
              {availableJobs.map((job) => (
                <SelectItem key={job.id} value={job.id}>
                  {job.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button 
            variant="outline" 
            onClick={fetchPipelineData}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white">
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-100" />
              <div className="ml-4">
                <p className="text-sm font-medium text-blue-100">Total Candidates</p>
                <p className="text-2xl font-bold">{getTotalCandidates()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-green-100" />
              <div className="ml-4">
                <p className="text-sm font-medium text-green-100">In Process</p>
                <p className="text-2xl font-bold">{getInProcessCandidates()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
          <CardContent className="p-6">
            <div className="flex items-center">
              <ChevronRight className="h-8 w-8 text-orange-100" />
              <div className="ml-4">
                <p className="text-sm font-medium text-orange-100">Offers Extended</p>
                <p className="text-2xl font-bold">{getOffersExtended()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white">
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-purple-100" />
              <div className="ml-4">
                <p className="text-sm font-medium text-purple-100">Unassigned</p>
                <p className="text-2xl font-bold">{getUnassignedCount()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Stages */}
      {loading && pipeline.length === 0 ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="flex gap-6 min-w-max pb-4">
            {pipeline.map((stage) => (
              <div key={stage.id} className="w-80 flex-shrink-0">
                <DroppableStage
                  stage={stage}
                  onDrop={handleMoveCandidate}
                  onDragOver={handleDragOver}
                  canManagePipeline={canManagePipeline}
                  canViewDetails={canViewDetails}
                  canSendMessages={canSendMessages}
                  onViewDetails={handleViewDetails}
                  onSendEmail={handleSendEmail}
                  onOpenMessaging={handleOpenMessaging}
                  onStarCandidate={handleStarCandidate}
                  onDownloadResume={handleDownloadResume}
                  onOpenJobAssignment={handleOpenJobAssignment}
                  draggedCandidate={draggedCandidate}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {pipeline.length === 0 && !loading && (
        <div className="text-center py-10">
          <Users className="h-12 w-12 mx-auto text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No candidates found</h3>
          <p className="mt-1 text-gray-600">
            {searchTerm || selectedJob !== 'all'
              ? "Try adjusting your search criteria or filters."
              : "No candidates have been added to the pipeline yet."}
          </p>
        </div>
      )}
      
      {/* Integrate existing CandidateDetailsModal */}
      <CandidateDetailsModal
        candidate={selectedCandidateForDetails}
        isOpen={isDetailsDialogOpen}
        onClose={() => {
          setIsDetailsDialogOpen(false)
          setSelectedCandidateForDetails(null)
        }}
        onUpdate={handleUpdateCandidate}
        onDelete={handleDeleteCandidate}
        onMessage={(candidate) => {
          setIsDetailsDialogOpen(false)
          handleOpenMessaging(candidate)
        }}
      />

      {/* Integrate existing MessagingComponent */}
      <MessagingComponent
        candidate={selectedCandidateForMessaging}
        isOpen={isMessagingOpen}
        onClose={() => {
          setIsMessagingOpen(false)
          setSelectedCandidateForMessaging(null)
        }}
      />

      {/* Job Assignment Dialog */}
      <ResponsiveModal open={isJobAssignmentOpen} onOpenChange={setIsJobAssignmentOpen}>
        <ResponsiveModalContent className="max-w-lg bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="text-gray-900 dark:text-white">Assign Job to Candidate</ResponsiveModalTitle>
            <ResponsiveModalDescription className="text-gray-600 dark:text-gray-400">
              Select a job position to assign to {selectedCandidateForJobAssignment?.name}
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>
          {selectedCandidateForJobAssignment && (
            <div className="space-y-4">
              <div>
                <Label className="text-gray-900 dark:text-white">Candidate</Label>
                <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={selectedCandidateForJobAssignment.avatar || "/placeholder.svg"} />
                    <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                      {selectedCandidateForJobAssignment.name.split(" ").map((n) => n[0]).join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{selectedCandidateForJobAssignment.name}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{selectedCandidateForJobAssignment.title}</p>
                  </div>
                </div>
              </div>
              
              <div>
                <Label className="text-gray-900 dark:text-white">Search and Select Job Position</Label>
                <div className="space-y-2">
                  <Input
                    placeholder="Search jobs by title, company, or location..."
                    value={jobSearchTerm}
                    onChange={(e) => setJobSearchTerm(e.target.value)}
                    className="w-full bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400"
                  />
                  
                  {loadingJobs ? (
                    <div className="flex items-center justify-center py-4">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                      <span className="ml-2 text-sm text-gray-600 dark:text-gray-400">Loading jobs...</span>
                    </div>
                  ) : (
                    <ScrollArea className="h-64 border rounded-md border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
                      {filteredJobs.length === 0 ? (
                        <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                          {allJobs.length === 0 ? (
                            <>
                              <Briefcase className="h-8 w-8 mx-auto mb-2 opacity-50" />
                              <p>No jobs available</p>
                              <p className="text-xs mt-1">Please create some job positions first</p>
                            </>
                          ) : (
                            <>
                              <p>No jobs match your search</p>
                              <p className="text-xs mt-1">Try adjusting your search terms</p>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2 p-2">
                          {filteredJobs.map((job) => (
                            <div
                              key={job.id}
                              className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                                selectedJobForMove === job.id
                                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-400'
                                  : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-700'
                              }`}
                              onClick={() => setSelectedJobForMove(job.id)}
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <h4 className="font-medium text-sm text-gray-900 dark:text-white">{job.title}</h4>
                                  {job.companyName && (
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{job.companyName}</p>
                                  )}
                                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
                                    {job.location && (
                                      <div className="flex items-center">
                                        <MapPin className="h-3 w-3 mr-1" />
                                        <span>{job.location}</span>
                                      </div>
                                    )}
                                    {job.type && (
                                      <div className="flex items-center">
                                        <Briefcase className="h-3 w-3 mr-1" />
                                        <span>{job.type}</span>
                                      </div>
                                    )}
                                    {job.department && (
                                      <Badge variant="secondary" className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                                        {job.department}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                {selectedJobForMove === job.id && (
                                  <div className="ml-2">
                                    <div className="w-4 h-4 bg-blue-500 dark:bg-blue-400 rounded-full flex items-center justify-center">
                                      <div className="w-2 h-2 bg-white rounded-full"></div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </ScrollArea>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-4">
                <Button 
                  variant="outline" 
                  className="border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-900 dark:text-white"
                  onClick={() => {
                    setIsJobAssignmentOpen(false)
                    setSelectedCandidateForJobAssignment(null)
                    setSelectedJobForMove("")
                    setJobSearchTerm("")
                  }}
                >
                  Cancel
                </Button>
                <Button 
                  onClick={() => {
                    if (selectedJobForMove && selectedCandidateForJobAssignment) {
                      handleAssignJobToCandidate(selectedCandidateForJobAssignment.id, selectedJobForMove)
                      setSelectedJobForMove("")
                      setJobSearchTerm("")
                    }
                  }}
                  disabled={!selectedJobForMove || loadingJobs}
                  className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                >
                  <Briefcase className="h-4 w-4 mr-2" />
                  Assign Job
                </Button>
              </div>
            </div>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}

// Export with permission wrapper
export const RecruiterPipelinePage = withPermissions(PipelinePage, {
  requiredPermission: { resource: 'pipeline', action: 'read' }
})