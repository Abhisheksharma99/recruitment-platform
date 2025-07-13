"use client"

import type React from "react"

import { useCallback } from "react"
import { useDropzone } from "react-dropzone"
import { toast } from "sonner"

interface FileUploadProps {
  onUpload: (file: File) => void
  accept?: string
  maxSize?: number
  children: React.ReactNode
}

export function FileUpload({ onUpload, accept, maxSize = 5 * 1024 * 1024, children }: FileUploadProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[], rejectedFiles: any[]) => {
      if (rejectedFiles.length > 0) {
        const error = rejectedFiles[0].errors[0]
        if (error.code === "file-too-large") {
          toast.error(`File is too large. Maximum size is ${Math.round(maxSize / 1024 / 1024)}MB`)
        } else if (error.code === "file-invalid-type") {
          toast.error("Invalid file type")
        } else {
          toast.error("File upload failed")
        }
        return
      }

      if (acceptedFiles.length > 0) {
        onUpload(acceptedFiles[0])
      }
    },
    [onUpload, maxSize],
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: accept ? { [accept]: [] } : undefined,
    maxSize,
    multiple: false,
  })

  return (
    <div {...getRootProps()} className={isDragActive ? "drag-over" : ""}>
      <input {...getInputProps()} />
      {children}
    </div>
  )
}
