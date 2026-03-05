// app/api/candidates/upload/route.ts
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { v4 as uuidv4 } from 'uuid'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { requireFeature } from "@/lib/subscription-guard"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'upload',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    console.log('=== CSV Upload API Started ===')
    
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has permission to upload candidates
    if (user.role !== "admin" && user.role !== "recruiter" && user.role !== "super_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check feature access for bulk operations (enterprise only)
    const featureDenied = await requireFeature(user.tenantId, "bulk_operations")
    if (featureDenied) return featureDenied

    const formData = await request.formData()
    const file = formData.get('file') as File
    const useAI = formData.get('useAI') === 'true'

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validate file type
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ]
    
    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(csv|xls|xlsx)$/i)) {
      return NextResponse.json({ 
        error: "Invalid file type. Please upload CSV or Excel files only." 
      }, { status: 400 })
    }

    // Check file size (max 10MB)
    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      return NextResponse.json({ 
        error: "File size too large. Maximum size is 10MB." 
      }, { status: 400 })
    }

    // Create upload job record
    const jobId = uuidv4()
    const fileBuffer = Buffer.from(await file.arrayBuffer())
    
    // Store the upload job
    await executeQuery(`
      INSERT INTO candidate_upload_jobs (
        id, user_id, tenant_id, filename, file_size, use_ai, status, 
        total_records, processed_records, successful_records, failed_records,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    `, [
      jobId,
      user.id,
      user.tenantId,
      file.name,
      file.size,
      useAI,
      'queued',
      0, 0, 0, 0,
      new Date().toISOString(),
      new Date().toISOString()
    ])

    // Start async processing (don't await)
    processCSVFile(jobId, fileBuffer, file.name, user, useAI).catch(error => {
      console.error(`Failed to process CSV job ${jobId}:`, error)
      // Update job status to failed
      executeQuery(`
        UPDATE candidate_upload_jobs
        SET status = 'failed', error_message = $1, updated_at = $2
        WHERE id = $3
      `, [error.message, new Date().toISOString(), jobId])
    })

    // Consume tokens for successful operation
    await consumeTokens(tokenUsage || 0, {
      operationType: 'upload',
      success: true
    })

    return NextResponse.json({
      success: true,
      message: "File upload started. Processing in background.",
      jobId,
      estimatedTime: "2-5 minutes"
    })

  } catch (error) {
    console.error('CSV Upload API Error:', error)
    return NextResponse.json({ 
      error: "Failed to start file upload",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}

// Async function to process CSV file
async function processCSVFile(
  jobId: string, 
  fileBuffer: Buffer, 
  filename: string, 
  user: any, 
  useAI: boolean
) {
  try {
    console.log(`Starting CSV processing for job ${jobId}`)
    
    // Update status to processing
    await executeQuery(`
      UPDATE candidate_upload_jobs 
      SET status = 'processing', updated_at = $1
      WHERE id = $2
    `, [new Date().toISOString(), jobId])

    // Parse CSV/Excel file
    const records = await parseFile(fileBuffer, filename)
    
    // Update total records count
    await executeQuery(`
      UPDATE candidate_upload_jobs 
      SET total_records = $1, updated_at = $2
      WHERE id = $3
    `, [records.length, new Date().toISOString(), jobId])

    // Map and normalize data
    const mappedData = useAI 
      ? await aiMapCandidateData(records, user.tenantId)
      : await mapCandidateData(records)

    let successCount = 0
    let failCount = 0
    const errors: any[] = []

    // Process candidates in batches
    const batchSize = 10
    for (let i = 0; i < mappedData.length; i += batchSize) {
      const batch = mappedData.slice(i, i + batchSize)
      
      for (const candidateData of batch) {
        try {
          // Validate and insert candidate
          await insertCandidate(candidateData, user)
          successCount++
        } catch (error) {
          failCount++
          errors.push({
            row: i + batch.indexOf(candidateData) + 2, // +2 for header and 0-index
            data: candidateData,
            error: (error as Error).message
          })
          console.error(`Failed to insert candidate:`, error)
        }

        // Update progress
        const processedCount = successCount + failCount
        await executeQuery(`
          UPDATE candidate_upload_jobs 
          SET processed_records = $1, successful_records = $2, 
              failed_records = $3, updated_at = $4
          WHERE id = $5
        `, [processedCount, successCount, failCount, new Date().toISOString(), jobId])
      }

      // Small delay between batches to prevent overwhelming the database
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    // Store errors if any
    if (errors.length > 0) {
      await executeQuery(`
        UPDATE candidate_upload_jobs 
        SET errors = $1, updated_at = $2
        WHERE id = $3
      `, [JSON.stringify(errors), new Date().toISOString(), jobId])
    }

    // Update final status
    const finalStatus = failCount === 0 ? 'completed' : 'completed_with_errors'
    await executeQuery(`
      UPDATE candidate_upload_jobs 
      SET status = $1, completed_at = $2, updated_at = $3
      WHERE id = $4
    `, [finalStatus, new Date().toISOString(), new Date().toISOString(), jobId])

    console.log(`CSV processing completed for job ${jobId}: ${successCount} success, ${failCount} failed`)

  } catch (error) {
    console.error(`CSV processing failed for job ${jobId}:`, error)
    
    await executeQuery(`
      UPDATE candidate_upload_jobs 
      SET status = 'failed', error_message = $1, updated_at = $2
      WHERE id = $3
    `, [(error as Error).message, new Date().toISOString(), jobId])
  }
}

// Parse CSV/Excel file
async function parseFile(fileBuffer: Buffer, filename: string): Promise<any[]> {
  const Papa = await import('papaparse')
  
  if (filename.toLowerCase().endsWith('.csv')) {
    // Parse CSV
    const csvText = fileBuffer.toString('utf-8')
    const result = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header: string) => header.trim()
    })
    
    if (result.errors.length > 0) {
      throw new Error(`CSV parsing error: ${result.errors[0].message}`)
    }
    
    return result.data as any[]
  } else {
    // Parse Excel (would need xlsx library)
    throw new Error("Excel file parsing not implemented yet. Please use CSV format.")
  }
}

