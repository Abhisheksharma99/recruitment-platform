import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"
import cloudinaryUploader from "@/lib/cloudinary-upload"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface TokenUsage {
  operation: string
  tokensUsed: number
  timestamp: string
  details: Record<string, any>
}

async function updateTenantTokenUsage(tenantId: string, tokensUsed: number, operation: string, details: Record<string, any>) {
  try {
    const result = await executeQuery(
      `SELECT ai_tokens FROM tenants WHERE id = $1`,
      [tenantId]
    )

    if (result.rows.length === 0) {
      throw new Error('Tenant not found')
    }

    const currentTokenData = result.rows[0].ai_tokens || {
      monthly_limit: 50000,
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    }

    const resetDate = new Date(currentTokenData.reset_date)
    const now = new Date()
    
    if (now >= resetDate) {
      currentTokenData.used_this_month = 0
      currentTokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
      currentTokenData.usage_history = currentTokenData.usage_history.slice(-50)
    }

    const newUsage: TokenUsage = {
      operation,
      tokensUsed,
      timestamp: new Date().toISOString(),
      details
    }

    currentTokenData.used_this_month += tokensUsed
    currentTokenData.usage_history = [...(currentTokenData.usage_history || []), newUsage].slice(-100)

    await executeQuery(
      `UPDATE tenants SET ai_tokens = $1 WHERE id = $2`,
      [JSON.stringify(currentTokenData), tenantId]
    )

    return {
      success: true,
      remainingTokens: currentTokenData.monthly_limit - currentTokenData.used_this_month,
      usedThisMonth: currentTokenData.used_this_month,
      monthlyLimit: currentTokenData.monthly_limit
    }
  } catch (error) {
    console.error('Error updating tenant token usage:', error)
    throw error
  }
}

async function getTenantTokenInfo(tenantId: string) {
  try {
    const result = await executeQuery(
      `SELECT ai_tokens FROM tenants WHERE id = $1`,
      [tenantId]
    )

    if (result.rows.length === 0) {
      throw new Error('Tenant not found')
    }

    const tokenData = result.rows[0].ai_tokens || {
      monthly_limit: 50000,
      used_this_month: 0,
      reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
      usage_history: []
    }

    const resetDate = new Date(tokenData.reset_date)
    const now = new Date()
    
    if (now >= resetDate) {
      tokenData.used_this_month = 0
      tokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
    }

    return {
      remainingTokens: tokenData.monthly_limit - tokenData.used_this_month,
      usedThisMonth: tokenData.used_this_month,
      monthlyLimit: tokenData.monthly_limit,
      resetDate: tokenData.reset_date
    }
  } catch (error) {
    console.error('Error getting tenant token info:', error)
    return {
      remainingTokens: 0,
      usedThisMonth: 0,
      monthlyLimit: 50000,
      resetDate: new Date().toISOString()
    }
  }
}

async function fileToGenerativePart(file: File) {
  const buffer = await file.arrayBuffer()
  const base64Data = Buffer.from(buffer).toString('base64')
  
  let mimeType = file.type
  if (!mimeType || mimeType === 'application/octet-stream') {
    const fileName = file.name.toLowerCase()
    if (fileName.endsWith('.pdf')) {
      mimeType = 'application/pdf'
    } else if (fileName.endsWith('.docx')) {
      mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    } else if (fileName.endsWith('.doc')) {
      mimeType = 'application/msword'
    } else if (fileName.endsWith('.txt')) {
      mimeType = 'text/plain'
    }
  }
  
  return {
    inlineData: {
      data: base64Data,
      mimeType: mimeType,
    },
  }
}

