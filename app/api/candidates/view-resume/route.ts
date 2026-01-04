import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'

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
      console.log('=== Cloudinary URL Processing ===')
      console.log('Original URL from query:', resumeUrl)

      // Use the original URL directly - it's already a valid Cloudinary URL
      let response: Response
      try {
        response = await fetch(resumeUrl)
        console.log('Cloudinary fetch status:', response.status)
      } catch (fetchError) {
        console.error('Failed to fetch from Cloudinary:', fetchError)
        return NextResponse.json({
          error: "Failed to fetch from Cloudinary",
          url: resumeUrl,
          details: fetchError instanceof Error ? fetchError.message : 'Unknown fetch error'
        }, { status: 500 })
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'No error body')
        console.error('Cloudinary returned error:', response.status, errorText)
        return NextResponse.json({
          error: `Cloudinary returned ${response.status}`,
          url: resumeUrl,
          details: errorText
        }, { status: 502 })
      }

      const buffer = await response.arrayBuffer()
      console.log('File size:', buffer.byteLength, 'bytes')

      // Try to determine content type from URL or response headers
      const cloudinaryContentType = response.headers.get('content-type')
      let contentType = cloudinaryContentType || 'application/pdf'

      // If Cloudinary returns octet-stream, try to detect from URL
      if (contentType === 'application/octet-stream' || contentType === 'binary/octet-stream') {
        // Extract extension from URL if present
        const urlPath = new URL(resumeUrl).pathname
        const ext = urlPath.toLowerCase().split('.').pop()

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
          default:
            // Default to PDF for resume files
            contentType = 'application/pdf'
        }
      }

      console.log('Serving file with content type:', contentType)

      // Return the file with appropriate headers for inline viewing
      return new NextResponse(buffer, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': 'inline',
          'Content-Length': buffer.byteLength.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      })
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