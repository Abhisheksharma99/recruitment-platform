// app/api/candidates/[id]/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import cloudinaryUploader from "@/lib/cloudinary-upload"

// Helper function to extract public_id from Cloudinary URL
// For raw resources, the extension is part of the public_id
function extractCloudinaryPublicId(url: string): string | null {
  try {
    if (!url.includes('cloudinary.com')) {
      return null
    }

    const urlObj = new URL(url)
    const pathParts = urlObj.pathname.split('/')

    // Find the 'upload' part and get everything after it
    const uploadIndex = pathParts.findIndex(part => part === 'upload')
    if (uploadIndex === -1) {
      return null
    }

    let remainingParts = pathParts.slice(uploadIndex + 1)

    // Skip version number if present (starts with 'v' followed by digits)
    if (remainingParts.length > 0 && /^v\d+$/.test(remainingParts[0])) {
      remainingParts = remainingParts.slice(1)
    }

    // Join the remaining parts - keep extension for raw resources
    const publicIdWithExtension = remainingParts.join('/')

    return publicIdWithExtension || null
  } catch (error) {
    console.error('Error extracting public_id from URL:', url, error)
    return null
  }
}

export async function GET(
  request: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    console.log(`=== Candidate Detail API GET Started for ID: ${id} ===`)
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (user.role !== "recruiter" && user.role !== "admin" && user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    console.log(`Fetching candidate ${id} for user: ${user.email} with role: ${user.role}`)

    // Get candidate detailed information from candidates table
    let candidateQuery = `
      SELECT
        c.id,
        c.user_id as "userId",
        c.email,
        c.name,
        c.phone,
        c.location,
        c.experience,
        c.skills,
        c.resume_url as "resumeUrl",
        c.linkedin_url as "linkedinUrl",
        c.github_url as "githubUrl",
        c.portfolio_url as "portfolioUrl",
        c.summary,
        c.education,
        c.availability,
        c.notes,
        -- Recruiter-focused fields
        c.current_ctc as "currentCtc",
        c.current_ctc_currency as "currentCtcCurrency",
        c.expected_ctc as "expectedCtc",
        c.expected_ctc_currency as "expectedCtcCurrency",
        c.salary_negotiable as "salaryNegotiable",
        c.notice_period as "noticePeriod",
        c.notice_period_negotiable as "noticePeriodNegotiable",
        c.earliest_joining_date as "earliestJoiningDate",
        c.current_company as "currentCompany",
        c.current_designation as "currentDesignation",
        c.total_experience_years as "totalExperienceYears",
        c.relevant_experience_years as "relevantExperienceYears",
        c.current_location as "currentLocation",
        c.preferred_locations as "preferredLocations",
        c.willing_to_relocate as "willingToRelocate",
        c.work_mode_preference as "workModePreference",
        c.work_authorization as "workAuthorization",
        c.visa_status as "visaStatus",
        c.requires_sponsorship as "requiresSponsorship",
        c.highest_education as "highestEducation",
        c.specialization,
        c.source,
        c.referral_name as "referralName",
        c.availability_for_interview as "availabilityForInterview",
        c.created_at as "createdAt",
        c.updated_at as "updatedAt",
        -- Get user info
        u.status as "userStatus",
        u.last_login as "lastActive",
        -- Starred status (simplified)
        false as "starred",
        -- Simple status indicator instead of rating
        'active' as "status_indicator"
      FROM candidates c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.id = $1
    `

    const queryParams = [id]

    // Role-based access control - same as candidates list
    if (user.role === "recruiter") {
      candidateQuery += ` AND c.tenant_id = $2`
      queryParams.push(user.tenantId)
    } else if (user.role === "admin") {
      candidateQuery += ` AND c.tenant_id = $2`
      queryParams.push(user.tenantId)
    }

    const candidateResult = await executeQuery(candidateQuery, queryParams)

    if (candidateResult.rows.length === 0) {
      return NextResponse.json({ error: "Candidate not found or access denied" }, { status: 404 })
    }

    const candidate = candidateResult.rows[0]

    // Get applications with detailed job information
    const applicationsResult = await executeQuery(`
      SELECT 
        a.id,
        a.job_id as "jobId",
        a.status,
        a.applied_at as "appliedDate",
        a.updated_at as "lastUpdate",
        j.title as "jobTitle",
        j.description as "jobDescription",
        j.location as "jobLocation",
        c.name as "companyName"
      FROM applications a
      LEFT JOIN jobs j ON a.job_id = j.id
      LEFT JOIN companies c ON j.company_id = c.id
      WHERE a.candidate_id = $1
      ORDER BY a.applied_at DESC
    `, [id])

    // Get assigned tests (if table exists)
    let testsResult
    try {
      testsResult = await executeQuery(`
        SELECT 
          id,
          type as "testType",
          difficulty,
          role,
          status,
          score,
          created_at as "assignedDate",
          expires_at as "dueDate",
          completed_at as "completedDate",
          duration
        FROM test_assignments
        WHERE candidate_id = $1
        ORDER BY created_at DESC
      `, [id])
    } catch (error) {
      console.log('test_assignments table does not exist, skipping')
      testsResult = { rows: [] }
    }

    // Get interview history (if table exists)
    let interviewsResult
    try {
      interviewsResult = await executeQuery(`
        SELECT 
          i.id,
          i.type as "interviewType",
          i.scheduled_at as "scheduledDate",
          i.status,
          i.feedback,
          j.title as "jobTitle",
          u.name as "interviewerName"
        FROM interviews i
        LEFT JOIN jobs j ON i.job_id = j.id
        LEFT JOIN users u ON i.interviewer_id = u.id
        WHERE i.candidate_id = $1
        ORDER BY i.scheduled_at DESC
      `, [id])
    } catch (error) {
      console.log('interviews table does not exist, skipping')
      interviewsResult = { rows: [] }
    }

    // Get notes about this candidate (if table exists)
    let notesResult
    try {
      notesResult = await executeQuery(`
        SELECT 
          n.id,
          n.content,
          n.created_at as "createdDate",
          u.name as "authorName",
          n.is_private as "isPrivate"
        FROM candidate_notes n
        LEFT JOIN users u ON n.author_id = u.id
        WHERE n.candidate_id = $1
        ORDER BY n.created_at DESC
      `, [id])
    } catch (error) {
      console.log('candidate_notes table does not exist, skipping')
      notesResult = { rows: [] }
    }

    // Helper function to safely parse JSON
    const safeJsonParse = (value: any) => {
      if (!value) return []
      if (Array.isArray(value)) return value
      if (typeof value === 'string') {
        try {
          return JSON.parse(value)
        } catch (e) {
          console.error('JSON parse error for value:', value, e)
          return []
        }
      }
      return []
    }

    // Get latest application status
    const latestApplication = applicationsResult.rows[0]
    const applicationStatus = latestApplication?.status || 'new'

    const candidateProfile = {
      id: candidate.id,
      userId: candidate.userId,
      name: candidate.name || 'Unknown',
      email: candidate.email || '',
      phone: candidate.phone || '',
      location: candidate.location || 'Not specified',
      title: candidate.experience ? `${candidate.experience} years experience` : 'Entry Level',
      experience: candidate.experience ? `${candidate.experience} years` : '0 years',
      skills: safeJsonParse(candidate.skills),
      education: candidate.education || 'Not specified',
      status: applicationStatus,
      // Removed rating field completely
      lastActive: candidate.lastActive || candidate.createdAt,
      starred: false, // Simplified - no longer query database for this
      summary: candidate.summary || `Professional with ${candidate.experience || 0} years of experience${candidate.location ? ` based in ${candidate.location}` : ''}.`,
      availability: candidate.availability || 'Available',
      salaryExpectation: 'Negotiable', // Could be enhanced with a dedicated field
      resumeUrl: candidate.resumeUrl || null,
      linkedinUrl: candidate.linkedinUrl || null,
      githubUrl: candidate.githubUrl || null,
      portfolioUrl: candidate.portfolioUrl || null,
      profilePicture: candidate.profilePicture || null,
      notes: candidate.notes || (notesResult.rows.length > 0 ? notesResult.rows[0].content : ''),
      // Recruiter-focused fields
      currentCtc: candidate.currentCtc || null,
      currentCtcCurrency: candidate.currentCtcCurrency || 'USD',
      expectedCtc: candidate.expectedCtc || null,
      expectedCtcCurrency: candidate.expectedCtcCurrency || 'USD',
      salaryNegotiable: candidate.salaryNegotiable !== null ? candidate.salaryNegotiable : true,
      noticePeriod: candidate.noticePeriod || 0,
      noticePeriodNegotiable: candidate.noticePeriodNegotiable || false,
      earliestJoiningDate: candidate.earliestJoiningDate || null,
      currentCompany: candidate.currentCompany || null,
      currentDesignation: candidate.currentDesignation || null,
      totalExperienceYears: candidate.totalExperienceYears || 0,
      relevantExperienceYears: candidate.relevantExperienceYears || 0,
      currentLocation: candidate.currentLocation || null,
      preferredLocations: safeJsonParse(candidate.preferredLocations),
      willingToRelocate: candidate.willingToRelocate || false,
      workModePreference: candidate.workModePreference || 'hybrid',
      workAuthorization: candidate.workAuthorization || null,
      visaStatus: candidate.visaStatus || null,
      requiresSponsorship: candidate.requiresSponsorship || false,
      highestEducation: candidate.highestEducation || null,
      specialization: candidate.specialization || null,
      source: candidate.source || null,
      referralName: candidate.referralName || null,
      availabilityForInterview: candidate.availabilityForInterview || null,
      
      // Detailed information arrays
      applications: applicationsResult.rows.map(app => ({
        id: app.id,
        jobId: app.jobId,
        jobTitle: app.jobTitle || 'Unknown Job',
        companyName: app.companyName || 'Unknown Company',
        companyLogo: app.companyLogo,
        status: app.status,
        appliedDate: app.appliedDate,
        lastUpdate: app.lastUpdate,
        jobDescription: app.jobDescription,
        jobLocation: app.jobLocation,
        stage: app.status // For compatibility
      })),
      
      appliedJobs: applicationsResult.rows.map(app => app.jobTitle).filter(Boolean),
      
      // Interview history for the modal
      interviewHistory: interviewsResult.rows.map(interview => ({
        id: interview.id,
        date: interview.scheduledDate,
        type: interview.interviewType,
        interviewer: interview.interviewerName || 'Unknown',
        feedback: interview.feedback || '',
        rating: interview.rating || 0,
        status: interview.status,
        jobTitle: interview.jobTitle
      })),
      
      // Application history for the modal  
      applicationHistory: applicationsResult.rows.map(app => ({
        id: app.id,
        jobTitle: app.jobTitle || 'Unknown Job',
        appliedDate: app.appliedDate,
        status: app.status,
        stage: app.status
      })),
      
      assignedTests: testsResult.rows.map(test => ({
        id: test.id,
        testType: test.testType,
        difficulty: test.difficulty,
        role: test.role,
        status: test.status,
        score: test.score,
        assignedDate: test.assignedDate,
        dueDate: test.dueDate,
        completedDate: test.completedDate,
        duration: test.duration
      })),
      
      // Original interviews array for backward compatibility
      interviews: interviewsResult.rows.map(interview => ({
        id: interview.id,
        interviewType: interview.interviewType,
        scheduledDate: interview.scheduledDate,
        status: interview.status,
        feedback: interview.feedback,
        rating: interview.rating,
        jobTitle: interview.jobTitle,
        interviewerName: interview.interviewerName
      })),
      
      // Notes array (keeping both formats for compatibility)
      notesArray: notesResult.rows.map(note => ({
        id: note.id,
        content: note.content,
        createdDate: note.createdDate,
        authorName: note.authorName,
        isPrivate: note.isPrivate
      }))
    }

    console.log(`Successfully fetched detailed profile for candidate: ${id}`)

    return NextResponse.json(candidateProfile)

  } catch (error) {
    console.error('=== Candidate Detail API Error ===')
    const dbError = error as Error
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    return NextResponse.json({ 
      error: "Failed to fetch candidate profile",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}

// PUT endpoint to update candidate information
export async function PUT(
  request: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.role !== "recruiter" && user.role !== "admin" && user.role !== "super_admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const updateData = await request.json()
    const { id: candidateId } = await params

    // Check if candidate exists and user has access
    let checkQuery = `
      SELECT c.id FROM candidates c 
      WHERE c.id = $1
    `
    const checkParams = [candidateId]

    if (user.role === "recruiter") {
      checkQuery += ` AND c.tenant_id = $2`
      checkParams.push(user.tenantId)
    } else if (user.role === "admin") {
      checkQuery += ` AND c.tenant_id = $2`
      checkParams.push(user.tenantId)
    }

    const checkResult = await executeQuery(checkQuery, checkParams)
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Candidate not found or access denied" }, { status: 404 })
    }

    // Build update query dynamically
    const updateFields: string[] = []
    const updateValues: any[] = []
    let paramIndex = 1

    const allowedFields = [
      'name', 'email', 'phone', 'location', 'experience', 'skills',
      'resume_url', 'linkedin_url', 'github_url', 'portfolio_url',
      'summary', 'education', 'availability', 'notes',
      // Recruiter-focused fields
      'current_ctc', 'current_ctc_currency', 'expected_ctc', 'expected_ctc_currency',
      'salary_negotiable', 'notice_period', 'notice_period_negotiable',
      'earliest_joining_date', 'current_company', 'current_designation',
      'total_experience_years', 'relevant_experience_years', 'current_location',
      'preferred_locations', 'willing_to_relocate', 'work_mode_preference',
      'work_authorization', 'visa_status', 'requires_sponsorship',
      'highest_education', 'specialization', 'source', 'referral_name',
      'availability_for_interview'
    ]

    for (const [key, value] of Object.entries(updateData)) {
      // Convert camelCase to snake_case for database fields
      const dbKey = key === 'resumeUrl' ? 'resume_url' :
                   key === 'linkedinUrl' ? 'linkedin_url' :
                   key === 'githubUrl' ? 'github_url' :
                   key === 'portfolioUrl' ? 'portfolio_url' :
                   key === 'currentCtc' ? 'current_ctc' :
                   key === 'currentCtcCurrency' ? 'current_ctc_currency' :
                   key === 'expectedCtc' ? 'expected_ctc' :
                   key === 'expectedCtcCurrency' ? 'expected_ctc_currency' :
                   key === 'salaryNegotiable' ? 'salary_negotiable' :
                   key === 'noticePeriod' ? 'notice_period' :
                   key === 'noticePeriodNegotiable' ? 'notice_period_negotiable' :
                   key === 'earliestJoiningDate' ? 'earliest_joining_date' :
                   key === 'currentCompany' ? 'current_company' :
                   key === 'currentDesignation' ? 'current_designation' :
                   key === 'totalExperienceYears' ? 'total_experience_years' :
                   key === 'relevantExperienceYears' ? 'relevant_experience_years' :
                   key === 'currentLocation' ? 'current_location' :
                   key === 'preferredLocations' ? 'preferred_locations' :
                   key === 'willingToRelocate' ? 'willing_to_relocate' :
                   key === 'workModePreference' ? 'work_mode_preference' :
                   key === 'workAuthorization' ? 'work_authorization' :
                   key === 'visaStatus' ? 'visa_status' :
                   key === 'requiresSponsorship' ? 'requires_sponsorship' :
                   key === 'highestEducation' ? 'highest_education' :
                   key === 'availabilityForInterview' ? 'availability_for_interview' : key

      if (allowedFields.includes(dbKey) && value !== undefined) {
        updateFields.push(`${dbKey} = $${paramIndex}`)

        if (dbKey === 'skills' || dbKey === 'preferred_locations') {
          // Handle JSON fields
          updateValues.push(value ? JSON.stringify(value) : null)
        } else if (dbKey === 'experience') {
          // Ensure experience is stored as integer
          updateValues.push(parseInt(value) || 0)
        } else if (dbKey === 'current_ctc' || dbKey === 'expected_ctc') {
          // Handle decimal fields
          updateValues.push(value ? parseFloat(value) : null)
        } else if (dbKey === 'total_experience_years' || dbKey === 'relevant_experience_years') {
          // Handle decimal fields for experience
          updateValues.push(value ? parseFloat(value) : 0)
        } else if (dbKey === 'notice_period') {
          // Handle integer fields
          updateValues.push(value ? parseInt(value) : 0)
        } else if (dbKey === 'salary_negotiable' || dbKey === 'notice_period_negotiable' ||
                   dbKey === 'willing_to_relocate' || dbKey === 'requires_sponsorship') {
          // Handle boolean fields
          updateValues.push(Boolean(value))
        } else {
          updateValues.push(value)
        }
        paramIndex++
      }
    }

    if (updateFields.length === 0) {
      return NextResponse.json({ 
        error: "No valid fields to update" 
      }, { status: 400 })
    }

    updateFields.push(`updated_at = $${paramIndex}`)
    updateValues.push(new Date().toISOString())
    updateValues.push(candidateId)

    const query = `
      UPDATE candidates
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex + 1}
      RETURNING id, name, email, phone, location, experience, skills,
                resume_url as "resumeUrl", linkedin_url as "linkedinUrl",
                github_url as "githubUrl", portfolio_url as "portfolioUrl",
                summary, education, availability, notes,
                current_ctc as "currentCtc", current_ctc_currency as "currentCtcCurrency",
                expected_ctc as "expectedCtc", expected_ctc_currency as "expectedCtcCurrency",
                salary_negotiable as "salaryNegotiable", notice_period as "noticePeriod",
                notice_period_negotiable as "noticePeriodNegotiable",
                earliest_joining_date as "earliestJoiningDate",
                current_company as "currentCompany", current_designation as "currentDesignation",
                total_experience_years as "totalExperienceYears",
                relevant_experience_years as "relevantExperienceYears",
                current_location as "currentLocation", preferred_locations as "preferredLocations",
                willing_to_relocate as "willingToRelocate",
                work_mode_preference as "workModePreference",
                work_authorization as "workAuthorization", visa_status as "visaStatus",
                requires_sponsorship as "requiresSponsorship",
                highest_education as "highestEducation", specialization,
                source, referral_name as "referralName",
                availability_for_interview as "availabilityForInterview",
                updated_at
    `

    const result = await executeQuery(query, updateValues)
    
    console.log(`Successfully updated candidate: ${candidateId}`)
    return NextResponse.json({
      success: true,
      message: "Candidate updated successfully",
      candidate: result.rows[0]
    })

  } catch (error) {
    console.error('Update candidate error:', error)
    return NextResponse.json({ 
      error: "Failed to update candidate",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// DELETE endpoint to delete candidate with selective deletion options
export async function DELETE(
  request: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || !['admin', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized - Only admins can delete candidates" }, { status: 401 })
    }

    const { id: candidateId } = await params
    
    // Parse deletion options from request body
    const body = await request.json().catch(() => ({}))
    const options = body.options || {
      candidateProfile: true,
      applications: true,
      interviewHistory: true,
      notes: true,
      documents: true
    }

    // Check if candidate exists and user has access
    let checkQuery = `
      SELECT c.id, c.name, c.email, c.resume_url FROM candidates c 
      WHERE c.id = $1
    `
    const checkParams = [candidateId]

    if (user.role === "admin") {
      checkQuery += ` AND c.tenant_id = $2`
      checkParams.push(user.tenantId)
    }

    const checkResult = await executeQuery(checkQuery, checkParams)
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: "Candidate not found or access denied" }, { status: 404 })
    }

    const candidate = checkResult.rows[0]
    const deletionResults = []

    try {
      console.log(`Starting selective deletion for candidate: ${candidateId}`, options)

      // Delete applications if requested
      if (options.applications) {
        try {
          const applicationResult = await executeQuery(`
            DELETE FROM applications WHERE candidate_id = $1
          `, [candidateId])
          deletionResults.push(`Deleted ${applicationResult.rowCount || 0} application records`)
        } catch (error) {
          console.log('Applications table deletion skipped:', (error as Error).message)
        }
      }

      // Delete interview history if requested  
      if (options.interviewHistory) {
        try {
          const interviewResult = await executeQuery(`
            DELETE FROM interviews WHERE candidate_id = $1
          `, [candidateId])
          deletionResults.push(`Deleted ${interviewResult.rowCount || 0} interview records`)
        } catch (error) {
          console.log('Interview history deletion skipped:', (error as Error).message)
        }
      }

      // Delete notes if requested
      if (options.notes) {
        try {
          const notesResult = await executeQuery(`
            DELETE FROM candidate_notes WHERE candidate_id = $1
          `, [candidateId])
          deletionResults.push(`Deleted ${notesResult.rowCount || 0} note records`)
        } catch (error) {
          console.log('Notes deletion skipped:', (error as Error).message)
        }
      }

      // Delete documents/files if requested (including actual file deletion from Cloudinary)
      if (options.documents && candidate.resume_url) {
        try {
          // Extract public_id from Cloudinary URL and delete the actual file
          const publicId = extractCloudinaryPublicId(candidate.resume_url)
          if (publicId) {
            console.log(`Attempting to delete file from Cloudinary with public_id: ${publicId}`)
            const cloudinaryDeleteSuccess = await cloudinaryUploader.deleteFile(publicId)
            if (cloudinaryDeleteSuccess) {
              console.log(`Successfully deleted file from Cloudinary: ${publicId}`)
              deletionResults.push('Deleted document from Cloudinary storage')
            } else {
              console.log(`Failed to delete file from Cloudinary: ${publicId}`)
              deletionResults.push('Warning: Failed to delete document from Cloudinary storage')
            }
          } else {
            console.log(`Could not extract public_id from URL: ${candidate.resume_url}`)
            deletionResults.push('Warning: Could not extract file ID from document URL')
          }

          // Clear the URL reference from database
          await executeQuery(`
            UPDATE candidates 
            SET resume_url = NULL, updated_at = $2 
            WHERE id = $1
          `, [candidateId, new Date().toISOString()])
          deletionResults.push('Cleared document references from database')
        } catch (error) {
          console.error('Document deletion failed:', error)
          deletionResults.push(`Error during document deletion: ${error instanceof Error ? error.message : 'Unknown error'}`)
        }
      }

      // Delete test assignments if requested (may not exist)
      if (options.candidateProfile) {
        try {
          const testResult = await executeQuery(`
            DELETE FROM test_assignments WHERE candidate_id = $1
          `, [candidateId])
          deletionResults.push(`Deleted ${testResult.rowCount || 0} test assignment records`)
        } catch (error) {
          console.log('Test assignments deletion skipped:', (error as Error).message)
        }
      }

      // Finally, delete candidate profile if requested
      if (options.candidateProfile) {
        const deleteResult = await executeQuery(`
          DELETE FROM candidates WHERE id = $1
          RETURNING id, name
        `, [candidateId])

        if (deleteResult.rows.length === 0) {
          return NextResponse.json({ error: "Candidate profile not found" }, { status: 404 })
        }

        const deletedCandidate = deleteResult.rows[0]
        deletionResults.push(`Deleted candidate profile: ${deletedCandidate.name}`)
        
        console.log(`Successfully completed selective deletion for: ${candidateId}`)

        return NextResponse.json({
          success: true,
          message: `Candidate deletion completed successfully`,
          deletedId: candidateId,
          deletionSummary: deletionResults
        })
      } else {
        // If profile wasn't deleted, just return success for other operations
        console.log(`Completed selective data deletion (profile preserved) for: ${candidateId}`)
        
        return NextResponse.json({
          success: true,
          message: `Selected candidate data deleted successfully`,
          candidateId: candidateId,
          deletionSummary: deletionResults
        })
      }

    } catch (dbError: any) {
      console.error('Database deletion error:', dbError)
      
      // If it's a foreign key constraint error, provide helpful message
      if (dbError.code === '23503') {
        return NextResponse.json({ 
          error: "Cannot delete some data because of related records. Try deselecting some options.",
          code: "FOREIGN_KEY_CONSTRAINT",
          details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
        }, { status: 409 })
      }
      
      throw dbError
    }

  } catch (error) {
    console.error('Delete candidate error:', error)
    return NextResponse.json({ 
      error: "Failed to delete candidate data",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}