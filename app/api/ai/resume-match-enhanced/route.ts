import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { AgentCoordinator } from '@/lib/agents/agent-coordinator'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

interface MatchingConfig {
  mode: 'candidate_database'
  useAIAgent: boolean
  includeDetailedAnalysis: boolean
  includeScoring: boolean
  prioritizeSkills: boolean
}

interface EnhancedMatchRequest {
  mode: 'candidate_database'
  jobId: string
  config: MatchingConfig
  candidateIds: string[]
}

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'resume-match-enhanced',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult
  try {
    console.log('Enhanced API: Request received')
    const user = await getCurrentUser()
    if (!user?.tenantId) {
      console.log('Enhanced API: Unauthorized or no tenant')
      const encoder = new TextEncoder()
      const errorStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Unauthorized or no tenant'
          })}\n\n`))
          controller.close()
        }
      })

      return new Response(errorStream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
        status: 401
      })
    }

    const requestData: EnhancedMatchRequest = await request.json()
    const { mode, jobId, config, candidateIds } = requestData
    console.log('Enhanced API: CandidateIds type:', typeof candidateIds, 'Array?', Array.isArray(candidateIds))

    if (mode !== 'candidate_database') {
      console.log('Enhanced API: Invalid mode:', mode)
      const encoder = new TextEncoder()
      const errorStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'This endpoint only supports candidate_database mode'
          })}\n\n`))
          controller.close()
        }
      })

      return new Response(errorStream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
        status: 400
      })
    }

    if (!jobId || !candidateIds || !Array.isArray(candidateIds) || candidateIds.length === 0) {
      console.log('Enhanced API: Missing required data:', {
        jobId: !!jobId,
        candidateIds: candidateIds?.length,
        isArray: Array.isArray(candidateIds),
        candidateIdsValue: candidateIds
      })

      const encoder = new TextEncoder()
      const errorStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Job ID and candidate IDs are required'
          })}\n\n`))
          controller.close()
        }
      })

      return new Response(errorStream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
        status: 400
      })
    }

    // Fetch job details
    console.log('Enhanced API: Fetching job details for jobId:', jobId)
    const jobResult = await executeQuery(`
      SELECT 
        id, title, description, required_skills as "requiredSkills", 
        location, department, type
      FROM jobs 
      WHERE id = $1 AND tenant_id = $2
    `, [jobId, user.tenantId])

    if (!jobResult?.rows?.length) {
      console.log('Enhanced API: Job not found')
      const encoder = new TextEncoder()
      const errorStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'Job not found'
          })}\n\n`))
          controller.close()
        }
      })

      return new Response(errorStream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
        status: 404
      })
    }

    const job = jobResult.rows[0]
    console.log('Enhanced API: Job found:', job?.title)

    // Fetch candidate details
    console.log('Enhanced API: Fetching candidates:', candidateIds)
    const candidatesResult = await executeQuery(`
      SELECT 
        c.id, c.name, c.email, c.skills, c.location, c.experience,
        c.resume_url as "resumeUrl", c.linkedin_url as "linkedinUrl",
        c.github_url as "githubUrl", c.portfolio_url as "portfolioUrl"
      FROM candidates c
      WHERE c.id = ANY($1) AND c.tenant_id = $2
    `, [candidateIds, user.tenantId])

    const candidates = candidatesResult?.rows || []
    console.log('Enhanced API: Found candidates:', candidates.length)

    if (candidates.length === 0) {
      console.log('Enhanced API: No candidates found')
      const encoder = new TextEncoder()
      const errorStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'error',
            message: 'No candidates found'
          })}\n\n`))
          controller.close()
        }
      })

      return new Response(errorStream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
        status: 404
      })
    }

    console.log('Enhanced API: Starting streaming analysis')
    // Create streaming response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const startTime = Date.now()
          let totalTokensUsed = 0
          const resumeResults: any[] = []

          // Send initial progress
          console.log('Enhanced API: Starting analysis for', candidates.length, 'candidates')
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'progress',
            data: {
              currentFile: 'Initializing candidate analysis...',
              currentFileIndex: 0,
              totalFiles: candidates.length,
              stage: 'Starting AI analysis',
              progress: 0,
              completed: false
            }
          })}\n\n`))

          // Initialize AI Agent if requested
          let agentCoordinator: AgentCoordinator | null = null
          if (config?.useAIAgent) {
            try {
              agentCoordinator = new AgentCoordinator(user.tenantId!, user.id)
            } catch (error) {
              console.warn('Enhanced API: Failed to initialize AI Agent:', error)
            }
          }

          // Process each candidate
          for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i]
            const fileStartTime = Date.now()
            
            console.log(`Enhanced API: Processing candidate ${i + 1}/${candidates.length}:`, candidate?.name)

            try {
              // Validate candidate data
              if (!candidate?.name) {
                console.error('Enhanced API: Invalid candidate data at index', i, candidate)
                throw new Error(`Invalid candidate data at index ${i} - missing name`)
              }

              // Normalize candidate skills
              let candidateSkills = []
              if (candidate.skills) {
                if (Array.isArray(candidate.skills)) {
                  candidateSkills = candidate.skills.filter((skill: string) => skill != null && typeof skill === 'string')
                } else if (typeof candidate.skills === 'string') {
                  try {
                    const parsed = JSON.parse(candidate.skills)
                    if (Array.isArray(parsed)) {
                      candidateSkills = parsed.filter((skill: string) => skill != null && typeof skill === 'string')
                    } else {
                      candidateSkills = candidate.skills.split(',').map((s: string) => s?.trim()).filter((s: string) => s)
                    }
                  } catch {
                    candidateSkills = candidate.skills.split(',').map((s: string) => s?.trim()).filter((s: string) => s)
                  }
                }
              }
              candidate.skills = candidateSkills

              // Send progress update
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: candidate.name,
                  currentFileIndex: i,
                  totalFiles: candidates.length,
                  stage: 'Analyzing candidate profile...',
                  progress: Math.round(((i) / candidates.length) * 100),
                  completed: false
                }
              })}\n\n`))

              // Prepare job description
              const jobDescription = `
