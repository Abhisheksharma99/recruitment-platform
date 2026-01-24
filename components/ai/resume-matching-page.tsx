"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FileUpload } from "@/components/ui/file-upload"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Brain, Upload, FileText, CheckCircle, XCircle, AlertCircle, RefreshCw, File, Trash2, Eye, Clock, Zap, Target, TrendingUp, Plus, Users, Database, Bot, Settings, Filter, MapPin, Building, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { AISuggestionsBanner } from "@/components/ai/ai-suggestions-banner"

interface DetailedAnalysis {
  techSkillsMatch: number
  experienceRelevance: number
  educationFit: number
  keyStrengths: string[]
  majorGaps: string[]
  interviewFocus: string[]
  salaryRange: string
  culturalFit: number
}

interface ResumeResult {
  fileName: string
  matchScore: number
  strengths: string[]
  gaps: string[]
  recommendation: string
  keywordMatches: Array<{
    keyword: string
    found: boolean
    importance: "high" | "medium" | "low"
  }>
  detailedAnalysis?: DetailedAnalysis
  processingTime: number
}

interface MatchResult {
  resumeResults: ResumeResult[]
  overallAnalysis: {
    bestMatch: string
    averageScore: number
    topCandidates: string[]
    summary: string
    hiringRecommendation: string
  }
  totalProcessingTime: number
  tokensUsed: number
}

interface UploadedFile {
  file: File
  id: string
  name: string
  size: number
  type: string
}

interface Job {
  id: string
  title: string
  description: string
  requirements?: string[]
  requiredSkills?: string[]
  location?: string
  type?: string
  department?: string
  companyName?: string
}

interface Candidate {
  id: string
  name: string
  email: string
  skills?: string[]
  location?: string
  experience?: number
  department?: string
  resumeUrl?: string
  linkedinUrl?: string
  githubUrl?: string
  portfolioUrl?: string
}

type MatchingMode = 'job_description' | 'existing_job' | 'candidate_database'

interface MatchingConfig {
  mode: MatchingMode
  selectedJobId?: string
  useAIAgent: boolean
  includeScoring: boolean
  prioritizeSkills: boolean
}

interface AnalysisProgress {
  currentFile: string
  currentFileIndex: number
  totalFiles: number
  stage: string
  progress: number
  completed: boolean
  error?: string
}

