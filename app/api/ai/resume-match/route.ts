import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { GoogleGenerativeAI } from "@google/generative-ai"
import { GROQ_MODELS, GEMINI_MODEL } from '@/lib/ai-models'

interface TokenUsage {
  operation: string
  tokensUsed: number
  timestamp: string
  details: Record<string, any>
}

async function updateTenantTokenUsage(tenantId: string, tokensUsed: number, operation: string, details: Record<string, any>) {
  try {
    // Get current token data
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

    // Check if we need to reset monthly usage
    const resetDate = new Date(currentTokenData.reset_date)
    const now = new Date()
    
    if (now >= resetDate) {
      // Reset monthly usage and set new reset date
      currentTokenData.used_this_month = 0
      currentTokenData.reset_date = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString()
      currentTokenData.usage_history = currentTokenData.usage_history.slice(-50) // Keep last 50 entries
    }

    // Add token usage
    const newUsage: TokenUsage = {
      operation,
      tokensUsed,
      timestamp: new Date().toISOString(),
      details
    }

    currentTokenData.used_this_month += tokensUsed
    currentTokenData.usage_history = [...(currentTokenData.usage_history || []), newUsage].slice(-100) // Keep last 100 entries

    // Update database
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

    // Check if we need to reset monthly usage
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

// Convert file to base64 for Gemini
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

// Optimized, concise prompt to reduce token usage
function createOptimizedPrompt(jobDescription: string, fileName: string) {
  return `Job: ${jobDescription}

Resume: ${fileName}

Analyze fit. Return JSON only:
{
  "fileName": "${fileName}",
  "matchScore": <0-100>,
  "strengths": [<top 3 matches>],
  "gaps": [<top 3 missing>],
  "recommendation": "<1 line>",
  "keywordMatches": [
    {"keyword": "<key term>", "found": <true/false>, "importance": "<high/medium/low>"}
  ],
  "detailedAnalysis": {
    "techSkillsMatch": <0-100>,
    "experienceRelevance": <0-100>,
    "educationFit": <0-100>,
    "keyStrengths": [<top 3>],
    "majorGaps": [<top 2>],
    "interviewFocus": [<top 3 areas>],
    "salaryRange": "<range>",
    "culturalFit": <0-100>
  }
}`
}

// Concise overall analysis prompt
function createOverallPrompt(resumeResults: any[]) {
  return `Resumes analyzed: ${resumeResults.map(r => `${r.fileName}: ${r.matchScore}%`).join(', ')}

Return JSON:
{
  "bestMatch": "<filename>",
  "averageScore": <average>,
  "topCandidates": [<top 3 filenames>],
  "summary": "<2 sentences>",
  "hiringRecommendation": "<1 sentence>"
}`
}

// Analyze resume with Groq (TIER 1) and Gemini (TIER 2) fallback
async function analyzeResumeWithAI(prompt: string, filePart: any, fileName: string): Promise<{ success: boolean; text?: string; modelUsed?: string; error?: string }> {
  // TIER 1: Try Groq (Free/cheap, fast) - GROQ_MODELS.balanced for resume analysis
  if (process.env.GROQ_API_KEY) {
    try {
      console.log(`🚀 TIER 1: Trying Groq (${GROQ_MODELS.balanced}) for ${fileName}...`)

      // For Groq, we can't send file parts, so this will only work for text-based analysis
      // We'll skip Groq for file-based analysis and go straight to Gemini
      console.log(`⏭️  Skipping Groq for ${fileName} (file upload not supported, using Gemini)`)
    } catch (groqError) {
      console.warn(`⚠️  Groq TIER 1 failed for ${fileName}:`, groqError)
    }
  }

  // TIER 2: Try Gemini (supports file analysis)
  try {
    console.log(`🚀 TIER 2: Trying Gemini (${GEMINI_MODEL}) for ${fileName}...`)
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: {
        temperature: 0,
        topP: 0.95,
        topK: 20,
        maxOutputTokens: 1024,
      }
    })

    const result = await model.generateContent([
      { text: prompt },
      filePart
    ])

    const response = await result.response
    const text = response.text()
    console.log(`✅ Gemini succeeded for ${fileName}`)

    return {
      success: true,
      text,
      modelUsed: `gemini/${GEMINI_MODEL}`
    }
  } catch (geminiError) {
    console.error(`❌ Gemini TIER 2 failed for ${fileName}:`, geminiError)
    return {
      success: false,
      error: `AI analysis failed: ${geminiError instanceof Error ? geminiError.message : 'Unknown error'}`
    }
  }
}

