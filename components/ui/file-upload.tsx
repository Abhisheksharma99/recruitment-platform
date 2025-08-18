"use client"

import type React from "react"
import { useCallback } from "react"
import { useDropzone } from "react-dropzone"
import { toast } from "sonner"

interface FileUploadProps {
  onUpload: (file: File) => void
  accept?: string
  maxSize?: number
  disabled?: boolean
  children: React.ReactNode
  className?: string
}

export function FileUpload({ 
  onUpload, 
  accept, 
  maxSize = 5 * 1024 * 1024, 
  disabled = false,
  children,
  className = ""
}: FileUploadProps) {
  
  // Convert accept string to proper format for react-dropzone
  const getAcceptObject = (acceptString?: string) => {
    if (!acceptString) return undefined
    
    const acceptObject: Record<string, string[]> = {}
    
    // Handle common file extensions
    const extensions = acceptString.split(',').map(ext => ext.trim())
    
    extensions.forEach(ext => {
      switch (ext.toLowerCase()) {
        case '.pdf':
          acceptObject['application/pdf'] = ['.pdf']
          break
        case '.doc':
          acceptObject['application/msword'] = ['.doc']
          break
        case '.docx':
          acceptObject['application/vnd.openxmlformats-officedocument.wordprocessingml.document'] = ['.docx']
          break
        case '.txt':
          acceptObject['text/plain'] = ['.txt']
          break
        default:
          // Handle MIME types or other extensions
          if (ext.startsWith('.')) {
            acceptObject['*/*'] = acceptObject['*/*'] || []
            acceptObject['*/*'].push(ext)
          }
      }
    })
    
    return acceptObject
  }

  const validateFile = (file: File): string | null => {
    // Check file size
    if (file.size > maxSize) {
      return `File "${file.name}" is too large. Maximum size is ${Math.round(maxSize / 1024 / 1024)}MB`
    }

    // Check file type if accept is specified
    if (accept) {
      const allowedExtensions = accept.toLowerCase().split(',').map(ext => ext.trim())
      const fileExtension = '.' + file.name.toLowerCase().split('.').pop()
      const isValidExtension = allowedExtensions.includes(fileExtension)
      
      if (!isValidExtension) {
        return `Invalid file type for "${file.name}". Allowed types: ${allowedExtensions.join(', ')}`
      }
    }

    // Check for empty files
    if (file.size === 0) {
      return `File "${file.name}" is empty`
    }

    // Additional validation for very small files
    if (file.size < 1024) { // Less than 1KB
      return `File "${file.name}" seems too small to contain meaningful content`
    }

    return null
  }

  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: any[]) => {
      if (disabled) {
        toast.error("File upload is currently disabled")
        return
      }

      // Handle rejected files
      if (rejectedFiles.length > 0) {
        const rejection = rejectedFiles[0]
        const error = rejection.errors[0]
        
        let errorMessage = "File upload failed"
        
        if (error.code === "file-too-large") {
          errorMessage = `File is too large. Maximum size is ${Math.round(maxSize / 1024 / 1024)}MB`
        } else if (error.code === "file-invalid-type") {
          errorMessage = "Invalid file type"
        } else if (error.code === "too-many-files") {
          errorMessage = "Please upload only one file at a time"
        } else {
          errorMessage = error.message || "File upload failed"
        }
        
        toast.error(errorMessage)
        return
      }

      // Handle accepted files
      if (acceptedFiles.length > 0) {
        const file = acceptedFiles[0]
        
        // Additional client-side validation
        const validationError = validateFile(file)
        if (validationError) {
          toast.error(validationError)
          return
        }

        try {
          onUpload(file)
        } catch (error) {
          console.error('File upload error:', error)
          toast.error("Failed to process the uploaded file")
        }
      }
    },
    [onUpload, maxSize, disabled, accept],
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: getAcceptObject(accept),
    maxSize,
    multiple: false,
    disabled,
    noClick: disabled,
    noKeyboard: disabled,
  })

  const getDropzoneClassName = () => {
    let classes = className
    
    if (disabled) {
      classes += " opacity-50 cursor-not-allowed"
    } else if (isDragReject) {
      classes += " border-red-300 bg-red-50 dark:border-red-600 dark:bg-red-900/20"
    } else if (isDragActive) {
      classes += " border-primary bg-primary/5 dark:bg-primary/10"
    }
    
    return classes
  }

  return (
    <div 
      {...getRootProps()} 
      className={getDropzoneClassName()}
      style={{ outline: 'none' }}
    >
      <input {...getInputProps()} />
      {children}
    </div>
  )
}