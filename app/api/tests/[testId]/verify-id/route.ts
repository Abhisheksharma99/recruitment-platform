import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { writeFile } from 'fs/promises'
import { join } from 'path'

export async function POST(request: NextRequest, { params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params
  
  try {
    const formData = await request.formData()
    const idPhoto = formData.get('idPhoto') as File
    
    if (!idPhoto) {
      return NextResponse.json({ error: "ID photo is required" }, { status: 400 })
    }

    // Verify test exists
    const testResult = await executeQuery(`
      SELECT uuid, candidate_name, candidate_email
      FROM test_assignments 
      WHERE uuid = $1 AND status IN ('assigned', 'pending', 'in_progress')
    `, [testId])

    if (testResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Test not found" 
      }, { status: 404 })
    }

    // Save ID photo to uploads directory
    const bytes = await idPhoto.arrayBuffer()
    const buffer = Buffer.from(bytes)
    
    const uploadDir = join(process.cwd(), 'uploads', 'id-verifications')
    const filename = `${testId}-${Date.now()}.jpg`
    const filepath = join(uploadDir, filename)
    
    // Create directory if it doesn't exist
    await writeFile(filepath, buffer).catch(() => {
      // Create directory and try again
      const fs = require('fs')
      fs.mkdirSync(uploadDir, { recursive: true })
      return writeFile(filepath, buffer)
    })

    // Update test assignment with ID verification info
    await executeQuery(`
      UPDATE test_assignments 
      SET test_metadata = COALESCE(test_metadata, '{}'::jsonb) || jsonb_build_object(
        'idVerified', true,
        'idVerifiedAt', CURRENT_TIMESTAMP::text,
        'idPhotoPath', $2::text
      )
      WHERE uuid = $1
    `, [testId, filename])

    return NextResponse.json({ 
      message: "ID verification completed successfully",
      verified: true
    })

  } catch (error) {
    console.error("Error processing ID verification:", error)
    return NextResponse.json({ error: "Failed to process ID verification" }, { status: 500 })
  }
}