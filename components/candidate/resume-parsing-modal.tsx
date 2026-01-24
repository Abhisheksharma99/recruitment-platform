"use client"

import { useState, useRef } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Upload,
  FileText,
  Brain,
  CheckCircle,
  XCircle,
  RefreshCw,
  AlertTriangle,
  User,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  GraduationCap,
  X,
  Building2,
  DollarSign,
  Globe,
  Home,
  Target,
  TrendingUp,
  Award,
  Zap,
  Clock,
  Calendar
} from "lucide-react"
import type { ParsedCandidateData } from "@/lib/types/candidate"

interface ResumeParsingModalProps {
  isOpen: boolean
  onClose: () => void
  onDataParsed: (data: ParsedCandidateData) => void
}

interface ParseResult {
  success: boolean
  data?: ParsedCandidateData
  metadata?: {
    processingTime: number
    tokensUsed: number
    fileSize: number
    fileName: string
    modelUsed?: string
    fieldsExtracted?: number
    missingFields?: string[]
  }
  error?: string
}

export function ResumeParsingModal({ isOpen, onClose, onDataParsed }: ResumeParsingModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ParseResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (selectedFile) {
      // Validate file type
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
      if (!allowedTypes.includes(selectedFile.type)) {
        setError('Please select a PDF, DOC, DOCX, or TXT file')
        return
      }

      // Validate file size (10MB)
      if (selectedFile.size > 10 * 1024 * 1024) {
        setError('File size must be less than 10MB')
        return
      }

      setFile(selectedFile)
      setError(null)
      setResult(null)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) {
      // Simulate file input change
      const event = {
        target: {
          files: [droppedFile]
        }
      } as React.ChangeEvent<HTMLInputElement>
      handleFileSelect(event)
    }
  }

  const parseResume = async () => {
    if (!file) {
      setError('Please select a file first')
      return
    }

    setParsing(true)
    setProgress(0)
    setError(null)
    setResult(null)

    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval)
            return 90
          }
          return prev + 10
        })
      }, 200)

      const formData = new FormData()
      formData.append('resume', file)

      const response = await fetch('/api/candidates/parse-resume', {
        method: 'POST',
        body: formData,
      })

      clearInterval(progressInterval)
      setProgress(100)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to parse resume')
      }

      const parseResult = await response.json()
      setResult(parseResult)

      if (parseResult.success && parseResult.data) {
        // Auto-populate the form after a short delay to show success
        setTimeout(() => {
          onDataParsed(parseResult.data)
          onClose()
          resetModal()
        }, 2000)
      }

    } catch (err) {
      console.error('Resume parsing failed:', err)
      setError(err instanceof Error ? err.message : 'Failed to parse resume')
      setProgress(0)
    } finally {
      setParsing(false)
    }
  }

  const resetModal = () => {
    setFile(null)
    setParsing(false)
    setProgress(0)
    setResult(null)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleClose = () => {
    if (!parsing) {
      resetModal()
      onClose()
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <ResponsiveModal open={isOpen} onOpenChange={handleClose}>
      <ResponsiveModalContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <ResponsiveModalHeader>
          <ResponsiveModalTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-blue-600" />
            Parse Resume with AI
          </ResponsiveModalTitle>
          <ResponsiveModalDescription>
            Upload a resume and let AI extract the candidate information automatically
          </ResponsiveModalDescription>
        </ResponsiveModalHeader>

        <div className="space-y-6">
          {/* File Upload Section */}
          {!result?.success && (
            <div className="space-y-4">
              <div
                className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-blue-500 hover:bg-blue-50/50 transition-all duration-200"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={parsing}
                />
                
                {file ? (
                  <div className="space-y-3">
                    <FileText className="h-12 w-12 text-green-600 mx-auto" />
                    <div>
                      <p className="font-medium text-gray-900">{file.name}</p>
                      <p className="text-sm text-gray-600">{formatFileSize(file.size)}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        setFile(null)
                        if (fileInputRef.current) fileInputRef.current.value = ''
                      }}
                      disabled={parsing}
                    >
                      <X className="h-4 w-4 mr-1" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Upload className="h-12 w-12 text-gray-400 mx-auto" />
                    <div>
                      <p className="text-lg font-medium text-gray-900">Upload Resume</p>
                      <p className="text-sm text-gray-600">
                        Click to browse or drag and drop your file here
                      </p>
                    </div>
                    <p className="text-xs text-gray-500">
                      Supported formats: PDF, DOC, DOCX, TXT (max 10MB)
                    </p>
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700">
                  <XCircle className="h-4 w-4" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              <div className="flex justify-end space-x-3">
                <Button variant="outline" onClick={handleClose} disabled={parsing}>
                  Cancel
                </Button>
                <Button 
                  onClick={parseResume} 
                  disabled={!file || parsing}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {parsing ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Parsing with AI...
                    </>
                  ) : (
                    <>
                      <Brain className="h-4 w-4 mr-2" />
                      Parse Resume
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Progress Section */}
          {parsing && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="inline-flex items-center gap-3 p-4 bg-blue-50 rounded-xl">
                  <div className="relative">
                    <div className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-blue-900">AI is analyzing your resume...</p>
                    <p className="text-sm text-blue-700">This may take a few moments</p>
                  </div>
                </div>
              </div>
              <Progress value={progress} className="h-2" />
              <p className="text-center text-sm text-gray-600">{progress}% complete</p>
            </div>
          )}

          {/* Success Result Section */}
          {result?.success && result.data && (
            <div className="space-y-6">
              {/* Success Banner */}
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl">
                <CheckCircle className="h-12 w-12 text-green-600 dark:text-green-400 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-green-900 dark:text-green-100">
                  Resume Parsed Successfully!
                </h3>
                <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                  Extracted {result.metadata?.fieldsExtracted || 0} fields.
                  Form will be populated automatically in a moment...
                </p>
                {result.metadata?.missingFields && result.metadata.missingFields.length > 0 && (
                  <p className="text-xs text-orange-600 dark:text-orange-400 mt-2">
                    Note: {result.metadata.missingFields.length} optional fields need manual entry
                  </p>
                )}
              </div>

              {/* Tabbed Preview */}
              <Tabs defaultValue="basic" className="w-full">
                <TabsList className="grid grid-cols-4 w-full">
                  <TabsTrigger value="basic">Basic Info</TabsTrigger>
                  <TabsTrigger value="employment">Employment</TabsTrigger>
                  <TabsTrigger value="compensation">Compensation</TabsTrigger>
                  <TabsTrigger value="preferences">Preferences</TabsTrigger>
                </TabsList>

                {/* Basic Information Tab */}
                <TabsContent value="basic" className="space-y-4">
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-4">
                      Personal & Contact Details
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <InfoRow icon={User} label="Name" value={result.data.name} />
                      <InfoRow icon={Mail} label="Email" value={result.data.email} />
                      <InfoRow icon={Phone} label="Phone" value={result.data.phone} />
                      <InfoRow icon={MapPin} label="Location"
                               value={result.data.currentLocation || result.data.location} />
                      <InfoRow icon={Briefcase} label="Experience"
                               value={result.data.experience ? `${result.data.experience} years` : undefined} />
                      <InfoRow icon={GraduationCap} label="Education"
                               value={result.data.education} />
                    </div>

                    {result.data.summary && (
                      <div className="mt-4">
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Professional Summary:</p>
                        <p className="text-sm text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-700 p-3 rounded-lg border dark:border-gray-600">
                          {result.data.summary}
                        </p>
                      </div>
                    )}

                    {result.data.skills && result.data.skills.length > 0 && (
                      <div className="mt-4">
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Skills:</p>
                        <div className="flex flex-wrap gap-1">
                          {result.data.skills.slice(0, 15).map((skill, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {skill}
                            </Badge>
                          ))}
                          {result.data.skills.length > 15 && (
                            <Badge variant="outline" className="text-xs">
                              +{result.data.skills.length - 15} more
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </TabsContent>

                {/* Employment Details Tab */}
                <TabsContent value="employment" className="space-y-4">
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-4">
                      Current Employment & Experience
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <InfoRow icon={Building2} label="Current Company"
                               value={result.data.currentCompany} />
                      <InfoRow icon={Briefcase} label="Current Designation"
                               value={result.data.currentDesignation} />
                      <InfoRow icon={TrendingUp} label="Total Experience"
                               value={result.data.totalExperienceYears ?
                                     `${result.data.totalExperienceYears} years` : undefined} />
                      <InfoRow icon={Target} label="Relevant Experience"
                               value={result.data.relevantExperienceYears ?
                                     `${result.data.relevantExperienceYears} years` : undefined} />
                      <InfoRow icon={GraduationCap} label="Highest Education"
                               value={result.data.highestEducation} />
                      <InfoRow icon={Award} label="Specialization"
                               value={result.data.specialization} />
                    </div>
                  </div>
                </TabsContent>

                {/* Compensation Tab */}
                <TabsContent value="compensation" className="space-y-4">
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-4">
                      Compensation & Availability
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <InfoRow icon={DollarSign} label="Current CTC"
                               value={result.data.currentCtc ?
                                     `${result.data.currentCtcCurrency || 'USD'} ${result.data.currentCtc.toLocaleString()}` : undefined} />
                      <InfoRow icon={DollarSign} label="Expected CTC"
                               value={result.data.expectedCtc ?
                                     `${result.data.expectedCtcCurrency || 'USD'} ${result.data.expectedCtc.toLocaleString()}` : undefined} />
                      <InfoRow icon={Zap} label="Salary Negotiable"
                               value={result.data.salaryNegotiable !== undefined ? (result.data.salaryNegotiable ? 'Yes' : 'No') : undefined} />
                      <InfoRow icon={Clock} label="Notice Period"
                               value={result.data.noticePeriod ?
                                     `${result.data.noticePeriod} days` : undefined} />
                      <InfoRow icon={Calendar} label="Earliest Joining"
                               value={result.data.earliestJoiningDate || undefined} />
                      <InfoRow icon={Calendar} label="Interview Availability"
                               value={result.data.availabilityForInterview} />
                    </div>
                  </div>
                </TabsContent>

                {/* Preferences Tab */}
                <TabsContent value="preferences" className="space-y-4">
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-4">
                      Location & Work Preferences
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <InfoRow icon={MapPin} label="Current Location"
                               value={result.data.currentLocation} />
                      <InfoRow icon={Home} label="Work Mode"
                               value={result.data.workModePreference ?
                                     result.data.workModePreference.charAt(0).toUpperCase() +
                                     result.data.workModePreference.slice(1) : undefined} />
                      <InfoRow icon={Globe} label="Willing to Relocate"
                               value={result.data.willingToRelocate !== undefined ? (result.data.willingToRelocate ? 'Yes' : 'No') : undefined} />
                      <InfoRow icon={FileText} label="Work Authorization"
                               value={result.data.workAuthorization} />
                      <InfoRow icon={FileText} label="Visa Status"
                               value={result.data.visaStatus} />
                      <InfoRow icon={AlertTriangle} label="Requires Sponsorship"
                               value={result.data.requiresSponsorship !== undefined ? (result.data.requiresSponsorship ? 'Yes' : 'No') : undefined} />
                    </div>

                    {result.data.preferredLocations && result.data.preferredLocations.length > 0 && (
                      <div className="mt-4">
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Preferred Locations:</p>
                        <div className="flex flex-wrap gap-1">
                          {result.data.preferredLocations.map((loc, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              <MapPin className="h-3 w-3 mr-1" />
                              {loc}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>

              {/* Metadata Footer */}
              {result.metadata && (
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 pt-2 border-t dark:border-gray-700">
                  <span>Processing: {result.metadata.processingTime.toFixed(1)}s</span>
                  <span>Model: {result.metadata.modelUsed || 'unknown'}</span>
                  <span>Tokens: {result.metadata.tokensUsed}</span>
                </div>
              )}
            </div>
          )}

          {/* Error Result Section */}
          {result?.success === false && (
            <div className="text-center p-6 bg-red-50 border border-red-200 rounded-xl">
              <XCircle className="h-12 w-12 text-red-600 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-red-900">Parsing Failed</h3>
              <p className="text-sm text-red-700 mt-1">{result.error || 'Unknown error occurred'}</p>
              <Button 
                variant="outline" 
                className="mt-4" 
                onClick={() => {
                  setResult(null)
                  setError(null)
                }}
              >
                Try Again
              </Button>
            </div>
          )}
        </div>
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value
}: {
  icon: any
  label: string
  value: string | number | null | undefined
}) {
  if (!value) return null

  return (
    <div className="flex items-start gap-2">
      <Icon className="h-4 w-4 text-gray-500 dark:text-gray-400 mt-0.5 flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="text-xs text-gray-600 dark:text-gray-400">{label}:</span>
        <p className="text-sm font-medium text-gray-900 dark:text-white break-words">
          {value}
        </p>
      </div>
    </div>
  )
}