import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { v2 as cloudinary } from 'cloudinary'

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !['admin', 'recruiter', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const resumeUrl = searchParams.get('url')

    if (!resumeUrl) {
      return NextResponse.json({ error: "Resume URL is required" }, { status: 400 })
    }

    // Check if this is a Cloudinary URL
    if (resumeUrl.includes('cloudinary.com')) {
      try {
        // Extract the public_id from the Cloudinary URL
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
        
        console.log('Original URL:', resumeUrl)
        console.log('Path parts:', pathParts)
        console.log('Remaining parts after upload:', remainingParts)
        console.log('Public ID with extension:', publicIdWithExtension)
        console.log('Extracted public_id for preview:', publicId)
        
        // Configure cloudinary
        cloudinary.config({
          cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
          api_key: process.env.CLOUDINARY_API_KEY!,
          api_secret: process.env.CLOUDINARY_API_SECRET!,
          secure: true
        })
        
        // Get the Cloudinary URL for viewing (not downloading)
        const viewUrl = cloudinary.url(publicId, {
          resource_type: 'raw'
        })
        
        console.log('Generated view URL:', viewUrl)
        
        // Fetch the file from Cloudinary
        const response = await fetch(viewUrl)
        console.log('Cloudinary response status:', response.status)
        console.log('Cloudinary response headers:', Object.fromEntries(response.headers.entries()))
        
        if (!response.ok) {
          throw new Error(`Failed to fetch file from Cloudinary: ${response.status} ${response.statusText}`)
        }

        const buffer = await response.arrayBuffer()
        console.log('File size:', buffer.byteLength, 'bytes')
        
        // Determine content type based on file extension from public ID
        const ext = publicIdWithExtension.toLowerCase().split('.').pop() || 'pdf'
        let contentType = 'application/pdf' // Default to PDF
        
        console.log('Detected extension:', ext)
        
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
        
        console.log('Using content type:', contentType)
        
        // Return the file with appropriate headers for inline viewing
        return new NextResponse(buffer, {
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': 'inline', // This makes it display in browser instead of downloading
            'Content-Length': buffer.byteLength.toString(),
            'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
          },
        })
      } catch (urlError) {
        console.error('Error parsing Cloudinary URL:', urlError)
        return NextResponse.json({ error: "Invalid Cloudinary URL" }, { status: 400 })
      }
    } else {
      // For non-Cloudinary URLs, fetch and return with inline headers
      const response = await fetch(resumeUrl)
      if (!response.ok) {
        throw new Error('Failed to fetch resume')
      }

      const buffer = await response.arrayBuffer()
      
      return new NextResponse(buffer, {
        headers: {
          'Content-Type': 'application/pdf', // Assume PDF for legacy URLs
          'Content-Disposition': 'inline',
          'Content-Length': buffer.byteLength.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      })
    }
  } catch (error) {
    console.error('Resume view error:', error)
    return NextResponse.json({ 
      error: error instanceof Error ? error.message : 'Failed to view resume' 
    }, { status: 500 })
  }
}