function createBulkResumeParsingPrompt(fileName: string) {
  return `You are a resume parser. Extract the following information from this resume (${fileName}) and return ONLY a valid JSON object with no additional text, explanation, or markdown formatting.

Return this exact JSON structure:
{
  "name": "candidate full name",
  "email": "email@example.com",
  "phone": "phone number",
  "location": "city, country",
  "experience": 5,
  "skills": ["skill1", "skill2", "skill3"],
  "education": "highest degree and institution",
  "linkedinUrl": "linkedin profile URL or empty string",
  "githubUrl": "github profile URL or empty string",
  "portfolioUrl": "portfolio website URL or empty string"
}

IMPORTANT:
- Return ONLY the JSON object, no other text
- Experience must be a number (years of experience)
- Skills must be an array of strings
- Use empty string "" for missing text fields
- Use empty array [] for missing skills
- Use 0 for missing experience
- Do not include markdown code blocks or any formatting
- Do not include any explanations before or after the JSON`
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'bulk-resume-upload',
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

    const formData = await request.formData()
    const files: File[] = []
    
    // Extract all resume files
    for (const [key, value] of formData.entries()) {
      if (key.startsWith('resume_') && value instanceof File) {
        files.push(value)
      }
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "No resume files found" }, { status: 400 })
    }

    if (files.length > 20) {
      return NextResponse.json({ error: "Too many files. Maximum is 20." }, { status: 400 })
    }

    // Validate file types and sizes
    const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    const allowedExtensions = ['pdf', 'doc', 'docx', 'txt']
    
    for (const file of files) {
      const fileName = file.name.toLowerCase()
      const fileExtension = fileName.split('.').pop() || ''
      
      // Check both MIME type and file extension for better validation
      const isValidType = allowedTypes.includes(file.type) || 
                         (file.type === 'application/octet-stream' && allowedExtensions.includes(fileExtension)) ||
                         allowedExtensions.includes(fileExtension)
      
      if (!isValidType) {
        return NextResponse.json({ 
          error: `Invalid file type for ${file.name}. Only PDF, DOC, DOCX, and TXT files are allowed.` 
        }, { status: 400 })
      }
      
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ 
          error: `File ${file.name} is too large. Maximum size is 10MB.` 
        }, { status: 400 })
      }
    }

    // Check tenant token balance
    const tokenInfo = await getTenantTokenInfo(user.tenantId)
    const estimatedTokensNeeded = files.length * 500 // 500 tokens per resume
    
    if (tokenInfo.remainingTokens < estimatedTokensNeeded) {
      return NextResponse.json({ 
        error: `Insufficient tokens for bulk resume processing. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenInfo.remainingTokens} remaining.`,
        tokenInfo,
        resetDate: tokenInfo.resetDate,
        estimatedTokensNeeded
      }, { status: 402 })
    }

    // Create streaming response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
          const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash",
            generationConfig: {
              temperature: 0,
              topP: 0.95,
              topK: 40,
              maxOutputTokens: 8192,
              responseMimeType: "application/json",
            }
          })

          let totalTokensUsed = 0
          let successfulCount = 0
          let failedCount = 0
          const startTime = Date.now()
          const results: any[] = []

          // Send initial progress
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'progress',
            data: {
              currentFile: 'Starting bulk resume processing...',
              currentFileIndex: 0,
              totalFiles: files.length,
              processed: 0,
              successful: 0,
              failed: 0,
              stage: 'Initializing',
              progress: 0
            }
          })}\n\n`))

          // Process each resume
          for (let i = 0; i < files.length; i++) {
            const file = files[i]
            const fileStartTime = Date.now()

            try {
              // Send progress update
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: file.name,
                  currentFileIndex: i,
                  totalFiles: files.length,
                  processed: i,
                  successful: successfulCount,
                  failed: failedCount,
                  stage: 'Parsing resume with AI...',
                  progress: Math.round((i / files.length) * 100)
                }
              })}\n\n`))

              // Convert file for AI processing
              const filePart = await fileToGenerativePart(file)
              const prompt = createBulkResumeParsingPrompt(file.name)

              // Parse resume with AI
              const result = await model.generateContent([
                { text: prompt },
                filePart
              ])

              const response = await result.response
              const text = response.text()

              // Estimate tokens used
              const promptTokens = Math.ceil(prompt.length / 4)
              const responseTokens = Math.ceil(text.length / 4)
              const fileTokens = Math.ceil(file.size / 4)
              const tokensForThisFile = promptTokens + responseTokens + Math.min(fileTokens, 1000)
              totalTokensUsed += tokensForThisFile

              // Parse AI response
              let jsonText = text.trim()

              // Log the raw response for debugging
              console.log(`AI Response length for ${file.name}:`, text.length)
              console.log(`AI Response for ${file.name}:`, jsonText.substring(0, 200) + '...')

              if (jsonText.startsWith('```json')) {
                jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
              } else if (jsonText.startsWith('```')) {
                jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
              }

              // Validate JSON before parsing
              if (!jsonText || jsonText.length < 10) {
                console.error(`Invalid AI response for ${file.name} - too short or empty:`, jsonText)
                throw new Error('AI returned an empty or invalid response for this resume')
              }

              let parsedData
              try {
                parsedData = JSON.parse(jsonText)
              } catch (parseError) {
                console.error(`Failed to parse AI response for ${file.name}:`, parseError)
                console.error(`Full JSON text that failed (length: ${jsonText.length}):`, jsonText)

                // Try to fix common JSON issues
                let fixedJson = jsonText
                // Add closing bracket if missing
                if (!fixedJson.endsWith('}')) {
                  // Count opening and closing braces
                  const openBraces = (fixedJson.match(/{/g) || []).length
                  const closeBraces = (fixedJson.match(/}/g) || []).length
                  const missingBraces = openBraces - closeBraces

                  // Try to close arrays and objects
                  if (fixedJson.includes('"skills": [') && !fixedJson.includes(']')) {
                    fixedJson = fixedJson.trim()
                    // Remove trailing comma if any
                    if (fixedJson.endsWith(',')) {
                      fixedJson = fixedJson.slice(0, -1)
                    }
                    // Add closing bracket for skills array
                    fixedJson += '\n  ]'
                  }

                  // Add missing closing braces
                  for (let i = 0; i < missingBraces; i++) {
                    fixedJson += '\n}'
                  }

                  console.log(`Attempting to fix truncated JSON...`)
                  try {
                    parsedData = JSON.parse(fixedJson)
                    console.log(`Successfully fixed and parsed JSON for ${file.name}`)
                  } catch (fixError) {
                    console.error(`Could not fix JSON:`, fixError)
                    throw new Error('Failed to parse resume data from AI response')
                  }
                } else {
                  throw new Error('Failed to parse resume data from AI response')
                }
              }

              // Helper function to validate and clean URLs
              const cleanUrl = (url: string | null): string | null => {
                if (!url || url === 'null' || url.trim() === '') return null
                const cleaned = url.trim()
                // Check if it looks like a valid URL
                try {
                  new URL(cleaned.startsWith('http') ? cleaned : `https://${cleaned}`)
                  return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`
                } catch {
                  return null
                }
              }

              // Clean and validate the parsed data
              const candidateData = {
                name: parsedData.name || 'Unknown',
                email: parsedData.email || '',
                phone: parsedData.phone || '',
                location: parsedData.location || '',
                experience: Math.max(0, Math.min(50, parseInt(parsedData.experience) || 0)),
                skills: Array.isArray(parsedData.skills) ? parsedData.skills.slice(0, 20) : [],
                education: parsedData.education || 'Not specified',
                linkedinUrl: cleanUrl(parsedData.linkedinUrl),
                githubUrl: cleanUrl(parsedData.githubUrl),
                portfolioUrl: cleanUrl(parsedData.portfolioUrl),
                originalFileName: file.name,
                fileSize: file.size,
                processingTime: (Date.now() - fileStartTime) / 1000
              }

              // Upload resume to Cloudinary and create candidate if data is valid
              // Be more lenient with validation - allow candidates with name only if email is missing
              if (candidateData.name && candidateData.name !== 'Unknown' && candidateData.name.trim().length > 1) {
                try {
                  console.log(`Processing candidate: ${candidateData.name} (${candidateData.email})`)
                  
                  // Upload to Cloudinary
                  const buffer = Buffer.from(await file.arrayBuffer())
                  const timestamp = Date.now()
                  const ext = file.name.split('.').pop() || 'pdf'
                  const filename = `${candidateData.name.replace(/\s+/g, '_')}_${timestamp}.${ext}`
                  
                  console.log(`Uploading file to Cloudinary: ${filename}`)
                  const uploadResult = await cloudinaryUploader.uploadResume(buffer, filename)
                  candidateData.resumeUrl = uploadResult.url
                  console.log(`File uploaded successfully: ${uploadResult.url}`)

                  // Check for existing candidate with same email in tenant (only if email exists)
                  let existingCandidate = { rows: [] }
                  if (candidateData.email && candidateData.email.trim()) {
                    console.log(`Checking for existing candidate with email: ${candidateData.email}`)
                    existingCandidate = await executeQuery(
                      `SELECT id FROM candidates WHERE email = $1 AND tenant_id = $2`,
                      [candidateData.email.toLowerCase().trim(), user.tenantId]
                    )
                  }

                  if (existingCandidate.rows.length > 0) {
                    console.log(`Candidate already exists: ${candidateData.email}`)
                    candidateData.success = false
                    candidateData.error = 'Candidate with this email already exists'
                    failedCount++
                  } else {
                    // Generate candidate ID
                    const candidateId = `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
                    console.log(`Creating new candidate with ID: ${candidateId}`)

                    // Create candidate in database
                    const candidateResult = await executeQuery(`
                      INSERT INTO candidates (
                        id, user_id, tenant_id, name, email, phone, location, experience,
                        skills, resume_url, linkedin_url, github_url, portfolio_url,
                        created_at, updated_at
                      )
                      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                      RETURNING id
                    `, [
                      candidateId,
                      null, // user_id is null for AI-created candidates
                      user.tenantId,
                      candidateData.name.trim(),
                      candidateData.email ? candidateData.email.toLowerCase().trim() : null,
                      candidateData.phone || null,
                      candidateData.location || null,
                      candidateData.experience,
                      JSON.stringify(candidateData.skills),
                      candidateData.resumeUrl,
                      candidateData.linkedinUrl,
                      candidateData.githubUrl,
                      candidateData.portfolioUrl
                    ])

                    console.log(`Candidate created successfully: ${candidateId}`)
                    candidateData.id = candidateId
                    candidateData.success = true
                    successfulCount++
                  }

                } catch (dbError) {
                  console.error(`Database error for ${file.name}:`, dbError)
                  candidateData.success = false
                  candidateData.error = `Database error: ${dbError instanceof Error ? dbError.message : 'Unknown error'}`
                  failedCount++
                }
              } else {
                candidateData.success = false
                candidateData.error = 'Missing required information (name or email)'
                failedCount++
              }

              results.push(candidateData)

            } catch (error) {
              console.error(`Error processing ${file.name}:`, error)
              
              const failedResult = {
                originalFileName: file.name,
                fileSize: file.size,
                processingTime: (Date.now() - fileStartTime) / 1000,
                success: false,
                error: error instanceof Error ? error.message : 'Processing failed'
              }
              
              results.push(failedResult)
              failedCount++
            }

            // Send updated progress
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'progress',
              data: {
                currentFile: file.name,
                currentFileIndex: i + 1,
                totalFiles: files.length,
                processed: i + 1,
                successful: successfulCount,
                failed: failedCount,
                stage: `Completed ${file.name}`,
                progress: Math.round(((i + 1) / files.length) * 100)
              }
            })}\n\n`))
          }

          // Update token usage
          try {
            await updateTenantTokenUsage(
              user.tenantId!,
              totalTokensUsed,
              'bulk_resume_processing',
              {
                totalResumes: files.length,
                successfulCount,
                failedCount,
                processingTime: (Date.now() - startTime) / 1000
              }
            )
          } catch (tokenError) {
            console.error('Error updating token usage:', tokenError)
          }

          // Send final result
          const finalResult = {
            success: true,
            totalFiles: files.length,
            successfulCount,
            failedCount,
            results,
            processingTime: (Date.now() - startTime) / 1000,
            tokensUsed: totalTokensUsed
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'complete',
            data: finalResult
          })}\n\n`))

        } catch (error) {
          console.error('Bulk resume processing error:', error)
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: error instanceof Error ? error.message : 'Bulk processing failed'
          })}\n\n`))
        } finally {
          controller.close()
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })

  } catch (error) {
    console.error("Bulk resume upload error:", error)
        // Consume tokens for successful operation
    await consumeTokens(tokensUsage || 0, {
      operationType: 'bulk-resume-upload',
      success: true
    })

    return NextResponse.json({
      error: error instanceof Error ? error.message : "Bulk processing failed. Please try again."
    }, { status: 500 })
  }
}

export const maxDuration = 300