export function ResumeMatchingPage() {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [jobDescription, setJobDescription] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<MatchResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress | null>(null)
  const [selectedResume, setSelectedResume] = useState<ResumeResult | null>(null)
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [previousAnalyses, setPreviousAnalyses] = useState<any[]>([])
  const [loadingPrevious, setLoadingPrevious] = useState(true)
  const [selectedAnalysis, setSelectedAnalysis] = useState<any | null>(null)
  
  // New state for enhanced features
  const [matchingConfig, setMatchingConfig] = useState<MatchingConfig>({
    mode: 'job_description',
    useAIAgent: true,
    includeScoring: true,
    prioritizeSkills: false
  })
  const [availableJobs, setAvailableJobs] = useState<Job[]>([])
  const [availableCandidates, setAvailableCandidates] = useState<Candidate[]>([])
  const [loadingJobs, setLoadingJobs] = useState(false)
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [activeTab, setActiveTab] = useState('setup')

  // Candidate filtering state
  const [candidateFilters, setCandidateFilters] = useState({
    department: 'all',
    skills: [] as string[],
    minExperience: 0,
    maxExperience: 20,
    location: 'all',
    searchTerm: '',
    limit: 20
  })
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([])
  const [selectAll, setSelectAll] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [availableDepartments, setAvailableDepartments] = useState<string[]>([])
  const [availableSkills, setAvailableSkills] = useState<string[]>([])
  const [availableLocations, setAvailableLocations] = useState<string[]>([])
  const [filteredCandidates, setFilteredCandidates] = useState<Candidate[]>([])

  // Load previous analyses and initial data on component mount
  useEffect(() => {
    loadPreviousAnalyses()
    loadAvailableJobs()
    if (matchingConfig.mode === 'candidate_database') {
      loadAvailableCandidates()
    }
  }, [])

  // Load candidates when mode changes to candidate_database
  useEffect(() => {
    if (matchingConfig.mode === 'candidate_database' && availableCandidates?.length === 0) {
      loadAvailableCandidates()
    }
  }, [matchingConfig.mode])

  // Filter candidates based on current filters
  useEffect(() => {
    if (matchingConfig.mode === 'candidate_database') {
      let filtered = [...availableCandidates]

      // Department filter
      if (candidateFilters.department && candidateFilters.department !== 'all') {
        filtered = filtered.filter(c => c.department === candidateFilters.department)
      }

      // Skills filter
      if (candidateFilters.skills?.length > 0) {
        filtered = filtered.filter(c => 
          candidateFilters.skills.some(skill => 
            c.skills?.some(candidateSkill => 
              candidateSkill.toLowerCase().includes(skill.toLowerCase())
            )
          )
        )
      }

      // Experience range filter
      filtered = filtered.filter(c => {
        const exp = c.experience || 0
        return exp >= candidateFilters.minExperience && exp <= candidateFilters.maxExperience
      })

      // Location filter
      if (candidateFilters.location && candidateFilters.location !== 'all') {
        filtered = filtered.filter(c => 
          c.location?.toLowerCase().includes(candidateFilters.location.toLowerCase())
        )
      }

      // Search term filter
      if (candidateFilters.searchTerm) {
        const searchLower = candidateFilters.searchTerm.toLowerCase()
        filtered = filtered.filter(c =>
          c.name.toLowerCase().includes(searchLower) ||
          c.email.toLowerCase().includes(searchLower) ||
          c.skills?.some(skill => skill.toLowerCase().includes(searchLower)) ||
          c.location?.toLowerCase().includes(searchLower)
        )
      }

      // Apply limit
      filtered = filtered.slice(0, candidateFilters.limit)
      
      setFilteredCandidates(filtered)
      
      // Reset selection when filters change
      setSelectedCandidateIds([])
      setSelectAll(false)
    }
  }, [availableCandidates, candidateFilters, matchingConfig.mode])

  const loadPreviousAnalyses = async () => {
    try {
      setLoadingPrevious(true)
      const response = await fetch('/api/analyses?limit=20')
      
      if (response.ok) {
        const data = await response.json()
        setPreviousAnalyses(data.analyses || [])
      } else {
        console.error('Failed to load previous analyses')
      }
    } catch (error) {
      console.error('Error loading previous analyses:', error)
    } finally {
      setLoadingPrevious(false)
    }
  }

  const loadAvailableJobs = async () => {
    try {
      setLoadingJobs(true)
      const response = await fetch('/api/jobs')
      
      if (response.ok) {
        const data = await response.json()
        setAvailableJobs(data.jobs || [])
      } else {
        console.error('Failed to load jobs')
      }
    } catch (error) {
      console.error('Error loading jobs:', error)
    } finally {
      setLoadingJobs(false)
    }
  }

  const loadAvailableCandidates = async () => {
    try {
      setLoadingCandidates(true)
      const response = await fetch('/api/candidates?limit=500&include_all_fields=true')
      
      if (response.ok) {
        const data = await response.json()
        const candidates = data.candidates || []
        
        // Process candidates to ensure skills are arrays
        const processedCandidates = candidates.map((candidate: any) => ({
          ...candidate,
          skills: Array.isArray(candidate.skills) 
            ? candidate.skills 
            : typeof candidate.skills === 'string' 
              ? candidate.skills.split(',').map((s: string) => s.trim()).filter(Boolean)
              : [],
          experience: typeof candidate.experience === 'string' 
            ? parseInt(candidate.experience) || 0 
            : candidate.experience || 0
        }))
        
        setAvailableCandidates(processedCandidates)
        
        // Extract unique filter options
        const departments = [...new Set(processedCandidates.map((c: Candidate) => c.department).filter(Boolean))] as string[]
        const locations = [...new Set(processedCandidates.map((c: Candidate) => c.location).filter(Boolean))] as string[]
        const allSkills = processedCandidates.flatMap((c: Candidate) => c.skills || [])
        const skills = [...new Set(allSkills)].sort() as string[]
        
        setAvailableDepartments(departments)
        setAvailableLocations(locations)
        setAvailableSkills(skills)
        
        console.log('Loaded candidates:', processedCandidates?.length, 'Departments:', departments?.length, 'Skills:', skills?.length)
      } else {
        console.error('Failed to load candidates')
        toast.error('Failed to load candidates')
      }
    } catch (error) {
      console.error('Error loading candidates:', error)
      toast.error('Error loading candidates')
    } finally {
      setLoadingCandidates(false)
    }
  }

  const saveAnalysisToDatabase = async (analysisData: MatchResult) => {
    try {
      // Determine job description based on mode
      let jobDescriptionToSave = jobDescription.trim()
      let jobTitle = 'Resume Analysis'
      
      if (matchingConfig.mode === 'existing_job' || matchingConfig.mode === 'candidate_database') {
        const selectedJob = availableJobs.find(job => job.id === matchingConfig.selectedJobId)
        if (selectedJob) {
          jobTitle = selectedJob.title
          const requiredSkills = (() => {
            try {
              if (!selectedJob.requiredSkills) {
                return 'Not specified'
              }
              // If it's already an array, just join it
              if (Array.isArray(selectedJob.requiredSkills)) {
                return selectedJob.requiredSkills.join(', ')
              }
              // If it's a string, try to parse it
              const skillsValue = selectedJob.requiredSkills as any
              if (typeof skillsValue === 'string') {
                if (skillsValue.trim() === '') {
                  return 'Not specified'
                }
                const parsed = JSON.parse(skillsValue) as string[]
                return Array.isArray(parsed) ? parsed.join(', ') : 'Not specified'
              }
              return 'Not specified'
            } catch (error) {
              console.warn('Failed to parse requiredSkills JSON:', selectedJob.requiredSkills, error)
              return 'Not specified'
            }
          })()
          jobDescriptionToSave = `${selectedJob.title}\n\n${selectedJob.description}\n\nRequired Skills: ${requiredSkills}\n\nLocation: ${selectedJob.location || 'Not specified'}\n\nDepartment: ${selectedJob.department || 'Not specified'}`
        }
      }

      // Determine resume files based on mode
      let resumeFilesToSave = []
      if (matchingConfig.mode === 'candidate_database') {
        // For candidate database mode, create virtual file entries
        resumeFilesToSave = analysisData.resumeResults.map(result => ({
          name: result.fileName,
          size: 0, // No actual file size for database candidates
          type: 'application/octet-stream'
        }))
      } else {
        // For file upload modes, use actual uploaded files
        resumeFilesToSave = uploadedFiles.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type
        }))
      }

      const saveData = {
        jobTitle: jobTitle,
        jobDescription: jobDescriptionToSave,
        resumeFiles: resumeFilesToSave,
        analysisResults: analysisData,
        totalResumes: analysisData.resumeResults?.length || 0,
        averageScore: analysisData.overallAnalysis?.averageScore || 0,
        bestMatch: analysisData.overallAnalysis?.bestMatch || null,
        tokensUsed: analysisData.tokensUsed || 0,
        processingTime: analysisData.totalProcessingTime || 0
      }

      
      const response = await fetch('/api/analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saveData)
      })

      console.log('Save response status:', response.status)
      
      if (response.ok) {
        const result = await response.json()
        console.log('Analysis saved successfully:', result)
        toast.success('Analysis saved successfully!')
        // Reload previous analyses to show the new one
        loadPreviousAnalyses()
        return result.id
      } else {
        const errorData = await response.json().catch(() => ({}))
        console.error('Save failed with response:', errorData)
        throw new Error(errorData.error || `Failed to save analysis (${response.status})`)
      }
    } catch (error) {
      console.error('Error saving analysis:', error)
      toast.error(`Failed to save analysis: ${error instanceof Error ? error.message : 'Unknown error'}`)
      return null
    }
  }

  const loadAnalysisById = async (analysisId: string) => {
    try {
      const response = await fetch(`/api/analyses/${analysisId}`)
      
      if (response.ok) {
        const data = await response.json()
        return data.analysis
      } else {
        throw new Error('Failed to load analysis')
      }
    } catch (error) {
      console.error('Error loading analysis:', error)
      toast.error('Failed to load analysis')
      return null
    }
  }

  const deleteAnalysis = async (analysisId: string) => {
    try {
      const response = await fetch(`/api/analyses/${analysisId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success('Analysis deleted successfully!')
        // Remove from local state
        setPreviousAnalyses(prev => prev.filter(analysis => analysis.id !== analysisId))
        // Clear current result if it's the deleted analysis
        if (selectedAnalysis?.id === analysisId) {
          setSelectedAnalysis(null)
          setResult(null)
        }
      } else {
        throw new Error('Failed to delete analysis')
      }
    } catch (error) {
      console.error('Error deleting analysis:', error)
      toast.error('Failed to delete analysis')
    }
  }

  const validateInputs = () => {
    // Mode-specific validation
    switch (matchingConfig.mode) {
      case 'job_description':
        if (uploadedFiles?.length === 0) {
          toast.error("Please upload at least one resume")
          return false
        }
        if (!jobDescription.trim()) {
          toast.error("Please provide a job description")
          return false
        }
        if (jobDescription.trim().length < 50) {
          toast.error("Job description seems too short. Please provide more detailed information.")
          return false
        }
        break
        
      case 'existing_job':
        if (uploadedFiles?.length === 0) {
          toast.error("Please upload at least one resume")
          return false
        }
        if (!matchingConfig.selectedJobId) {
          toast.error("Please select a job to match against")
          return false
        }
        break
        
      case 'candidate_database':
        if (!matchingConfig.selectedJobId) {
          toast.error("Please select a job to find candidates for")
          return false
        }
        const candidatesToCheck = selectedCandidateIds?.length > 0 
          ? availableCandidates.filter(c => selectedCandidateIds.includes(c.id))
          : filteredCandidates
        
        if (candidatesToCheck?.length === 0) {
          toast.error("No candidates selected. Please select candidates or adjust filters.")
          return false
        }
        
        // Check if candidates have valid IDs
        const validCandidateIds = candidatesToCheck.filter(c => c?.id)?.length
        if (validCandidateIds === 0) {
          toast.error("No candidates with valid IDs found. Please check candidate data.")
          return false
        }
        console.log('Valid candidates for analysis:', validCandidateIds, 'out of', candidatesToCheck?.length)
        break
    }
    
    return true
  }

  const handleAnalyze = async () => {
    if (!validateInputs()) return

    setAnalyzing(true)
    setIsLoading(true)
    setError(null)
    setResult(null)
    
    const totalItems = matchingConfig.mode === 'candidate_database' 
      ? (selectedCandidateIds?.length > 0 
          ? selectedCandidateIds?.length 
          : filteredCandidates?.length)
      : uploadedFiles?.length
    setAnalysisProgress({
      currentFile: "Initializing...",
      currentFileIndex: 0,
      totalFiles: totalItems,
      stage: "Starting AI analysis",
      progress: 0,
      completed: false
    })

    try {
      let endpoint = "/api/ai/resume-match"
      let requestBody: FormData | string
      
      console.log('Starting analysis with mode:', matchingConfig.mode)
      console.log('Matching config:', matchingConfig)
      
      if (matchingConfig.mode === 'candidate_database') {
        // Use selected candidates or filtered candidates
        const candidatesToAnalyze = selectedCandidateIds?.length > 0 
          ? availableCandidates.filter(c => selectedCandidateIds.includes(c.id))
          : filteredCandidates
        
        console.log('Candidates to analyze:', candidatesToAnalyze?.length)
        console.log('Selected IDs:', selectedCandidateIds)
        console.log('Filtered candidates:', filteredCandidates?.length)
        
        // Use enhanced API for candidate database matching
        endpoint = "/api/ai/resume-match-enhanced"
        const candidateIds = candidatesToAnalyze.map(c => c.id).filter(id => id != null)
        console.log('Final candidate IDs to send:', candidateIds)
        
        requestBody = JSON.stringify({
          mode: matchingConfig.mode,
          jobId: matchingConfig.selectedJobId,
          config: matchingConfig,
          candidateIds: candidateIds
        })
        console.log('Using enhanced API with request:', requestBody)
      } else {
        // Traditional file upload matching
        const formData = new FormData()
        
        uploadedFiles.forEach((uploadedFile, index) => {
          formData.append(`resume_${index}`, uploadedFile.file)
        })
        
        // Determine job description based on mode
        let jobDescriptionToUse = jobDescription.trim()
        if (matchingConfig.mode === 'existing_job' && matchingConfig.selectedJobId) {
          const selectedJob = availableJobs.find(job => job.id === matchingConfig.selectedJobId)
          if (selectedJob) {
            const requiredSkills = (() => {
              try {
                if (!selectedJob.requiredSkills) {
                  return 'Not specified'
                }
                // If it's already an array, just join it
                if (Array.isArray(selectedJob.requiredSkills)) {
                  return selectedJob.requiredSkills.join(', ')
                }
                // If it's a string, try to parse it
                const skillsValue = selectedJob.requiredSkills as any
                if (typeof skillsValue === 'string') {
                  if (skillsValue.trim() === '') {
                    return 'Not specified'
                  }
                  const parsed = JSON.parse(skillsValue) as string[]
                  return Array.isArray(parsed) ? parsed.join(', ') : 'Not specified'
                }
                return 'Not specified'
              } catch (error) {
                console.warn('Failed to parse requiredSkills JSON:', selectedJob.requiredSkills, error)
                return 'Not specified'
              }
            })()
            jobDescriptionToUse = `${selectedJob.title}\n\n${selectedJob.description}\n\nRequired Skills: ${requiredSkills}\n\nLocation: ${selectedJob.location || 'Not specified'}\n\nDepartment: ${selectedJob.department || 'Not specified'}`
          }
        }
        
        formData.append('jobDescription', jobDescriptionToUse)
        formData.append('fileCount', uploadedFiles?.length.toString())
        formData.append('matchingMode', matchingConfig.mode)
        formData.append('config', JSON.stringify(matchingConfig))
        
        requestBody = formData
      }

      const response = await fetch(endpoint, {
        method: "POST",
        body: requestBody,
        ...(matchingConfig.mode === 'candidate_database' ? {
          headers: { 'Content-Type': 'application/json' }
        } : {})
      })

      console.log('Response status:', response.status)
      console.log('Response headers:', Object.fromEntries(response.headers.entries()))

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('Error response:', errorData)
        throw new Error(errorData.error || `Analysis failed (${response.status})`)
      }

      // Check if response is streaming or regular JSON
      const contentType = response.headers.get('content-type')
      console.log('Response content type:', contentType)
      
      let finalResult = null
      
      if (contentType && contentType.includes('application/json')) {
        // Handle regular JSON response (non-streaming)
        console.log('Handling regular JSON response')
        const jsonResult = await response.json()
        console.log('JSON result:', jsonResult)
        
        if (jsonResult.resumeResults || jsonResult.overallAnalysis) {
          finalResult = jsonResult
        } else if (jsonResult.error) {
          throw new Error(jsonResult.error)
        } else {
          throw new Error('Invalid response format')
        }
      } else {
        // Handle streaming response
        console.log('Handling streaming response')
        const reader = response.body?.getReader()
        const decoder = new TextDecoder()

        if (!reader) {
          throw new Error("Failed to start streaming analysis")
        }

        let buffer = ''
        let progressUpdates = 0
        let resultReceived = false

        while (true) {
          const { done, value } = await reader.read()
          
          if (done) {
            console.log('Stream finished. Progress updates received:', progressUpdates, 'Result received:', resultReceived)
            break
          }

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          
          // Keep the last incomplete line in buffer
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (line.trim() === '') continue
            
            console.log('Processing line:', line)
            
            if (line.startsWith('data: ')) {
              try {
                const jsonStr = line.substring(6).trim()
                if (jsonStr === '' || jsonStr === '[DONE]') continue
                
                console.log('Parsing JSON:', jsonStr)
                
                // Additional validation before parsing
                if (!jsonStr.startsWith('{') && !jsonStr.startsWith('[')) {
                  console.warn('Skipping non-JSON data:', jsonStr)
                  continue
                }
                
                const data = JSON.parse(jsonStr)
                console.log('Parsed data type:', data.type)
                
                if (data.type === 'progress') {
                  progressUpdates++
                  console.log('Progress update #', progressUpdates, ':', data.data)
                  setAnalysisProgress(data.data)
                } else if (data.type === 'result') {
                  resultReceived = true
                  finalResult = data.data
                  console.log('✅ Received final result:', JSON.stringify(finalResult, null, 2))
                } else if (data.type === 'error') {
                  console.error('Received error from stream:', data.message)
                  throw new Error(data.message)
                } else {
                  console.warn('Unknown data type:', data.type)
                }
              } catch (parseError) {
                console.warn('Failed to parse SSE data:', parseError, 'Line:', line)
              }
            } else {
              console.log('Non-SSE line (ignored):', line)
            }
          }
        }
        
        console.log('Final streaming summary:')
        console.log('- Progress updates received:', progressUpdates)
        console.log('- Result received:', resultReceived)
        console.log('- Final result object:', finalResult)
      }

      if (finalResult) {
        console.log('Setting result:', finalResult)
        setResult(finalResult)
        setAnalysisProgress(prev => prev ? { ...prev, completed: true, progress: 100 } : null)
        
        // Save to database (optional - don't fail the whole process if save fails)
        try {
          const savedId = await saveAnalysisToDatabase(finalResult)
          if (savedId) {
            setSelectedAnalysis({ id: savedId, ...finalResult })
          }
        } catch (saveError) {
          console.warn('Failed to save analysis to database, but continuing:', saveError)
          // Don't show error toast for save failures, just log it
        }
        
        const cost = finalResult.tokensUsed ? (finalResult.tokensUsed * 0.00001).toFixed(4) : '0.0000'
        toast.success(`Analysis complete! Used ${finalResult.tokensUsed?.toLocaleString() || 0} tokens (~$${cost}).`)
      } else {
        console.error('No final result received from analysis')
        console.error('Response status:', response.status)
        console.error('Response headers:', Object.fromEntries(response.headers.entries()))
        
        throw new Error("No result received from analysis. Please check the server response.")
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Network error during analysis"
      setError(errorMessage)
      toast.error(errorMessage)
      console.error("Analysis error:", error)
    } finally {
      setAnalyzing(false)
      setIsLoading(false)
    }
  }

  const handleRetry = () => {
    setError(null)
    setAnalysisProgress(null)
    handleAnalyze()
  }

  // Candidate selection handlers
  const handleCandidateSelect = (candidateId: string, checked: boolean) => {
    if (checked) {
      setSelectedCandidateIds(prev => [...prev, candidateId])
    } else {
      setSelectedCandidateIds(prev => prev.filter(id => id !== candidateId))
      setSelectAll(false)
    }
  }

  const handleSelectAll = (checked: boolean) => {
    setSelectAll(checked)
    if (checked) {
      setSelectedCandidateIds(filteredCandidates.map(c => c.id))
    } else {
      setSelectedCandidateIds([])
    }
  }

  const handleFilterChange = (filterType: string, value: any) => {
    setCandidateFilters(prev => ({
      ...prev,
      [filterType]: value
    }))
  }

  const handleSkillAdd = (skill: string) => {
    if (skill && !candidateFilters.skills.includes(skill)) {
      setCandidateFilters(prev => ({
        ...prev,
        skills: [...prev.skills, skill]
      }))
    }
  }

  const handleSkillRemove = (skillToRemove: string) => {
    setCandidateFilters(prev => ({
      ...prev,
      skills: prev.skills.filter(skill => skill !== skillToRemove)
    }))
  }

  const resetFilters = () => {
    setCandidateFilters({
      department: 'all',
      skills: [],
      minExperience: 0,
      maxExperience: 20,
      location: 'all',
      searchTerm: '',
      limit: 20
    })
    setSelectedCandidateIds([])
    setSelectAll(false)
  }

  const handleFileUpload = (file: File) => {
    if (uploadedFiles?.length >= 10) {
      toast.error("Maximum 10 resumes allowed")
      return
    }

    const isDuplicate = uploadedFiles.some(uploaded => 
      uploaded.name === file.name && uploaded.size === file.size
    )

    if (isDuplicate) {
      toast.error("This file has already been uploaded")
      return
    }

    const newFile: UploadedFile = {
      file,
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: file.size,
      type: file.type
    }

    setUploadedFiles(prev => [...prev, newFile])
    toast.success(`${file.name} uploaded successfully!`)
  }

  const handleRemoveFile = (id: string) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== id))
    toast.success("Resume removed")
  }

  const handleViewDetails = (resume: ResumeResult) => {
    setSelectedResume(resume)
    setDetailDialogOpen(true)
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const getMatchScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600"
    if (score >= 60) return "text-blue-600"
    if (score >= 40) return "text-yellow-600"
    return "text-red-600"
  }

  const getMatchScoreBg = (score: number) => {
    if (score >= 80) return "bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800"
    if (score >= 60) return "bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800"
    if (score >= 40) return "bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800"
    return "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800"
  }

  const handleViewPreviousAnalysis = async (analysisId: string) => {
    const analysis = await loadAnalysisById(analysisId)
    if (analysis) {
      setSelectedAnalysis(analysis)
      setResult(analysis.analysisResults)
      setJobDescription(analysis.jobDescription)
      
      // Clear current uploaded files and set from analysis
      setUploadedFiles([])
      
      toast.success('Previous analysis loaded successfully!')
    }
  }

  const handleNewAnalysis = () => {
    setResult(null)
    setSelectedAnalysis(null)
    setUploadedFiles([])
    setJobDescription('')
    setError(null)
    setAnalysisProgress(null)
    setMatchingConfig({
      mode: 'job_description',
      useAIAgent: true,
      includeScoring: true,
      prioritizeSkills: false
    })
    setActiveTab('setup')
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds.toFixed(1)}s`
    return `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(0)}s`
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-3">
            <div className="p-3 bg-blue-600 rounded-2xl">
              <Brain className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                AI Resume Matching
              </h1>
              <p className="text-lg text-gray-600 dark:text-gray-400">
                Upload resumes and analyze them against job descriptions using AI
              </p>
            </div>
          </div>
        </div>

        {/* AI Suggestions Banner */}
        <AISuggestionsBanner 
          featureType="resume-matching"
          onSuggestionClick={(suggestion) => {
            // For resume matching, suggestions could populate job description
            if (suggestion.includes('React') || suggestion.includes('position') || suggestion.includes('requirements')) {
              setJobDescription(suggestion)
            }
            toast.success('Suggestion applied to job description')
          }}
        />

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Input Section */}
          <div className="lg:col-span-4 space-y-6">
            {/* Matching Mode Selection */}
            <Card className="border-0 shadow-lg bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Settings className="h-5 w-5 text-blue-600" />
                  Analysis Mode
                </CardTitle>
                <CardDescription>Choose how you want to analyze resumes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Tabs value={matchingConfig.mode} onValueChange={(value) => setMatchingConfig(prev => ({ ...prev, mode: value as MatchingMode }))}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="job_description">Job Description</TabsTrigger>
                    <TabsTrigger value="existing_job">Existing Job</TabsTrigger>
                    <TabsTrigger value="candidate_database">Candidate Database</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="job_description" className="space-y-4">
                    <div className="text-sm text-gray-600 dark:text-gray-400">
                      Upload resumes and provide a job description for AI analysis
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="existing_job" className="space-y-4">
                    <div className="space-y-3">
                      <Label htmlFor="job-select">Select Job</Label>
                      <Select 
                        value={matchingConfig.selectedJobId || ""} 
                        onValueChange={(value) => setMatchingConfig(prev => ({ ...prev, selectedJobId: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a job to match against" />
                        </SelectTrigger>
                        <SelectContent>
                          {loadingJobs ? (
                            <SelectItem value="loading" disabled>Loading jobs...</SelectItem>
                          ) : availableJobs?.length > 0 ? (
                            availableJobs.map((job) => (
                              <SelectItem key={job.id} value={job.id}>
                                {job.title} - {job.companyName || 'No Company'}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="no-jobs" disabled>No jobs available</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        Match uploaded resumes against an existing job posting
                      </div>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="candidate_database" className="space-y-4">
                    <div className="space-y-4">
                      {/* Job Selection */}
                      <div className="space-y-2">
                        <Label htmlFor="candidate-job-select">Select Job</Label>
                        <Select 
                          value={matchingConfig.selectedJobId || ""} 
                          onValueChange={(value) => setMatchingConfig(prev => ({ ...prev, selectedJobId: value }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a job to find candidates for" />
                          </SelectTrigger>
                          <SelectContent>
                            {loadingJobs ? (
                              <SelectItem value="loading" disabled>Loading jobs...</SelectItem>
                            ) : availableJobs?.length > 0 ? (
                              availableJobs.map((job) => (
                                <SelectItem key={job.id} value={job.id}>
                                  {job.title} - {job.companyName || 'No Company'}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="no-jobs" disabled>No jobs available</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Candidate Filtering */}
                      <div className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800/50">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-medium flex items-center gap-2">
                            <Filter className="h-4 w-4" />
                            Candidate Filters
                          </h3>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setShowFilters(!showFilters)}
                            >
                              {showFilters ? 'Hide Filters' : 'Show Filters'}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={resetFilters}
                              className="text-red-600"
                            >
                              Reset
                            </Button>
                          </div>
                        </div>

                        {showFilters && (
                          <div className="space-y-4">
                            {/* Search */}
                            <div className="space-y-2">
                              <Label>Search Candidates</Label>
                              <Input
                                placeholder="Search by name, email, skills, or location..."
                                value={candidateFilters.searchTerm}
                                onChange={(e) => handleFilterChange('searchTerm', e.target.value)}
                              />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Department Filter */}
                              <div className="space-y-2">
                                <Label>Department</Label>
                                <Select
                                  value={candidateFilters.department}
                                  onValueChange={(value) => handleFilterChange('department', value)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="All departments" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="all">All departments</SelectItem>
                                    {availableDepartments.map((dept) => (
                                      <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Location Filter */}
                              <div className="space-y-2">
                                <Label>Location</Label>
                                <Select
                                  value={candidateFilters.location}
                                  onValueChange={(value) => handleFilterChange('location', value)}
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="All locations" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="all">All locations</SelectItem>
                                    {availableLocations.map((loc) => (
                                      <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            {/* Experience Range */}
                            <div className="space-y-3">
                              <Label>Experience Range ({candidateFilters.minExperience} - {candidateFilters.maxExperience} years)</Label>
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <Label className="text-sm">Min Years</Label>
                                  <Input
                                    type="number"
                                    min="0"
                                    max="20"
                                    value={candidateFilters.minExperience}
                                    onChange={(e) => handleFilterChange('minExperience', parseInt(e.target.value) || 0)}
                                  />
                                </div>
                                <div>
                                  <Label className="text-sm">Max Years</Label>
                                  <Input
                                    type="number"
                                    min="0"
                                    max="20"
                                    value={candidateFilters.maxExperience}
                                    onChange={(e) => handleFilterChange('maxExperience', parseInt(e.target.value) || 20)}
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Skills Filter */}
                            <div className="space-y-2">
                              <Label>Required Skills</Label>
                              <div className="flex flex-wrap gap-2 mb-2">
                                {candidateFilters.skills.map((skill) => (
                                  <Badge
                                    key={skill}
                                    variant="secondary"
                                    className="cursor-pointer"
                                    onClick={() => handleSkillRemove(skill)}
                                  >
                                    {skill} ×
                                  </Badge>
                                ))}
                              </div>
                              <Select onValueChange={handleSkillAdd}>
                                <SelectTrigger>
                                  <SelectValue placeholder="Add skill filter" />
                                </SelectTrigger>
                                <SelectContent>
                                  {availableSkills
                                    .filter(skill => !candidateFilters.skills.includes(skill))
                                    .map((skill) => (
                                    <SelectItem key={skill} value={skill}>{skill}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Limit */}
                            <div className="space-y-2">
                              <Label>Maximum Candidates to Analyze</Label>
                              <Select
                                value={candidateFilters.limit.toString()}
                                onValueChange={(value) => handleFilterChange('limit', parseInt(value))}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="10">10 candidates</SelectItem>
                                  <SelectItem value="20">20 candidates</SelectItem>
                                  <SelectItem value="50">50 candidates</SelectItem>
                                  <SelectItem value="100">100 candidates</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        )}

                        {/* Filter Summary */}
                        <div className="flex items-center justify-between pt-3 border-t mt-3 text-sm">
                          <div className="text-gray-600 dark:text-gray-400">
                            {loadingCandidates ? (
                              <span className="flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Loading candidates...
                              </span>
                            ) : (
                              <>
                                Showing {filteredCandidates?.length} of {availableCandidates?.length} candidates
                                {selectedCandidateIds?.length > 0 && (
                                  <span className="ml-2 text-blue-600">
                                    ({selectedCandidateIds?.length} selected)
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* AI Configuration */}
            <Card className="border-0 shadow-lg bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Bot className="h-5 w-5 text-purple-600" />
                  AI Configuration
                </CardTitle>
                <CardDescription>Customize the AI analysis behavior</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="use-ai-agent">Use AI Agent</Label>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Enable advanced AI agent for enhanced analysis
                      </p>
                    </div>
                    <Switch
                      id="use-ai-agent"
                      checked={matchingConfig.useAIAgent}
                      onCheckedChange={(checked) => setMatchingConfig(prev => ({ ...prev, useAIAgent: checked }))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="include-scoring">Detailed Scoring</Label>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Include detailed scoring breakdown in analysis
                      </p>
                    </div>
                    <Switch
                      id="include-scoring"
                      checked={matchingConfig.includeScoring}
                      onCheckedChange={(checked) => setMatchingConfig(prev => ({ ...prev, includeScoring: checked }))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="prioritize-skills">Prioritize Skills</Label>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Give extra weight to technical skills matching
                      </p>
                    </div>
                    <Switch
                      id="prioritize-skills"
                      checked={matchingConfig.prioritizeSkills}
                      onCheckedChange={(checked) => setMatchingConfig(prev => ({ ...prev, prioritizeSkills: checked }))}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* File Upload Card - Only show for job_description and existing_job modes */}
            {matchingConfig.mode !== 'candidate_database' && (
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <FileText className="h-5 w-5 text-blue-600" />
                    Resumes ({uploadedFiles?.length}/10)
                  </CardTitle>
                  <CardDescription>Upload up to 10 resume files for comparison</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {uploadedFiles?.length < 10 && (
                    <FileUpload 
                      onUpload={handleFileUpload} 
                      accept=".pdf,.doc,.docx,.txt" 
                      maxSize={5 * 1024 * 1024}
                    >
                      <div className="border-2 border-dashed border-blue-300 dark:border-blue-600 rounded-xl p-8 text-center hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-900/20 transition-all duration-200 cursor-pointer group">
                        <Upload className="h-10 w-10 text-blue-400 mx-auto mb-3 group-hover:scale-110 transition-transform" />
                        <p className="text-sm font-medium text-blue-600 dark:text-blue-400 mb-1">Click to upload or drag and drop</p>
                        <p className="text-xs text-gray-500">PDF, DOC, DOCX, TXT up to 5MB</p>
                      </div>
                    </FileUpload>
                  )}

                  {uploadedFiles?.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Uploaded Files:</h4>
                      <ScrollArea className="h-48">
                        <div className="space-y-2 pr-4">
                          {uploadedFiles.map((uploadedFile) => (
                            <div key={uploadedFile.id} className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                              <File className="h-5 w-5 text-green-600 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-green-900 dark:text-green-100 truncate">{uploadedFile.name}</p>
                                <p className="text-xs text-green-600 dark:text-green-400">{formatFileSize(uploadedFile.size)}</p>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveFile(uploadedFile.id)}
                                className="text-green-600 hover:text-green-700 hover:bg-green-100 dark:hover:bg-green-800 flex-shrink-0"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    </div>
                  )}

                  {uploadedFiles?.length >= 10 && (
                    <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                      <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Maximum of 10 resumes reached</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Candidate Selection - Only show for candidate_database mode */}
            {matchingConfig.mode === 'candidate_database' && (
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <Database className="h-5 w-5 text-green-600" />
                    Select Candidates
                    {selectedCandidateIds?.length > 0 && (
                      <Badge variant="secondary" className="ml-2">
                        {selectedCandidateIds?.length} selected
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>Choose specific candidates to analyze or use filtered results</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {loadingCandidates ? (
                    <div className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <div className="w-5 h-5 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                      <span className="text-sm text-blue-600 dark:text-blue-400">Loading candidates...</span>
                    </div>
                  ) : filteredCandidates?.length > 0 ? (
                    <div className="space-y-4">
                      {/* Selection Controls */}
                      <div className="flex items-center justify-between pb-2 border-b">
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectAll}
                              onChange={(e) => handleSelectAll(e.target.checked)}
                              className="rounded"
                            />
                            <span className="text-sm font-medium">
                              Select All ({filteredCandidates?.length})
                            </span>
                          </label>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          {selectedCandidateIds?.length} of {filteredCandidates?.length} selected
                        </div>
                      </div>

                      {/* Candidate List */}
                      <ScrollArea className="h-64">
                        <div className="space-y-2 pr-4">
                          {filteredCandidates.map((candidate) => (
                            <div
                              key={candidate.id}
                              className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                                selectedCandidateIds.includes(candidate.id)
                                  ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                                  : 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selectedCandidateIds.includes(candidate.id)}
                                onChange={(e) => handleCandidateSelect(candidate.id, e.target.checked)}
                                className="rounded"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <Users className="h-4 w-4 text-gray-500 flex-shrink-0" />
                                  <span className="font-medium truncate">{candidate.name}</span>
                                  {candidate.experience !== undefined && (
                                    <Badge variant="outline" className="text-xs">
                                      {candidate.experience}y exp
                                    </Badge>
                                  )}
                                </div>
                                <div className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                                  <div className="truncate">{candidate.email}</div>
                                  {candidate.location && (
                                    <div className="flex items-center gap-1">
                                      <MapPin className="h-3 w-3" />
                                      <span className="truncate">{candidate.location}</span>
                                    </div>
                                  )}
                                  {candidate.department && (
                                    <div className="flex items-center gap-1">
                                      <Building className="h-3 w-3" />
                                      <span className="truncate">{candidate.department}</span>
                                    </div>
                                  )}
                                  {candidate.skills && candidate.skills?.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {candidate.skills.slice(0, 3).map((skill) => (
                                        <Badge key={skill} variant="secondary" className="text-xs">
                                          {skill}
                                        </Badge>
                                      ))}
                                      {candidate.skills?.length > 3 && (
                                        <Badge variant="secondary" className="text-xs">
                                          +{candidate.skills?.length - 3} more
                                        </Badge>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                      
                      {/* Quick Actions */}
                      <div className="flex items-center justify-between pt-2 border-t">
                        <div className="text-sm text-gray-600 dark:text-gray-400">
                          {selectedCandidateIds?.length > 0 
                            ? `Will analyze ${selectedCandidateIds?.length} selected candidates`
                            : `Will analyze all ${filteredCandidates?.length} filtered candidates`
                          }
                        </div>
                        {selectedCandidateIds?.length > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedCandidateIds([])
                              setSelectAll(false)
                            }}
                            className="text-red-600"
                          >
                            Clear Selection
                          </Button>
                        )}
                      </div>
                    </div>
                  ) : availableCandidates?.length > 0 ? (
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="h-5 w-5 text-amber-600" />
                        <span className="font-medium text-amber-800 dark:text-amber-200">No candidates match filters</span>
                      </div>
                      <p className="text-sm text-amber-600 dark:text-amber-400">
                        Adjust your filters or search criteria to find candidates
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="h-5 w-5 text-amber-600" />
                        <span className="font-medium text-amber-800 dark:text-amber-200">No candidates found</span>
                      </div>
                      <p className="text-sm text-amber-600 dark:text-amber-400">
                        Add candidates to your database first to use this analysis mode
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Job Description Card - Only show for job_description mode */}
            {matchingConfig.mode === 'job_description' && (
              <Card className="border-0 shadow-lg bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm">
                <CardHeader className="pb-4">
                  <CardTitle className="text-xl">Job Description</CardTitle>
                  <CardDescription>Describe the role requirements for AI analysis</CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Paste the job description here... Include key requirements, skills, and qualifications."
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    rows={8}
                    className="resize-none border-0 bg-gray-50/50 dark:bg-slate-700/50 focus:bg-white dark:focus:bg-slate-700"
                  />
                  {jobDescription && (
                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {jobDescription?.length} characters
                    </p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Analyze Button */}
            <Button
              onClick={handleAnalyze}
              disabled={
                analyzing || 
                (matchingConfig.mode === 'job_description' && (uploadedFiles?.length === 0 || !jobDescription.trim())) ||
                (matchingConfig.mode === 'existing_job' && (uploadedFiles?.length === 0 || !matchingConfig.selectedJobId)) ||
                (matchingConfig.mode === 'candidate_database' && (!matchingConfig.selectedJobId || (selectedCandidateIds?.length === 0 && filteredCandidates?.length === 0)))
              }
              className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg"
              size="lg"
            >
              {analyzing ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    </div>
                    {matchingConfig.mode === 'candidate_database' ? (
                      <>Analyzing {selectedCandidateIds?.length > 0 ? selectedCandidateIds?.length : filteredCandidates?.length} Candidates...</>
                    ) : (
                      <>Analyzing {uploadedFiles?.length} Resume{uploadedFiles?.length > 1 ? 's' : ''}...</>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Brain className="h-5 w-5 mr-2" />
                  {matchingConfig.mode === 'candidate_database' 
                    ? `Analyze ${selectedCandidateIds?.length > 0 ? selectedCandidateIds?.length : filteredCandidates?.length} Candidates`
                    : 'Analyze with AI'}
                </>
              )}
            </Button>

            {/* Progress Card */}
            {analysisProgress && !analysisProgress.completed && (
              <Card className="border-0 shadow-lg bg-blue-50/80 dark:bg-blue-900/20 backdrop-blur-sm border-blue-200 dark:border-blue-800">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <div className="w-6 h-6 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">{analysisProgress.stage}</p>
                        <p className="text-xs text-blue-600 dark:text-blue-400">{analysisProgress.currentFile}</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Progress value={analysisProgress.progress} className="h-2" />
                      <p className="text-xs text-blue-600 dark:text-blue-400 text-center">
                        {analysisProgress.currentFileIndex + 1} of {analysisProgress.totalFiles} files
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Results Section */}
          <div className="lg:col-span-8">
            {/* Loading State */}
            {isLoading && !result && !error && (
              <Card className="border-0 shadow-2xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm h-96">
                <CardContent className="flex items-center justify-center h-full">
                  <div className="text-center space-y-6">
                    <div className="relative mx-auto w-16 h-16">
                      <div className="absolute inset-0 rounded-full border-4 border-blue-200 dark:border-blue-800"></div>
                      <div className="absolute inset-0 rounded-full border-4 border-t-blue-600 animate-spin"></div>
                      <div className="absolute inset-2 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                        <Brain className="h-6 w-6 text-blue-600" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">AI Analysis in Progress</h3>
                      <p className="text-gray-600 dark:text-gray-400">Processing your resumes with advanced AI...</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Error State */}
            {error && (
              <Card className="border-0 shadow-2xl bg-red-50/80 dark:bg-red-900/20 backdrop-blur-sm border-red-200 dark:border-red-800">
                <CardContent className="flex items-center justify-center h-96">
                  <div className="text-center space-y-4">
                    <div className="w-16 h-16 bg-red-100 dark:bg-red-900/50 rounded-full flex items-center justify-center mx-auto">
                      <XCircle className="h-8 w-8 text-red-600" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-red-900 dark:text-red-100 mb-2">Analysis Failed</h3>
                      <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
                      <Button onClick={handleRetry} variant="outline" className="border-red-300 text-red-700 hover:bg-red-50">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Try Again
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Results Display */}
            {result && !error && (
              <div className="space-y-6">
                {/* Overall Summary */}
                <Card className="border-0 shadow-2xl bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 backdrop-blur-sm">
                  <CardHeader className="pb-4">
                    <CardTitle className="flex items-center gap-3 text-2xl">
                      <TrendingUp className="h-6 w-6 text-blue-600" />
                      <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                        Analysis Results
                      </span>
                    </CardTitle>
                    <CardDescription className="text-base">
                      Analyzed {result.resumeResults?.length} resume{result.resumeResults?.length > 1 ? 's' : ''} in {formatTime(result.totalProcessingTime)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
                      <div className="text-center">
                        <div className={`text-3xl font-bold ${getMatchScoreColor(result.overallAnalysis.averageScore)} mb-1`}>
                          {result.overallAnalysis.averageScore}%
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Average Score</p>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1 truncate">
                          {result.overallAnalysis.bestMatch?.split('.')[0]}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Best Match</p>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1 flex items-center justify-center gap-1">
                          <Zap className="h-4 w-4" />
                          {formatTime(result.totalProcessingTime)}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Processing Time</p>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
                          {result.tokensUsed.toLocaleString()}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Tokens (~${(result.tokensUsed * 0.00001).toFixed(4)})</p>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">Top Candidates</h4>
                        <div className="flex flex-wrap gap-2">
                          {result.overallAnalysis.topCandidates.map((candidate, index) => (
                            <Badge key={index} variant={index === 0 ? "default" : "secondary"} className="text-sm py-1">
                              #{index + 1} {candidate?.split('.')[0]}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">Summary</h4>
                        <p className="text-sm text-gray-700 dark:text-gray-300">{result.overallAnalysis.summary}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Individual Results */}
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Individual Results</h3>
                  <ScrollArea className="h-[600px] pr-4">
                    <div className="space-y-4">
                      {result.resumeResults.map((resumeResult, index) => (
                        <Card key={index} className={`border-0 shadow-lg ${getMatchScoreBg(resumeResult.matchScore)} hover:shadow-xl transition-all duration-200 cursor-pointer group`}>
                          <CardHeader className="pb-3">
                            <CardTitle className="flex items-center justify-between">
                              <span className="truncate flex-1 text-lg">{resumeResult.fileName?.split('.')[0]}</span>
                              <div className="flex items-center gap-3">
                                <span className={`text-2xl font-bold ${getMatchScoreColor(resumeResult.matchScore)}`}>
                                  {resumeResult.matchScore}%
                                </span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleViewDetails(resumeResult)}
                                  className="opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </div>
                            </CardTitle>
                            <CardDescription className="flex items-center justify-between">
                              <span>{resumeResult.recommendation}</span>
                              <span className="text-xs text-gray-500">
                                {formatTime(resumeResult.processingTime)}
                              </span>
                            </CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-4">
                              <Progress value={resumeResult.matchScore} className="h-2" />
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <h4 className="text-sm font-semibold text-green-600 mb-2 flex items-center gap-1">
                                    <CheckCircle className="h-4 w-4" />
                                    Top Strengths
                                  </h4>
                                  <ul className="space-y-1">
                                    {resumeResult.strengths.slice(0, 2).map((strength, idx) => (
                                      <li key={idx} className="text-xs text-gray-600 dark:text-gray-400 flex items-start gap-1">
                                        <span className="text-green-500 mt-1">•</span>
                                        <span>{strength}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>

                                <div>
                                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                    Keywords ({resumeResult.keywordMatches.filter(k => k.found)?.length}/{resumeResult.keywordMatches?.length})
                                  </h4>
                                  <div className="flex flex-wrap gap-1">
                                    {resumeResult.keywordMatches.slice(0, 4).map((keyword, idx) => (
                                      <Badge 
                                        key={idx} 
                                        variant="outline"
                                        className={`text-xs ${keyword.found 
                                          ? "bg-green-100 text-green-700 border-green-300" 
                                          : "bg-red-100 text-red-700 border-red-300"
                                        }`}
                                      >
                                        {keyword.keyword}
                                      </Badge>
                                    ))}
                                    {resumeResult.keywordMatches?.length > 4 && (
                                      <Badge variant="outline" className="text-xs">
                                        +{resumeResult.keywordMatches?.length - 4}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleViewDetails(resumeResult)}
                                className="w-full mt-3 hover:bg-gray-50 dark:hover:bg-gray-800"
                              >
                                <Eye className="h-4 w-4 mr-2" />
                                View Detailed Analysis
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            )}

            {/* Empty State */}
            {!result && !error && !analyzing && !isLoading && (
              <div className="space-y-6">
                {/* Previous Analyses */}
                {previousAnalyses?.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Previous Analyses</h3>
                      <Button
                        onClick={handleNewAnalysis}
                        variant="outline"
                        size="sm"
                        className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        New Analysis
                      </Button>
                    </div>
                    
                    <ScrollArea className="h-[600px] pr-4">
                      <div className="space-y-4">
                        {loadingPrevious ? (
                          <div className="space-y-4">
                            {[1, 2, 3].map(i => (
                              <Card key={i} className="border-0 shadow-lg bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm animate-pulse">
                                <CardContent className="p-6">
                                  <div className="space-y-3">
                                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
                                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                                    <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-full"></div>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        ) : (
                          previousAnalyses.map((analysis) => (
                            <Card key={analysis.id} className="border-0 shadow-lg bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm hover:shadow-xl transition-all duration-200 cursor-pointer group">
                              <CardHeader className="pb-3">
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <CardTitle className="text-lg text-gray-900 dark:text-white mb-1">
                                      {analysis.jobTitle}
                                    </CardTitle>
                                    <CardDescription className="text-sm">
                                      {analysis.totalResumes} resume{analysis.totalResumes > 1 ? 's' : ''} • 
                                      Average: {analysis.averageScore}% • 
                                      {formatDate(analysis.createdAt)}
                                    </CardDescription>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      onClick={() => handleViewPreviousAnalysis(analysis.id)}
                                      variant="ghost"
                                      size="sm"
                                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      onClick={() => deleteAnalysis(analysis.id)}
                                      variant="ghost"
                                      size="sm"
                                      className="opacity-0 group-hover:opacity-100 transition-opacity text-red-600 hover:text-red-700"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              </CardHeader>
                              <CardContent>
                                <div className="space-y-3">
                                  <div className="flex items-center justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Best Match:</span>
                                    <span className="font-medium text-gray-900 dark:text-gray-100 truncate max-w-32">
                                      {analysis.bestMatch?.split('.')[0]}
                                    </span>
                                  </div>
                                  
                                  <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div className="flex items-center gap-2">
                                      <Zap className="h-4 w-4 text-blue-500" />
                                      <span className="text-gray-600 dark:text-gray-400">
                                        {analysis.tokensUsed?.toLocaleString() || 0} tokens
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Clock className="h-4 w-4 text-green-500" />
                                      <span className="text-gray-600 dark:text-gray-400">
                                        {formatTime(analysis.processingTime || 0)}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="pt-2">
                                    <Progress value={analysis.averageScore} className="h-2" />
                                  </div>

                                  <Button
                                    onClick={() => handleViewPreviousAnalysis(analysis.id)}
                                    variant="outline"
                                    size="sm"
                                    className="w-full mt-3 hover:bg-gray-50 dark:hover:bg-gray-800"
                                  >
                                    <Eye className="h-4 w-4 mr-2" />
                                    View Analysis
                                  </Button>
                                </div>
                              </CardContent>
                            </Card>
                          ))
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                ) : (
                  <Card className="border-0 shadow-2xl bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm h-96">
                    <CardContent className="flex items-center justify-center h-full">
                      <div className="text-center space-y-4">
                        <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto">
                          <Brain className="h-8 w-8 text-gray-400" />
                        </div>
                        <div>
                          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Ready to Analyze</h3>
                          <p className="text-gray-600 dark:text-gray-400">Upload resumes and add a job description to get started</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Detailed Analysis Dialog */}
      <ResponsiveModal open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <ResponsiveModalContent className="max-w-6xl max-h-[95vh] p-0 bg-gradient-to-br from-white to-gray-50 dark:from-slate-900 dark:to-slate-800">
          <ResponsiveModalHeader className="p-8 pb-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-start justify-between">
              <div>
                <ResponsiveModalTitle className="flex items-center gap-3 text-2xl font-bold">
                  <div className="p-2 bg-blue-600 rounded-lg">
                    <Target className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <div className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                      {selectedResume?.fileName.split('.')[0]}
                    </div>
                    <ResponsiveModalDescription className="text-lg mt-1">
                      Comprehensive Resume Analysis Report
                    </ResponsiveModalDescription>
                  </div>
                </ResponsiveModalTitle>
              </div>
              <div className="text-right">
                <div className={`text-4xl font-bold ${getMatchScoreColor(selectedResume?.matchScore || 0)} mb-1`}>
                  {selectedResume?.matchScore}%
                </div>
                <div className="text-sm text-gray-500">Overall Match</div>
                <div className="text-xs text-gray-400 mt-1">
                  Analyzed in {formatTime(selectedResume?.processingTime || 0)}
                </div>
              </div>
            </div>
          </ResponsiveModalHeader>
          
          {selectedResume && (
            <ScrollArea className="h-[75vh]">
              <div className="p-8 space-y-8">
                {/* Executive Summary */}
                <Card className="border-0 shadow-lg bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20">
                  <CardHeader>
                    <CardTitle className="text-xl flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-blue-600" />
                      Executive Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="text-center">
                        <div className="text-2xl sm:text-3xl font-bold text-blue-600 mb-2">
                          {selectedResume.detailedAnalysis?.techSkillsMatch || 'N/A'}
                          {selectedResume.detailedAnalysis?.techSkillsMatch ? '%' : ''}
                        </div>
                        <div className="text-sm font-medium text-gray-700 dark:text-gray-300">Technical Skills Match</div>
                        <Progress 
                          value={selectedResume.detailedAnalysis?.techSkillsMatch || 0} 
                          className="mt-2 h-2" 
                        />
                      </div>
                      <div className="text-center">
                        <div className="text-2xl sm:text-3xl font-bold text-green-600 mb-2">
                          {selectedResume.detailedAnalysis?.experienceRelevance || 'N/A'}
                          {selectedResume.detailedAnalysis?.experienceRelevance ? '%' : ''}
                        </div>
                        <div className="text-sm font-medium text-gray-700 dark:text-gray-300">Experience Relevance</div>
                        <Progress 
                          value={selectedResume.detailedAnalysis?.experienceRelevance || 0} 
                          className="mt-2 h-2" 
                        />
                      </div>
                      <div className="text-center">
                        <div className="text-2xl sm:text-3xl font-bold text-purple-600 mb-2">
                          {selectedResume.detailedAnalysis?.culturalFit || 'N/A'}
                          {selectedResume.detailedAnalysis?.culturalFit ? '%' : ''}
                        </div>
                        <div className="text-sm font-medium text-gray-700 dark:text-gray-300">Cultural Fit</div>
                        <Progress 
                          value={selectedResume.detailedAnalysis?.culturalFit || 0} 
                          className="mt-2 h-2" 
                        />
                      </div>
                    </div>
                    <div className="mt-6 p-4 bg-white/50 dark:bg-slate-800/50 rounded-lg">
                      <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">AI Recommendation</h4>
                      <p className="text-gray-700 dark:text-gray-300">{selectedResume.recommendation}</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Detailed Analysis Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Strengths & Achievements */}
                  <Card className="border-0 shadow-lg">
                    <CardHeader className="bg-green-50 dark:bg-green-900/20">
                      <CardTitle className="text-xl text-green-700 dark:text-green-300 flex items-center gap-2">
                        <CheckCircle className="h-6 w-6" />
                        Key Strengths & Achievements
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Primary Strengths</h4>
                          <div className="space-y-3">
                            {selectedResume.strengths.map((strength, idx) => (
                              <div key={idx} className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                                <CheckCircle className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                                <span className="text-sm text-gray-700 dark:text-gray-300">{strength}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        {selectedResume.detailedAnalysis?.keyStrengths && selectedResume.detailedAnalysis.keyStrengths?.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Additional Highlights</h4>
                            <div className="space-y-2">
                              {selectedResume.detailedAnalysis.keyStrengths.map((strength, idx) => (
                                <div key={idx} className="flex items-start gap-2">
                                  <span className="text-green-500 mt-1">•</span>
                                  <span className="text-sm text-gray-600 dark:text-gray-400">{strength}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Areas for Improvement */}
                  <Card className="border-0 shadow-lg">
                    <CardHeader className="bg-orange-50 dark:bg-orange-900/20">
                      <CardTitle className="text-xl text-orange-700 dark:text-orange-300 flex items-center gap-2">
                        <AlertCircle className="h-6 w-6" />
                        Areas for Improvement
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Primary Gaps</h4>
                          <div className="space-y-3">
                            {selectedResume.gaps.map((gap, idx) => (
                              <div key={idx} className="flex items-start gap-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                                <AlertCircle className="h-5 w-5 text-orange-500 mt-0.5 flex-shrink-0" />
                                <span className="text-sm text-gray-700 dark:text-gray-300">{gap}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        
                        {selectedResume.detailedAnalysis?.majorGaps && selectedResume.detailedAnalysis.majorGaps?.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Critical Missing Elements</h4>
                            <div className="space-y-2">
                              {selectedResume.detailedAnalysis.majorGaps.map((gap, idx) => (
                                <div key={idx} className="flex items-start gap-2">
                                  <span className="text-orange-500 mt-1">•</span>
                                  <span className="text-sm text-gray-600 dark:text-gray-400">{gap}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Skills & Keywords Analysis */}
                <Card className="border-0 shadow-lg">
                  <CardHeader className="bg-blue-50 dark:bg-blue-900/20">
                    <CardTitle className="text-xl text-blue-700 dark:text-blue-300 flex items-center gap-2">
                      <Target className="h-6 w-6" />
                      Skills & Keywords Analysis
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600 mb-1">
                            {selectedResume.keywordMatches.filter(k => k.found)?.length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Keywords Found</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-gray-400 mb-1">
                            {selectedResume.keywordMatches.filter(k => !k.found)?.length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Keywords Missing</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600 mb-1">
                            {Math.round((selectedResume.keywordMatches.filter(k => k.found)?.length / selectedResume.keywordMatches?.length) * 100)}%
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Match Rate</div>
                        </div>
                      </div>

                      <div>
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-4">Keyword Breakdown</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          {['high', 'medium', 'low'].map((importance) => {
                            const keywords = selectedResume.keywordMatches.filter(k => k.importance === importance)
                            return (
                              <div key={importance}>
                                <h5 className={`font-medium mb-3 capitalize ${
                                  importance === 'high' ? 'text-red-600' : 
                                  importance === 'medium' ? 'text-yellow-600' : 'text-blue-600'
                                }`}>
                                  {importance} Priority
                                </h5>
                                <div className="space-y-2">
                                  {keywords.map((keyword, idx) => (
                                    <Badge 
                                      key={idx}
                                      variant={keyword.found ? "default" : "outline"}
                                      className={`mr-2 mb-2 ${keyword.found 
                                        ? "bg-green-100 text-green-800 border-green-300" 
                                        : "bg-red-100 text-red-800 border-red-300"
                                      }`}
                                    >
                                      {keyword.found ? (
                                        <CheckCircle className="h-3 w-3 mr-1" />
                                      ) : (
                                        <XCircle className="h-3 w-3 mr-1" />
                                      )}
                                      {keyword.keyword}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Interview & Hiring Recommendations */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <Card className="border-0 shadow-lg">
                    <CardHeader className="bg-purple-50 dark:bg-purple-900/20">
                      <CardTitle className="text-xl text-purple-700 dark:text-purple-300 flex items-center gap-2">
                        <Brain className="h-6 w-6" />
                        Interview Strategy
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="space-y-4">
                        {selectedResume.detailedAnalysis?.interviewFocus && selectedResume.detailedAnalysis.interviewFocus?.length > 0 ? (
                          <>
                            <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Focus Areas</h4>
                            <div className="space-y-3">
                              {selectedResume.detailedAnalysis.interviewFocus.map((focus, idx) => (
                                <div key={idx} className="flex items-start gap-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                                  <Clock className="h-5 w-5 text-purple-500 mt-0.5 flex-shrink-0" />
                                  <span className="text-sm text-gray-700 dark:text-gray-300">{focus}</span>
                                </div>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="text-center py-8 text-gray-500">
                            <Brain className="h-12 w-12 mx-auto mb-3 opacity-50" />
                            <p>Conduct standard technical interview based on job requirements and identified strengths.</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-0 shadow-lg">
                    <CardHeader className="bg-green-50 dark:bg-green-900/20">
                      <CardTitle className="text-xl text-green-700 dark:text-green-300 flex items-center gap-2">
                        <TrendingUp className="h-6 w-6" />
                        Market Assessment
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                      <div className="space-y-6">
                        <div className="text-center">
                          <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-2">Salary Range Estimate</h4>
                          <div className="text-2xl sm:text-3xl font-bold text-green-600 mb-2">
                            {selectedResume.detailedAnalysis?.salaryRange || 'Market Rate'}
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Based on skills, experience, and market data
                          </p>
                        </div>
                        
                        <div className="space-y-3">
                          <div className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Education Fit</span>
                            <div className="flex items-center gap-2">
                              <Progress 
                                value={selectedResume.detailedAnalysis?.educationFit || 0} 
                                className="w-20" 
                              />
                              <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                                {selectedResume.detailedAnalysis?.educationFit || 0}%
                              </span>
                            </div>
                          </div>
                          
                          <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                            <h5 className="font-medium text-gray-900 dark:text-gray-100 mb-2">Hiring Decision</h5>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              {selectedResume.matchScore >= 80 ? 
                                "✅ Strong candidate - Recommend immediate interview" :
                              selectedResume.matchScore >= 60 ?
                                "⚠️ Good potential - Consider for next round" :
                                "❌ Below requirements - May need additional screening"
                              }
                            </p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Action Items */}
                <Card className="border-0 shadow-lg bg-gradient-to-r from-gray-50 to-blue-50 dark:from-slate-800 dark:to-slate-700">
                  <CardHeader>
                    <CardTitle className="text-xl text-gray-800 dark:text-gray-200 flex items-center gap-2">
                      <CheckCircle className="h-6 w-6" />
                      Next Steps & Action Items
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Immediate Actions</h4>
                        <ul className="space-y-2">
                          <li className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                            Review candidate's portfolio/GitHub if available
                          </li>
                          <li className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                            Schedule {selectedResume.matchScore >= 70 ? 'technical' : 'screening'} interview
                          </li>
                          <li className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                            Prepare questions for identified gap areas
                          </li>
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100 mb-3">Follow-up</h4>
                        <ul className="space-y-2">
                          <li className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                            Reference checks for top candidates
                          </li>
                          <li className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                            Skills assessment if technical gaps identified
                          </li>
                          <li className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                            Cultural fit evaluation with team
                          </li>
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </ScrollArea>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}