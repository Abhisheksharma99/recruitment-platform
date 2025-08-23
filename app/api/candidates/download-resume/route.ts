import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import cloudinaryUploader from '@/lib/cloudinary-upload'
import { v2 as cloudinary } from 'cloudinary'

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !['admin', 'recruiter', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const resumeUrl = searchParams.get('url')
    const filename = searchParams.get('filename') || 'resume.pdf'

    if (!resumeUrl) {
      return NextResponse.json({ error: "Resume URL is required" }, { status: 400 })
    }

    // Check if this is a Cloudinary URL
    if (resumeUrl.includes('cloudinary.com')) {
      try {
        // Extract the public_id from the Cloudinary URL
        // Format: https://res.cloudinary.com/{cloud_name}/raw/upload/v{version}/{public_id}.{extension}
        const url = new URL(resumeUrl)
        const pathParts = url.pathname.split('/')
        
        // Find the upload segment and get everything after it
        const uploadIndex = pathParts.indexOf('upload')
        if (uploadIndex === -1 || uploadIndex + 1 >= pathParts.length) {
          return NextResponse.json({ error: "Invalid Cloudinary URL format" }, { status: 400 })
        }
        
        // Get everything after 'upload', skip version if present
        let remainingParts = pathParts.slice(uploadIndex + 1)
        if (remainingParts[0] && remainingParts[0].startsWith('v')) {
          remainingParts = remainingParts.slice(1) // Skip version
        }
        
        // Join the remaining parts and remove extension to get public_id
        const publicIdWithExtension = remainingParts.join('/')
        const publicId = publicIdWithExtension.replace(/\.[^/.]+$/, '') // Remove extension
        
        console.log('Extracted public_id:', publicId)
        
        // Configure cloudinary
        cloudinary.config({
          cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
          api_key: process.env.CLOUDINARY_API_KEY!,
          api_secret: process.env.CLOUDINARY_API_SECRET!,
          secure: true
        })
        
        // Get the Cloudinary URL without forcing download first
        const cloudinaryUrl = cloudinary.url(publicId, {
          resource_type: 'raw'
        })
        
        console.log('Fetching from Cloudinary URL:', cloudinaryUrl)
        
        // Fetch the file from Cloudinary
        const response = await fetch(cloudinaryUrl)
        if (!response.ok) {
          throw new Error(`Failed to fetch file from Cloudinary: ${response.statusText}`)
        }

        const buffer = await response.arrayBuffer()
        
        // Determine content type based on filename extension
        const ext = filename.toLowerCase().split('.').pop() || 'pdf'
        let contentType = 'application/octet-stream'
        
        switch (ext) {
          case 'pdf':
            contentType = 'application/pdf'
            break
          case 'doc':
            contentType = 'application/msword'
            break
          case 'docx':
            contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            break
          case 'txt':
            contentType = 'text/plain'
            break
        }
        
        return new NextResponse(buffer, {
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Content-Length': buffer.byteLength.toString(),
          },
        })
      } catch (urlError) {
        console.error('Error parsing Cloudinary URL:', urlError)
        return NextResponse.json({ error: "Invalid Cloudinary URL" }, { status: 400 })
      }
    } else {
      // For non-Cloudinary URLs, fetch and return with download headers
      const response = await fetch(resumeUrl)
      if (!response.ok) {
        throw new Error('Failed to fetch resume')
      }

      const buffer = await response.arrayBuffer()
      
      return new NextResponse(buffer, {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': buffer.byteLength.toString(),
        },
      })
    }
  } catch (error) {
    console.error('Resume download error:', error)
    return NextResponse.json({ 
      error: error instanceof Error ? error.message : 'Failed to download resume' 
    }, { status: 500 })
  }
}