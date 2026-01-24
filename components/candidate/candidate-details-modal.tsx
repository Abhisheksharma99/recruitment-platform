import { useState, useEffect } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalFooter
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Edit,
  Save,
  X,
  Trash2,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  Download,
  MessageSquare,
  ExternalLink,
  FileText,
  Clock,
  RefreshCw,
  AlertTriangle,
  Loader2,
  Eye,
  Plus,
  Building2,
  Brain,
  Target,
  TrendingUp,
  Award,
  Star,
  Zap
} from "lucide-react"
import { useAuth } from "../providers/auth-provider"
import { ResumePreviewModal } from "./resume-preview-modal"
import { ApplicationDetailsModal } from "./application-details-modal"

interface Candidate {
  id: string
  name: string
  email: string
  phone: string
  location: string
  title: string
  experience: string
  skills: string[]
  education: string
  appliedJobs: string[]
  status: string
  // Removed rating field
  lastActive: string
  resumeUrl?: string
  linkedinUrl?: string
  githubUrl?: string
  portfolioUrl?: string
  profilePicture?: string
  summary: string
  availability: string
  salaryExpectation: string
  starred: boolean
  notes?: string
  interviewHistory?: InterviewRecord[]
  applicationHistory?: ApplicationRecord[]
  // Recruiter-focused fields
  currentCtc?: number | string
  currentCtcCurrency?: string
  expectedCtc?: number | string
  expectedCtcCurrency?: string
  salaryNegotiable?: boolean
  noticePeriod?: number | string
  noticePeriodNegotiable?: boolean
  earliestJoiningDate?: string
  currentCompany?: string
  currentDesignation?: string
  totalExperienceYears?: number | string
  relevantExperienceYears?: number | string
  currentLocation?: string
  preferredLocations?: string[]
  willingToRelocate?: boolean
  workModePreference?: string
  workAuthorization?: string
  visaStatus?: string
  requiresSponsorship?: boolean
  highestEducation?: string
  specialization?: string
  source?: string
  referralName?: string
  availabilityForInterview?: string
}

interface InterviewRecord {
  id: string
  date: string
  type: string
  interviewer: string
  feedback: string
  jobTitle?: string
  // Removed rating field
  status: 'scheduled' | 'completed' | 'cancelled'
}

interface ApplicationRecord {
  id: string
  jobId?: string
  jobTitle: string
  appliedDate: string
  status: string
  stage: string
}

interface CandidateDetailsModalProps {
  candidate: Candidate | null
  isOpen: boolean
  onClose: () => void
  onUpdate: (candidate: Candidate) => void
  onDelete: (candidateId: string) => void
  onMessage: (candidate: Candidate) => void
}

interface DeletionOptions {
  candidateProfile: boolean
  applications: boolean
  interviewHistory: boolean
  notes: boolean
  documents: boolean
}

interface DeleteModalState {
  isOpen: boolean
  isDeleting: boolean
  progress: string
  options: DeletionOptions
}

const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  console.log(`${type.toUpperCase()}: ${message}`)
}