// Retry analysis with fallback approach
async function retryAnalysisWithFallback(filePart: any, fileName: string, jobDescription: string, model: any) {
  try {
    // Use simplified prompt for retry
    const simplifiedPrompt = `Analyze resume for job match. Return JSON:
{
  "fileName": "${fileName}",
  "matchScore": <0-100>,
  "strengths": ["strength1", "strength2"],
  "gaps": ["gap1", "gap2"],
  "recommendation": "recommendation"
}

Job: ${jobDescription.substring(0, 200)}...`;

    const result = await model.generateContent([
      { text: simplifiedPrompt },
      filePart
    ]);

    const response = await result.response;
    const text = response.text();

    let jsonText = text.trim();
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
    }

    const analysis = JSON.parse(jsonText);

    return {
      success: true,
      data: {
        fileName: fileName,
        matchScore: Math.max(0, Math.min(100, analysis.matchScore || 0)),
        strengths: Array.isArray(analysis.strengths) ? analysis.strengths.slice(0, 3) : ["Retry analysis completed"],
        gaps: Array.isArray(analysis.gaps) ? analysis.gaps.slice(0, 3) : ["Manual review recommended"],
        recommendation: analysis.recommendation || "Fallback analysis completed",
        keywordMatches: [],
        detailedAnalysis: {
          techSkillsMatch: analysis.matchScore || 0,
          experienceRelevance: analysis.matchScore || 0,
          educationFit: analysis.matchScore || 0,
          keyStrengths: Array.isArray(analysis.strengths) ? analysis.strengths.slice(0, 2) : [],
          majorGaps: Array.isArray(analysis.gaps) ? analysis.gaps.slice(0, 2) : [],
          interviewFocus: ["Technical skills", "Experience relevance"],
          salaryRange: "Market rate",
          culturalFit: Math.max(0, Math.min(100, (analysis.matchScore || 0) - 10))
        },
        processingTime: 0,
        method: 'fallback_retry'
      }
    };

  } catch (error) {
    console.error('Fallback retry failed:', error);
    return {
      success: false,
      error: 'Fallback retry failed'
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    const formData = await request.formData()
    const jobDescription = formData.get('jobDescription') as string
    const fileCount = parseInt(formData.get('fileCount') as string)
    const matchingMode = formData.get('matchingMode') as string || 'job_description'
    const config = formData.get('config') ? JSON.parse(formData.get('config') as string) : {}

    if (!jobDescription || !fileCount) {
      return NextResponse.json({ error: "Missing required data" }, { status: 400 })
    }

    // Check tenant token balance first
    const tokenInfo = await getTenantTokenInfo(user.tenantId)
    
    if (tokenInfo.remainingTokens <= 0) {
      return NextResponse.json({ 
        error: "No AI tokens remaining. Please contact support to upgrade your plan or wait for monthly reset.",
        tokenInfo,
        resetDate: tokenInfo.resetDate
      }, { status: 402 })
    }
    
    // Estimate tokens needed (rough calculation based on file count and job description length)
    const estimatedTokensNeeded = fileCount * 500 + Math.ceil(jobDescription.length / 4) // 500 tokens per resume + job description
    
    if (tokenInfo.remainingTokens < estimatedTokensNeeded) {
      return NextResponse.json({ 
        error: `Insufficient tokens for resume analysis. Estimated ${estimatedTokensNeeded} tokens needed, only ${tokenInfo.remainingTokens} remaining.`,
        tokenInfo,
        resetDate: tokenInfo.resetDate,
        estimatedTokensNeeded
      }, { status: 402 })
    }

    // Extract resume files
    const resumeFiles: { file: File; fileName: string }[] = []
    for (let i = 0; i < fileCount; i++) {
      const file = formData.get(`resume_${i}`) as File
      if (file) {
        resumeFiles.push({ file, fileName: file.name })
      }
    }

    if (resumeFiles.length === 0) {
      return NextResponse.json({ error: "No files found" }, { status: 400 })
    }

    // Create streaming response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let modelUsed = 'unknown'

          let totalTokensUsed = 0
          const startTime = Date.now()
          const resumeResults: any[] = []

          // Send initial progress
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'progress',
            data: {
              currentFile: 'Initializing AI analysis...',
              currentFileIndex: 0,
              totalFiles: resumeFiles.length,
              stage: 'Starting analysis',
              progress: 0,
              completed: false
            }
          })}\n\n`))

          // Process each resume individually
          for (let i = 0; i < resumeFiles.length; i++) {
            const { file, fileName } = resumeFiles[i]
            const fileStartTime = Date.now()

            try {
              // Send progress update
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: fileName,
                  currentFileIndex: i,
                  totalFiles: resumeFiles.length,
                  stage: 'Analyzing resume...',
                  progress: Math.round(((i) / resumeFiles.length) * 100),
                  completed: false
                }
              })}\n\n`))

              // Prepare file for analysis
              const filePart = await fileToGenerativePart(file)
              
              // Enhance prompt based on matching mode and config
              let enhancedPrompt = createOptimizedPrompt(jobDescription, fileName)
              if (config.prioritizeSkills) {
                enhancedPrompt += `\n\nIMPORTANT: Give extra weight to technical skills matching in your analysis.`
              }
              if (config.includeScoring) {
                enhancedPrompt += `\n\nIMPORTANT: Provide detailed scoring breakdown for all assessment categories.`
              }
              if (matchingMode === 'existing_job') {
                enhancedPrompt += `\n\nNOTE: This analysis is for an existing job posting. Focus on specific job requirements and company culture fit.`
              }

              // Analyze individual resume using Groq+Gemini fallback
              const aiResult = await analyzeResumeWithAI(enhancedPrompt, filePart, fileName)

              if (!aiResult.success) {
                throw new Error(aiResult.error || 'AI analysis failed')
              }

              const text = aiResult.text || '{}'
              modelUsed = aiResult.modelUsed || 'unknown'

              // Estimate tokens used (rough calculation: ~4 chars per token)
              const promptTokens = Math.ceil(enhancedPrompt.length / 4)
              const responseTokens = Math.ceil(text.length / 4)
              const fileTokens = Math.ceil(file.size / 4) // Very rough estimate for file content
              totalTokensUsed += promptTokens + responseTokens + Math.min(fileTokens, 1000) // Cap file tokens

              // Parse response
              let jsonText = text.trim()
              if (jsonText.startsWith('```json')) {
                jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
              } else if (jsonText.startsWith('```')) {
                jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
              }

              const analysis = JSON.parse(jsonText)
              
              // Add processing time
              analysis.processingTime = (Date.now() - fileStartTime) / 1000

              // Validate and clean up the result
              const cleanedResult = {
                fileName: fileName,
                matchScore: Math.max(0, Math.min(100, analysis.matchScore || 0)),
                strengths: Array.isArray(analysis.strengths) ? analysis.strengths.slice(0, 3) : [],
                gaps: Array.isArray(analysis.gaps) ? analysis.gaps.slice(0, 3) : [],
                recommendation: analysis.recommendation || "Analysis completed",
                keywordMatches: Array.isArray(analysis.keywordMatches) ? 
                  analysis.keywordMatches.slice(0, 8).map((match: any) => ({
                    keyword: match.keyword || "",
                    found: Boolean(match.found),
                    importance: ["high", "medium", "low"].includes(match.importance) ? match.importance : "medium"
                  })) : [],
                detailedAnalysis: analysis.detailedAnalysis ? {
                  techSkillsMatch: Math.max(0, Math.min(100, analysis.detailedAnalysis.techSkillsMatch || 0)),
                  experienceRelevance: Math.max(0, Math.min(100, analysis.detailedAnalysis.experienceRelevance || 0)),
                  educationFit: Math.max(0, Math.min(100, analysis.detailedAnalysis.educationFit || 0)),
                  keyStrengths: Array.isArray(analysis.detailedAnalysis.keyStrengths) ? 
                    analysis.detailedAnalysis.keyStrengths.slice(0, 3) : [],
                  majorGaps: Array.isArray(analysis.detailedAnalysis.majorGaps) ? 
                    analysis.detailedAnalysis.majorGaps.slice(0, 2) : [],
                  interviewFocus: Array.isArray(analysis.detailedAnalysis.interviewFocus) ? 
                    analysis.detailedAnalysis.interviewFocus.slice(0, 3) : [],
                  salaryRange: analysis.detailedAnalysis.salaryRange || "Market rate",
                  culturalFit: Math.max(0, Math.min(100, analysis.detailedAnalysis.culturalFit || 50))
                } : undefined,
                processingTime: analysis.processingTime
              }

              resumeResults.push(cleanedResult)

              // Send individual result progress
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: fileName,
                  currentFileIndex: i,
                  totalFiles: resumeFiles.length,
                  stage: `Completed ${fileName}`,
                  progress: Math.round(((i + 1) / resumeFiles.length) * 90), // 90% for individual analyses
                  completed: false
                }
              })}\n\n`))

            } catch (error) {
              console.error(`Error analyzing ${fileName}:`, error)

              // Try retry with simpler Gemini fallback
              try {
                console.log(`Retrying analysis for ${fileName} with simplified method...`);

                // Create a Gemini model for retry
                const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
                const retryModel = genAI.getGenerativeModel({
                  model: GEMINI_MODEL,
                  generationConfig: {
                    temperature: 0,
                    maxOutputTokens: 512,
                  }
                })

                const fallbackResult = await retryAnalysisWithFallback(
                  filePart,
                  fileName,
                  jobDescription,
                  retryModel
                );

                if (fallbackResult.success) {
                  resumeResults.push(fallbackResult.data);
                  continue;
                }
              } catch (retryError) {
                console.error(`Retry also failed for ${fileName}:`, retryError);
              }

              // Add a fallback result for failed analysis
              resumeResults.push({
                fileName: fileName,
                matchScore: 0,
                strengths: [],
                gaps: ["Analysis failed - please try again"],
                recommendation: "Unable to analyze this resume",
                keywordMatches: [],
                detailedAnalysis: {
                  techSkillsMatch: 0,
                  experienceRelevance: 0,
                  educationFit: 0,
                  keyStrengths: [],
                  majorGaps: ["Analysis failed"],
                  interviewFocus: [],
                  salaryRange: "Unknown",
                  culturalFit: 0
                },
                processingTime: (Date.now() - fileStartTime) / 1000,
                requiresManualReview: true
              })
            }
          }

          // Generate overall analysis only if more than 1 resume
          let overallAnalysis
          if (resumeResults.length > 1) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({
              type: 'progress',
              data: {
                currentFile: 'Generating overall summary...',
                currentFileIndex: resumeResults.length,
                totalFiles: resumeFiles.length,
                stage: 'Creating summary',
                progress: 95,
                completed: false
              }
            })}\n\n`))

            try {
              const overallPrompt = createOverallPrompt(resumeResults)

              // Use Gemini for overall summary (simple text analysis)
              const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)
              const summaryModel = genAI.getGenerativeModel({
                model: GEMINI_MODEL,
                generationConfig: {
                  temperature: 0,
                  maxOutputTokens: 512,
                }
              })

              const overallResult = await summaryModel.generateContent(overallPrompt)
              const overallText = overallResult.response.text()

              totalTokensUsed += Math.ceil(overallPrompt.length / 4) + Math.ceil(overallText.length / 4)

              let overallJsonText = overallText.trim()
              if (overallJsonText.startsWith('```json')) {
                overallJsonText = overallJsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '')
              } else if (overallJsonText.startsWith('```')) {
                overallJsonText = overallJsonText.replace(/^```\n?/, '').replace(/\n?```$/, '')
              }

              const overallParsed = JSON.parse(overallJsonText)
              overallAnalysis = {
                bestMatch: overallParsed.bestMatch || resumeResults[0]?.fileName || "Unknown",
                averageScore: Math.round(resumeResults.reduce((sum, r) => sum + r.matchScore, 0) / resumeResults.length) || 0,
                topCandidates: overallParsed.topCandidates || resumeResults
                  .sort((a, b) => b.matchScore - a.matchScore)
                  .slice(0, 3)
                  .map(r => r.fileName),
                summary: overallParsed.summary || "Analysis completed successfully",
                hiringRecommendation: overallParsed.hiringRecommendation || "Review individual results"
              }

            } catch (overallError) {
              console.error('Error in overall analysis:', overallError)
              
              // Fallback overall analysis
              overallAnalysis = {
                bestMatch: resumeResults.sort((a, b) => b.matchScore - a.matchScore)[0]?.fileName || "Unknown",
                averageScore: Math.round(resumeResults.reduce((sum, r) => sum + r.matchScore, 0) / resumeResults.length) || 0,
                topCandidates: resumeResults
                  .sort((a, b) => b.matchScore - a.matchScore)
                  .slice(0, 3)
                  .map(r => r.fileName),
                summary: "Individual analysis completed successfully",
                hiringRecommendation: "Review individual results for hiring decisions"
              }
            }
          } else {
            // Single resume - no overall analysis needed
            overallAnalysis = {
              bestMatch: resumeResults[0]?.fileName || "Unknown",
              averageScore: resumeResults[0]?.matchScore || 0,
              topCandidates: [resumeResults[0]?.fileName || "Unknown"],
              summary: "Single resume analysis completed",
              hiringRecommendation: "Review the analysis for hiring decision"
            }
          }

          // Update tenant token usage
          const tokenUsageDetails = {
            jobDescriptionLength: jobDescription.length,
            resumeCount: resumeFiles.length,
            processingTime: (Date.now() - startTime) / 1000,
            resumeFileNames: resumeFiles.map(r => r.fileName),
            matchingMode: matchingMode,
            config: config
          }

          try {
            const tokenUpdateResult = await updateTenantTokenUsage(
              user.tenantId!,
              totalTokensUsed,
              'resume_analysis',
              tokenUsageDetails
            )

            if (!tokenUpdateResult.success) {
              console.error('Failed to update token usage, but analysis completed')
            }
          } catch (tokenError) {
            console.error('Error updating token usage:', tokenError)
            // Continue with result even if token update fails
          }

          // Prepare final result
          const totalProcessingTime = (Date.now() - startTime) / 1000
          const finalResult = {
            resumeResults,
            overallAnalysis,
            totalProcessingTime,
            tokensUsed: totalTokensUsed,
            modelUsed
          }

          // Send final result
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'result',
            data: finalResult
          })}\n\n`))

          // Final progress update
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'progress',
            data: {
              currentFile: 'Analysis complete!',
              currentFileIndex: resumeFiles.length,
              totalFiles: resumeFiles.length,
              stage: 'All resumes analyzed',
              progress: 100,
              completed: true
            }
          })}\n\n`))

        } catch (error) {
          console.error('Streaming error:', error)
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: error instanceof Error ? error.message : 'Analysis failed'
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
    console.error("Resume matching error:", error)
    return NextResponse.json({ 
      error: "Analysis failed. Please try again." 
    }, { status: 500 })
  }
}

export const maxDuration = 300