"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "../providers/auth-provider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CandidateDetailsModal } from "../candidate/candidate-details-modal";
import { MessagingComponent } from "./recruiter-messages-page"
import { ResumeParsingModal } from "../candidate/resume-parsing-modal"
import { ResumePreviewModal } from "../candidate/resume-preview-modal"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Progress } from "@/components/ui/progress"
import {
  Users,
  Search,
  Star,
  MessageSquare,
  Eye,
  Filter,
  Download,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  RefreshCw,
  AlertCircle,
  Upload,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Plus,
  X,
  ArrowLeft,
  User,
  Brain,
} from "lucide-react"

// Simple toast implementation - enhanced for agent navigation
const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  console.log(`${type.toUpperCase()}: ${message}`)
  
  // Create a temporary toast notification
  const toast = document.createElement('div');
  toast.className = `fixed top-4 right-4 z-50 px-4 py-2 rounded-lg shadow-lg text-white font-medium transition-all duration-300 ${
    type === 'success' ? 'bg-green-500' : 'bg-red-500'
  }`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px)';
    setTimeout(() => {
      if (document.body.contains(toast)) {
        document.body.removeChild(toast);
      }
    }, 300);
  }, 3000);
}

// Helper function to format file sizes
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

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
  profilePicture?: string
  summary: string
  availability: string
  salaryExpectation: string
  starred: boolean
}

interface ApiResponse {
  candidates: Candidate[]
  stats: {
    total: number
    starred: number
    interviewing: number
    offered: number
  }
  filters: {
    skills: string[]
    locations: string[]
  }
}

interface UploadJob {
  jobId: string
  status: string
  progress: {
    total: number
    processed: number
    successful: number
    failed: number
    percentage: number
  }
  message: string
  error?: string
}

interface ResumeUploadResponse {
  success: boolean
  url?: string
  filename?: string
  originalName?: string
  fileId?: string
  error?: string
}

