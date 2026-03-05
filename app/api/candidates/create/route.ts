import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'create',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      name,
      email,
      phone,
      location,
      experience,
      skills,
      resumeUrl,
      linkedinUrl,
      githubUrl,
      portfolioUrl,
      // New recruiter-focused fields
      currentCtc,
      currentCtcCurrency,
      expectedCtc,
      expectedCtcCurrency,
      salaryNegotiable,
      noticePeriod,
      noticePeriodNegotiable,
      earliestJoiningDate,
      currentCompany,
      currentDesignation,
      totalExperienceYears,
      relevantExperienceYears,
      currentLocation,
      preferredLocations,
      willingToRelocate,
      workModePreference,
      workAuthorization,
      visaStatus,
      requiresSponsorship,
      highestEducation,
      specialization,
      source,
      referralName,
      availabilityForInterview,
      notes
    } = body

    // Process skills - handle both arrays and comma-separated strings
    let processedSkills = []
    if (skills) {
      if (Array.isArray(skills)) {
        processedSkills = skills
      } else if (typeof skills === 'string') {
        processedSkills = skills.split(',').map(s => s.trim()).filter(s => s.length > 0)
      }
    }

    // Validate required fields
    if (!name || !email) {
      return NextResponse.json({
        error: "Name and email are required"
      }, { status: 400 })
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({
        error: "Please enter a valid email address"
      }, { status: 400 })
    }

    // Validate phone if provided
    if (phone && !/^[\+]?[\d\s\-\(\)]+$/.test(phone)) {
      return NextResponse.json({
        error: "Please enter a valid phone number"
      }, { status: 400 })
    }

    // Validate experience
    const expValue = parseInt(experience) || 0
    if (expValue < 0 || expValue > 50) {
      return NextResponse.json({
        error: "Experience must be between 0 and 50 years"
      }, { status: 400 })
    }

    // Check if candidate with this email already exists in the tenant
    const existingCandidate = await executeQuery(
      `SELECT id FROM candidates WHERE email = $1 AND tenant_id = $2`,
      [email, user.tenantId]
    )

    if (existingCandidate.rows.length > 0) {
      return NextResponse.json({
        error: "A candidate with this email already exists"
      }, { status: 409 })
    }

    // Generate candidate ID
    const candidateId = `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    // Create the candidate
    const result = await executeQuery(`
      INSERT INTO candidates (
        id, user_id, tenant_id, name, email, phone, location, experience,
        skills, resume_url, linkedin_url, github_url, portfolio_url,
        current_ctc, current_ctc_currency, expected_ctc, expected_ctc_currency,
        salary_negotiable, notice_period, notice_period_negotiable,
        earliest_joining_date, current_company, current_designation,
        total_experience_years, relevant_experience_years, current_location,
        preferred_locations, willing_to_relocate, work_mode_preference,
        work_authorization, visa_status, requires_sponsorship,
        highest_education, specialization, source, referral_name,
        availability_for_interview, notes,
        created_at, updated_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25,
        $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      RETURNING *
    `, [
      candidateId,
      null, // user_id is null for manually created candidates
      user.tenantId,
      name.trim(),
      email.toLowerCase().trim(),
      phone || null,
      location || null,
      expValue,
      processedSkills && processedSkills.length > 0 ? JSON.stringify(processedSkills) : null,
      resumeUrl || null,
      linkedinUrl || null,
      githubUrl || null,
      portfolioUrl || null,
      currentCtc ? parseFloat(currentCtc) : null,
      currentCtcCurrency || 'USD',
      expectedCtc ? parseFloat(expectedCtc) : null,
      expectedCtcCurrency || 'USD',
      salaryNegotiable !== undefined ? salaryNegotiable : true,
      noticePeriod ? parseInt(noticePeriod) : 0,
      noticePeriodNegotiable || false,
      earliestJoiningDate || null,
      currentCompany || null,
      currentDesignation || null,
      totalExperienceYears || 0,
      relevantExperienceYears || 0,
      currentLocation || null,
      preferredLocations && preferredLocations.length > 0 ? JSON.stringify(preferredLocations) : null,
      willingToRelocate || false,
      workModePreference || 'hybrid',
      workAuthorization || null,
      visaStatus || null,
      requiresSponsorship || false,
      highestEducation || null,
      specialization || null,
      source || null,
      referralName || null,
      availabilityForInterview || null,
      notes || null
    ])

    const newCandidate = result.rows[0]

    // Return the created candidate
    return NextResponse.json({
      success: true,
      message: "Candidate created successfully",
      candidate: {
        id: newCandidate.id,
        name: newCandidate.name,
        email: newCandidate.email,
        phone: newCandidate.phone,
        location: newCandidate.location,
        experience: newCandidate.experience,
        skills: processedSkills,
        resumeUrl: newCandidate.resume_url,
        linkedinUrl: newCandidate.linkedin_url,
        githubUrl: newCandidate.github_url,
        portfolioUrl: newCandidate.portfolio_url,
        createdAt: newCandidate.created_at,
        updatedAt: newCandidate.updated_at
      }
    })

  } catch (error) {
    console.error("Candidate creation error:", error)
    
    // Handle database constraint errors
    if (error instanceof Error) {
      if (error.message.includes('unique constraint') || error.message.includes('duplicate key')) {
        return NextResponse.json({
          error: "A candidate with this email already exists"
        }, { status: 409 })
      }
    }
    
    // Consume tokens for failed operation
    await consumeTokens(0, {
      operationType: 'create',
      success: false
    })

    return NextResponse.json({
      error: error instanceof Error ? error.message : "Failed to create candidate"
    }, { status: 500 })
  }
}