// Map CSV data to candidate schema
async function mapCandidateData(records: any[]): Promise<any[]> {
  return records.map((record, index) => {
    // Define common field mappings
    const fieldMappings = {
      name: ['name', 'full_name', 'candidate_name', 'first_name', 'fname'],
      email: ['email', 'email_address', 'e_mail'],
      phone: ['phone', 'mobile', 'contact', 'phone_number', 'mobile_number'],
      location: ['location', 'city', 'address', 'current_location'],
      experience: ['experience', 'years_experience', 'total_experience', 'exp'],
      skills: ['skills', 'technologies', 'tech_skills', 'programming_languages'],
      resume_url: ['resume', 'resume_url', 'cv', 'cv_url'],
      linkedin_url: ['linkedin', 'linkedin_url', 'linkedin_profile'],
      github_url: ['github', 'github_url', 'github_profile'],
      portfolio_url: ['portfolio', 'portfolio_url', 'website']
    }

    const mappedData: any = {}
    
    // Map fields
    Object.keys(fieldMappings).forEach(dbField => {
      const possibleKeys = fieldMappings[dbField as keyof typeof fieldMappings]
      const value = possibleKeys.find(key => 
        Object.keys(record).some(recordKey => 
          recordKey.toLowerCase().replace(/[^a-z0-9]/g, '') === key.replace(/[^a-z0-9]/g, '')
        )
      )
      
      if (value) {
        const recordKey = Object.keys(record).find(key => 
          key.toLowerCase().replace(/[^a-z0-9]/g, '') === value.replace(/[^a-z0-9]/g, '')
        )
        if (recordKey && record[recordKey]) {
          mappedData[dbField] = record[recordKey].trim()
        }
      }
    })

    // Validate required fields
    if (!mappedData.name && !mappedData.email) {
      throw new Error(`Row ${index + 2}: Name or email is required`)
    }

    // Process skills (convert comma-separated to array)
    if (mappedData.skills) {
      mappedData.skills = mappedData.skills
        .split(/[,;|]/)
        .map((skill: string) => skill.trim())
        .filter((skill: string) => skill.length > 0)
    }

    // Process experience (extract numbers)
    if (mappedData.experience) {
      const expMatch = mappedData.experience.toString().match(/\d+/)
      mappedData.experience = expMatch ? parseInt(expMatch[0]) : 0
    }

    return mappedData
  })
}