export function RecruiterCandidatesPage() {
  // Use your existing auth system
  const { user: currentUser, loading: authLoading, isAuthenticated } = useAuth()
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [stats, setStats] = useState({
    total: 0,
    starred: 0,
    interviewing: 0,
    offered: 0
  })
  const [availableSkills, setAvailableSkills] = useState<string[]>([])
  const [availableLocations, setAvailableLocations] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [skillFilter, setSkillFilter] = useState("all")
  const [locationFilter, setLocationFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null)
  const [isProfileDialogOpen, setIsProfileDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState("all")

  // Bulk Upload states
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [useAI, setUseAI] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [currentUploadJob, setCurrentUploadJob] = useState<UploadJob | null>(null)
  const [bulkUploadMode, setBulkUploadMode] = useState<'select' | 'csv' | 'resumes'>('select')
  const [resumeFiles, setResumeFiles] = useState<File[]>([])
  const [bulkResumeProgress, setBulkResumeProgress] = useState<any>(null)
  const [failedResumeFiles, setFailedResumeFiles] = useState<any[]>([])
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [isUploadingResume, setIsUploadingResume] = useState<boolean>(false)
  const [resumeUploadProgress, setResumeUploadProgress] = useState<number>(0);
  const [selectedCandidateForDetails, setSelectedCandidateForDetails] = useState<Candidate | null>(null)
  const [selectedCandidateForMessaging, setSelectedCandidateForMessaging] = useState<Candidate | null>(null)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [isMessagingOpen, setIsMessagingOpen] = useState(false)
  const [isLoadingCandidateDetails, setIsLoadingCandidateDetails] = useState(false)
  const [isResumePreviewOpen, setIsResumePreviewOpen] = useState(false)
  const [selectedResumeCandidate, setSelectedResumeCandidate] = useState<Candidate | null>(null)


  // Add Candidate states
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false)
  const [isCreatingCandidate, setIsCreatingCandidate] = useState(false)
  const [addCandidateMode, setAddCandidateMode] = useState<'select' | 'manual' | 'parse'>('select')
  const [isResumeParsingOpen, setIsResumeParsingOpen] = useState(false)
  const [candidateForm, setCandidateForm] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    experience: 0,
    skills: [] as string[],
    resumeUrl: '',
    linkedinUrl: '',
    githubUrl: '',
    portfolioUrl: '',
    // Compensation & Package
    currentCtc: '',
    currentCtcCurrency: 'USD',
    expectedCtc: '',
    expectedCtcCurrency: 'USD',
    salaryNegotiable: true,
    // Notice Period & Availability
    noticePeriod: '',
    noticePeriodNegotiable: false,
    earliestJoiningDate: '',
    currentCompany: '',
    currentDesignation: '',
    // Experience Details
    totalExperienceYears: 0,
    relevantExperienceYears: 0,
    // Location & Preferences
    currentLocation: '',
    preferredLocations: [] as string[],
    willingToRelocate: false,
    workModePreference: 'hybrid',
    // Work Authorization
    workAuthorization: '',
    visaStatus: '',
    requiresSponsorship: false,
    // Professional Details
    highestEducation: '',
    specialization: '',
    // Additional Info
    source: '',
    referralName: '',
    availabilityForInterview: '',
    notes: ''
  })
  const [currentSkill, setCurrentSkill] = useState('')
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const fileInputRef = useRef<HTMLInputElement>(null)
  const eventSourceRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (isAuthenticated) {
      fetchCandidates()
    }
  }, [searchTerm, skillFilter, locationFilter, statusFilter, activeTab, isAuthenticated])

  // ENHANCED AGENT NAVIGATION HANDLING
  useEffect(() => {
    const handleAgentNavigation = () => {
      try {
        console.log('🔍 Checking for agent navigation...');
        
        // Check sessionStorage first
        const agentNavigation = sessionStorage.getItem('agentNavigation');
        if (agentNavigation) {
          const navData = JSON.parse(agentNavigation);
          console.log('🎯 Agent navigation detected:', navData);
          
          // Apply the search from agent immediately
          if (navData.searchQuery && navData.fromAgent) {
            console.log('📝 Setting search term:', navData.searchQuery);
            setSearchTerm(navData.searchQuery);
            
            // Apply filters if provided
            if (navData.filters) {
              if (navData.filters.skills && Array.isArray(navData.filters.skills) && navData.filters.skills.length > 0) {
                setSkillFilter(navData.filters.skills[0]); // Use first skill as filter
              }
              if (navData.filters.location) {
                setLocationFilter(navData.filters.location);
              }
              if (navData.filters.minExperience) {
                // Could be used for future advanced filtering
              }
            }
            
            // Show prominent notification with result count
            showToast(`🤖 Agent search: "${navData.searchQuery}" - Results loading...`, 'success');
            
            // Clear the navigation data after applying
            sessionStorage.removeItem('agentNavigation');
            
            // Force refresh to apply search
            setTimeout(() => {
              if (isAuthenticated) {
                fetchCandidates();
              }
            }, 200);
          }
        }
        
        // Also check URL parameters for search and filters
        const urlParams = new URLSearchParams(window.location.search);
        const urlSearch = urlParams.get('search');
        const urlSkills = urlParams.get('skills');
        const urlLocation = urlParams.get('location');
        
        let hasUpdates = false;
        
        if (urlSearch && urlSearch !== searchTerm) {
          console.log('🔗 URL search parameter found:', urlSearch);
          setSearchTerm(urlSearch);
          hasUpdates = true;
        }
        
        if (urlSkills && urlSkills !== skillFilter) {
          console.log('🏷️ URL skills filter found:', urlSkills);
          setSkillFilter(urlSkills);
          hasUpdates = true;
        }
        
        if (urlLocation && urlLocation !== locationFilter) {
          console.log('📍 URL location filter found:', urlLocation);
          setLocationFilter(urlLocation);
          hasUpdates = true;
        }
        
        if (hasUpdates) {
          showToast(`🔍 Agent filters applied`, 'success');
        }
      } catch (error) {
        console.error('❌ Error handling agent navigation:', error);
      }
    };

    // Handle custom filter update events from the chat agent
    const handleFilterUpdate = (event: any) => {
      if (event.detail && event.detail.filters) {
        const { filters } = event.detail;
        console.log('🎯 Agent filter update received:', filters);
        
        if (filters.skills && Array.isArray(filters.skills) && filters.skills.length > 0) {
          setSkillFilter(filters.skills[0]);
        }
        if (filters.location) {
          setLocationFilter(filters.location);
        }
        if (filters.searchQuery) {
          setSearchTerm(filters.searchQuery);
        }
        
        showToast('🤖 Agent updated your filters', 'success');
        
        // Refresh candidates with new filters
        setTimeout(() => {
          if (isAuthenticated) {
            fetchCandidates();
          }
        }, 100);
      }
    };

    // Add event listener for agent filter updates
    window.addEventListener('updateCandidateFilters', handleFilterUpdate);

    // Run navigation check immediately and with slight delay
    handleAgentNavigation();
    setTimeout(handleAgentNavigation, 50);
    setTimeout(handleAgentNavigation, 200);

    // Cleanup
    return () => {
      window.removeEventListener('updateCandidateFilters', handleFilterUpdate);
    };
  }, [isAuthenticated, searchTerm, skillFilter, locationFilter]);

  // Debounce search to avoid too many API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== "") {
        fetchCandidates()
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [searchTerm])

  // Cleanup event sources on unmount
  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
      }
    }
  }, [])

  const fetchCandidates = async () => {
    try {
      setLoading(true)
      setError(null)

      // Build query parameters
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (skillFilter !== 'all') params.append('skill', skillFilter)
      if (locationFilter !== 'all') params.append('location', locationFilter)
      if (statusFilter !== 'all') params.append('status', statusFilter)
      if (activeTab === 'starred') params.append('starred', 'true')

      const response = await fetch(`/api/candidates?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('You are not authorized to view candidates')
        } else if (response.status === 403) {
          throw new Error('You do not have permission to access this resource')
        } else {
          throw new Error(`Failed to fetch candidates: ${response.status}`)
        }
      }

      const data: ApiResponse = await response.json()

      setCandidates(data.candidates)
      setStats(data.stats)
      setAvailableSkills(data.filters.skills)
      setAvailableLocations(data.filters.locations)

    } catch (error) {
      console.error("Failed to fetch candidates:", error)
      const errorMessage = error instanceof Error ? error.message : "Failed to load candidates"
      setError(errorMessage)
      showToast(errorMessage, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setUploadFile(file)
    }
  }

  const handleUploadCancel = () => {
    setIsUploadDialogOpen(false)
    setUploadFile(null)
    setResumeFiles([])
    setFailedResumeFiles([])
    setUseAI(false)
    setCurrentUploadJob(null)
    setBulkUploadMode('select')
    setBulkResumeProgress(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleReparseFailedFiles = async () => {
    if (failedResumeFiles.length === 0) {
      showToast('No failed files to reparse', 'error')
      return
    }

    // Get the original File objects for failed files
    // We need to match by filename since we don't have direct file references
    const filesToReparse = resumeFiles.filter(file =>
      failedResumeFiles.some(failed => failed.originalFileName === file.name)
    )

    if (filesToReparse.length === 0) {
      showToast('Could not find original files to reparse', 'error')
      return
    }

    // Reset failed files and reupload
    setFailedResumeFiles([])
    setResumeFiles(filesToReparse)

    // Wait a bit for state to update, then trigger upload
    setTimeout(() => {
      handleBulkResumeUpload()
    }, 100)
  }

  const handleResumeFilesSelect = (files: FileList) => {
    const fileArray = Array.from(files).slice(0, 20) // Limit to 20 files
    
    // Validate file types
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    const validFiles = fileArray.filter(file => {
      if (!allowedTypes.includes(file.type)) {
        showToast(`${file.name} is not a supported file type`, 'error')
        return false
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast(`${file.name} is too large (max 10MB)`, 'error')
        return false
      }
      return true
    })

    setResumeFiles(validFiles)
    if (validFiles.length > 0) {
      showToast(`${validFiles.length} resume(s) selected for bulk upload`)
    }
  }

  const handleBulkResumeUpload = async () => {
    if (resumeFiles.length === 0) {
      showToast('Please select resume files first', 'error')
      return
    }

    setIsUploading(true)
    setBulkResumeProgress({
      currentFile: 'Initializing...',
      currentFileIndex: 0,
      totalFiles: resumeFiles.length,
      processed: 0,
      successful: 0,
      failed: 0,
      stage: 'Starting',
      progress: 0
    })

    try {
      const formData = new FormData()
      
      resumeFiles.forEach((file, index) => {
        formData.append(`resume_${index}`, file)
      })

      const response = await fetch('/api/candidates/bulk-resume-upload', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Bulk upload failed')
      }

      // Handle streaming response
      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('Failed to start streaming upload')
      }

      while (true) {
        const { done, value } = await reader.read()
        
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.substring(6))
              
              if (data.type === 'progress') {
                setBulkResumeProgress(data.data)
              } else if (data.type === 'complete') {
                setBulkResumeProgress(prev => ({
                  ...prev,
                  stage: 'Completed',
                  progress: 100
                }))

                // Store failed files for display and reparse
                if (data.data.failedFiles && data.data.failedFiles.length > 0) {
                  setFailedResumeFiles(data.data.failedFiles)

                  // Count how many were parsed with OpenAI fallback
                  const openAiCount = data.data.successfulFiles?.filter((f: any) => f.modelUsed === 'gpt-4o-mini').length || 0
                  const failureMsg = openAiCount > 0
                    ? `${data.data.successfulCount} successful (${openAiCount} via OpenAI fallback), ${data.data.failedCount} failed`
                    : `${data.data.successfulCount} successful, ${data.data.failedCount} failed`

                  showToast(`Bulk upload completed! ${failureMsg}`, 'error')
                } else {
                  // Check if any used OpenAI fallback
                  const openAiCount = data.data.successfulFiles?.filter((f: any) => f.modelUsed === 'gpt-4o-mini').length || 0
                  const successMsg = openAiCount > 0
                    ? `All ${data.data.successfulCount} resumes processed! (${openAiCount} via OpenAI fallback)`
                    : `All ${data.data.successfulCount} resumes processed successfully!`

                  showToast(successMsg)
                  // Only close modal if all files succeeded
                  setTimeout(() => {
                    handleUploadCancel()
                  }, 2000)
                }

                fetchCandidates() // Refresh the candidates list
              } else if (data.type === 'error') {
                throw new Error(data.message)
              }
            } catch (parseError) {
              console.warn('Failed to parse SSE data:', parseError)
            }
          }
        }
      }

    } catch (error) {
      console.error('Bulk resume upload failed:', error)
      showToast(error instanceof Error ? error.message : 'Bulk upload failed', 'error')
      setBulkResumeProgress(null)
    } finally {
      setIsUploading(false)
    }
  }

  const handleUploadSubmit = async () => {
    if (!uploadFile) {
      showToast('Please select a file', 'error')
      return
    }

    try {
      setIsUploading(true)

      const formData = new FormData()
      formData.append('file', uploadFile)
      formData.append('useAI', useAI.toString())

      const response = await fetch('/api/candidates/upload', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Upload failed')
      }

      const result = await response.json()
      showToast(`Upload started successfully! Job ID: ${result.jobId}`)

      // Start monitoring the job
      monitorUploadJob(result.jobId)

    } catch (error) {
      console.error("Upload failed:", error)
      showToast(error instanceof Error ? error.message : 'Upload failed', 'error')
      setIsUploading(false)
    }
  }

  const handleResumeFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Validate file type
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      if (!allowedTypes.includes(file.type)) {
        showToast('Please select a PDF, DOC, or DOCX file', 'error')
        return
      }

      // Validate file size (5MB)
      if (file.size > 5 * 1024 * 1024) {
        showToast('File size must be less than 5MB', 'error')
        return
      }

      setResumeFile(file)
      setFormErrors(prev => ({ ...prev, resumeUrl: '' }))
    }
  }

  const uploadResumeFile = async (): Promise<string | null> => {
    if (!resumeFile) return null

    setIsUploadingResume(true)
    setResumeUploadProgress(0)

    try {
      const formData = new FormData()
      formData.append('resume', resumeFile)

      const response = await fetch('/api/candidates/upload-resume', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const errorData: ResumeUploadResponse = await response.json()
        throw new Error(errorData.error || 'Upload failed')
      }

      const result: ResumeUploadResponse = await response.json()

      if (result.success && result.url) {
        showToast('Resume uploaded successfully!')
        return result.url
      } else {
        throw new Error(result.error || 'Upload failed')
      }

    } catch (error) {
      console.error('Resume upload failed:', error)
      showToast(error instanceof Error ? error.message : 'Failed to upload resume', 'error')
      return null
    } finally {
      setIsUploadingResume(false)
      setResumeUploadProgress(0)
    }
  }

  const handleDownloadResume = async (candidate: Candidate) => {
    if (!candidate.resumeUrl) {
      showToast('No resume available for download', 'error')
      return
    }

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
    }
  }

  const handleViewResume = (candidate: Candidate) => {
    if (!candidate.resumeUrl) {
      showToast('No resume available for preview', 'error')
      return
    }
    setSelectedResumeCandidate(candidate)
    setIsResumePreviewOpen(true)
  }

  const monitorUploadJob = (jobId: string) => {
    // Close existing event source
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    // Create new event source for real-time progress
    const eventSource = new EventSource(`/api/candidates/upload/progress/${jobId}?stream=true`)
    eventSourceRef.current = eventSource

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)

        switch (data.type) {
          case 'progress':
            setCurrentUploadJob({
              jobId: data.jobId,
              status: data.status,
              progress: data.progress,
              message: data.message || `Processing ${data.progress.processed}/${data.progress.total}...`
            })
            break
          case 'complete':
            showToast(data.message)
            setCurrentUploadJob(prev => prev ? {
              ...prev,
              status: data.status,
              message: data.message
            } : null)
            fetchCandidates() // Refresh candidates list
            eventSource.close()
            setIsUploading(false)
            setTimeout(() => {
              handleUploadCancel() // Close dialog after showing final status
            }, 2000)
            break
          case 'error':
            showToast(data.message, 'error')
            setCurrentUploadJob(prev => prev ? {
              ...prev,
              status: 'failed',
              message: data.message,
              error: data.message
            } : null)
            eventSource.close()
            setIsUploading(false)
            break
        }
      } catch (error) {
        console.error('Error parsing SSE data:', error)
      }
    }

    eventSource.onerror = (error) => {
      console.error('SSE error:', error)
      eventSource.close()
      setIsUploading(false)
    }
  }

  const handleUpdateCandidate = (updatedCandidate: Candidate) => {
    setCandidates(prev => prev.map(c =>
      c.id === updatedCandidate.id ? updatedCandidate : c
    ))
    showToast('Candidate updated successfully!')
  }
  const handleDeleteCandidate = (candidateId: string) => {
    // This function is now just for UI updates - the API call is handled by the modal
    setCandidates(prev => prev.filter(c => c.id !== candidateId))
    setStats(prev => ({ ...prev, total: prev.total - 1 }))
    
    // Close the modal
    setIsDetailsModalOpen(false)
    setSelectedCandidateForDetails(null)
  }

  // Individual candidate creation functions
  const validateCandidateForm = () => {
    const errors: Record<string, string> = {}

    if (!candidateForm.name.trim()) {
      errors.name = 'Name is required'
    }

    if (!candidateForm.email.trim()) {
      errors.email = 'Email is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateForm.email)) {
      errors.email = 'Please enter a valid email address'
    }

    if (candidateForm.phone && !/^[\+]?[\d\s\-\(\)]+$/.test(candidateForm.phone)) {
      errors.phone = 'Please enter a valid phone number'
    }

    if (candidateForm.experience < 0 || candidateForm.experience > 50) {
      errors.experience = 'Experience must be between 0 and 50 years'
    }

    // URL validations - Only validate if URL is not empty
    const urlFields = ['resumeUrl'] as const
    urlFields.forEach(field => {
      const url = candidateForm[field].trim()
      if (url && !isValidUrl(url)) {
        errors[field] = 'Please enter a valid URL or leave empty'
      }
    })

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const isValidUrl = (url: string): boolean => {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  const handleCandidateFormChange = (field: keyof typeof candidateForm, value: string | number) => {
    setCandidateForm(prev => ({ ...prev, [field]: value }))

    // Clear error when user starts typing
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const handleAddSkills = () => {
    if (currentSkill.trim()) {
      // Split by comma, trim each skill, filter out empty strings, and remove duplicates
      const newSkills = currentSkill
        .split(',')
        .map(skill => skill.trim())
        .filter(skill => skill.length > 0)
        .filter(skill => !candidateForm.skills.includes(skill))
      
      if (newSkills.length > 0) {
        setCandidateForm(prev => ({
          ...prev,
          skills: [...prev.skills, ...newSkills]
        }))
        setCurrentSkill('')
      }
    }
  }

  const handleRemoveSkill = (skillToRemove: string) => {
    setCandidateForm(prev => ({
      ...prev,
      skills: prev.skills.filter(skill => skill !== skillToRemove)
    }))
  }

  const resetCandidateForm = () => {
    setCandidateForm({
      name: '',
      email: '',
      phone: '',
      location: '',
      experience: 0,
      skills: [],
      resumeUrl: '',
      linkedinUrl: '',
      githubUrl: '',
      portfolioUrl: ''
    })
    setCurrentSkill('')
    setFormErrors({})
    setResumeFile(null)
    setIsUploadingResume(false)
    setResumeUploadProgress(0)
    setAddCandidateMode('select')
  }

  const handleParsedResumeData = (data: any) => {
    // Map all comprehensive fields from parsed resume data
    setCandidateForm({
      // Basic Information
      name: data.name || '',
      email: data.email || '',
      phone: data.phone || '',
      location: data.location || data.currentLocation || '',
      experience: data.experience || 0,
      skills: data.skills || [],

      // Professional URLs
      resumeUrl: data.resumeUrl || '',
      linkedinUrl: data.linkedinUrl || '',
      githubUrl: data.githubUrl || '',
      portfolioUrl: data.portfolioUrl || '',

      // Compensation & Package
      currentCtc: data.currentCtc ? String(data.currentCtc) : '',
      currentCtcCurrency: data.currentCtcCurrency || 'USD',
      expectedCtc: data.expectedCtc ? String(data.expectedCtc) : '',
      expectedCtcCurrency: data.expectedCtcCurrency || 'USD',
      salaryNegotiable: data.salaryNegotiable ?? true,

      // Notice Period & Availability
      noticePeriod: data.noticePeriod ? String(data.noticePeriod) : '',
      noticePeriodNegotiable: data.noticePeriodNegotiable || false,
      earliestJoiningDate: data.earliestJoiningDate || '',
      currentCompany: data.currentCompany || '',
      currentDesignation: data.currentDesignation || '',

      // Experience Details
      totalExperienceYears: data.totalExperienceYears || 0,
      relevantExperienceYears: data.relevantExperienceYears || 0,

      // Location & Preferences
      currentLocation: data.currentLocation || data.location || '',
      preferredLocations: data.preferredLocations || [],
      willingToRelocate: data.willingToRelocate || false,
      workModePreference: data.workModePreference || 'hybrid',

      // Work Authorization
      workAuthorization: data.workAuthorization || '',
      visaStatus: data.visaStatus || '',
      requiresSponsorship: data.requiresSponsorship || false,

      // Professional Details
      highestEducation: data.highestEducation || '',
      specialization: data.specialization || '',

      // Additional Info
      source: data.source || 'Resume Upload',
      referralName: data.referralName || '',
      availabilityForInterview: data.availabilityForInterview || '',
      notes: data.summary || ''
    })

    // Count how many fields were successfully extracted
    const extractedFieldsCount = Object.keys(data).filter(
      key => data[key] !== null && data[key] !== undefined && data[key] !== ''
    ).length

    setAddCandidateMode('manual')
    showToast(`Resume parsed successfully! ${extractedFieldsCount} fields extracted. Please review and save.`)
  }

  const handleCreateCandidate = async () => {
    if (!validateCandidateForm()) {
      showToast('Please fix the errors before submitting', 'error')
      return
    }

    setIsCreatingCandidate(true)

    try {
      let finalResumeUrl = candidateForm.resumeUrl

      // Upload resume file if provided and no existing resume URL (for manual uploads)
      if (resumeFile && !candidateForm.resumeUrl) {
        const uploadedResumeUrl = await uploadResumeFile()
        if (!uploadedResumeUrl) {
          // Upload failed, stop the process
          setIsCreatingCandidate(false)
          return
        }
        finalResumeUrl = uploadedResumeUrl || ""
      }

      const response = await fetch('/api/candidates/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...candidateForm,
          resumeUrl: finalResumeUrl,
          skills: candidateForm.skills.length > 0 ? candidateForm.skills : null
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to create candidate')
      }

      const result = await response.json()
      showToast('Candidate created successfully!')

      // Add to local state for immediate UI update
      const newCandidate: Candidate = {
        id: result.candidate.id,
        name: result.candidate.name,
        email: result.candidate.email,
        phone: result.candidate.phone || '',
        location: result.candidate.location || 'Not specified',
        title: `${result.candidate.experience || 0} years experience`,
        experience: `${result.candidate.experience || 0} years`,
        skills: result.candidate.skills || [],
        education: 'Not specified',
        appliedJobs: [],
        status: 'new',
        // Removed rating field
        lastActive: result.candidate.createdAt,
        starred: false,
        summary: `Professional with ${result.candidate.experience || 0} years of experience${result.candidate.location ? ` based in ${result.candidate.location}` : ''}.`,
        availability: 'Available',
        salaryExpectation: 'Negotiable',
        resumeUrl: finalResumeUrl,
        profilePicture: `/api/candidates/${result.candidate.id}/avatar`
      }

      setCandidates(prev => [newCandidate, ...prev])
      setStats(prev => ({ ...prev, total: prev.total + 1 }))

      resetCandidateForm()
      setIsAddCandidateOpen(false)

    } catch (error) {
      console.error('Failed to create candidate:', error)
      showToast(error instanceof Error ? error.message : 'Failed to create candidate', 'error')
    } finally {
      setIsCreatingCandidate(false)
    }
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "new":
        return "bg-blue-100 text-blue-800"
      case "active":
      case "applied":
        return "bg-green-100 text-green-800"
      case "interviewing":
      case "interview_scheduled":
        return "bg-yellow-100 text-yellow-800"
      case "offered":
        return "bg-purple-100 text-purple-800"
      case "hired":
        return "bg-emerald-100 text-emerald-800"
      case "rejected":
        return "bg-red-100 text-red-800"
      case "shortlisted":
        return "bg-indigo-100 text-indigo-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getJobStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-600" />
      case 'processing':
        return <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />
      case 'queued':
        return <Clock className="h-4 w-4 text-gray-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const getStatusDisplayName = (status: string) => {
    switch (status) {
      case "interview_scheduled":
        return "interviewing"
      case "applied":
        return "active"
      default:
        return status
    }
  }

  const canViewDetails = currentUser && ['admin', 'recruiter', 'super_admin'].includes(currentUser.role)
  const canMessage = currentUser && ['admin', 'recruiter', 'super_admin'].includes(currentUser.role)
  const canEdit = currentUser && ['admin', 'super_admin'].includes(currentUser.role)

  const handleStarCandidate = async (candidateId: string) => {
    try {
      const candidate = candidates.find(c => c.id === candidateId)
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
      setCandidates(prev =>
        prev.map(c =>
          c.id === candidateId ? { ...c, starred: !c.starred } : c
        )
      )

      // Update stats
      setStats(prev => ({
        ...prev,
        starred: candidate.starred ? prev.starred - 1 : prev.starred + 1
      }))

      showToast(`Candidate ${action}red successfully`)
    } catch (error) {
      console.error("Failed to star/unstar candidate:", error)
      showToast("Failed to update candidate", 'error')
    }
  }

  const handleViewProfile = async (candidate: Candidate) => {
    setIsLoadingCandidateDetails(true)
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
        // Map any missing fields from the list data
        phone: detailedCandidate.phone || candidate.phone || '',
        education: detailedCandidate.education || 'Not specified',
        availability: detailedCandidate.availability || 'Available',
        salaryExpectation: detailedCandidate.salaryExpectation || 'Negotiable',
        notes: detailedCandidate.notes || '',
        appliedJobs: detailedCandidate.appliedJobs || candidate.appliedJobs || [],
        interviewHistory: detailedCandidate.interviews || [],
        applicationHistory: detailedCandidate.applications || []
      }
      
      setSelectedCandidateForDetails(modalCandidate)
      setIsDetailsModalOpen(true)
    } catch (error) {
      console.error("Failed to fetch candidate details:", error)
      showToast("Failed to load candidate details", 'error')
      
      // Fallback to using list data if API call fails
      setSelectedCandidateForDetails({
        ...candidate,
        education: 'Not specified',
        availability: 'Available', 
        salaryExpectation: 'Negotiable',
        notes: '',
        // Removed rating field
        interviewHistory: [],
        applicationHistory: []
      })
      setIsDetailsModalOpen(true)
    } finally {
      setIsLoadingCandidateDetails(false)
    }
  }

  // New messaging function
  const handleOpenMessaging = (candidate: Candidate) => {
    setSelectedCandidateForMessaging(candidate)
    setIsMessagingOpen(true)
  }
  const handleSendEmail = (candidate: Candidate) => {
    const subject = encodeURIComponent(`Regarding your application`)
    const body = encodeURIComponent(`Dear ${candidate.name},\n\nI hope this email finds you well. I am reaching out regarding your application for the position.\n\nBest regards,\n${currentUser?.name || 'Recruiting Team'}`)
    window.open(`mailto:${candidate.email}?subject=${subject}&body=${body}`, '_blank')
  }

  const handleRefresh = () => {
    fetchCandidates()
  }

  // Filter candidates based on active tab (client-side filtering for tabs)
  const filteredCandidates = candidates.filter((candidate) => {
    if (activeTab === "all") return true
    if (activeTab === "starred") return candidate.starred
    if (activeTab === "new") return candidate.status === "new" || !candidate.appliedJobs.length
    return candidate.status === activeTab || getStatusDisplayName(candidate.status) === activeTab
  })

  // Check permissions for bulk upload and individual candidate creation
  const canUpload = currentUser && ['admin', 'recruiter', 'super_admin'].includes(currentUser.role)
  const canAddCandidate = currentUser && ['admin', 'super_admin'].includes(currentUser.role)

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

  if (!isAuthenticated || !currentUser) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <div>
            <h3 className="text-lg font-medium text-gray-900">Authentication Required</h3>
            <p className="text-gray-600 mt-1">Please log in to access this page</p>
          </div>
        </div>
      </div>
    )
  }

  if (!['admin', 'recruiter', 'super_admin'].includes(currentUser.role)) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <div>
            <h3 className="text-lg font-medium text-gray-900">Access Denied</h3>
            <p className="text-gray-600 mt-1">You don't have permission to view candidates</p>
          </div>
        </div>
      </div>
    )
  }

  if (loading && candidates.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-gray-600">Loading candidates...</p>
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
            <h3 className="text-lg font-medium text-gray-900">Failed to load candidates</h3>
            <p className="text-gray-600 mt-1">{error}</p>
            <Button onClick={handleRefresh} className="mt-4">
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Candidates</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage and review candidate profiles</p>
        </div>
        <div className="flex gap-2">
          {canAddCandidate && (
            <Button
              onClick={() => setIsAddCandidateOpen(true)}
              variant="default"
              data-action="modal_open"
              data-modal-type="add-candidate"
              data-description="Open add candidate modal"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Candidate
            </Button>
          )}
          {canUpload && (
            <Button
              onClick={() => setIsUploadDialogOpen(true)}
              variant="outline"
            >
              <Upload className="h-4 w-4 mr-2" />
              Bulk Upload
            </Button>
          )}
          <Button onClick={handleRefresh} variant="outline" disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Candidates</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Star className="h-8 w-8 text-yellow-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Starred</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.starred}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Calendar className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Interviewing</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.interviewing}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Briefcase className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Offers Made</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.offered}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Candidate Database</CardTitle>
          <CardDescription>Search and filter through your candidate pool</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
            <TabsList>
              <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
              <TabsTrigger value="starred">Starred ({stats.starred})</TabsTrigger>
              <TabsTrigger value="new">New ({candidates.filter(c => c.status === "new" || !c.appliedJobs.length).length})</TabsTrigger>
              <TabsTrigger value="interviewing">
                Interviewing ({stats.interviewing})
              </TabsTrigger>
              <TabsTrigger value="offered">
                Offered ({stats.offered})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search candidates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={skillFilter} onValueChange={setSkillFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Skills" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Skills</SelectItem>
                {availableSkills.map((skill) => (
                  <SelectItem key={skill} value={skill}>
                    {skill}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={locationFilter} onValueChange={setLocationFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Locations</SelectItem>
                {availableLocations.map((location) => (
                  <SelectItem key={location} value={location}>
                    {location}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="interviewing">Interviewing</SelectItem>
                <SelectItem value="offered">Offered</SelectItem>
                <SelectItem value="hired">Hired</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline">
              <Filter className="h-4 w-4 mr-2" />
              More Filters
            </Button>
          </div>

          {loading && candidates.length > 0 && (
            <div className="flex items-center justify-center py-4">
              <div className="flex items-center space-x-2 text-gray-600">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                <span>Updating candidates...</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCandidates.map((candidate) => (
              <Card key={candidate.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={candidate.profilePicture || "/placeholder.svg"} />
                        <AvatarFallback>
                          {candidate.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h3 className="font-medium text-lg">{candidate.name}</h3>
                        <p className="text-sm text-gray-600">{candidate.title}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="ghost" size="icon" onClick={() => handleStarCandidate(candidate.id)}>
                        <Star
                          className={`h-4 w-4 ${candidate.starred ? "text-yellow-500 fill-current" : "text-gray-400"}`}
                        />
                      </Button>
                      <Badge className={getStatusBadgeColor(candidate.status)}>
                        {getStatusDisplayName(candidate.status)}
                      </Badge>
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-gray-600">
                      <MapPin className="h-3 w-3 mr-2" />
                      <span>{candidate.location}</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Briefcase className="h-3 w-3 mr-2" />
                      <span>{candidate.experience} experience</span>
                    </div>
                    <div className="flex items-center text-sm text-gray-600">
                      <Calendar className="h-3 w-3 mr-2" />
                      <span>Last active {new Date(candidate.lastActive).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="mb-4">
                    <p className="text-sm text-gray-600 line-clamp-2">{candidate.summary}</p>
                  </div>

                  <div className="mb-4">
                    <div className="flex flex-wrap gap-1">
                      {candidate.skills.slice(0, 3).map((skill) => (
                        <Badge key={skill} variant="secondary" className="text-xs">
                          {skill}
                        </Badge>
                      ))}
                      {candidate.skills.length > 3 && (
                        <Badge variant="secondary" className="text-xs">
                          +{candidate.skills.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center text-sm text-gray-600">
                      <span className="text-xs text-gray-500">
                        Applied: {candidate.appliedJobs.length} jobs
                      </span>
                    </div>
                    <div className="flex space-x-1">
                      {canViewDetails && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleViewProfile(candidate)}
                          title="View Details"
                          disabled={isLoadingCandidateDetails}
                          data-action="modal_open"
                          data-modal-type="candidate-details"
                          data-candidate-id={candidate.id}
                          data-description={`Open candidate details for ${candidate.name}`}
                        >
                          {isLoadingCandidateDetails ? (
                            <RefreshCw className="h-4 w-4 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      {canMessage && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenMessaging(candidate)}
                          title="Send Message"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleSendEmail(candidate)}
                        title="Send Email"
                      >
                        <Mail className="h-4 w-4" />
                      </Button>
                      {candidate.resumeUrl && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleViewResume(candidate)}
                            title="View Resume"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDownloadResume(candidate)}
                            title="Download Resume"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredCandidates.length === 0 && !loading && (
            <div className="text-center py-10">
              <Users className="h-12 w-12 mx-auto text-gray-400" />
              <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">No candidates found</h3>
              <p className="mt-1 text-gray-600">
                {searchTerm || skillFilter !== 'all' || locationFilter !== 'all' || statusFilter !== 'all'
                  ? "Try adjusting your search criteria or filters."
                  : "No candidates have been added yet."}
              </p>
              {(searchTerm || skillFilter !== 'all' || locationFilter !== 'all' || statusFilter !== 'all') && (
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setSearchTerm("")
                    setSkillFilter("all")
                    setLocationFilter("all")
                    setStatusFilter("all")
                    setActiveTab("all")
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Individual Candidate Dialog */}
      <ResponsiveModal open={isAddCandidateOpen} onOpenChange={setIsAddCandidateOpen}>
        <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Add New Candidate</ResponsiveModalTitle>
            <ResponsiveModalDescription>
              {addCandidateMode === 'select' 
                ? "Choose how you'd like to add the candidate"
                : addCandidateMode === 'parse'
                ? "AI will extract information from the resume"
                : "Create a new candidate profile with their information and skills"
              }
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>

          <div className="space-y-6">
            {/* Mode Selection */}
            {addCandidateMode === 'select' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900">How would you like to add the candidate?</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button
                    variant="outline"
                    className="h-24 p-6 flex flex-col items-center justify-center space-y-2 hover:bg-blue-50 hover:border-blue-300"
                    onClick={() => setAddCandidateMode('manual')}
                  >
                    <User className="h-8 w-8 text-blue-600" />
                    <div className="text-center">
                      <p className="font-medium">Add Manually</p>
                      <p className="text-xs text-gray-500">Enter information manually</p>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="h-24 p-6 flex flex-col items-center justify-center space-y-2 hover:bg-green-50 hover:border-green-300"
                    onClick={() => {
                      setIsResumeParsingOpen(true)
                      setIsAddCandidateOpen(false)
                    }}
                  >
                    <Brain className="h-8 w-8 text-green-600" />
                    <div className="text-center">
                      <p className="font-medium">Parse Resume</p>
                      <p className="text-xs text-gray-500">AI extracts info from resume</p>
                    </div>
                  </Button>
                </div>

                <div className="flex justify-end">
                  <Button variant="outline" onClick={() => setIsAddCandidateOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Manual Form Mode */}
            {addCandidateMode === 'manual' && (
              <>
            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <Input
                  value={candidateForm.name}
                  onChange={(e) => handleCandidateFormChange('name', e.target.value)}
                  placeholder="John Doe"
                  className={formErrors.name ? 'border-red-500' : ''}
                />
                {formErrors.name && <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <Input
                  type="email"
                  value={candidateForm.email}
                  onChange={(e) => handleCandidateFormChange('email', e.target.value)}
                  placeholder="john@example.com"
                  className={formErrors.email ? 'border-red-500' : ''}
                />
                {formErrors.email && <p className="text-red-500 text-xs mt-1">{formErrors.email}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Phone Number</label>
                <Input
                  value={candidateForm.phone}
                  onChange={(e) => handleCandidateFormChange('phone', e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  className={formErrors.phone ? 'border-red-500' : ''}
                />
                {formErrors.phone && <p className="text-red-500 text-xs mt-1">{formErrors.phone}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Location</label>
                <Input
                  value={candidateForm.location}
                  onChange={(e) => handleCandidateFormChange('location', e.target.value)}
                  placeholder="San Francisco, CA"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Years of Experience</label>
                <Input
                  type="number"
                  min="0"
                  max="50"
                  value={candidateForm.experience}
                  onChange={(e) => handleCandidateFormChange('experience', parseInt(e.target.value) || 0)}
                  placeholder="5"
                  className={formErrors.experience ? 'border-red-500' : ''}
                />
                {formErrors.experience && <p className="text-red-500 text-xs mt-1">{formErrors.experience}</p>}
              </div>
            </div>

            {/* Skills */}
            <div>
              <label className="block text-sm font-medium mb-2">Skills & Technologies</label>
              <div className="flex gap-2 mb-2">
                <Input
                  value={currentSkill}
                  onChange={(e) => setCurrentSkill(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddSkills()
                    }
                  }}
                  placeholder="Add skills separated by commas (e.g., React, Python, AWS)"
                  className="flex-1"
                />
                <Button
                  onClick={handleAddSkills}
                  disabled={!currentSkill.trim()}
                  variant="outline"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-gray-500 mb-2">
                Tip: You can enter multiple skills separated by commas
              </p>

              {candidateForm.skills.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {candidateForm.skills.map((skill, index) => (
                    <Badge key={index} variant="secondary" className="flex items-center gap-1">
                      {skill}
                      <button
                        onClick={() => handleRemoveSkill(skill)}
                        className="ml-1 hover:text-red-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* URLs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Resume</label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleResumeFileChange}
                      className="flex-1 text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      disabled={isUploadingResume || isCreatingCandidate}
                    />
                    {resumeFile && !isUploadingResume && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setResumeFile(null)}
                        disabled={isCreatingCandidate}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {resumeFile && (
                    <div className="text-sm text-gray-600">
                      <p>Selected: {resumeFile.name}</p>
                      <p>Size: {(resumeFile.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  )}

                  {isUploadingResume && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Uploading resume to secure storage...</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-blue-600 h-2 rounded-full transition-all duration-300" style={{ width: '100%' }}></div>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-gray-500">
                    Supported formats: PDF, DOC, DOCX (max 5MB)
                  </p>
                </div>
                {formErrors.resumeUrl && <p className="text-red-500 text-xs mt-1">{formErrors.resumeUrl}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">LinkedIn Profile</label>
                <Input
                  value={candidateForm.linkedinUrl}
                  onChange={(e) => handleCandidateFormChange('linkedinUrl', e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  className={formErrors.linkedinUrl ? 'border-red-500' : ''}
                />
                {formErrors.linkedinUrl && <p className="text-red-500 text-xs mt-1">{formErrors.linkedinUrl}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">GitHub Profile</label>
                <Input
                  value={candidateForm.githubUrl}
                  onChange={(e) => handleCandidateFormChange('githubUrl', e.target.value)}
                  placeholder="https://github.com/username"
                  className={formErrors.githubUrl ? 'border-red-500' : ''}
                />
                {formErrors.githubUrl && <p className="text-red-500 text-xs mt-1">{formErrors.githubUrl}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Portfolio URL</label>
                <Input
                  value={candidateForm.portfolioUrl}
                  onChange={(e) => handleCandidateFormChange('portfolioUrl', e.target.value)}
                  placeholder="https://portfolio.com"
                  className={formErrors.portfolioUrl ? 'border-red-500' : ''}
                />
                {formErrors.portfolioUrl && <p className="text-red-500 text-xs mt-1">{formErrors.portfolioUrl}</p>}
              </div>
            </div>

            {/* Compensation & Package Section */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Compensation & Package</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Current CTC</label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      value={candidateForm.currentCtc}
                      onChange={(e) => handleCandidateFormChange('currentCtc', e.target.value)}
                      placeholder="50000"
                      className="flex-1"
                    />
                    <Select value={candidateForm.currentCtcCurrency} onValueChange={(value) => handleCandidateFormChange('currentCtcCurrency', value)}>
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
                  <label className="block text-sm font-medium mb-1">Expected CTC</label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      value={candidateForm.expectedCtc}
                      onChange={(e) => handleCandidateFormChange('expectedCtc', e.target.value)}
                      placeholder="60000"
                      className="flex-1"
                    />
                    <Select value={candidateForm.expectedCtcCurrency} onValueChange={(value) => handleCandidateFormChange('expectedCtcCurrency', value)}>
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
                  <input
                    type="checkbox"
                    id="salaryNegotiable"
                    checked={candidateForm.salaryNegotiable}
                    onChange={(e) => handleCandidateFormChange('salaryNegotiable', e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="salaryNegotiable" className="text-sm font-medium">Salary Negotiable</label>
                </div>
              </div>
            </div>

            {/* Current Employment & Notice Period */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Current Employment</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Current Company</label>
                  <Input
                    value={candidateForm.currentCompany}
                    onChange={(e) => handleCandidateFormChange('currentCompany', e.target.value)}
                    placeholder="Tech Corp Inc."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Current Designation</label>
                  <Input
                    value={candidateForm.currentDesignation}
                    onChange={(e) => handleCandidateFormChange('currentDesignation', e.target.value)}
                    placeholder="Senior Software Engineer"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Notice Period (days)</label>
                  <Input
                    type="number"
                    value={candidateForm.noticePeriod}
                    onChange={(e) => handleCandidateFormChange('noticePeriod', e.target.value)}
                    placeholder="30"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Earliest Joining Date</label>
                  <Input
                    type="date"
                    value={candidateForm.earliestJoiningDate}
                    onChange={(e) => handleCandidateFormChange('earliestJoiningDate', e.target.value)}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="noticePeriodNegotiable"
                    checked={candidateForm.noticePeriodNegotiable}
                    onChange={(e) => handleCandidateFormChange('noticePeriodNegotiable', e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="noticePeriodNegotiable" className="text-sm font-medium">Notice Period Negotiable</label>
                </div>
              </div>
            </div>

            {/* Experience Details */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Experience Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Total Experience (years)</label>
                  <Input
                    type="number"
                    step="0.5"
                    value={candidateForm.totalExperienceYears}
                    onChange={(e) => handleCandidateFormChange('totalExperienceYears', parseFloat(e.target.value) || 0)}
                    placeholder="5.5"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Relevant Experience (years)</label>
                  <Input
                    type="number"
                    step="0.5"
                    value={candidateForm.relevantExperienceYears}
                    onChange={(e) => handleCandidateFormChange('relevantExperienceYears', parseFloat(e.target.value) || 0)}
                    placeholder="3.5"
                  />
                </div>
              </div>
            </div>

            {/* Location & Preferences */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Location & Work Preferences</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Current Location</label>
                  <Input
                    value={candidateForm.currentLocation}
                    onChange={(e) => handleCandidateFormChange('currentLocation', e.target.value)}
                    placeholder="New York, NY"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Work Mode Preference</label>
                  <Select value={candidateForm.workModePreference} onValueChange={(value) => handleCandidateFormChange('workModePreference', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="remote">Remote</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                      <SelectItem value="office">Office</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="willingToRelocate"
                    checked={candidateForm.willingToRelocate}
                    onChange={(e) => handleCandidateFormChange('willingToRelocate', e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="willingToRelocate" className="text-sm font-medium">Willing to Relocate</label>
                </div>
              </div>
            </div>

            {/* Work Authorization */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Work Authorization</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Work Authorization</label>
                  <Input
                    value={candidateForm.workAuthorization}
                    onChange={(e) => handleCandidateFormChange('workAuthorization', e.target.value)}
                    placeholder="US Citizen, Green Card, H1B, etc."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Visa Status</label>
                  <Input
                    value={candidateForm.visaStatus}
                    onChange={(e) => handleCandidateFormChange('visaStatus', e.target.value)}
                    placeholder="H1B, OPT, etc."
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="requiresSponsorship"
                    checked={candidateForm.requiresSponsorship}
                    onChange={(e) => handleCandidateFormChange('requiresSponsorship', e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="requiresSponsorship" className="text-sm font-medium">Requires Sponsorship</label>
                </div>
              </div>
            </div>

            {/* Education & Professional Details */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Education & Professional Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Highest Education</label>
                  <Input
                    value={candidateForm.highestEducation}
                    onChange={(e) => handleCandidateFormChange('highestEducation', e.target.value)}
                    placeholder="Bachelor's in Computer Science"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Specialization</label>
                  <Input
                    value={candidateForm.specialization}
                    onChange={(e) => handleCandidateFormChange('specialization', e.target.value)}
                    placeholder="Machine Learning, Cloud Architecture, etc."
                  />
                </div>
              </div>
            </div>

            {/* Additional Information */}
            <div className="border-t pt-4">
              <h3 className="text-md font-semibold mb-3">Additional Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Source</label>
                  <Select value={candidateForm.source} onValueChange={(value) => handleCandidateFormChange('source', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="How did you find this candidate?" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="job_board">Job Board</SelectItem>
                      <SelectItem value="referral">Referral</SelectItem>
                      <SelectItem value="direct_application">Direct Application</SelectItem>
                      <SelectItem value="recruitment_agency">Recruitment Agency</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Referral Name (if applicable)</label>
                  <Input
                    value={candidateForm.referralName}
                    onChange={(e) => handleCandidateFormChange('referralName', e.target.value)}
                    placeholder="John Doe"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">Availability for Interview</label>
                  <Input
                    value={candidateForm.availabilityForInterview}
                    onChange={(e) => handleCandidateFormChange('availabilityForInterview', e.target.value)}
                    placeholder="Weekdays 2-5 PM, Weekends anytime, etc."
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1">Internal Notes</label>
                  <textarea
                    value={candidateForm.notes}
                    onChange={(e) => handleCandidateFormChange('notes', e.target.value)}
                    placeholder="Any additional notes about the candidate..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[80px]"
                  />
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex justify-between space-x-3 pt-4 border-t">
              <Button variant="outline" onClick={() => setAddCandidateMode('select')}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div className="flex space-x-3">
                <Button variant="outline" onClick={() => {
                  resetCandidateForm()
                  setIsAddCandidateOpen(false)
                }}>
                  Cancel
                </Button>
                <Button onClick={handleCreateCandidate} disabled={isCreatingCandidate}>
                  {isCreatingCandidate ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Candidate
                    </>
                  )}
                </Button>
              </div>
            </div>
              </>
            )}
          </div>
        </ResponsiveModalContent>
      </ResponsiveModal>

      {/* Bulk Upload Dialog */}
      <ResponsiveModal open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Bulk Upload Candidates</ResponsiveModalTitle>
            <ResponsiveModalDescription>
              {bulkUploadMode === 'select' 
                ? "Choose your bulk upload method"
                : bulkUploadMode === 'csv'
                ? "Upload a CSV or Excel file to add multiple candidates"
                : "Upload multiple resumes and AI will extract candidate information"
              }
            </ResponsiveModalDescription>
          </ResponsiveModalHeader>
          <div className="space-y-6">
            {/* Mode Selection */}
            {bulkUploadMode === 'select' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900">Choose Upload Method</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button
                    variant="outline"
                    className="h-32 p-6 flex flex-col items-center justify-center space-y-3 hover:bg-blue-50 hover:border-blue-300"
                    onClick={() => setBulkUploadMode('csv')}
                  >
                    <FileText className="h-10 w-10 text-blue-600" />
                    <div className="text-center">
                      <p className="font-medium">CSV Upload</p>
                      <p className="text-xs text-gray-500">Upload structured data file</p>
                      <p className="text-xs text-gray-400 mt-1">Fast • Batch import</p>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    className="h-32 p-6 flex flex-col items-center justify-center space-y-3 hover:bg-green-50 hover:border-green-300"
                    onClick={() => setBulkUploadMode('resumes')}
                  >
                    <Brain className="h-10 w-10 text-green-600" />
                    <div className="text-center">
                      <p className="font-medium">Resume Upload</p>
                      <p className="text-xs text-gray-500">AI extracts candidate data</p>
                      <p className="text-xs text-gray-400 mt-1">Up to 20 resumes • AI powered</p>
                    </div>
                  </Button>
                </div>

                <div className="flex justify-end">
                  <Button variant="outline" onClick={handleUploadCancel}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* CSV Upload Mode */}
            {bulkUploadMode === 'csv' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setBulkUploadMode('select')}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                </div>

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xls,.xlsx"
                    onChange={handleFileSelect}
                    className="hidden"
                    id="csv-file-upload"
                  />
                  <label
                    htmlFor="csv-file-upload"
                    className="flex items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400"
                  >
                    <div className="text-center">
                      <FileText className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm text-gray-600">
                        {uploadFile ? uploadFile.name : "Click to select CSV or Excel file"}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">Max file size: 10MB</p>
                    </div>
                  </label>
                </div>

                {process.env.NEXT_PUBLIC_GEMINI_API_KEY && (
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="use-ai"
                      checked={useAI}
                      onChange={(e) => setUseAI(e.target.checked)}
                      className="rounded"
                    />
                    <label htmlFor="use-ai" className="text-sm">
                      Use AI for intelligent data mapping (costs apply)
                    </label>
                  </div>
                )}

                {currentUploadJob && (
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <div className="flex items-center gap-2 mb-2">
                      {getJobStatusIcon(currentUploadJob.status)}
                      <span className="font-medium">Upload Progress</span>
                    </div>
                    {currentUploadJob.progress.total > 0 && (
                      <div className="space-y-2">
                        <Progress value={currentUploadJob.progress.percentage} className="w-full" />
                        <div className="flex justify-between text-xs text-gray-600">
                          <span>{currentUploadJob.progress.processed}/{currentUploadJob.progress.total} processed</span>
                          <span>{currentUploadJob.progress.percentage}%</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-green-600">✓ {currentUploadJob.progress.successful} successful</span>
                          {currentUploadJob.progress.failed > 0 && (
                            <span className="text-red-600">✗ {currentUploadJob.progress.failed} failed</span>
                          )}
                        </div>
                      </div>
                    )}
                    <p className="text-sm text-gray-600 mt-2">{currentUploadJob.message}</p>
                    {currentUploadJob.error && (
                      <p className="text-sm text-red-600 mt-1">{currentUploadJob.error}</p>
                    )}
                  </div>
                )}

                <div className="text-xs text-gray-500 space-y-1 bg-gray-50 p-3 rounded">
                  <p><strong>Expected columns:</strong> name, email, phone, location, experience, skills</p>
                  <p><strong>Optional columns:</strong> resume_url, linkedin_url, github_url, portfolio_url</p>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={handleUploadCancel}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleUploadSubmit}
                    disabled={!uploadFile || isUploading}
                  >
                    {isUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Start Upload
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Resume Upload Mode */}
            {bulkUploadMode === 'resumes' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setBulkUploadMode('select')}
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Back
                  </Button>
                </div>

                <div>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.txt"
                    onChange={(e) => e.target.files && handleResumeFilesSelect(e.target.files)}
                    className="hidden"
                    id="resume-files-upload"
                  />
                  <label
                    htmlFor="resume-files-upload"
                    className="flex items-center justify-center w-full h-32 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400"
                  >
                    <div className="text-center">
                      <Upload className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                      <p className="text-sm text-gray-600">
                        {resumeFiles.length > 0 
                          ? `${resumeFiles.length} resume(s) selected`
                          : "Click to select multiple resume files"
                        }
                      </p>
                      <p className="text-xs text-gray-500 mt-1">PDF, DOC, DOCX, TXT • Max 20 files • 10MB each</p>
                    </div>
                  </label>
                </div>

                {resumeFiles.length > 0 && (
                  <div className="max-h-32 overflow-y-auto border rounded p-3 bg-gray-50">
                    <p className="text-sm font-medium text-gray-700 mb-2">Selected Files:</p>
                    {resumeFiles.map((file, index) => (
                      <div key={index} className="text-xs text-gray-600 flex items-center justify-between py-1">
                        <span>{file.name}</span>
                        <span>{formatFileSize(file.size)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {bulkResumeProgress && (
                  <div className="border rounded-lg p-4 bg-blue-50">
                    <div className="flex items-center gap-2 mb-2">
                      <RefreshCw className={`h-4 w-4 ${bulkResumeProgress.progress < 100 ? 'animate-spin' : ''} text-blue-600`} />
                      <span className="font-medium">Processing Resumes</span>
                    </div>
                    <div className="space-y-2">
                      <Progress value={bulkResumeProgress.progress} className="w-full" />
                      <div className="flex justify-between text-xs text-gray-600">
                        <span>{bulkResumeProgress.processed}/{bulkResumeProgress.totalFiles} processed</span>
                        <span>{bulkResumeProgress.progress}%</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-green-600">✓ {bulkResumeProgress.successful} successful</span>
                        <span className="text-red-600">✗ {bulkResumeProgress.failed} failed</span>
                      </div>
                      <p className="text-sm text-gray-700 mt-2">{bulkResumeProgress.stage}</p>
                      {bulkResumeProgress.currentFile && (
                        <p className="text-xs text-gray-500">
                          {bulkResumeProgress.stage === 'Rate limiting delay' ? (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {bulkResumeProgress.currentFile}
                            </span>
                          ) : (
                            `Current: ${bulkResumeProgress.currentFile}`
                          )}
                        </p>
                      )}
                      {bulkResumeProgress.rateLimitInfo && bulkResumeProgress.progress === 0 && (
                        <p className="text-xs text-blue-700 bg-blue-100 p-2 rounded mt-2">
                          ℹ️ {bulkResumeProgress.rateLimitInfo}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {failedResumeFiles.length > 0 && (
                  <div className="border rounded-lg p-4 bg-red-50 border-red-200">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <XCircle className="h-5 w-5 text-red-600" />
                        <span className="font-medium text-red-900">Failed Files ({failedResumeFiles.length})</span>
                      </div>
                      <Button
                        size="sm"
                        onClick={handleReparseFailedFiles}
                        disabled={isUploading}
                        className="bg-red-600 hover:bg-red-700 text-white"
                      >
                        <RefreshCw className="h-3 w-3 mr-1" />
                        Reparse Failed Files
                      </Button>
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {failedResumeFiles.map((failed, index) => {
                        const getErrorIcon = (errorType: string) => {
                          switch (errorType) {
                            case 'rate_limit':
                              return <Clock className="h-4 w-4 text-orange-500" />
                            case 'service_unavailable':
                              return <AlertCircle className="h-4 w-4 text-yellow-500" />
                            case 'unsupported_format':
                              return <FileText className="h-4 w-4 text-purple-500" />
                            case 'parse_error':
                              return <XCircle className="h-4 w-4 text-red-500" />
                            default:
                              return <XCircle className="h-4 w-4 text-red-500" />
                          }
                        }

                        const getErrorTypeLabel = (errorType: string) => {
                          switch (errorType) {
                            case 'rate_limit':
                              return 'Rate Limit'
                            case 'service_unavailable':
                              return 'Service Unavailable'
                            case 'unsupported_format':
                              return 'Unsupported Format'
                            case 'parse_error':
                              return 'Parse Error'
                            case 'database_error':
                              return 'Database Error'
                            case 'validation_error':
                              return 'Validation Error'
                            default:
                              return 'Unknown Error'
                          }
                        }

                        return (
                          <div key={index} className="bg-white p-3 rounded border border-red-200">
                            <div className="flex items-start gap-2">
                              {getErrorIcon(failed.errorType)}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {failed.originalFileName}
                                </p>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <Badge variant="outline" className="text-xs">
                                    {getErrorTypeLabel(failed.errorType)}
                                  </Badge>
                                  {failed.fileSize && (
                                    <span className="text-xs text-gray-500">
                                      {formatFileSize(failed.fileSize)}
                                    </span>
                                  )}
                                  {failed.modelUsed && (
                                    <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                                      {failed.modelUsed === 'gpt-4o-mini' ? '🤖 OpenAI' : '🔮 Gemini'}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-red-700 mt-1">{failed.error}</p>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className="mt-3 p-2 bg-red-100 rounded text-xs text-red-800">
                      <strong>Tip:</strong> Click "Reparse Failed Files" to retry with improved error handling, exponential backoff, and automatic OpenAI fallback.
                    </div>
                  </div>
                )}

                <div className="text-xs text-gray-500 bg-amber-50 p-3 rounded border border-amber-200">
                  <p className="text-amber-800"><strong>AI Processing:</strong> Each resume will be analyzed to extract candidate information automatically.</p>
                  {resumeFiles.length > 10 && (
                    <p className="text-orange-700 mt-2 font-medium">
                      ⚠️ Processing {resumeFiles.length} files with 3-second delays between each to avoid rate limits (~{Math.ceil(resumeFiles.length * 3 / 60)} min total).
                    </p>
                  )}
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={handleUploadCancel} disabled={isUploading}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleBulkResumeUpload}
                    disabled={resumeFiles.length === 0 || isUploading}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {isUploading ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Brain className="h-4 w-4 mr-2" />
                        Process with AI
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </ResponsiveModalContent>
      </ResponsiveModal>

      {/* Candidate Profile Dialog */}
      <ResponsiveModal open={isProfileDialogOpen} onOpenChange={setIsProfileDialogOpen}>
        <ResponsiveModalContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Candidate Profile</ResponsiveModalTitle>
            <ResponsiveModalDescription>Detailed information about the candidate</ResponsiveModalDescription>
          </ResponsiveModalHeader>
          {selectedCandidate && (
            <div className="space-y-6">
              <div className="flex items-start space-x-6">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={selectedCandidate.profilePicture || "/placeholder.svg"} />
                  <AvatarFallback>
                    {selectedCandidate.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold">{selectedCandidate.name}</h2>
                      <p className="text-lg text-gray-600">{selectedCandidate.title}</p>
                    </div>
                    <Badge className={getStatusBadgeColor(selectedCandidate.status)}>
                      {getStatusDisplayName(selectedCandidate.status)}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="flex items-center text-sm">
                      <Mail className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.email}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Phone className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.phone}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <MapPin className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.location}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Briefcase className="h-4 w-4 mr-2 text-gray-500" />
                      <span>{selectedCandidate.experience} experience</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Summary</h3>
                <p className="text-gray-600">{selectedCandidate.summary}</p>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedCandidate.skills.map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Education</h3>
                <p className="text-gray-600">{selectedCandidate.education}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-medium mb-2">Availability</h3>
                  <p className="text-gray-600">{selectedCandidate.availability}</p>
                </div>
                <div>
                  <h3 className="text-lg font-medium mb-2">Salary Expectation</h3>
                  <p className="text-gray-600">{selectedCandidate.salaryExpectation}</p>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-medium mb-2">Applied Jobs</h3>
                <div className="space-y-2">
                  {selectedCandidate.appliedJobs.length > 0 ? (
                    selectedCandidate.appliedJobs.map((job, index) => (
                      <div key={index} className="p-2 bg-gray-50 dark:bg-gray-800 rounded">
                        {job}
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-500 italic">No applications yet</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <Button variant="outline">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Send Message
                </Button>
                <Button variant="outline">
                  <Mail className="h-4 w-4 mr-2" />
                  Send Email
                </Button>
                {selectedCandidate.resumeUrl && (
                  <Button variant="outline">
                    <Download className="h-4 w-4 mr-2" />
                    Download Resume
                  </Button>
                )}
                <Button>Schedule Interview</Button>
              </div>
            </div>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>

      <CandidateDetailsModal
        candidate={selectedCandidateForDetails}
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false)
          setSelectedCandidateForDetails(null)
        }}
        onUpdate={handleUpdateCandidate}
        onDelete={handleDeleteCandidate}
        onMessage={(candidate) => {
          setIsDetailsModalOpen(false)
          handleOpenMessaging(candidate)
        }}
      />

      {/* Messaging Component */}
      <MessagingComponent
        candidate={selectedCandidateForMessaging}
        isOpen={isMessagingOpen}
        onClose={() => {
          setIsMessagingOpen(false)
          setSelectedCandidateForMessaging(null)
        }}
      />

      {/* Resume Parsing Modal */}
      <ResumeParsingModal
        isOpen={isResumeParsingOpen}
        onClose={() => setIsResumeParsingOpen(false)}
        onDataParsed={(data) => {
          handleParsedResumeData(data)
          setIsResumeParsingOpen(false)
          setIsAddCandidateOpen(true)
        }}
      />

      {/* Resume Preview Modal */}
      {selectedResumeCandidate?.resumeUrl && (
        <ResumePreviewModal
          isOpen={isResumePreviewOpen}
          onClose={() => {
            setIsResumePreviewOpen(false)
            setSelectedResumeCandidate(null)
          }}
          resumeUrl={selectedResumeCandidate.resumeUrl}
          candidateName={selectedResumeCandidate.name}
          onDownload={() => handleDownloadResume(selectedResumeCandidate)}
        />
      )}
    </div>
  )
}