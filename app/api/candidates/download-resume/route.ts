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
    const filename = searchParams.get('filename') || 'resume.pdf'

    if (!resumeUrl) {
      return NextResponse.json({ error: "Resume URL is required" }, { status: 400 })
    }

    // Check if this is a Cloudinary URL
    if (resumeUrl.includes('cloudinary.com')) {
      console.log('=== Cloudinary Download Processing ===')
      console.log('Original URL:', resumeUrl)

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
        return NextResponse.json({
          error: `Cloudinary returned ${response.status}`,
          url: resumeUrl,
          details: errorText
        }, { status: 502 })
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