// AI-powered data mapping using Gemini
async function aiMapCandidateData(records: any[], tenantId: string): Promise<any[]> {
  if (!process.env.GEMINI_API_KEY) {
    console.warn("Gemini API key not found, falling back to standard mapping")
    return mapCandidateData(records)
  }

  try {
    // Take first few records as sample for AI analysis
    const sampleRecords = records.slice(0, 3)
    const headers = Object.keys(sampleRecords[0] || {})

    const prompt = `
You are a data mapping expert. I have CSV data with the following headers:
${headers.join(', ')}

Sample data:
${JSON.stringify(sampleRecords, null, 2)}

I need to map this data to a candidate database with these fields:
- name (required): Full name
- email (required): Email address  
- phone: Phone number
- location: Current location/city
- experience: Years of experience (integer)
- skills: Array of skills/technologies
- resume_url: Resume/CV URL
- linkedin_url: LinkedIn profile URL
- github_url: GitHub profile URL
- portfolio_url: Portfolio website URL

Please provide a JSON mapping object that maps the CSV headers to our database fields. Only include mappings where you're confident about the match.

Example response format:
{
  "mappings": {
    "csv_header_1": "db_field_1",
    "csv_header_2": "db_field_2"
  },
  "transformations": {
    "db_field": "description of any data transformation needed"
  }
}
`

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }]
      })
    })

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`)
    }

    const aiResult = await response.json()
    const aiText = aiResult.candidates[0]?.content?.parts[0]?.text

    if (!aiText) {
      throw new Error("No response from Gemini API")
    }

    // Parse AI response
    const aiMapping = JSON.parse(aiText.replace(/```json\n?|\n?```/g, ''))
    
    // Apply AI mapping to all records
    return records.map((record, index) => {
      const mappedData: any = {}
      
      Object.entries(aiMapping.mappings).forEach(([csvHeader, dbField]) => {
        if (record[csvHeader]) {
          mappedData[dbField] = record[csvHeader].trim()
        }
      })

      // Apply transformations
      if (aiMapping.transformations) {
        // Process skills
        if (mappedData.skills && aiMapping.transformations.skills) {
          mappedData.skills = mappedData.skills
            .split(/[,;|]/)
            .map((skill: string) => skill.trim())
            .filter((skill: string) => skill.length > 0)
        }

        // Process experience
        if (mappedData.experience && aiMapping.transformations.experience) {
          const expMatch = mappedData.experience.toString().match(/\d+/)
          mappedData.experience = expMatch ? parseInt(expMatch[0]) : 0
        }
      }

      // Validate required fields
      if (!mappedData.name && !mappedData.email) {
        throw new Error(`Row ${index + 2}: Name or email is required`)
      }

      return mappedData
    })

  } catch (error) {
    console.error("AI mapping failed, falling back to standard mapping:", error)
    return mapCandidateData(records)
  }
}

// Insert candidate into database
async function insertCandidate(candidateData: any, user: any) {
  // Check for duplicate email
  if (candidateData.email) {
    const existing = await executeQuery(
      'SELECT id FROM candidates WHERE LOWER(email) = LOWER($1) AND tenant_id = $2',
      [candidateData.email, user.tenantId]
    )
    
    if (existing.rows.length > 0) {
      throw new Error(`Candidate with email ${candidateData.email} already exists`)
    }
  }

  // Generate candidate ID
  const candidateId = `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

  // Insert candidate
  await executeQuery(`
    INSERT INTO candidates (
      id, user_id, tenant_id, email, name, phone, location, experience, 
      skills, resume_url, linkedin_url, github_url, portfolio_url, 
      created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
  `, [
    candidateId,
    null, // user_id (will be set when candidate creates account)
    user.tenantId,
    candidateData.email || null,
    candidateData.name || 'Unknown',
    candidateData.phone || null,
    candidateData.location || null,
    candidateData.experience || 0,
    candidateData.skills ? JSON.stringify(candidateData.skills) : null,
    candidateData.resume_url || null,
    candidateData.linkedin_url || null,
    candidateData.github_url || null,
    candidateData.portfolio_url || null,
    new Date().toISOString(),
    new Date().toISOString()
  ])

  // Log activity
  await executeQuery(`
    INSERT INTO candidate_activity_log (
      candidate_id, actor_id, action, details, created_at
    ) VALUES ($1, $2, $3, $4, $5)
  `, [
    candidateId,
    user.id,
    'candidate_imported',
    JSON.stringify({ source: 'csv_upload', original_data: candidateData }),
    new Date().toISOString()
  ])

  return candidateId
}