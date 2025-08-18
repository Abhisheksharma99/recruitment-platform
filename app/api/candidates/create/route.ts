import { type NextRequest, NextResponse } from "next/server"
import { executeQuery, getClient } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    console.log('=== Create Individual Candidate API Started ===')
    
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check permissions - only admins and super_admins can create candidates individually
    if (!['admin', 'super_admin'].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    console.log(`Creating candidate for user: ${user.email} with role: ${user.role}`)

    const candidateData = await request.json()
    
    // Basic validation
    if (!candidateData.name?.trim()) {
      return NextResponse.json({ 
        error: "Name is required" 
      }, { status: 400 })
    }

    if (!candidateData.email?.trim()) {
      return NextResponse.json({ 
        error: "Email is required" 
      }, { status: 400 })
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(candidateData.email.trim())) {
      return NextResponse.json({ 
        error: "Invalid email format" 
      }, { status: 400 })
    }

    // Determine tenant ID
    let tenantId = user.tenantId
    
    if (!tenantId) {
      return NextResponse.json({ 
        error: "Tenant ID is required" 
      }, { status: 400 })
    }

    // Check for duplicate email within tenant
    const existingCandidate = await executeQuery(`
      SELECT id FROM candidates 
      WHERE LOWER(email) = LOWER($1) AND tenant_id = $2
    `, [candidateData.email.trim(), tenantId])
    
    if (existingCandidate.rows.length > 0) {
      return NextResponse.json({ 
        error: "A candidate with this email already exists",
        code: "DUPLICATE_EMAIL"
      }, { status: 409 })
    }

    // Generate candidate ID
    const candidateId = `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const currentTimestamp = new Date().toISOString()

    // Clean and prepare data
    const cleanData = {
      name: candidateData.name.trim(),
      email: candidateData.email.trim().toLowerCase(),
      phone: candidateData.phone?.trim() || null,
      location: candidateData.location?.trim() || null,
      experience: parseInt(candidateData.experience) || 0,
      skills: (() => {
        // Handle different skill input formats
        if (!candidateData.skills) return null;
        
        let skillsArray = [];
        
        if (Array.isArray(candidateData.skills)) {
          // Already an array
          skillsArray = candidateData.skills.filter(skill => skill && skill.trim());
        } else if (typeof candidateData.skills === 'string') {
          // String format - split by comma and clean up
          skillsArray = candidateData.skills
            .split(',')
            .map(skill => skill.trim())
            .filter(skill => skill.length > 0);
        }
        
        return skillsArray.length > 0 ? JSON.stringify(skillsArray) : null;
      })(),
      resumeUrl: candidateData.resumeUrl?.trim() || null,
      linkedinUrl: candidateData.linkedinUrl?.trim() || null,
      githubUrl: candidateData.githubUrl?.trim() || null,
      portfolioUrl: candidateData.portfolioUrl?.trim() || null
    }

    // Use transaction to ensure data consistency
    const client = await getClient()
    
    try {
      await client.query('BEGIN')
      
      // Insert candidate into database
      const insertResult = await client.query(`
        INSERT INTO candidates (
          id, user_id, tenant_id, email, name, phone, location, experience, 
          skills, resume_url, linkedin_url, github_url, portfolio_url, 
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING 
          id, email, name, phone, location, experience, skills,
          resume_url as "resumeUrl", linkedin_url as "linkedinUrl", 
          github_url as "githubUrl", portfolio_url as "portfolioUrl", 
          created_at as "createdAt", updated_at as "updatedAt"
      `, [
        candidateId,
        null, // user_id will be set when candidate creates account
        tenantId,
        cleanData.email,
        cleanData.name,
        cleanData.phone,
        cleanData.location,
        cleanData.experience,
        cleanData.skills,
        cleanData.resumeUrl,
        cleanData.linkedinUrl,
        cleanData.githubUrl,
        cleanData.portfolioUrl,
        currentTimestamp,
        currentTimestamp
      ])

      const newCandidate = insertResult.rows[0]
      
      // Debug logging
      console.log('Skills processing debug:')
      console.log('- Original candidateData.skills:', candidateData.skills)
      console.log('- Processed cleanData.skills:', cleanData.skills)
      console.log('- Database returned skills:', newCandidate.skills)

      // Parse skills back to array for response (do this before commit to catch any errors)
      const responseCandidate = {
        ...newCandidate,
        skills: (() => {
          if (!newCandidate.skills) return [];
          
          // If it's already an array (PostgreSQL auto-parsed JSON), return it
          if (Array.isArray(newCandidate.skills)) {
            return newCandidate.skills;
          }
          
          // If it's a string, try to parse it
          if (typeof newCandidate.skills === 'string') {
            try {
              // Try to parse as JSON first
              return JSON.parse(newCandidate.skills);
            } catch (error) {
              // If JSON parsing fails, assume it's a comma-separated string
              console.warn('Skills stored in non-JSON format, parsing as comma-separated string:', newCandidate.skills);
              return newCandidate.skills
                .split(',')
                .map(skill => skill.trim())
                .filter(skill => skill.length > 0);
            }
          }
          
          // Fallback to empty array
          console.warn('Unexpected skills format:', newCandidate.skills);
          return [];
        })()
      }

      // Commit the transaction only after successful processing
      await client.query('COMMIT')
      
      console.log(`Successfully created candidate: ${candidateId}`)

      return NextResponse.json({
        success: true,
        message: "Candidate created successfully",
        candidate: responseCandidate
      }, { status: 201 })
      
    } catch (transactionError) {
      // Rollback transaction on any error
      await client.query('ROLLBACK')
      throw transactionError
    } finally {
      // Always release the client back to the pool
      client.release()
    }

  } catch (error) {
    console.error('=== Create Candidate API Error ===')
    const dbError = error as any
    console.error('Error type:', dbError.constructor.name)
    console.error('Error message:', dbError.message)
    console.error('Stack trace:', dbError.stack)
    
    // Handle specific database errors
    if (dbError.code === '23505') { // Unique constraint violation
      return NextResponse.json({ 
        error: "A candidate with this information already exists",
        code: "DUPLICATE_CANDIDATE"
      }, { status: 409 })
    }
    
    if (dbError.code === '23503') { // Foreign key constraint violation
      return NextResponse.json({ 
        error: "Invalid reference data provided",
        code: "FOREIGN_KEY_ERROR"
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      error: "Failed to create candidate. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? dbError.message : undefined
    }, { status: 500 })
  }
}