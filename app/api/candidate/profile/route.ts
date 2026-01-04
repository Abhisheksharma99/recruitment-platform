import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import cloudinaryUploader from "@/lib/cloudinary-upload"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "candidate") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get candidate profile from candidates table
    let candidateResult = await executeQuery(`
      SELECT
        c.id, c.user_id as "userId", c.email, c.name, c.phone,
        c.location, c.experience, c.skills, c.resume_url as "resumeUrl",
        c.resume_file_id as "resumeFileId",
        c.linkedin_url as "linkedinUrl", c.github_url as "githubUrl",
        c.portfolio_url as "portfolioUrl", c.created_at as "createdAt",
        c.updated_at as "updatedAt", c.ai_analysis as "aiAnalysis",
        c.analysis_generated_at as "analysisGeneratedAt",
        u.status as "userStatus", u.last_login as "lastLogin"
      FROM candidates c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE u.id = $1
    `, [user.id])

    let profile = null
    let profileCompletion = 0

    // If no candidate profile exists, create one with basic user info
    if (candidateResult.rows.length === 0) {
      const userResult = await executeQuery(`
        SELECT id, email, name FROM users WHERE id = $1
      `, [user.id])

      if (userResult.rows.length > 0) {
        const userData = userResult.rows[0]

        // Generate unique candidate ID
        const candidateId = `candidate_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

        // Create candidate profile
        const createResult = await executeQuery(`
          INSERT INTO candidates (
            id, user_id, email, name, tenant_id, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          RETURNING
            id, user_id as "userId", email, name, phone,
            location, experience, skills, resume_url as "resumeUrl",
            resume_file_id as "resumeFileId",
            linkedin_url as "linkedinUrl", github_url as "githubUrl",
            portfolio_url as "portfolioUrl", created_at as "createdAt",
            updated_at as "updatedAt"
        `, [candidateId, user.id, userData.email, userData.name, user.tenantId])

        profile = createResult.rows[0]
      }
    } else {
      profile = candidateResult.rows[0]
    }

    if (profile) {
      // Calculate profile completion
      const fields = [
        profile.name,
        profile.email,
        profile.phone,
        profile.location,
        profile.skills,
        profile.experience,
        profile.resumeUrl,
      ]
      const completedFields = fields.filter(f => f && f !== null && f !== '').length
      profileCompletion = Math.round((completedFields / fields.length) * 100)
    }

    // Get applications with job details
    const applicationsResult = await executeQuery(`
      SELECT
        a.id, a.job_id as "jobId", a.status, a.applied_at as "appliedAt",
        a.updated_at as "updatedAt", a.cover_letter as "coverLetter",
        j.title as "jobTitle", j.department, j.location as "jobLocation",
        c.name as "companyName"
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN companies c ON j.company_id = c.id
      WHERE a.candidate_id = $1
      ORDER BY a.applied_at DESC
      LIMIT 20
    `, [profile?.id || null])

    // Get assigned tests
    const testsResult = await executeQuery(`
      SELECT
        id, uuid, type, difficulty, role, status,
        created_at as "createdAt", expires_at as "expiresAt",
        duration, score, completed_at as "completedAt"
      FROM test_assignments
      WHERE candidate_id = $1
      ORDER BY created_at DESC
      LIMIT 10
    `, [profile?.id || null])

    // Get available jobs count
    const jobsCount = await executeQuery(`
      SELECT COUNT(*) as count
      FROM jobs
      WHERE status = 'active'
    `)

    return NextResponse.json({
      profile,
      profileCompletion,
      applications: applicationsResult.rows,
      assignedTests: testsResult.rows,
      stats: {
        totalApplications: applicationsResult.rows.length,
        pendingTests: testsResult.rows.filter(t => t.status === 'pending').length,
        completedTests: testsResult.rows.filter(t => t.status === 'completed').length,
        availableJobs: parseInt(jobsCount.rows[0]?.count || '0')
      }
    })
  } catch (error) {
    console.error("Candidate profile fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "candidate") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const updates = await request.json()

    // Build update query dynamically based on provided fields
    const allowedFields = ['name', 'phone', 'location', 'experience', 'skills', 'linkedin_url', 'github_url', 'portfolio_url', 'resume_url', 'resume_file_id']
    const updateFields: string[] = []
    const values: any[] = []
    let paramIndex = 1

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        const dbField = field === 'linkedin_url' ? 'linkedin_url' :
                       field === 'github_url' ? 'github_url' :
                       field === 'portfolio_url' ? 'portfolio_url' :
                       field === 'resume_url' ? 'resume_url' :
                       field === 'resume_file_id' ? 'resume_file_id' : field

        let value = updates[field]

        // Handle experience as integer
        if (field === 'experience') {
          value = value ? parseInt(value) : null
        }

        // Handle skills as JSONB
        if (field === 'skills') {
          value = typeof value === 'string' ? value : JSON.stringify(value)
        }

        updateFields.push(`${dbField} = $${paramIndex}`)
        values.push(value)
        paramIndex++
      }
    }

    if (updateFields.length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 })
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`)
    values.push(user.id)

    const result = await executeQuery(`
      UPDATE candidates
      SET ${updateFields.join(', ')}
      WHERE user_id = $${paramIndex}
      RETURNING *
    `, values)

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      profile: result.rows[0]
    })
  } catch (error) {
    console.error("Candidate profile update error:", error)
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 })
  }
}

