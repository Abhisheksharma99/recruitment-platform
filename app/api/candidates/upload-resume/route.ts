import { NextRequest, NextResponse } from 'next/server'
import formidable from 'formidable'
import fs from 'fs'
import path from 'path'
import cloudinaryUploader from '@/lib/cloudinary-upload'

const ALLOWED_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
]

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

interface UploadResponse {
  success: boolean
  url?: string
  filename?: string
  originalName?: string
  fileId?: string
  error?: string
}

export async function POST(req: NextRequest): Promise<NextResponse<UploadResponse>> {
  try {
    // Convert NextRequest to Node.js request for formidable
    const formData = await req.formData()
    const file = formData.get('resume') as File

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file uploaded' },
        { status: 400 }
      )
    }

    // Validate file type (check both MIME type and extension)
    const fileName = file.name.toLowerCase()
    const fileExtension = fileName.split('.').pop() || ''
    const allowedExtensions = ['pdf', 'doc', 'docx', 'txt']
    
    const isValidType = ALLOWED_TYPES.includes(file.type) || 
                       (file.type === 'application/octet-stream' && allowedExtensions.includes(fileExtension)) ||
                       allowedExtensions.includes(fileExtension)
    
    if (!isValidType) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid file type. Only PDF, DOC, DOCX, and TXT files are allowed.' 
        },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'File too large. Maximum size is 5MB.' 
        },
        { status: 400 }
      )
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const fileBuffer = Buffer.from(bytes)
    
    // Generate unique filename to avoid conflicts
    const timestamp = Date.now()
    const ext = path.extname(file.name)
    const baseName = path.basename(file.name, ext)
    const uniqueFilename = `${baseName}_${timestamp}${ext}`

    // Upload to Cloudinary
    const uploadResult = await cloudinaryUploader.uploadResume(fileBuffer, uniqueFilename)

    return NextResponse.json({
      success: true,
      url: uploadResult.url,
      filename: uniqueFilename,
      originalName: file.name,
      fileId: uploadResult.fileId
    })

  } catch (error) {
    console.error('Resume upload error:', error)
    
    // More specific error messages
    if (error instanceof Error) {
      if (error.message.includes('Failed to upload to Cloudinary')) {
        return NextResponse.json(
          { success: false, error: 'Cloudinary upload failed. Please check your configuration.' },
          { status: 500 }
        )
      }
      if (error.message.includes('link is not a function')) {
        return NextResponse.json(
          { success: false, error: 'File upload succeeded but failed to generate share link.' },
          { status: 500 }
        )
      }
    }
    
    const errorMessage = error instanceof Error ? error.message : 'Failed to upload resume'
    
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    )
  }
}