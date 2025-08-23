"use client"

import { useState, useRef } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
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
  X
} from "lucide-react"

interface ParsedCandidateData {
  name: string
  email: string
  phone: string
  location: string
  experience: number
  skills: string[]
  summary: string
  education: string
  linkedinUrl: string
  githubUrl: string
  portfolioUrl: string
  resumeUrl: string
}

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
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-blue-600" />
            Parse Resume with AI
          </DialogTitle>
          <DialogDescription>
            Upload a resume and let AI extract the candidate information automatically
          </DialogDescription>
        </DialogHeader>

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
              <div className="text-center p-4 bg-green-50 border border-green-200 rounded-xl">
                <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-green-900">Resume Parsed Successfully!</h3>
                <p className="text-sm text-green-700 mt-1">
                  The form will be populated automatically in a moment...
                </p>
              </div>

              {/* Preview of Parsed Data */}
              <div className="bg-gray-50 rounded-xl p-6 space-y-4">
                <h4 className="font-semibold text-gray-900 mb-3">Extracted Information:</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Name:</span>
                    <span className="text-sm font-medium">{result.data.name || 'Not found'}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Email:</span>
                    <span className="text-sm font-medium">{result.data.email || 'Not found'}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Phone:</span>
                    <span className="text-sm font-medium">{result.data.phone || 'Not found'}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Location:</span>
                    <span className="text-sm font-medium">{result.data.location || 'Not found'}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Experience:</span>
                    <span className="text-sm font-medium">{result.data.experience} years</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-gray-500" />
                    <span className="text-sm text-gray-600">Education:</span>
                    <span className="text-sm font-medium">{result.data.education || 'Not specified'}</span>
                  </div>
                </div>

                {result.data.skills && result.data.skills.length > 0 && (
                  <div>
                    <p className="text-sm text-gray-600 mb-2">Skills:</p>
                    <div className="flex flex-wrap gap-1">
                      {result.data.skills.slice(0, 10).map((skill, index) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {skill}
                        </Badge>
                      ))}
                      {result.data.skills.length > 10 && (
                        <Badge variant="outline" className="text-xs">
                          +{result.data.skills.length - 10} more
                        </Badge>
                      )}
                    </div>
                  </div>
                )}

                {result.data.summary && (
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Summary:</p>
                    <p className="text-sm text-gray-800 bg-white p-3 rounded-lg border">
                      {result.data.summary}
                    </p>
                  </div>
                )}

                {result.metadata && (
                  <div className="flex justify-between text-xs text-gray-500 pt-2 border-t">
                    <span>Processing time: {result.metadata.processingTime.toFixed(1)}s</span>
                    <span>Tokens used: {result.metadata.tokensUsed}</span>
                  </div>
                )}
              </div>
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
      </DialogContent>
    </Dialog>
  )
}