Job Title: ${job?.title || 'Unknown Position'}

Description: ${job?.description || 'No description provided'}

Required Skills: ${getJobSkillsText(job?.requiredSkills)}

Location: ${job?.location || 'Not specified'}

Department: ${job?.department || 'Not specified'}

Type: ${job?.type || 'Full-time'}
              `.trim()

              let analysisResult: any

              if (config?.useAIAgent && agentCoordinator) {
                // Use AI Agent for enhanced analysis
                const agentQuery = `Analyze candidate ${candidate.name} for the job "${job?.title || 'Unknown Position'}". 
                
Job Details:
${jobDescription}

Candidate Profile:
- Name: ${candidate.name}
- Experience: ${candidate.experience || 0} years
- Skills: ${candidateSkills.join(', ') || 'Not specified'}
- Location: ${candidate.location || 'Not specified'}
- LinkedIn: ${candidate.linkedinUrl || 'Not provided'}
- GitHub: ${candidate.githubUrl || 'Not provided'}
- Portfolio: ${candidate.portfolioUrl || 'Not provided'}

Please provide a comprehensive analysis including match score (0-100), key strengths, potential gaps, and hiring recommendations.`

                console.log('Enhanced API: Calling AI Agent for candidate:', candidate.name)
                try {
                  const agentResponse = await agentCoordinator.processMessage(agentQuery)
                  console.log('Enhanced API: Agent response received:', agentResponse?.success ? 'Success' : 'Failed')
                  
                  if (agentResponse?.success && agentResponse.output) {
                    // Parse agent response and format for our needs
                    analysisResult = {
                      fileName: candidate.name,
                      matchScore: extractMatchScore(agentResponse.output) || calculateBasicMatchScore(candidate, job),
                      strengths: extractStrengths(agentResponse.output),
                      gaps: extractGaps(agentResponse.output),
                      recommendation: extractRecommendation(agentResponse.output),
                      keywordMatches: generateKeywordMatches(candidate.skills, job?.requiredSkills),
                      detailedAnalysis: {
                        techSkillsMatch: calculateTechnicalSkillsMatch(candidate.skills, job?.requiredSkills),
                        experienceRelevance: calculateExperienceRelevance(candidate.experience || 0),
                        educationFit: 75, // Default since we don't have education data
                        keyStrengths: extractStrengths(agentResponse.output).slice(0, 3),
                        majorGaps: extractGaps(agentResponse.output).slice(0, 2),
                        interviewFocus: generateInterviewFocus(candidate, job),
                        salaryRange: estimateSalaryRange(candidate.experience || 0, job?.location),
                        culturalFit: 80 // Default cultural fit score
                      },
                      processingTime: (Date.now() - fileStartTime) / 1000
                    }
                    console.log('Enhanced API: AI Agent analysis completed for', candidate.name, 'Score:', analysisResult.matchScore)
                  } else {
                    console.warn('Enhanced API: AI Agent failed, falling back to basic analysis for', candidate.name)
                    throw new Error('AI Agent analysis failed, using fallback')
                  }
                } catch (agentError) {
                  console.warn('Enhanced API: AI Agent error, using fallback:', agentError)
                  throw new Error('AI Agent failed')
                }
              } else {
                // Fallback to traditional analysis
                console.log('Enhanced API: Using fallback analysis for', candidate.name)
              }

              // Fallback analysis if AI agent failed or not requested
              if (!analysisResult) {
                analysisResult = {
                  fileName: candidate.name,
                  matchScore: calculateBasicMatchScore(candidate, job),
                  strengths: generateBasicStrengths(candidate, job),
                  gaps: generateBasicGaps(candidate, job),
                  recommendation: generateBasicRecommendation(candidate, job),
                  keywordMatches: generateKeywordMatches(candidate.skills, job?.requiredSkills),
                  detailedAnalysis: {
                    techSkillsMatch: calculateTechnicalSkillsMatch(candidate.skills, job?.requiredSkills),
                    experienceRelevance: calculateExperienceRelevance(candidate.experience || 0),
                    educationFit: 75,
                    keyStrengths: generateBasicStrengths(candidate, job).slice(0, 3),
                    majorGaps: generateBasicGaps(candidate, job).slice(0, 2),
                    interviewFocus: generateInterviewFocus(candidate, job),
                    salaryRange: estimateSalaryRange(candidate.experience || 0, job?.location),
                    culturalFit: 80
                  },
                  processingTime: (Date.now() - fileStartTime) / 1000
                }
              }

              // Estimate tokens used (rough calculation for candidate database mode)
              totalTokensUsed += 150 // Estimated tokens per candidate analysis

              resumeResults.push(analysisResult)
              console.log('Enhanced API: Analysis completed for', candidate.name, 'Total results:', resumeResults.length)

            } catch (candidateError) {
              console.error(`Enhanced API: Error processing candidate ${i + 1}:`, candidateError)
              
              // Send error but continue with next candidate
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: `Error: ${candidate?.name || 'Unknown candidate'}`,
                  currentFileIndex: i,
                  totalFiles: candidates.length,
                  stage: `Failed to analyze candidate: ${candidateError instanceof Error ? candidateError.message : 'Unknown error'}`,
                  progress: Math.round(((i + 1) / candidates.length) * 100),
                  completed: false
                }
              })}\n\n`))

              // Add failed result
              resumeResults.push({
                fileName: candidate?.name || `Candidate ${i + 1}`,
                matchScore: 0,
                strengths: ['Unable to analyze candidate'],
                gaps: ['Analysis failed'],
                recommendation: 'Could not complete analysis - please check candidate data',
                keywordMatches: [],
                detailedAnalysis: {
                  techSkillsMatch: 0,
                  experienceRelevance: 0,
                  educationFit: 0,
                  keyStrengths: [],
                  majorGaps: [],
                  interviewFocus: [],
                  salaryRange: 'N/A',
                  culturalFit: 0
                },
                processingTime: (Date.now() - fileStartTime) / 1000,
                error: candidateError instanceof Error ? candidateError.message : 'Unknown error'
              })
            }
          }

          const totalProcessingTime = (Date.now() - startTime) / 1000

          // Prepare overall analysis
          const sortedResults = resumeResults.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0))
          const averageScore = resumeResults.length > 0 
            ? Math.round(resumeResults.reduce((acc, r) => acc + (r.matchScore || 0), 0) / resumeResults.length)
            : 0
          
          const overallAnalysis = {
            totalCandidates: candidates.length,
            analyzedCandidates: resumeResults.length,
            averageScore: averageScore,
            averageMatchScore: averageScore, // Keep both for compatibility
            bestMatch: sortedResults.length > 0 ? sortedResults[0].fileName : null,
            topCandidates: sortedResults.slice(0, 5).map(r => ({ name: r.fileName, score: r.matchScore })),
            processingTime: totalProcessingTime
          }

          const finalResult = {
            resumeResults: resumeResults.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0)), // Sort by match score
            overallAnalysis,
            totalProcessingTime,
            tokensUsed: totalTokensUsed
          }

          // Send final result
          console.log('Enhanced API: Sending final result:', finalResult)
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'result',
            data: finalResult
          })}\n\n`))

          // Final progress update
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({
            type: 'progress',
            data: {
              currentFile: 'Analysis complete!',
              currentFileIndex: candidates.length,
              totalFiles: candidates.length,
              stage: 'Analysis completed successfully',
              progress: 100,
              completed: true
            }
          })}\n\n`))

        } catch (error) {
          console.error('Enhanced API: Stream error:', error)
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
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })

  } catch (error) {
    console.error('Enhanced API: Request error:', error)
    
    // Return streaming error response to maintain consistency
    const encoder = new TextEncoder()
    const errorStream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          type: 'error',
          message: error instanceof Error ? error.message : 'Server error'
        })}\n\n`))
        controller.close()
      }
    })
    
    return new Response(errorStream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
      status: 500
    })
  }
}

// Helper functions with comprehensive null checks

function getJobSkillsText(requiredSkills: any): string {
  if (!requiredSkills) return 'Not specified'
  
  try {
    if (typeof requiredSkills === 'string') {
      const parsed = JSON.parse(requiredSkills)
      if (Array.isArray(parsed)) {
        return parsed.filter(skill => skill != null).join(', ') || 'Not specified'
      }
      return requiredSkills
    } else if (Array.isArray(requiredSkills)) {
      return requiredSkills.filter(skill => skill != null).join(', ') || 'Not specified'
    }
  } catch {
    return typeof requiredSkills === 'string' ? requiredSkills : 'Not specified'
  }
  return 'Not specified'
}

function extractMatchScore(text: string): number | null {
  if (!text || typeof text !== 'string') return null
  
  const patterns = [
    /(?:match|score).*?(\d+)(?:\s*%|\s*\/100|\s*out\s+of\s+100)/i,
    /(\d+)(?:\s*%|\s*\/100|\s*out\s+of\s+100).*?(?:match|score)/i,
    /(?:rating|score).*?(\d+)/i
  ]
  
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1]) {
      const score = parseInt(match[1])
      if (score >= 0 && score <= 100) {
        return score
      }
    }
  }
  
  return null
}

function extractStrengths(text: string): string[] {
  if (!text || typeof text !== 'string') return ["Strong analytical skills", "Good problem-solving abilities"]
  
  const patterns = [
    /(?:strengths?|positives?|advantages?)(?:\s*:)?\s*[-•\n]?\s*([\s\S]*?)(?=\n\s*(?:gaps?|weaknesses?|negatives?|recommendations?|\d+\.|$))/i,
    /(?:good|strong|excellent)(?:\s+at)?(?:\s*:)?\s*([\s\S]*?)(?=\n\s*(?:gaps?|weaknesses?|\d+\.|$))/i
  ]
  
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1]) {
      const strengthsText = match[1].trim()
      let strengths = strengthsText.split(/[-•\n]/).filter(s => s?.trim()).map(s => s.trim())
      
      // Clean up and filter valid strengths
      strengths = strengths.filter(s => s && s.length > 5 && s.length < 150)
      
      if (strengths.length > 0) {
        return strengths.slice(0, 4) // Limit to 4 strengths
      }
    }
  }
  
  // Fallback patterns for common strength indicators
  const fallbackPatterns = [
    /(?:has|shows|demonstrates|possesses)\s+(strong|excellent|good|solid)\s+([^.]+)/gi,
    /(?:experienced|skilled|proficient)\s+(?:in|with|at)\s+([^.]+)/gi
  ]
  
  const fallbackStrengths: string[] = []
  for (const pattern of fallbackPatterns) {
    const matches = Array.from(text.matchAll(pattern))
    matches?.forEach(match => {
      if (match?.[1] && fallbackStrengths.length < 3) {
        fallbackStrengths.push(`Strong ${match[1].trim()}`)
      }
    })
  }
  
  return fallbackStrengths.length > 0 ? fallbackStrengths : ["Strong analytical skills", "Good problem-solving abilities", "Team collaboration"]
}

function extractGaps(text: string): string[] {
  if (!text || typeof text !== 'string') return ["Limited experience in specific domain", "Skills gap in latest technologies"]
  
  // Try multiple patterns to extract gaps/weaknesses
  const patterns = [
    /(?:gaps?|weaknesses?|negatives?|concerns?|limitations?)(?:\s*:)?\s*[-•\n]?\s*([\s\S]*?)(?=\n\s*(?:strengths?|recommendations?|positives?|\d+\.|$))/i,
    /(?:missing|lacking|needs?)\s+(?:in|experience|skills?)(?:\s*:)?\s*([\s\S]*?)(?=\n\s*(?:strengths?|recommendations?|\d+\.|$))/i,
    /(?:could|should)\s+improve(?:\s+on)?(?:\s*:)?\s*([\s\S]*?)(?=\n\s*(?:strengths?|recommendations?|\d+\.|$))/i
  ]
  
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1]) {
      const gapsText = match[1].trim()
      let gaps = gapsText.split(/[-•\n]/).filter(s => s?.trim()).map(s => s.trim())
      
      // Clean up and filter valid gaps
      gaps = gaps.filter(s => s && s.length > 5 && s.length < 150)
      
      if (gaps.length > 0) {
        return gaps.slice(0, 3)
      }
    }
  }
  
  // Default gaps based on common scenarios
  return ["May need additional training in specific technologies", "Experience level consideration"]
}

function extractRecommendation(text: string): string {
  if (!text || typeof text !== 'string') return "Consider for further evaluation based on specific role requirements"
  
  // Try multiple patterns to extract recommendation
  const patterns = [
    /(?:recommendation|suggest|advice|next\s+steps?)(?:\s*:)?\s*([^\n]+(?:\n[^\n]*)*?)(?=\n\s*(?:\d+\.|[A-Z][a-z]+:|$))/i,
    /(?:should|would|could)\s+(?:recommend|suggest|advise)(?:\s*:)?\s*([^\n]+)/i,
    /(?:overall|final)\s+(?:assessment|verdict|decision)(?:\s*:)?\s*([^\n]+)/i,
    /(?:hiring|interview)\s+(?:recommendation|decision)(?:\s*:)?\s*([^\n]+)/i
  ]
  
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match?.[1]) {
      const rec = match[1].trim()
      if (rec.length > 10 && rec.length < 200) {
        return rec
      }
    }
  }
  
  // Look for action words to create a simple recommendation
  if (text.toLowerCase().includes('interview')) {
    return "Recommend for interview based on profile analysis"
  } else if (text.toLowerCase().includes('strong') || text.toLowerCase().includes('excellent')) {
    return "Strong candidate - consider for next round"
  } else if (text.toLowerCase().includes('potential')) {
    return "Shows potential - evaluate against specific requirements"
  }
  
  return "Consider for further evaluation based on specific role requirements"
}

function calculateBasicMatchScore(candidate: any, job: any): number {
  let score = 50 // Base score
  
  if (!candidate || !job) return score
  
  // Skills matching with null safety
  const candidateSkills = Array.isArray(candidate.skills) ? candidate.skills : []
  let jobSkills = []
  try {
    if (job.requiredSkills) {
      if (typeof job.requiredSkills === 'string') {
        const parsed = JSON.parse(job.requiredSkills)
        jobSkills = Array.isArray(parsed) ? parsed.filter(skill => skill != null) : []
      } else if (Array.isArray(job.requiredSkills)) {
        jobSkills = job.requiredSkills.filter(skill => skill != null)
      }
    }
  } catch (error) {
    console.warn('Failed to parse job.requiredSkills:', job.requiredSkills, 'Error:', error)
    jobSkills = []
  }
  
  if (jobSkills.length > 0 && candidateSkills.length > 0) {
    const matchingSkills = candidateSkills.filter((skill: string) => 
      skill && jobSkills.some((jobSkill: string) => 
        jobSkill && (
          skill.toLowerCase().includes(jobSkill.toLowerCase()) || 
          jobSkill.toLowerCase().includes(skill.toLowerCase())
        )
      )
    )
    score += (matchingSkills.length / jobSkills.length) * 30
  }
  
  // Experience factor
  const experience = candidate.experience || 0
  if (experience >= 3) score += 10
  if (experience >= 5) score += 5
  
  // Location match
  if (candidate.location && job.location && 
      candidate.location.toLowerCase().includes(job.location.toLowerCase())) {
    score += 5
  }
  
  return Math.min(100, Math.round(score))
}

function generateBasicStrengths(candidate: any, job: any): string[] {
  const strengths = []
  
  if (!candidate) return ["Strong analytical skills"]
  
  if (candidate.experience >= 3) {
    strengths.push(`${candidate.experience}+ years of relevant experience`)
  }
  
  if (candidate.skills?.length > 0) {
    const validSkills = candidate.skills.filter(skill => skill && typeof skill === 'string')
    if (validSkills.length > 0) {
      strengths.push(`Strong technical skills in ${validSkills.slice(0, 2).join(', ')}`)
    }
  }
  
  if (candidate.linkedinUrl) {
    strengths.push("Professional online presence")
  }
  
  if (strengths.length === 0) {
    strengths.push("Strong analytical skills", "Good problem-solving abilities")
  }
  
  return strengths
}

function generateBasicGaps(candidate: any, job: any): string[] {
  const gaps = []
  
  if (!candidate || !job) return ["Experience level assessment needed"]
  
  const candidateSkills = Array.isArray(candidate.skills) ? candidate.skills : []
  let jobSkills = []
  try {
    if (job.requiredSkills) {
      if (typeof job.requiredSkills === 'string') {
        const parsed = JSON.parse(job.requiredSkills)
        jobSkills = Array.isArray(parsed) ? parsed.filter(skill => skill != null) : []
      } else if (Array.isArray(job.requiredSkills)) {
        jobSkills = job.requiredSkills.filter(skill => skill != null)
      }
    }
  } catch (error) {
    console.warn('Failed to parse job.requiredSkills in generateBasicGaps:', job.requiredSkills, 'Error:', error)
    jobSkills = []
  }
  
  if (jobSkills.length > 0 && candidateSkills.length > 0) {
    const missingSkills = jobSkills.filter((jobSkill: string) => 
      jobSkill && !candidateSkills.some((skill: string) => 
        skill && skill.toLowerCase().includes(jobSkill.toLowerCase())
      )
    )
    
    if (missingSkills.length > 0) {
      gaps.push(`May need experience in ${missingSkills.slice(0, 2).join(', ')}`)
    }
  }
  
  if ((candidate.experience || 0) < 2) {
    gaps.push("Limited professional experience")
  }
  
  if (gaps.length === 0) {
    gaps.push("Skills assessment needed for optimal fit")
  }
  
  return gaps
}

function generateBasicRecommendation(candidate: any, job: any): string {
  if (!candidate) return "Unable to provide recommendation - candidate data incomplete"
  
  const score = calculateBasicMatchScore(candidate, job)
  
  if (score >= 80) {
    return "Strong candidate - recommend for interview"
  } else if (score >= 60) {
    return "Good potential - consider for further evaluation"
  } else if (score >= 40) {
    return "Mixed fit - evaluate specific requirements"
  } else {
    return "Below requirements - consider alternative roles"
  }
}

function generateKeywordMatches(candidateSkills: any, jobSkills: any): any[] {
  let candidateSkillsArray: string[] = []
  let jobSkillsArray: string[] = []
  
  // Parse candidate skills with comprehensive null checks
  if (candidateSkills != null) {
    if (Array.isArray(candidateSkills)) {
      candidateSkillsArray = candidateSkills.filter(skill => skill != null && typeof skill === 'string')
    } else if (typeof candidateSkills === 'string' && candidateSkills.trim()) {
      try {
        const parsed = JSON.parse(candidateSkills)
        if (Array.isArray(parsed)) {
          candidateSkillsArray = parsed.filter(skill => skill != null && typeof skill === 'string')
        } else {
          candidateSkillsArray = []
        }
      } catch {
        candidateSkillsArray = candidateSkills.split(',').map(s => s?.trim()).filter(s => s != null && s.length > 0)
      }
    }
  }
  
  // Parse job skills with comprehensive null checks
  if (jobSkills != null) {
    try {
      if (typeof jobSkills === 'string' && jobSkills.trim()) {
        const parsed = JSON.parse(jobSkills)
        if (Array.isArray(parsed)) {
          jobSkillsArray = parsed.filter(skill => skill != null && typeof skill === 'string')
        }
      } else if (Array.isArray(jobSkills)) {
        jobSkillsArray = jobSkills.filter(skill => skill != null && typeof skill === 'string')
      }
    } catch {
      jobSkillsArray = []
    }
  }
  
  if (!Array.isArray(jobSkillsArray) || jobSkillsArray.length === 0) {
    return []
  }
  
  return jobSkillsArray.map((skill: string) => {
    if (!skill || typeof skill !== 'string') {
      return { skill: 'Unknown', found: false, importance: 'low' }
    }
    
    const found = Array.isArray(candidateSkillsArray) && candidateSkillsArray.some((candidateSkill: string) => {
      if (!candidateSkill || typeof candidateSkill !== 'string') return false
      const skillLower = skill.toLowerCase()
      const candidateSkillLower = candidateSkill.toLowerCase()
      return candidateSkillLower.includes(skillLower) || skillLower.includes(candidateSkillLower)
    })
    
    return {
      skill: skill,
      found: found,
      importance: Math.random() > 0.6 ? 'high' : Math.random() > 0.3 ? 'medium' : 'low'
    }
  })
}

function calculateTechnicalSkillsMatch(candidateSkills: any, jobSkills: any): number {
  let candidateSkillsArray: string[] = []
  let jobSkillsArray: string[] = []
  
  // Parse candidate skills
  if (candidateSkills != null) {
    if (Array.isArray(candidateSkills)) {
      candidateSkillsArray = candidateSkills.filter(skill => skill != null && typeof skill === 'string')
    } else if (typeof candidateSkills === 'string' && candidateSkills.trim()) {
      try {
        const parsed = JSON.parse(candidateSkills)
        if (Array.isArray(parsed)) {
          candidateSkillsArray = parsed.filter(skill => skill != null && typeof skill === 'string')
        }
      } catch {
        candidateSkillsArray = candidateSkills.split(',').map(s => s?.trim()).filter(s => s != null && s.length > 0)
      }
    }
  }
  
  // Parse job skills
  if (jobSkills != null) {
    try {
      if (typeof jobSkills === 'string' && jobSkills.trim()) {
        const parsed = JSON.parse(jobSkills)
        if (Array.isArray(parsed)) {
          jobSkillsArray = parsed.filter(skill => skill != null && typeof skill === 'string')
        }
      } else if (Array.isArray(jobSkills)) {
        jobSkillsArray = jobSkills.filter(skill => skill != null && typeof skill === 'string')
      }
    } catch {
      jobSkillsArray = []
    }
  }
  
  if (!Array.isArray(jobSkillsArray) || jobSkillsArray.length === 0) return 50
  if (!Array.isArray(candidateSkillsArray) || candidateSkillsArray.length === 0) return 20
  
  const matchingSkills = candidateSkillsArray.filter((skill: string) => 
    jobSkillsArray.some((jobSkill: string) => {
      if (!skill || !jobSkill) return false
      const skillLower = skill.toLowerCase()
      const jobSkillLower = jobSkill.toLowerCase()
      return skillLower.includes(jobSkillLower) || jobSkillLower.includes(skillLower)
    })
  )
  
  return Math.round((matchingSkills.length / jobSkillsArray.length) * 100)
}

function calculateExperienceRelevance(experience: number): number {
  if (experience >= 5) return 90
  if (experience >= 3) return 75
  if (experience >= 1) return 60
  return 40
}

function generateInterviewFocus(candidate: any, job: any): string[] {
  if (!candidate) return ["General assessment", "Cultural fit"]
  
  const focus = []
  
  if (candidate.skills?.length > 0) {
    const validSkills = candidate.skills.filter(skill => skill && typeof skill === 'string')
    if (validSkills.length > 0) {
      focus.push(`Technical skills in ${validSkills[0]}`)
    }
  }
  
  if ((candidate.experience || 0) < 2) {
    focus.push("Learning ability and growth potential")
  } else {
    focus.push("Past project experience and achievements")
  }
  
  focus.push("Problem-solving approach")
  focus.push("Team collaboration and communication")
  
  return focus.slice(0, 4)
}

function estimateSalaryRange(experience: number, location: string): string {
  let baseMin = 50000
  let baseMax = 80000
  
  // Experience adjustments
  if (experience >= 5) {
    baseMin = 90000
    baseMax = 140000
  } else if (experience >= 3) {
    baseMin = 70000
    baseMax = 110000
  } else if (experience >= 1) {
    baseMin = 55000
    baseMax = 85000
  }
  
  // Location adjustments (basic)
  if (location && typeof location === 'string') {
    const locationLower = location.toLowerCase()
    if (locationLower.includes('san francisco') || locationLower.includes('new york') || locationLower.includes('seattle')) {
      baseMin *= 1.3
      baseMax *= 1.3
    } else if (locationLower.includes('austin') || locationLower.includes('denver') || locationLower.includes('boston')) {
      baseMin *= 1.1
      baseMax *= 1.1
    }
  }
  
  return `$${Math.round(baseMin).toLocaleString()} - $${Math.round(baseMax).toLocaleString()}`
}