// Upload resume
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "candidate") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('resume') as File
    const action = formData.get('action') as string

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validate file
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(pdf|doc|docx|txt)$/i)) {
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 })
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 400 })
    }

    // Get current profile to check for existing resume
    const profileResult = await executeQuery(`
      SELECT id, resume_file_id as "resumeFileId"
      FROM candidates
      WHERE user_id = $1
    `, [user.id])

    if (profileResult.rows.length === 0) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 })
    }

    const profile = profileResult.rows[0]

    // Delete old resume from Cloudinary if it exists
    if (profile.resumeFileId && action === 'replace') {
      try {
        await cloudinaryUploader.deleteFile(profile.resumeFileId)
      } catch (error) {
        console.error('Failed to delete old resume:', error)
        // Continue anyway - better to have duplicate than fail upload
      }
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const fileBuffer = Buffer.from(bytes)

    // Upload to Cloudinary
    const uploadResult = await cloudinaryUploader.uploadResume(fileBuffer, file.name)

    // Update profile with new resume URL and file ID
    await executeQuery(`
      UPDATE candidates
      SET resume_url = $1, resume_file_id = $2, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $3
    `, [uploadResult.url, uploadResult.fileId, user.id])

    return NextResponse.json({
      success: true,
      url: uploadResult.url,
      fileId: uploadResult.fileId,
      filename: uploadResult.filename
    })
  } catch (error) {
    console.error("Resume upload error:", error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Failed to upload resume"
    }, { status: 500 })
  }
}

// Delete resume
export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || user.role !== "candidate") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get current resume file ID
    const profileResult = await executeQuery(`
      SELECT resume_file_id as "resumeFileId"
      FROM candidates
      WHERE user_id = $1
    `, [user.id])

    if (profileResult.rows.length === 0 || !profileResult.rows[0].resumeFileId) {
      return NextResponse.json({ error: "No resume to delete" }, { status: 404 })
    }

    const resumeFileId = profileResult.rows[0].resumeFileId

    // Delete from Cloudinary
    const deleted = await cloudinaryUploader.deleteFile(resumeFileId)

    if (deleted) {
      // Clear resume URL and file ID from database
      await executeQuery(`
        UPDATE candidates
        SET resume_url = NULL, resume_file_id = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
      `, [user.id])

      return NextResponse.json({ success: true })
    } else {
      return NextResponse.json({ error: "Failed to delete resume from storage" }, { status: 500 })
    }
  } catch (error) {
    console.error("Resume delete error:", error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Failed to delete resume"
    }, { status: 500 })
  }
}