export function CandidateDetailsModal({
  candidate,
  isOpen,
  onClose,
  onUpdate,
  onDelete,
  onMessage
}: CandidateDetailsModalProps) {
  const { user: currentUser } = useAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    isOpen: false,
    isDeleting: false,
    progress: "",
    options: {
      candidateProfile: true,
      applications: true,
      interviewHistory: true,
      notes: true,
      documents: true
    }
  })
  const [editedCandidate, setEditedCandidate] = useState<Candidate | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [isResumePreviewOpen, setIsResumePreviewOpen] = useState(false)
  const [newSkill, setNewSkill] = useState('')
  const [realApplications, setRealApplications] = useState<ApplicationRecord[]>([])
  const [loadingApplications, setLoadingApplications] = useState(false)
  const [availableJobs, setAvailableJobs] = useState<any[]>([])
  const [showJobAssignment, setShowJobAssignment] = useState(false)
  const [selectedJob, setSelectedJob] = useState('')
  const [assigningJob, setAssigningJob] = useState(false)
  const [aiInsights, setAiInsights] = useState<any>(null)
  const [loadingAI, setLoadingAI] = useState(false)
  const [hasExistingAnalysis, setHasExistingAnalysis] = useState(false)
  const [analysisGeneratedAt, setAnalysisGeneratedAt] = useState<string | null>(null)
  const [selectedApplication, setSelectedApplication] = useState<ApplicationRecord | null>(null)
  const [isApplicationDetailsOpen, setIsApplicationDetailsOpen] = useState(false)

  useEffect(() => {
    if (candidate) {
      // Ensure all required fields exist with default values
      const safeCandidate = {
        ...candidate,
        phone: candidate.phone || '',
        location: candidate.location || 'Not specified',
        title: candidate.title || 'Position not specified',
        experience: candidate.experience || '0 years',
        skills: candidate.skills || [],
        education: candidate.education || 'Not specified',
        summary: candidate.summary || 'No summary available',
        availability: candidate.availability || 'Available',
        salaryExpectation: candidate.salaryExpectation || 'Negotiable',
        notes: candidate.notes || '',
        // Removed rating field
        starred: candidate.starred || false,
        appliedJobs: candidate.appliedJobs || [],
        interviewHistory: candidate.interviewHistory || [],
        applicationHistory: candidate.applicationHistory || [],
        // Recruiter-focused fields with defaults
        currentCtc: candidate.currentCtc || '',
        currentCtcCurrency: candidate.currentCtcCurrency || 'USD',
        expectedCtc: candidate.expectedCtc || '',
        expectedCtcCurrency: candidate.expectedCtcCurrency || 'USD',
        salaryNegotiable: candidate.salaryNegotiable !== undefined ? candidate.salaryNegotiable : true,
        noticePeriod: candidate.noticePeriod || '',
        noticePeriodNegotiable: candidate.noticePeriodNegotiable || false,
        earliestJoiningDate: candidate.earliestJoiningDate || '',
        currentCompany: candidate.currentCompany || '',
        currentDesignation: candidate.currentDesignation || '',
        totalExperienceYears: candidate.totalExperienceYears || '',
        relevantExperienceYears: candidate.relevantExperienceYears || '',
        currentLocation: candidate.currentLocation || '',
        preferredLocations: candidate.preferredLocations || [],
        willingToRelocate: candidate.willingToRelocate || false,
        workModePreference: candidate.workModePreference || 'hybrid',
        workAuthorization: candidate.workAuthorization || '',
        visaStatus: candidate.visaStatus || '',
        requiresSponsorship: candidate.requiresSponsorship || false,
        highestEducation: candidate.highestEducation || '',
        specialization: candidate.specialization || '',
        source: candidate.source || '',
        referralName: candidate.referralName || '',
        availabilityForInterview: candidate.availabilityForInterview || ''
      }
      setEditedCandidate(safeCandidate)
      // Fetch real applications when candidate changes
      fetchCandidateApplications(candidate.id)
      // Don't load AI analysis automatically - only when user manually triggers it
    }
  }, [candidate])

  const fetchCandidateApplications = async (candidateId: string) => {
    setLoadingApplications(true)
    try {
      console.log(`Fetching applications for candidate: ${candidateId}`)
      console.log('Current candidate object:', candidate)

      // First, get the candidate's user_id since applications table references users.id
      let userIdToMatch = candidateId // Default fallback
      try {
        const candidateResponse = await fetch(`/api/candidates/${candidateId}`)
        if (candidateResponse.ok) {
          const candidateData = await candidateResponse.json()
          console.log('Candidate data from API:', candidateData)
          if (candidateData.user_id) {
            userIdToMatch = candidateData.user_id
            console.log(`Found user_id ${userIdToMatch} for candidate ${candidateId}`)
          } else if (candidateData.candidate && candidateData.candidate.user_id) {
            userIdToMatch = candidateData.candidate.user_id
            console.log(`Found user_id ${userIdToMatch} from nested candidate object`)
          }
        }
      } catch (error) {
        console.error('Failed to fetch candidate details:', error)
      }

      const response = await fetch('/api/applications')
      if (response.ok) {
        const data = await response.json()
        console.log('All applications data:', data)

        // Filter applications for this specific candidate using multiple matching strategies
        const candidateApps = data.applications?.filter((app: any) => {
          // Strategy 1: Match by user_id
          const userIdMatch = app.candidateId === userIdToMatch || app.candidate_id === userIdToMatch

          // Strategy 2: Match by original candidate ID (fallback)
          const candidateIdMatch = app.candidateId === candidateId || app.candidate_id === candidateId

          // Strategy 3: Match by email (most reliable)
          const emailMatch = candidate && candidate.email && app.candidateEmail &&
                            app.candidateEmail.toLowerCase() === candidate.email.toLowerCase()

          // Strategy 4: Match by name (less reliable but can help)
          const nameMatch = candidate && candidate.name && app.candidateName &&
                           app.candidateName.toLowerCase().includes(candidate.name.toLowerCase())

          // Strategy 5: Try to match by any email field in candidate object
          const emailMatch2 = candidate && candidate.email && app.candidateEmail &&
                             app.candidateEmail.toLowerCase() === candidate.email.toLowerCase()

          const matches = userIdMatch || candidateIdMatch || emailMatch || nameMatch || emailMatch2

          console.log(`Checking app ${app.id}:`, {
            appCandidateId: app.candidateId,
            appCandidateEmail: app.candidateEmail,
            appCandidateName: app.candidateName,
            userIdToMatch,
            candidateId,
            candidateEmail: candidate?.email,
            candidateName: candidate?.name,
            userIdMatch,
            candidateIdMatch,
            emailMatch,
            nameMatch,
            emailMatch2,
            matches
          })
          return matches
        }) || []

        console.log(`Found ${candidateApps.length} applications for candidate ${candidateId} (user_id: ${userIdToMatch}):`, candidateApps)

        // Transform applications (jobTitle should already be included from the API)
        const transformedApps: ApplicationRecord[] = candidateApps.map((app: any) => ({
          id: app.id,
          jobId: app.jobId || app.job_id, // Keep the jobId for duplicate checking
          jobTitle: app.jobTitle || 'Unknown Position',
          appliedDate: app.appliedAt || app.applied_at || new Date().toISOString(),
          status: app.status || 'pending',
          stage: app.pipeline?.stage || app.status || 'applied'
        }))

        console.log('Transformed applications:', transformedApps)
        setRealApplications(transformedApps)
      }
    } catch (error) {
      console.error('Failed to fetch candidate applications:', error)
    } finally {
      setLoadingApplications(false)
    }
  }

  const fetchAvailableJobs = async () => {
    try {
      const response = await fetch('/api/jobs')
      if (response.ok) {
        const data = await response.json()

        // Mark jobs that the candidate is already assigned to
        const jobsWithAssignmentStatus = (data.jobs || []).map((job: any) => {
          // Get job IDs from realApplications by looking at the application data we know contains jobId
          const assignedJobIds = new Set()
          realApplications.forEach(app => {
            // Since realApplications comes from the API, we need to check if we can access jobId
            // The original API data structure shows jobId field
            if (app.jobId) {
              assignedJobIds.add(app.jobId)
            }
          })

          const isAlreadyAssigned = assignedJobIds.has(job.id)

          return {
            ...job,
            isAlreadyAssigned
          }
        })

        setAvailableJobs(jobsWithAssignmentStatus)
      }
    } catch (error) {
      console.error('Failed to fetch available jobs:', error)
    }
  }

  const handleAssignToJob = async () => {
    if (!selectedJob || !candidate) return

    setAssigningJob(true)
    try {
      const response = await fetch(`/api/candidates/${candidate.id}/assign-job`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ jobId: selectedJob, initialStatus: 'applied' })
      })

      const responseData = await response.json()

      if (!response.ok) {
        // Handle specific error cases
        if (response.status === 409) {
          showToast('This candidate is already assigned to this job!', 'error')
        } else {
          showToast(responseData.error || 'Failed to assign job', 'error')
        }
        return
      }

      showToast('Successfully assigned candidate to job!')
      setShowJobAssignment(false)
      setSelectedJob('')
      // Refresh applications list
      fetchCandidateApplications(candidate.id)
    } catch (error) {
      console.error('Failed to assign job:', error)
      showToast(error instanceof Error ? error.message : 'Failed to assign job', 'error')
    } finally {
      setAssigningJob(false)
    }
  }

  const openJobAssignment = async () => {
    await fetchAvailableJobs()
    setShowJobAssignment(true)
  }

  const loadExistingAIAnalysis = async (candidateId: string) => {
    try {
      console.log(`🔍 Loading existing AI analysis for candidate: ${candidateId}`)
      const response = await fetch(`/api/candidates/${candidateId}/ai-analysis`)
      console.log('📡 AI Analysis API response status:', response.status)

      if (response.ok) {
        const data = await response.json()
        console.log('📊 AI Analysis API data:', data)

        if (data.success && data.aiAnalysis) {
          console.log('✅ Found existing AI analysis, loading...')
          setAiInsights(data.aiAnalysis)
          setHasExistingAnalysis(data.hasExistingAnalysis)
          setAnalysisGeneratedAt(data.generatedAt)
        } else {
          console.log('📝 No existing AI analysis found')
          setHasExistingAnalysis(false)
        }
      } else {
        console.error('❌ Failed to fetch AI analysis:', response.status)
      }
    } catch (error) {
      console.error('💥 Error loading existing AI analysis:', error)
    }
  }

  const generateAIInsights = async () => {
    if (!candidate) return

    setLoadingAI(true)
    try {
      // Simulate AI analysis - in production, this would call actual AI APIs
      await new Promise(resolve => setTimeout(resolve, 2000))

      const insights = {
        resumeAnalysis: {
          score: Math.floor(Math.random() * 30) + 70, // 70-100
          strengths: [
            "Strong technical skills demonstrated through projects",
            "Consistent career progression in relevant industries",
            "Active professional development and certifications",
            "Clear quantifiable achievements in previous roles"
          ],
          improvements: [
            "Add more specific metrics to quantify impact",
            "Include leadership experience examples",
            "Expand on problem-solving methodologies used"
          ]
        },
        jobMatching: {
          recommendedJobs: availableJobs.slice(0, 3).map(job => ({
            ...job,
            matchScore: Math.floor(Math.random() * 30) + 70,
            matchReasons: [
              "Technical skills align with requirements",
              "Experience level matches job seniority",
              "Industry background is relevant"
            ]
          })),
          skillGaps: [
            { skill: "Python", priority: "High", demand: "Very High" },
            { skill: "AWS Certification", priority: "Medium", demand: "High" },
            { skill: "Machine Learning", priority: "Low", demand: "Medium" }
          ]
        },
        marketAnalysis: {
          salaryRange: `$${90000 + Math.floor(Math.random() * 50000)} - $${140000 + Math.floor(Math.random() * 60000)}`,
          demandLevel: "Very High",
          competitiveness: "Strong",
          trendingSkills: ["React", "TypeScript", "Cloud Computing", "DevOps"],
          careerPath: [
            "Senior Developer (1-2 years)",
            "Tech Lead (3-4 years)",
            "Engineering Manager (5-6 years)"
          ]
        },
        behavioralInsights: {
          workStyle: "Collaborative problem-solver",
          communicationStyle: "Direct and technical",
          motivators: ["Growth opportunities", "Technical challenges", "Team collaboration"],
          culturalFit: Math.floor(Math.random() * 20) + 80 // 80-100%
        }
      }

      // Save to database
      console.log(`💾 Saving AI analysis to database for candidate: ${candidate.id}`)
      console.log(`🔗 API endpoint: /api/candidates/${candidate.id}/ai-analysis`)
      console.log(`📊 Insights data:`, insights)

      const saveResponse = await fetch(`/api/candidates/${candidate.id}/ai-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiAnalysis: insights })
      })

      console.log('💾 Save response status:', saveResponse.status)
      console.log('💾 Save response headers:', Object.fromEntries(saveResponse.headers.entries()))

      if (saveResponse.ok) {
        const saveData = await saveResponse.json()
        console.log('✅ AI analysis saved successfully:', saveData)
        setAnalysisGeneratedAt(saveData.generatedAt)
        setHasExistingAnalysis(true)
        showToast(hasExistingAnalysis ? 'AI insights regenerated and saved!' : 'AI insights generated and saved!')
      } else {
        const errorData = await saveResponse.json().catch(() => ({ error: 'Unknown error' }))
        console.error('❌ Failed to save AI analysis:', errorData)
        showToast(`AI insights generated but failed to save: ${errorData.error}`, 'error')
      }

      setAiInsights(insights)
    } catch (error) {
      console.error('Error generating AI insights:', error)
      showToast('Failed to generate AI insights', 'error')
    } finally {
      setLoadingAI(false)
    }
  }

  if (!candidate || !editedCandidate) return null

  // Role-based permissions
  const canEdit = currentUser && ['admin', 'super_admin'].includes(currentUser.role)
  const canDelete = currentUser && ['admin', 'super_admin'].includes(currentUser.role)
  const canMessage = currentUser && ['admin', 'recruiter', 'super_admin'].includes(currentUser.role)

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch(`/api/candidates/${candidate.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(editedCandidate),
      })

      if (!response.ok) {
        throw new Error('Failed to update candidate')
      }

      const updatedCandidate = await response.json()
      onUpdate(updatedCandidate)
      setIsEditing(false)
      showToast('Candidate updated successfully!')
    } catch (error) {
      console.error('Failed to update candidate:', error)
      showToast('Failed to update candidate', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const openDeleteModal = () => {
    setDeleteModal({
      isOpen: true,
      isDeleting: false,
      progress: "",
      options: {
        candidateProfile: true,
        applications: true,
        interviewHistory: true,
        notes: true,
        documents: true
      }
    })
  }

  const closeDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      isDeleting: false,
      progress: "",
      options: {
        candidateProfile: true,
        applications: true,
        interviewHistory: true,
        notes: true,
        documents: true
      }
    })
  }

  const updateDeletionOption = (option: keyof DeletionOptions, value: boolean) => {
    setDeleteModal(prev => ({
      ...prev,
      options: { ...prev.options, [option]: value }
    }))
  }

  const handleDelete = async () => {
    if (!candidate) return

    // Check if at least one option is selected
    const hasSelection = Object.values(deleteModal.options).some(Boolean)
    if (!hasSelection) {
      showToast('Please select at least one item to delete', 'error')
      return
    }

    setDeleteModal(prev => ({ ...prev, isDeleting: true, progress: "Initializing candidate deletion..." }))

    // Create dynamic progress messages based on selected options
    const progressMessages = ["Initializing candidate deletion..."]
    
    if (deleteModal.options.applications) progressMessages.push("Removing applications...")
    if (deleteModal.options.interviewHistory) progressMessages.push("Deleting interview records...")
    if (deleteModal.options.notes) progressMessages.push("Clearing notes...")
    if (deleteModal.options.documents) progressMessages.push("Removing documents...")
    if (deleteModal.options.candidateProfile) progressMessages.push("Deleting candidate profile...")
    
    progressMessages.push("Finalizing deletion...")

    let messageIndex = 0
    const progressInterval = setInterval(() => {
      if (messageIndex < progressMessages.length - 1) {
        messageIndex++
        setDeleteModal(prev => ({ ...prev, progress: progressMessages[messageIndex] }))
      }
    }, 800)

    try {
      const response = await fetch(`/api/candidates/${candidate.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ options: deleteModal.options })
      })

      const data = await response.json()

      if (!response.ok) {
        const errorMessage = data.error || 'Failed to delete candidate'
        throw new Error(errorMessage)
      }

      clearInterval(progressInterval)
      setDeleteModal(prev => ({ ...prev, progress: "Deletion completed successfully!" }))
      
      setTimeout(() => {
        onDelete(candidate.id)
        onClose()
        closeDeleteModal()
        showToast(data.message || 'Candidate deleted successfully!')
      }, 1000)
    } catch (error) {
      clearInterval(progressInterval)
      console.error('Failed to delete candidate:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete candidate'
      setDeleteModal(prev => ({ ...prev, isDeleting: false, progress: "" }))
      showToast(errorMessage, 'error')
    }
  }

  const handleDownloadResume = async () => {
    if (!candidate.resumeUrl) {
      showToast('No resume available for download', 'error')
      return
    }

    setIsDownloading(true)
    try {
      // Use the new download API that handles direct downloads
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
    } finally {
      setIsDownloading(false)
    }
  }

  const handleViewResume = () => {
    if (!editedCandidate?.resumeUrl) {
      showToast('No resume available for preview', 'error')
      return
    }
    setIsResumePreviewOpen(true)
  }

  const handleApplicationClick = (application: ApplicationRecord) => {
    console.log('🔍 Application clicked:', application)
    setSelectedApplication(application)
    setIsApplicationDetailsOpen(true)
    console.log('🔍 Modal should open now')
  }

  const handleUpdateApplication = async (applicationId: string, updates: Partial<ApplicationRecord>) => {
    try {
      const response = await fetch(`/api/applications/${applicationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      })

      if (response.ok) {
        showToast('Application updated successfully!')
        // Refresh applications list
        if (candidate) {
          fetchCandidateApplications(candidate.id)
        }
      } else {
        const errorData = await response.json()
        showToast(`Failed to update application: ${errorData.error}`, 'error')
      }
    } catch (error) {
      console.error('Failed to update application:', error)
      showToast('Failed to update application', 'error')
    }
  }

  const handleAddSkill = () => {
    if (newSkill.trim() && !editedCandidate.skills.includes(newSkill.trim())) {
      setEditedCandidate({
        ...editedCandidate,
        skills: [...editedCandidate.skills, newSkill.trim()]
      })
      setNewSkill('')
    }
  }

  const handleRemoveSkill = (skillToRemove: string) => {
    setEditedCandidate({
      ...editedCandidate,
      skills: editedCandidate.skills.filter(skill => skill !== skillToRemove)
    })
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "new": return "bg-blue-100 text-blue-800"
      case "active": case "applied": return "bg-green-100 text-green-800"
      case "interviewing": case "interview_scheduled": return "bg-yellow-100 text-yellow-800"
      case "offered": return "bg-purple-100 text-purple-800"
      case "hired": return "bg-emerald-100 text-emerald-800"
      case "rejected": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  return (
    <>
      <ResponsiveModal open={isOpen} onOpenChange={onClose}>
        <ResponsiveModalContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center justify-between">
              <span>Candidate Profile</span>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <Button
                    variant={isEditing ? "default" : "outline"}
                    size="sm"
                    onClick={() => setIsEditing(!isEditing)}
                    disabled={isSaving}
                  >
                    {isEditing ? (
                      <>
                        <X className="h-4 w-4 mr-2" />
                        Cancel
                      </>
                    ) : (
                      <>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </>
                    )}
                  </Button>
                )}
                {isEditing && (
                  <Button onClick={handleSave} disabled={isSaving}>
                    {isSaving ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save
                      </>
                    )}
                  </Button>
                )}
              </div>
            </ResponsiveModalTitle>
            <ResponsiveModalDescription>
              {isEditing ? 'Edit candidate information' : 'View detailed candidate information'}
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>

          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="applications">Applications</TabsTrigger>
              <TabsTrigger value="ai-insights">AI Insights</TabsTrigger>
              <TabsTrigger value="interviews">Interviews</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              {/* Header Section */}
              <div className="flex items-start space-x-6">
                <Avatar className="h-24 w-24">
                  <AvatarImage src={editedCandidate.profilePicture || "/placeholder.svg"} />
                  <AvatarFallback className="text-lg">
                    {editedCandidate.name.split(" ").map((n) => n[0]).join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      {isEditing ? (
                        <Input
                          value={editedCandidate.name}
                          onChange={(e) => setEditedCandidate({...editedCandidate, name: e.target.value})}
                          className="text-2xl font-bold h-auto p-2 mb-2"
                        />
                      ) : (
                        <h2 className="text-2xl font-bold">{editedCandidate.name}</h2>
                      )}
                      {isEditing ? (
                        <Input
                          value={editedCandidate.title}
                          onChange={(e) => setEditedCandidate({...editedCandidate, title: e.target.value})}
                          className="text-lg text-gray-600 h-auto p-2"
                        />
                      ) : (
                        <p className="text-lg text-gray-600">{editedCandidate.title}</p>
                      )}
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge className={getStatusBadgeColor(editedCandidate.status)}>
                        {editedCandidate.status}
                      </Badge>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center text-sm">
                      <Mail className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          type="email"
                          value={editedCandidate.email}
                          onChange={(e) => setEditedCandidate({...editedCandidate, email: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <a href={`mailto:${editedCandidate.email}`} className="text-blue-600 hover:underline">
                          {editedCandidate.email}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center text-sm">
                      <Phone className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          value={editedCandidate.phone}
                          onChange={(e) => setEditedCandidate({...editedCandidate, phone: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <a href={`tel:${editedCandidate.phone}`} className="text-blue-600 hover:underline">
                          {editedCandidate.phone}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center text-sm">
                      <MapPin className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          value={editedCandidate.location}
                          onChange={(e) => setEditedCandidate({...editedCandidate, location: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <span>{editedCandidate.location}</span>
                      )}
                    </div>
                    <div className="flex items-center text-sm">
                      <Briefcase className="h-4 w-4 mr-2 text-gray-500" />
                      {isEditing ? (
                        <Input
                          value={editedCandidate.experience}
                          onChange={(e) => setEditedCandidate({...editedCandidate, experience: e.target.value})}
                          className="h-8"
                        />
                      ) : (
                        <span>{editedCandidate.experience} experience</span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {canMessage && (
                      <Button onClick={() => onMessage(candidate)} variant="outline" size="sm">
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Message
                      </Button>
                    )}
                    <Button
                      onClick={() => window.open(`mailto:${editedCandidate.email}`, '_blank')}
                      variant="outline"
                      size="sm"
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Email
                    </Button>
                    {editedCandidate.resumeUrl && (
                      <>
                        <Button
                          onClick={handleViewResume}
                          variant="outline"
                          size="sm"
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          View Resume
                        </Button>
                        <Button
                          onClick={handleDownloadResume}
                          variant="outline"
                          size="sm"
                          disabled={isDownloading}
                        >
                          {isDownloading ? (
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4 mr-2" />
                          )}
                          Download
                        </Button>
                      </>
                    )}
                    {editedCandidate.linkedinUrl && (
                      <Button
                        onClick={() => window.open(editedCandidate.linkedinUrl, '_blank')}
                        variant="outline"
                        size="sm"
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        LinkedIn
                      </Button>
                    )}
                    {editedCandidate.githubUrl && (
                      <Button
                        onClick={() => window.open(editedCandidate.githubUrl, '_blank')}
                        variant="outline"
                        size="sm"
                      >
                        <ExternalLink className="h-4 w-4 mr-2" />
                        GitHub
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Summary */}
              <div>
                <Label className="text-base font-semibold mb-2 block">Summary</Label>
                {isEditing ? (
                  <Textarea
                    value={editedCandidate.summary}
                    onChange={(e) => setEditedCandidate({...editedCandidate, summary: e.target.value})}
                    rows={3}
                    className="w-full"
                  />
                ) : (
                  <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                    {editedCandidate.summary}
                  </p>
                )}
              </div>

              {/* Skills */}
              <div>
                <Label className="text-base font-semibold mb-2 block">Skills</Label>
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <Input
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        placeholder="Add a skill"
                        onKeyDown={(e) => e.key === 'Enter' && handleAddSkill()}
                      />
                      <Button onClick={handleAddSkill} size="sm">
                        Add
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {editedCandidate.skills.map((skill, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                          {skill}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-4 w-4 p-0 hover:bg-transparent"
                            onClick={() => handleRemoveSkill(skill)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {editedCandidate.skills.map((skill, index) => (
                      <Badge key={index} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>


              {/* Notes */}
              <div>
                <Label className="text-base font-semibold mb-2 block">Notes</Label>
                {isEditing ? (
                  <Textarea
                    value={editedCandidate.notes || ''}
                    onChange={(e) => setEditedCandidate({...editedCandidate, notes: e.target.value})}
                    rows={3}
                    placeholder="Add notes about this candidate..."
                  />
                ) : (
                  <p className="text-gray-600 bg-gray-50 dark:bg-gray-800 p-3 rounded-md">
                    {editedCandidate.notes || 'No notes available'}
                  </p>
                )}
              </div>

              {/* Current Employment - View Mode */}
              {!isEditing && (editedCandidate.currentCompany || editedCandidate.currentDesignation) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Current Employment</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.currentCompany && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Current Company</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.currentCompany}</p>
                      </div>
                    )}
                    {editedCandidate.currentDesignation && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Current Designation</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.currentDesignation}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Experience Details - View Mode */}
              {!isEditing && (editedCandidate.totalExperienceYears || editedCandidate.relevantExperienceYears) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Experience Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.totalExperienceYears && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Total Experience</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.totalExperienceYears} years</p>
                      </div>
                    )}
                    {editedCandidate.relevantExperienceYears && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Relevant Experience</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.relevantExperienceYears} years</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Compensation & Package - View Mode */}
              {!isEditing && (editedCandidate.currentCtc || editedCandidate.expectedCtc) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Compensation & Package</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.currentCtc && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Current CTC</Label>
                        <p className="text-gray-900 dark:text-white font-medium">
                          {editedCandidate.currentCtcCurrency || 'USD'} {Number(editedCandidate.currentCtc).toLocaleString()}
                        </p>
                      </div>
                    )}
                    {editedCandidate.expectedCtc && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Expected CTC</Label>
                        <p className="text-gray-900 dark:text-white font-medium">
                          {editedCandidate.expectedCtcCurrency || 'USD'} {Number(editedCandidate.expectedCtc).toLocaleString()}
                        </p>
                      </div>
                    )}
                    {editedCandidate.salaryNegotiable !== undefined && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Salary Negotiable</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.salaryNegotiable ? 'Yes' : 'No'}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Notice Period & Availability - View Mode */}
              {!isEditing && (editedCandidate.noticePeriod || editedCandidate.earliestJoiningDate) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Notice Period & Availability</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.noticePeriod && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Notice Period</Label>
                        <p className="text-gray-900 dark:text-white font-medium">
                          {editedCandidate.noticePeriod} days
                          {editedCandidate.noticePeriodNegotiable && (
                            <Badge variant="outline" className="ml-2">Negotiable</Badge>
                          )}
                        </p>
                      </div>
                    )}
                    {editedCandidate.earliestJoiningDate && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Earliest Joining Date</Label>
                        <p className="text-gray-900 dark:text-white font-medium">
                          {new Date(editedCandidate.earliestJoiningDate).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                    {editedCandidate.availabilityForInterview && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Interview Availability</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.availabilityForInterview}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Education Details - View Mode */}
              {!isEditing && (editedCandidate.highestEducation || editedCandidate.specialization) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Education Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.highestEducation && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Highest Education</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.highestEducation}</p>
                      </div>
                    )}
                    {editedCandidate.specialization && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Specialization</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.specialization}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Location & Work Preferences - View Mode */}
              {!isEditing && (editedCandidate.currentLocation || editedCandidate.workModePreference) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Location & Work Preferences</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.currentLocation && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Current Location</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.currentLocation}</p>
                      </div>
                    )}
                    {editedCandidate.workModePreference && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Work Mode Preference</Label>
                        <p className="text-gray-900 dark:text-white font-medium capitalize">{editedCandidate.workModePreference}</p>
                      </div>
                    )}
                    {editedCandidate.willingToRelocate !== undefined && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Willing to Relocate</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.willingToRelocate ? 'Yes' : 'No'}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Work Authorization - View Mode */}
              {!isEditing && (editedCandidate.workAuthorization || editedCandidate.visaStatus) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Work Authorization</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.workAuthorization && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Work Authorization</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.workAuthorization}</p>
                      </div>
                    )}
                    {editedCandidate.visaStatus && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Visa Status</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.visaStatus}</p>
                      </div>
                    )}
                    {editedCandidate.requiresSponsorship !== undefined && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Requires Sponsorship</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.requiresSponsorship ? 'Yes' : 'No'}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Source & Referral - View Mode */}
              {!isEditing && (editedCandidate.source || editedCandidate.referralName) && (
                <div className="border-t dark:border-gray-700 pt-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Source Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {editedCandidate.source && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Source</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.source}</p>
                      </div>
                    )}
                    {editedCandidate.referralName && (
                      <div>
                        <Label className="text-sm text-gray-500 dark:text-gray-400">Referral Name</Label>
                        <p className="text-gray-900 dark:text-white font-medium">{editedCandidate.referralName}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Compensation & Package - Edit Mode */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Compensation & Package</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Current CTC</Label>
                      <div className="flex gap-2">
                        <Input
                          type="number"
                          value={editedCandidate.currentCtc || ''}
                          onChange={(e) => setEditedCandidate({...editedCandidate, currentCtc: e.target.value})}
                          placeholder="Current CTC"
                        />
                        <Select
                          value={editedCandidate.currentCtcCurrency || 'USD'}
                          onValueChange={(value) => setEditedCandidate({...editedCandidate, currentCtcCurrency: value})}
                        >
                          <SelectTrigger className="w-24">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="USD">USD</SelectItem>
                            <SelectItem value="EUR">EUR</SelectItem>
                            <SelectItem value="GBP">GBP</SelectItem>
                            <SelectItem value="INR">INR</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div>
                      <Label>Expected CTC</Label>
                      <div className="flex gap-2">
                        <Input
                          type="number"
                          value={editedCandidate.expectedCtc || ''}
                          onChange={(e) => setEditedCandidate({...editedCandidate, expectedCtc: e.target.value})}
                          placeholder="Expected CTC"
                        />
                        <Select
                          value={editedCandidate.expectedCtcCurrency || 'USD'}
                          onValueChange={(value) => setEditedCandidate({...editedCandidate, expectedCtcCurrency: value})}
                        >
                          <SelectTrigger className="w-24">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="USD">USD</SelectItem>
                            <SelectItem value="EUR">EUR</SelectItem>
                            <SelectItem value="GBP">GBP</SelectItem>
                            <SelectItem value="INR">INR</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="salaryNegotiable"
                        checked={editedCandidate.salaryNegotiable}
                        onCheckedChange={(checked) => setEditedCandidate({...editedCandidate, salaryNegotiable: !!checked})}
                      />
                      <Label htmlFor="salaryNegotiable" className="cursor-pointer">
                        Salary Negotiable
                      </Label>
                    </div>
                  </div>
                </div>
              )}

              {/* Current Employment */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Current Employment</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Current Company</Label>
                      <Input
                        value={editedCandidate.currentCompany || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, currentCompany: e.target.value})}
                        placeholder="Current Company"
                      />
                    </div>
                    <div>
                      <Label>Current Designation</Label>
                      <Input
                        value={editedCandidate.currentDesignation || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, currentDesignation: e.target.value})}
                        placeholder="Current Designation"
                      />
                    </div>
                    <div>
                      <Label>Notice Period (Days)</Label>
                      <Input
                        type="number"
                        value={editedCandidate.noticePeriod || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, noticePeriod: e.target.value})}
                        placeholder="Notice Period in Days"
                      />
                    </div>
                    <div>
                      <Label>Earliest Joining Date</Label>
                      <Input
                        type="date"
                        value={editedCandidate.earliestJoiningDate || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, earliestJoiningDate: e.target.value})}
                      />
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="noticePeriodNegotiable"
                        checked={editedCandidate.noticePeriodNegotiable}
                        onCheckedChange={(checked) => setEditedCandidate({...editedCandidate, noticePeriodNegotiable: !!checked})}
                      />
                      <Label htmlFor="noticePeriodNegotiable" className="cursor-pointer">
                        Notice Period Negotiable
                      </Label>
                    </div>
                  </div>
                </div>
              )}

              {/* Experience Details */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Experience Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Total Experience (Years)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={editedCandidate.totalExperienceYears || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, totalExperienceYears: e.target.value})}
                        placeholder="Total Experience"
                      />
                    </div>
                    <div>
                      <Label>Relevant Experience (Years)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={editedCandidate.relevantExperienceYears || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, relevantExperienceYears: e.target.value})}
                        placeholder="Relevant Experience"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Location & Work Preferences */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Location & Work Preferences</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Current Location</Label>
                      <Input
                        value={editedCandidate.currentLocation || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, currentLocation: e.target.value})}
                        placeholder="Current Location"
                      />
                    </div>
                    <div>
                      <Label>Work Mode Preference</Label>
                      <Select
                        value={editedCandidate.workModePreference || 'hybrid'}
                        onValueChange={(value) => setEditedCandidate({...editedCandidate, workModePreference: value})}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="remote">Remote</SelectItem>
                          <SelectItem value="onsite">Onsite</SelectItem>
                          <SelectItem value="hybrid">Hybrid</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="willingToRelocate"
                        checked={editedCandidate.willingToRelocate}
                        onCheckedChange={(checked) => setEditedCandidate({...editedCandidate, willingToRelocate: !!checked})}
                      />
                      <Label htmlFor="willingToRelocate" className="cursor-pointer">
                        Willing to Relocate
                      </Label>
                    </div>
                  </div>
                </div>
              )}

              {/* Work Authorization */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Work Authorization</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Work Authorization</Label>
                      <Input
                        value={editedCandidate.workAuthorization || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, workAuthorization: e.target.value})}
                        placeholder="e.g., US Citizen, H1B, etc."
                      />
                    </div>
                    <div>
                      <Label>Visa Status</Label>
                      <Input
                        value={editedCandidate.visaStatus || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, visaStatus: e.target.value})}
                        placeholder="Current Visa Status"
                      />
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="requiresSponsorship"
                        checked={editedCandidate.requiresSponsorship}
                        onCheckedChange={(checked) => setEditedCandidate({...editedCandidate, requiresSponsorship: !!checked})}
                      />
                      <Label htmlFor="requiresSponsorship" className="cursor-pointer">
                        Requires Sponsorship
                      </Label>
                    </div>
                  </div>
                </div>
              )}

              {/* Education & Professional Details */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Education & Professional Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Highest Education</Label>
                      <Input
                        value={editedCandidate.highestEducation || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, highestEducation: e.target.value})}
                        placeholder="e.g., Bachelor's, Master's, PhD"
                      />
                    </div>
                    <div>
                      <Label>Specialization</Label>
                      <Input
                        value={editedCandidate.specialization || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, specialization: e.target.value})}
                        placeholder="Field of Study"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Additional Information */}
              {isEditing && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="text-lg font-semibold mb-4">Additional Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label>Source</Label>
                      <Input
                        value={editedCandidate.source || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, source: e.target.value})}
                        placeholder="e.g., LinkedIn, Referral, Job Board"
                      />
                    </div>
                    <div>
                      <Label>Referral Name</Label>
                      <Input
                        value={editedCandidate.referralName || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, referralName: e.target.value})}
                        placeholder="Referred by"
                      />
                    </div>
                    <div>
                      <Label>Availability for Interview</Label>
                      <Input
                        value={editedCandidate.availabilityForInterview || ''}
                        onChange={(e) => setEditedCandidate({...editedCandidate, availabilityForInterview: e.target.value})}
                        placeholder="e.g., Weekdays after 6 PM"
                      />
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="applications" className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">Application History</h3>
                {canEdit && (
                  <Button onClick={openJobAssignment} size="sm">
                    <Plus className="h-4 w-4 mr-2" />
                    Assign to Job
                  </Button>
                )}
              </div>

              {/* Job Assignment Section */}
              {showJobAssignment && (
                <div className="border rounded-lg p-4 bg-blue-50 dark:bg-blue-900/20">
                  <h4 className="font-medium mb-3">Assign to Job</h4>
                  <div className="flex gap-3">
                    <Select value={selectedJob} onValueChange={setSelectedJob}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Select a job..." />
                      </SelectTrigger>
                      <SelectContent>
                        {availableJobs.map((job) => (
                          <SelectItem
                            key={job.id}
                            value={job.id}
                            disabled={job.isAlreadyAssigned}
                            className={job.isAlreadyAssigned ? "opacity-50" : ""}
                          >
                            <div className="flex items-center justify-between w-full">
                              <div className="flex items-center">
                                <Building2 className="h-4 w-4 mr-2" />
                                {job.title} - {job.department}
                              </div>
                              {job.isAlreadyAssigned && (
                                <Badge variant="outline" className="ml-2 text-xs bg-gray-100 text-gray-600">
                                  Already Assigned
                                </Badge>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={handleAssignToJob}
                      disabled={!selectedJob || assigningJob}
                      size="sm"
                    >
                      {assigningJob ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Assigning...
                        </>
                      ) : (
                        'Assign'
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShowJobAssignment(false)}
                      size="sm"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {loadingApplications ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
                  <span className="ml-2 text-gray-600">Loading applications...</span>
                </div>
              ) : realApplications && realApplications.length > 0 ? (
                <div className="space-y-4">
                  {realApplications.map((app) => (
                    <div
                      key={app.id}
                      className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                      onClick={() => {
                        console.log('Click detected on application:', app.jobTitle)
                        handleApplicationClick(app)
                      }}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-medium text-gray-900 dark:text-white">{app.jobTitle}</h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Applied: {formatDate(app.appliedDate)}
                          </p>
                          <div className="flex gap-2 mt-2">
                            <Badge className={getStatusBadgeColor(app.status)} variant="secondary">
                              {app.status}
                            </Badge>
                            <Badge variant="outline">
                              Stage: {app.stage}
                            </Badge>
                          </div>
                        </div>
                        <div className="text-gray-400 dark:text-gray-500">
                          <Eye className="h-4 w-4" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 mx-auto text-gray-400" />
                  <h3 className="mt-4 text-lg font-medium">No Applications Yet</h3>
                  <p className="text-gray-600">This candidate hasn't applied to any positions yet.</p>
                  {canEdit && (
                    <Button onClick={openJobAssignment} className="mt-4" variant="outline">
                      <Plus className="h-4 w-4 mr-2" />
                      Assign to Job
                    </Button>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="ai-insights" className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-semibold flex items-center">
                    <Brain className="h-5 w-5 mr-2 text-blue-600" />
                    AI-Powered Candidate Analysis
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Comprehensive AI insights and recommendations</p>
                </div>
                <Button
                  onClick={generateAIInsights}
                  disabled={loadingAI}
                  className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700"
                >
                  {loadingAI ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {hasExistingAnalysis ? 'Regenerating...' : 'Analyzing...'}
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      {hasExistingAnalysis ? 'Regenerate AI Insights' : 'Generate AI Insights'}
                    </>
                  )}
                </Button>
              </div>

              {!aiInsights ? (
                <div className="text-center py-12">
                  <Brain className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">AI Insights Available</h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-6">Generate comprehensive AI analysis including resume scoring, job matching, and market insights.</p>
                  <Button
                    onClick={generateAIInsights}
                    disabled={loadingAI}
                    size="lg"
                    className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-700"
                  >
                    <Zap className="h-5 w-5 mr-2" />
                    {hasExistingAnalysis ? 'Regenerate Analysis' : 'Start AI Analysis'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Analysis Timestamp */}
                  {analysisGeneratedAt && (
                    <div className="text-center">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Last generated: {new Date(analysisGeneratedAt).toLocaleString()}
                      </p>
                    </div>
                  )}

                  {/* Resume Analysis */}
                  <div className="border rounded-lg p-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 dark:border-gray-700">
                    <h4 className="font-semibold text-lg mb-4 flex items-center">
                      <FileText className="h-5 w-5 mr-2 text-blue-600" />
                      Resume Analysis
                    </h4>
                    <div className="grid md:grid-cols-3 gap-6">
                      <div className="text-center">
                        <div className="text-2xl sm:text-3xl font-bold text-blue-600 mb-2">{aiInsights?.resumeAnalysis?.score}/100</div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">Overall Score</div>
                      </div>
                      <div>
                        <h5 className="font-medium text-green-600 mb-2">Strengths</h5>
                        <ul className="text-sm space-y-1">
                          {aiInsights?.resumeAnalysis?.strengths.map((strength: string, index: number) => (
                            <li key={index} className="flex items-start">
                              <Star className="h-3 w-3 text-green-500 mr-1 mt-1 flex-shrink-0" />
                              {strength}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-medium text-orange-600 mb-2">Improvements</h5>
                        <ul className="text-sm space-y-1">
                          {aiInsights?.resumeAnalysis?.improvements.map((improvement: string, index: number) => (
                            <li key={index} className="flex items-start">
                              <Target className="h-3 w-3 text-orange-500 mr-1 mt-1 flex-shrink-0" />
                              {improvement}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Job Matching */}
                  <div className="border rounded-lg p-6 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 dark:border-gray-700">
                    <h4 className="font-semibold text-lg mb-4 flex items-center">
                      <Briefcase className="h-5 w-5 mr-2 text-green-600" />
                      Recommended Job Matches
                    </h4>
                    <div className="space-y-4">
                      {aiInsights?.jobMatching?.recommendedJobs.map((job: any, index: number) => (
                        <div key={index} className="border rounded-lg p-4 bg-white dark:bg-gray-800 dark:border-gray-600">
                          <div className="flex justify-between items-start mb-2">
                            <h5 className="font-medium">{job.title}</h5>
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">{job.matchScore}% Match</Badge>
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{job.department}</p>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            <strong>Why it's a good match:</strong> {job.matchReasons.join(", ")}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6">
                      <h5 className="font-medium mb-3">Skill Gap Analysis</h5>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {aiInsights?.jobMatching?.skillGaps.map((gap: any, index: number) => (
                          <div key={index} className="border rounded-lg p-3 bg-white dark:bg-gray-800 dark:border-gray-600">
                            <div className="font-medium text-sm">{gap.skill}</div>
                            <div className="text-xs text-gray-600 dark:text-gray-400">
                              <span className={`font-medium ${gap.priority === 'High' ? 'text-red-600' : gap.priority === 'Medium' ? 'text-yellow-600' : 'text-green-600'}`}>
                                {gap.priority} Priority
                              </span>
                              {" • "}
                              <span>{gap.demand} Demand</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Market Analysis */}
                  <div className="border rounded-lg p-6 bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 dark:border-gray-700">
                    <h4 className="font-semibold text-lg mb-4 flex items-center">
                      <TrendingUp className="h-5 w-5 mr-2 text-purple-600" />
                      Market Analysis
                    </h4>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Salary Range:</span>
                          <span className="font-medium">{aiInsights?.marketAnalysis?.salaryRange}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Market Demand:</span>
                          <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">{aiInsights?.marketAnalysis?.demandLevel}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Competitiveness:</span>
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">{aiInsights?.marketAnalysis?.competitiveness}</Badge>
                        </div>
                      </div>
                      <div>
                        <h5 className="font-medium mb-2">Career Progression Path</h5>
                        <div className="space-y-2">
                          {aiInsights?.marketAnalysis?.careerPath.map((step: string, index: number) => (
                            <div key={index} className="flex items-center text-sm">
                              <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-200 flex items-center justify-center text-xs mr-3">
                                {index + 1}
                              </div>
                              {step}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Behavioral Insights */}
                  <div className="border rounded-lg p-6 bg-gradient-to-r from-orange-50 to-red-50 dark:from-orange-900/20 dark:to-red-900/20 dark:border-gray-700">
                    <h4 className="font-semibold text-lg mb-4 flex items-center">
                      <Award className="h-5 w-5 mr-2 text-orange-600" />
                      Behavioral & Cultural Insights
                    </h4>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div>
                          <span className="text-gray-600 dark:text-gray-400">Work Style:</span>
                          <div className="font-medium">{aiInsights?.behavioralInsights?.workStyle}</div>
                        </div>
                        <div>
                          <span className="text-gray-600 dark:text-gray-400">Communication Style:</span>
                          <div className="font-medium">{aiInsights?.behavioralInsights?.communicationStyle}</div>
                        </div>
                        <div>
                          <span className="text-gray-600 dark:text-gray-400">Cultural Fit Score:</span>
                          <div className="flex items-center">
                            <div className="font-medium text-lg text-orange-600 mr-2">
                              {aiInsights?.behavioralInsights?.culturalFit}%
                            </div>
                            <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">Excellent</Badge>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h5 className="font-medium mb-2">Key Motivators</h5>
                        <div className="space-y-1">
                          {aiInsights?.behavioralInsights?.motivators.map((motivator: string, index: number) => (
                            <div key={index} className="flex items-center text-sm">
                              <Star className="h-3 w-3 text-orange-500 mr-2" />
                              {motivator}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="interviews" className="space-y-4">
              {editedCandidate.interviewHistory && editedCandidate.interviewHistory.length > 0 ? (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Interview History</h3>
                  {editedCandidate.interviewHistory.map((interview) => (
                    <div key={interview.id} className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 dark:text-white">{interview.type}</h4>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {interview.jobTitle && `Position: ${interview.jobTitle}`}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Date: {formatDate(interview.date)}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Interviewer: {interview.interviewer}
                          </p>
                          {interview.feedback && (
                            <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">
                              <strong>Feedback:</strong> {interview.feedback}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end">
                          <Badge className={getStatusBadgeColor(interview.status)} variant="secondary">
                            {interview.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto text-gray-400" />
                  <h3 className="mt-4 text-lg font-medium">No Interviews Yet</h3>
                  <p className="text-gray-600">This candidate hasn't had any interviews scheduled yet.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="activity" className="space-y-4">
              <div className="text-center py-8">
                <Clock className="h-12 w-12 mx-auto text-gray-400" />
                <h3 className="mt-4 text-lg font-medium">Activity Timeline</h3>
                <p className="text-gray-600">This feature will show the candidate's activity timeline and interactions.</p>
              </div>
            </TabsContent>
          </Tabs>
          
          {/* Footer with action buttons */}
          {!isEditing && (
            <ResponsiveModalFooter className="flex justify-between space-x-2 pt-6 border-t">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <div className="flex space-x-2">
                {canDelete && (
                  <Button
                    variant="destructive"
                    onClick={openDeleteModal}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Candidate
                  </Button>
                )}
              </div>
            </ResponsiveModalFooter>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>

      {/* Delete Confirmation Modal */}
      <ResponsiveModal open={deleteModal.isOpen} onOpenChange={closeDeleteModal}>
        <ResponsiveModalContent className="sm:max-w-2xl">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle className="flex items-center text-red-600">
              <AlertTriangle className="h-5 w-5 mr-2" />
              Delete Candidate Data
            </ResponsiveModalTitle>
            <ResponsiveModalDescription className="text-left">
              {deleteModal.isDeleting 
                ? `Processing deletion... ${deleteModal.progress}`
                : `Select which data to delete for ${candidate?.name || 'this candidate'}`
              }
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>
          
          <div className="space-y-4">
            {deleteModal.isDeleting ? (
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  <span>Processing deletion...</span>
                </div>
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-sm text-gray-700">{deleteModal.progress}</div>
                </div>
                <div className="text-xs text-gray-500">
                  Please wait while we process your selection.
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="text-sm text-blue-800 font-medium">Choose what to delete:</div>
                  <div className="text-sm text-blue-700 mt-1">
                    Select the candidate data components you want to permanently remove.
                  </div>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto">
                  <div className="space-y-3">
                    <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                      <Checkbox
                        id="candidateProfile"
                        checked={deleteModal.options.candidateProfile}
                        onCheckedChange={(checked) => updateDeletionOption('candidateProfile', !!checked)}
                      />
                      <div className="flex-1">
                        <Label htmlFor="candidateProfile" className="text-sm font-medium cursor-pointer">
                          Candidate Profile
                        </Label>
                        <div className="text-xs text-gray-600">
                          Basic information, contact details, skills, and summary
                        </div>
                      </div>
                    </div>

                    {candidate?.applicationHistory && candidate.applicationHistory.length > 0 && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="applications"
                          checked={deleteModal.options.applications}
                          onCheckedChange={(checked) => updateDeletionOption('applications', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="applications" className="text-sm font-medium cursor-pointer">
                            Application History
                          </Label>
                          <div className="text-xs text-gray-600">
                            {candidate.applicationHistory.length} application records
                          </div>
                        </div>
                      </div>
                    )}

                    {candidate?.interviewHistory && candidate.interviewHistory.length > 0 && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="interviewHistory"
                          checked={deleteModal.options.interviewHistory}
                          onCheckedChange={(checked) => updateDeletionOption('interviewHistory', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="interviewHistory" className="text-sm font-medium cursor-pointer">
                            Interview History
                          </Label>
                          <div className="text-xs text-gray-600">
                            {candidate.interviewHistory.length} interview records
                          </div>
                        </div>
                      </div>
                    )}

                    {candidate?.notes && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="notes"
                          checked={deleteModal.options.notes}
                          onCheckedChange={(checked) => updateDeletionOption('notes', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="notes" className="text-sm font-medium cursor-pointer">
                            Notes
                          </Label>
                          <div className="text-xs text-gray-600">
                            Internal notes and comments
                          </div>
                        </div>
                      </div>
                    )}

                    {candidate?.resumeUrl && (
                      <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50">
                        <Checkbox
                          id="documents"
                          checked={deleteModal.options.documents}
                          onCheckedChange={(checked) => updateDeletionOption('documents', !!checked)}
                        />
                        <div className="flex-1">
                          <Label htmlFor="documents" className="text-sm font-medium cursor-pointer">
                            Documents & Files
                          </Label>
                          <div className="text-xs text-gray-600">
                            Resume and uploaded documents
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {Object.values(deleteModal.options).some(Boolean) && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <div className="text-sm text-yellow-800 font-medium">⚠️ Warning</div>
                    <div className="text-sm text-yellow-700 mt-1">
                      Selected data will be permanently deleted and cannot be recovered.
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          {!deleteModal.isDeleting && (
            <ResponsiveModalFooter className="flex space-x-2">
              <Button variant="outline" onClick={closeDeleteModal}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={!Object.values(deleteModal.options).some(Boolean)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Selected Items
              </Button>
            </ResponsiveModalFooter>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>

      {/* Resume Preview Modal */}
      {editedCandidate?.resumeUrl && (
        <ResumePreviewModal
          isOpen={isResumePreviewOpen}
          onClose={() => setIsResumePreviewOpen(false)}
          resumeUrl={editedCandidate.resumeUrl}
          candidateName={editedCandidate.name}
          onDownload={handleDownloadResume}
        />
      )}

      {/* Application Details Modal */}
      <ApplicationDetailsModal
        application={selectedApplication}
        isOpen={isApplicationDetailsOpen}
        onClose={() => setIsApplicationDetailsOpen(false)}
        onUpdate={handleUpdateApplication}
        candidateName={editedCandidate?.name}
      />
    </>
  )
}