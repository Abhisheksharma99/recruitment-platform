"use client"

import { useState } from "react"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Button } from "@/components/ui/button"
import { Loader2, Download, X, Eye, FileText, AlertTriangle, ExternalLink } from "lucide-react"

interface ResumePreviewModalProps {
  isOpen: boolean
  onClose: () => void
  resumeUrl: string
  candidateName: string
  onDownload?: () => void
}

const showToast = (message: string, type: 'success' | 'error' = 'success') => {
  console.log(`${type.toUpperCase()}: ${message}`)
}

export function ResumePreviewModal({ 
  isOpen, 
  onClose, 
  resumeUrl, 
  candidateName,
  onDownload 
}: ResumePreviewModalProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const handleDownload = async () => {
    if (onDownload) {
      onDownload()
    } else {
      // Fallback download logic
      try {
        const filename = `${candidateName.replace(/\s+/g, '_')}_resume.pdf`
        const downloadUrl = `/api/candidates/download-resume?url=${encodeURIComponent(resumeUrl)}&filename=${encodeURIComponent(filename)}`
        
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
  }

  const handleOpenInNewTab = () => {
    const viewUrl = `/api/candidates/view-resume?url=${encodeURIComponent(resumeUrl)}`
    window.open(viewUrl, '_blank')
  }

  const getFileExtension = (url: string) => {
    try {
      // For Cloudinary URLs, try to extract from the public_id part
      if (url.includes('cloudinary.com')) {
        const urlObj = new URL(url)
        const pathParts = urlObj.pathname.split('/')
        
        // Find the upload segment and get everything after it
        const uploadIndex = pathParts.indexOf('upload')
        if (uploadIndex !== -1 && uploadIndex + 1 < pathParts.length) {
          // Get everything after 'upload', skip version if present
          let remainingParts = pathParts.slice(uploadIndex + 1)
          if (remainingParts[0] && remainingParts[0].startsWith('v')) {
            remainingParts = remainingParts.slice(1) // Skip version
          }
          
          // Get the last part which should contain the extension
          const lastPart = remainingParts[remainingParts.length - 1]
          if (lastPart && lastPart.includes('.')) {
            const extension = lastPart.split('.').pop()?.toLowerCase()
            if (extension) {
              return extension
            }
          }
        }
      }
      
      // Fallback: try to extract extension from URL
      const urlObj = new URL(url)
      const pathname = urlObj.pathname
      const extension = pathname.split('.').pop()?.toLowerCase()
      return extension || 'pdf'
    } catch {
      return 'pdf'
    }
  }

  const isPDF = (url: string) => {
    const ext = getFileExtension(url)
    // Default to PDF for unknown extensions or if detection fails
    return ext === 'pdf' || !['doc', 'docx', 'txt'].includes(ext)
  }

  const isDocument = (url: string) => {
    const ext = getFileExtension(url)
    return ['doc', 'docx', 'txt'].includes(ext)
  }

  const handleIframeLoad = () => {
    setIsLoading(false)
    setError(null)
  }

  const handleIframeError = () => {
    setIsLoading(false)
    setError('Failed to load resume preview. You can still download the resume to view it.')
  }

  if (!isOpen) return null

  const viewUrl = `/api/candidates/view-resume?url=${encodeURIComponent(resumeUrl)}`
  const fileExtension = getFileExtension(resumeUrl)

  return (
    <ResponsiveModal open={isOpen} onOpenChange={onClose}>
      <ResponsiveModalContent className="max-w-6xl max-h-[95vh] w-[95vw] h-[90vh] p-0 flex flex-col">
        <ResponsiveModalHeader className="px-6 py-4 border-b flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FileText className="h-5 w-5" />
              <div>
                <ResponsiveModalTitle>Resume Preview</ResponsiveModalTitle>
                <ResponsiveModalDescription>
                  {candidateName}'s Resume ({fileExtension.toUpperCase()})
                </ResponsiveModalDescription>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenInNewTab}
                className="flex items-center space-x-1"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Open in New Tab</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownload}
                className="flex items-center space-x-1"
              >
                <Download className="h-4 w-4" />
                <span>Download</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </ResponsiveModalHeader>
        
        <div className="flex-1 relative min-h-0 overflow-hidden">
          {/* Always try iframe preview first */}
          <div className="w-full h-full relative">
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-50 z-10">
                <div className="flex flex-col items-center space-y-4">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                  <p className="text-sm text-gray-600">Loading resume preview...</p>
                </div>
              </div>
            )}
            
            {error && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-50 z-10">
                <div className="flex flex-col items-center space-y-4 text-center px-4">
                  <AlertTriangle className="h-12 w-12 text-amber-500" />
                  <div>
                    <h3 className="font-medium text-gray-900">Preview Not Available</h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {isDocument(resumeUrl) 
                        ? `${fileExtension.toUpperCase()} files cannot be previewed inline.`
                        : 'This file cannot be previewed in the browser.'
                      }
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <Button onClick={handleDownload} size="sm">
                      <Download className="h-4 w-4 mr-2" />
                      Download Resume
                    </Button>
                    <Button onClick={handleOpenInNewTab} variant="outline" size="sm">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open in New Tab
                    </Button>
                  </div>
                </div>
              </div>
            )}
            
            {!error && (
              <iframe
                src={viewUrl}
                className="w-full h-full border-0 rounded-lg"
                onLoad={handleIframeLoad}
                onError={handleIframeError}
                title={`${candidateName}'s Resume`}
                style={{
                  minHeight: '600px',
                  maxHeight: '100%',
                  width: '100%'
                }}
              />
            )}
          </div>
        </div>
      </ResponsiveModalContent>
    </ResponsiveModal>
  )
}