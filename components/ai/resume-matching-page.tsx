"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FileUpload } from "@/components/ui/file-upload"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Brain, Upload, FileText, CheckCircle, XCircle, AlertCircle, RefreshCw, File, Trash2, Eye, Clock, Zap, Target, TrendingUp, Plus } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"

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

  // Load previous analyses on component mount
  useEffect(() => {
    loadPreviousAnalyses()
  }, [])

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

  const saveAnalysisToDatabase = async (analysisData: MatchResult) => {
    try {
      const saveData = {
        jobDescription: jobDescription.trim(),
        resumeFiles: uploadedFiles.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type
        })),
        analysisResults: analysisData,
        totalResumes: analysisData.resumeResults.length,
        averageScore: analysisData.overallAnalysis.averageScore,
        bestMatch: analysisData.overallAnalysis.bestMatch,
        tokensUsed: analysisData.tokensUsed,
        processingTime: analysisData.totalProcessingTime
      }

      const response = await fetch('/api/analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(saveData)
      })

      if (response.ok) {
        const result = await response.json()
        toast.success('Analysis saved successfully!')
        // Reload previous analyses to show the new one
        loadPreviousAnalyses()
        return result.id
      } else {
        throw new Error('Failed to save analysis')
      }
    } catch (error) {
      console.error('Error saving analysis:', error)
      toast.error('Failed to save analysis to database')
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
    if (uploadedFiles.length === 0) {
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
    return true
  }

  const handleAnalyze = async () => {
    if (!validateInputs()) return

    setAnalyzing(true)
    setIsLoading(true)
    setError(null)
    setResult(null)
    setAnalysisProgress({
      currentFile: "Initializing...",
      currentFileIndex: 0,
      totalFiles: uploadedFiles.length,
      stage: "Starting AI analysis",
      progress: 0,
      completed: false
    })

    try {
      const formData = new FormData()
      
      uploadedFiles.forEach((uploadedFile, index) => {
        formData.append(`resume_${index}`, uploadedFile.file)
      })
      
      formData.append('jobDescription', jobDescription.trim())
      formData.append('fileCount', uploadedFiles.length.toString())

      const response = await fetch("/api/ai/resume-match", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`Analysis failed (${response.status})`)
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error("Failed to start streaming analysis")
      }

      let finalResult = null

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
                setAnalysisProgress(data.data)
              } else if (data.type === 'result') {
                finalResult = data.data
              } else if (data.type === 'error') {
                throw new Error(data.message)
              }
            } catch (parseError) {
              console.warn('Failed to parse SSE data:', parseError)
            }
          }
        }
      }

      if (finalResult) {
        setResult(finalResult)
        setAnalysisProgress(prev => prev ? { ...prev, completed: true, progress: 100 } : null)
        
        // Save to database
        const savedId = await saveAnalysisToDatabase(finalResult)
        if (savedId) {
          setSelectedAnalysis({ id: savedId, ...finalResult })
        }
        
        toast.success(`Analysis complete! Used ${finalResult.tokensUsed.toLocaleString()} tokens (${(finalResult.tokensUsed * 0.00001).toFixed(4)}).`)
      } else {
        throw new Error("No result received from analysis")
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

  const handleFileUpload = (file: File) => {
    if (uploadedFiles.length >= 10) {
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
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                AI Resume Matching
              </h1>
              <p className="text-lg text-gray-600 dark:text-gray-400">
                Upload resumes and analyze them against job descriptions using Gemini AI
              </p>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Input Section */}
          <div className="lg:col-span-4 space-y-6">
            {/* File Upload Card */}
            <Card className="border-0 shadow-lg bg-white/70 dark:bg-slate-800/70 backdrop-blur-sm">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <FileText className="h-5 w-5 text-blue-600" />
                  Resumes ({uploadedFiles.length}/10)
                </CardTitle>
                <CardDescription>Upload up to 10 resume files for comparison</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {uploadedFiles.length < 10 && (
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

                {uploadedFiles.length > 0 && (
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

                {uploadedFiles.length >= 10 && (
                  <div className="text-center p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Maximum of 10 resumes reached</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Job Description Card */}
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
                    {jobDescription.length} characters
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Analyze Button */}
            <Button
              onClick={handleAnalyze}
              disabled={analyzing || uploadedFiles.length === 0 || !jobDescription.trim()}
              className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg"
              size="lg"
            >
              {analyzing ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    </div>
                    Analyzing {uploadedFiles.length} Resume{uploadedFiles.length > 1 ? 's' : ''}...
                  </div>
                </>
              ) : (
                <>
                  <Brain className="h-5 w-5 mr-2" />
                  Analyze with Gemini AI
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
                      Analyzed {result.resumeResults.length} resume{result.resumeResults.length > 1 ? 's' : ''} in {formatTime(result.totalProcessingTime)}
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
                          {result.overallAnalysis.bestMatch.split('.')[0]}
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
                              #{index + 1} {candidate.split('.')[0]}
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
                              <span className="truncate flex-1 text-lg">{resumeResult.fileName.split('.')[0]}</span>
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
                                    Keywords ({resumeResult.keywordMatches.filter(k => k.found).length}/{resumeResult.keywordMatches.length})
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
                                    {resumeResult.keywordMatches.length > 4 && (
                                      <Badge variant="outline" className="text-xs">
                                        +{resumeResult.keywordMatches.length - 4}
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
                {previousAnalyses.length > 0 ? (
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
                                      {analysis.bestMatch.split('.')[0]}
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
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-6xl max-h-[95vh] p-0 bg-gradient-to-br from-white to-gray-50 dark:from-slate-900 dark:to-slate-800">
          <DialogHeader className="p-8 pb-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-start justify-between">
              <div>
                <DialogTitle className="flex items-center gap-3 text-2xl font-bold">
                  <div className="p-2 bg-blue-600 rounded-lg">
                    <Target className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <div className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                      {selectedResume?.fileName.split('.')[0]}
                    </div>
                    <DialogDescription className="text-lg mt-1">
                      Comprehensive Resume Analysis Report
                    </DialogDescription>
                  </div>
                </DialogTitle>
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
          </DialogHeader>
          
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
                        <div className="text-3xl font-bold text-blue-600 mb-2">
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
                        <div className="text-3xl font-bold text-green-600 mb-2">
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
                        <div className="text-3xl font-bold text-purple-600 mb-2">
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
                        
                        {selectedResume.detailedAnalysis?.keyStrengths && selectedResume.detailedAnalysis.keyStrengths.length > 0 && (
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
                        
                        {selectedResume.detailedAnalysis?.majorGaps && selectedResume.detailedAnalysis.majorGaps.length > 0 && (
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
                            {selectedResume.keywordMatches.filter(k => k.found).length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Keywords Found</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-gray-400 mb-1">
                            {selectedResume.keywordMatches.filter(k => !k.found).length}
                          </div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">Keywords Missing</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600 mb-1">
                            {Math.round((selectedResume.keywordMatches.filter(k => k.found).length / selectedResume.keywordMatches.length) * 100)}%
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
                        {selectedResume.detailedAnalysis?.interviewFocus && selectedResume.detailedAnalysis.interviewFocus.length > 0 ? (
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
                          <div className="text-3xl font-bold text-green-600 mb-2">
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
        </DialogContent>
      </Dialog>
    </div>
  )
}