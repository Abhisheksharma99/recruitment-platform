import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { executeQuery } from "@/lib/db"
import { AgentCoordinator } from "@/lib/agents/agent-coordinator"

interface MatchingConfig {
  mode: 'job_description' | 'existing_job' | 'candidate_database'
  selectedJobId?: string
  useAIAgent: boolean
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
  try {
    console.log('Enhanced API: Request received')
    const user = await getCurrentUser()
    if (!user || !user.tenantId) {
      console.log('Enhanced API: Unauthorized or no tenant')
      return NextResponse.json({ error: "Unauthorized or no tenant" }, { status: 401 })
    }

    const requestData: EnhancedMatchRequest = await request.json()
    const { mode, jobId, config, candidateIds } = requestData
    console.log('Enhanced API: Request data:', { mode, jobId, candidateIds: candidateIds?.length })

    if (mode !== 'candidate_database') {
      console.log('Enhanced API: Invalid mode:', mode)
      return NextResponse.json({ error: "This endpoint only supports candidate_database mode" }, { status: 400 })
    }

    if (!jobId || !candidateIds || candidateIds.length === 0) {
      console.log('Enhanced API: Missing required data')
      return NextResponse.json({ error: "Job ID and candidate IDs are required" }, { status: 400 })
    }

    // Fetch job details
    console.log('Enhanced API: Fetching job details for jobId:', jobId)
    const jobResult = await executeQuery(`
      SELECT 
        id, title, description, requirements, required_skills as "requiredSkills",
        location, type, department, company_id as "companyId"
      FROM jobs 
      WHERE id = $1 AND tenant_id = $2
    `, [jobId, user.tenantId])

    if (jobResult.rows.length === 0) {
      console.log('Enhanced API: Job not found')
      return NextResponse.json({ error: "Job not found" }, { status: 404 })
    }

    const job = jobResult.rows[0]
    console.log('Enhanced API: Job found:', job.title)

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

    const candidates = candidatesResult.rows
    console.log('Enhanced API: Found candidates:', candidates.length)

    if (candidates.length === 0) {
      console.log('Enhanced API: No candidates found')
      return NextResponse.json({ error: "No candidates found" }, { status: 404 })
    }

    // For now, let's return a simple JSON response to test
    console.log('Enhanced API: Creating simple test response')
    
    // Create a simple test result
    const testResult = {
      resumeResults: candidates.map((candidate, index) => ({
        fileName: candidate.name,
        matchScore: Math.floor(Math.random() * 40) + 60, // Random score between 60-100
        strengths: [
          `Strong experience in ${candidate.skills?.[0] || 'technology'}`,
          `${candidate.experience || 0} years of relevant experience`,
          'Good communication skills'
        ],
        gaps: [
          'May need additional training in specific technologies',
          'Experience level consideration'
        ],
        recommendation: 'Consider for interview based on experience and skills',
        keywordMatches: [
          { keyword: 'JavaScript', found: true, importance: 'high' },
          { keyword: 'React', found: true, importance: 'medium' },
          { keyword: 'Node.js', found: false, importance: 'high' }
        ],
        detailedAnalysis: {
          techSkillsMatch: 75,
          experienceRelevance: 80,
          educationFit: 70,
          keyStrengths: ['Technical expertise', 'Problem solving', 'Team collaboration'],
          majorGaps: ['Specific framework knowledge'],
          interviewFocus: ['Technical assessment', 'Cultural fit', 'Growth potential'],
          salaryRange: '$80,000 - $120,000',
          culturalFit: 85
        },
        processingTime: 1.5
      })),
      overallAnalysis: {
        bestMatch: candidates[0]?.name || 'No candidates',
        averageScore: 75,
        topCandidates: candidates.slice(0, 3).map(c => c.name),
        summary: `Analyzed ${candidates.length} candidates for ${job.title}. Found good potential matches.`,
        hiringRecommendation: 'Proceed with interviews for top candidates'
      },
      totalProcessingTime: 2.0,
      tokensUsed: 150
    }

    console.log('Enhanced API: Returning test result')
    return NextResponse.json(testResult)

    // Original streaming code (commented out for now)
    /*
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
          if (config.useAIAgent) {
            agentCoordinator = new AgentCoordinator(user.tenantId!, user.id)
          }

          // Process each candidate
          for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i]
            const fileStartTime = Date.now()
            
            console.log(`Enhanced API: Processing candidate ${i + 1}/${candidates.length}:`, candidate.name)

            try {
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

              // Prepare candidate profile for analysis
              const candidateProfile = {
                name: candidate.name,
                email: candidate.email,
                skills: candidate.skills || [],
                location: candidate.location || 'Not specified',
                experience: candidate.experience || 0,
                linkedin: candidate.linkedinUrl,
                github: candidate.githubUrl,
                portfolio: candidate.portfolioUrl
              }

              // Create job description for matching
              const jobDescription = `
Job Title: ${job.title}

Description: ${job.description}

Required Skills: ${job.requiredSkills ? JSON.parse(job.requiredSkills).join(', ') : 'Not specified'}

Location: ${job.location || 'Not specified'}

Department: ${job.department || 'Not specified'}

Type: ${job.type || 'Full-time'}
              `.trim()

              let analysisResult: any

              if (config.useAIAgent && agentCoordinator) {
                // Use AI Agent for enhanced analysis
                const agentQuery = `Analyze candidate ${candidate.name} for the job "${job.title}". 
                
Job Details:
${jobDescription}

Candidate Profile:
- Name: ${candidate.name}
- Experience: ${candidate.experience} years
- Skills: ${Array.isArray(candidate.skills) ? candidate.skills.join(', ') : candidate.skills || 'Not specified'}
- Location: ${candidate.location || 'Not specified'}
- LinkedIn: ${candidate.linkedinUrl || 'Not provided'}
- GitHub: ${candidate.githubUrl || 'Not provided'}

Please provide a comprehensive analysis including match score, strengths, gaps, and recommendations.`

                const agentResponse = await agentCoordinator.processMessage(agentQuery)
                
                if (agentResponse.success) {
                  // Parse agent response and format for our needs
                  analysisResult = {
                    fileName: candidate.name,
                    matchScore: extractMatchScore(agentResponse.output) || 50,
                    strengths: extractStrengths(agentResponse.output),
                    gaps: extractGaps(agentResponse.output),
                    recommendation: extractRecommendation(agentResponse.output),
                    keywordMatches: generateKeywordMatches(candidate.skills, job.requiredSkills),
                    detailedAnalysis: {
                      techSkillsMatch: calculateTechnicalSkillsMatch(candidate.skills, job.requiredSkills),
                      experienceRelevance: calculateExperienceRelevance(candidate.experience || 0),
                      educationFit: 75, // Default since we don't have education data
                      keyStrengths: extractStrengths(agentResponse.output).slice(0, 3),
                      majorGaps: extractGaps(agentResponse.output).slice(0, 2),
                      interviewFocus: generateInterviewFocus(candidate, job),
                      salaryRange: estimateSalaryRange(candidate.experience || 0, job.location),
                      culturalFit: 80 // Default cultural fit score
                    },
                    processingTime: (Date.now() - fileStartTime) / 1000
                  }
                } else {
                  throw new Error('AI Agent analysis failed')
                }
              } else {
                // Fallback to traditional analysis
                analysisResult = {
                  fileName: candidate.name,
                  matchScore: calculateBasicMatchScore(candidate, job),
                  strengths: generateBasicStrengths(candidate, job),
                  gaps: generateBasicGaps(candidate, job),
                  recommendation: generateBasicRecommendation(candidate, job),
                  keywordMatches: generateKeywordMatches(candidate.skills, job.requiredSkills),
                  detailedAnalysis: {
                    techSkillsMatch: calculateTechnicalSkillsMatch(candidate.skills, job.requiredSkills),
                    experienceRelevance: calculateExperienceRelevance(candidate.experience || 0),
                    educationFit: 75,
                    keyStrengths: generateBasicStrengths(candidate, job).slice(0, 3),
                    majorGaps: generateBasicGaps(candidate, job).slice(0, 2),
                    interviewFocus: generateInterviewFocus(candidate, job),
                    salaryRange: estimateSalaryRange(candidate.experience || 0, job.location),
                    culturalFit: 80
                  },
                  processingTime: (Date.now() - fileStartTime) / 1000
                }
              }

              // Estimate tokens used (rough calculation for candidate database mode)
              totalTokensUsed += 150 // Estimated tokens per candidate analysis

              resumeResults.push(analysisResult)

              // Send individual result progress
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({
                type: 'progress',
                data: {
                  currentFile: candidate.name,
                  currentFileIndex: i,
                  totalFiles: candidates.length,
                  stage: `Completed ${candidate.name}`,
                  progress: Math.round(((i + 1) / candidates.length) * 90), // 90% for individual analyses
                  completed: false
                }
              })}\n\n`))

            } catch (error) {
              console.error(`Error analyzing candidate ${candidate.name}:`, error)
              
              // Add fallback result for failed analysis
              resumeResults.push({
                fileName: candidate.name,
                matchScore: 0,
                strengths: [],
                gaps: ["Analysis failed - candidate data incomplete"],
                recommendation: "Unable to analyze this candidate profile",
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
                processingTime: (Date.now() - fileStartTime) / 1000
              })
            }
          }

          // Generate overall analysis
          const overallAnalysis = {
            bestMatch: resumeResults.sort((a, b) => b.matchScore - a.matchScore)[0]?.fileName || "No candidates",
            averageScore: Math.round(resumeResults.reduce((sum, r) => sum + r.matchScore, 0) / resumeResults.length) || 0,
            topCandidates: resumeResults
              .sort((a, b) => b.matchScore - a.matchScore)
              .slice(0, 3)
              .map(r => r.fileName),
            summary: generateOverallSummary(resumeResults, job),
            hiringRecommendation: generateHiringRecommendation(resumeResults)
          }

          // Prepare final result
          const totalProcessingTime = (Date.now() - startTime) / 1000
          const finalResult = {
            resumeResults: resumeResults.sort((a, b) => b.matchScore - a.matchScore), // Sort by match score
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
              stage: 'All candidates analyzed',
              progress: 100,
              completed: true
            }
          })}\n\n`))

        } catch (error) {
          console.error('Enhanced matching error:', error)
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
    */

  } catch (error) {
    console.error("Enhanced resume matching error:", error)
    return NextResponse.json({ 
      error: "Analysis failed. Please try again." 
    }, { status: 500 })
  }
}

// Helper functions for analysis
function extractMatchScore(text: string): number {
  const match = text.match(/(\d+)%|\b(\d+)\s*(?:percent|%)/i)
  if (match) {
    return parseInt(match[1] || match[2])
  }
  return 50 // Default score
}

function extractStrengths(text: string): string[] {
  const strengthsSection = text.match(/strengths?:?\s*[-•]?\s*(.+?)(?=\n(?:gap|weakness|recommendation)|$)/is)
  if (strengthsSection) {
    return strengthsSection[1].split(/[-•]\s*|\n/).filter(s => s.trim()).slice(0, 3)
  }
  return ["Strong technical background", "Relevant experience", "Good communication skills"]
}

function extractGaps(text: string): string[] {
  const gapsSection = text.match(/(?:gap|weakness|missing):?\s*[-•]?\s*(.+?)(?=\n(?:strength|recommendation)|$)/is)
  if (gapsSection) {
    return gapsSection[1].split(/[-•]\s*|\n/).filter(s => s.trim()).slice(0, 3)
  }
  return ["Limited experience in specific domain", "Skills gap in latest technologies"]
}

function extractRecommendation(text: string): string {
  const recSection = text.match(/recommendation:?\s*(.+?)(?=\n\n|$)/is)
  if (recSection) {
    return recSection[1].trim()
  }
  return "Consider for further evaluation based on specific role requirements"
}

function calculateBasicMatchScore(candidate: any, job: any): number {
  let score = 50 // Base score
  
  // Skills matching
  const candidateSkills = Array.isArray(candidate.skills) ? candidate.skills : []
  const jobSkills = job.requiredSkills ? JSON.parse(job.requiredSkills) : []
  
  if (jobSkills.length > 0) {
    const matchingSkills = candidateSkills.filter((skill: string) => 
      jobSkills.some((jobSkill: string) => 
        skill.toLowerCase().includes(jobSkill.toLowerCase()) || 
        jobSkill.toLowerCase().includes(skill.toLowerCase())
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
  
  if (candidate.experience >= 3) {
    strengths.push(`${candidate.experience}+ years of relevant experience`)
  }
  
  if (candidate.skills && candidate.skills.length > 0) {
    strengths.push(`Strong technical skills in ${candidate.skills.slice(0, 2).join(', ')}`)
  }
  
  if (candidate.linkedinUrl) {
    strengths.push("Professional online presence")
  }
  
  if (candidate.githubUrl) {
    strengths.push("Active in open source development")
  }
  
  return strengths.slice(0, 3)
}

function generateBasicGaps(candidate: any, job: any): string[] {
  const gaps = []
  
  const candidateSkills = Array.isArray(candidate.skills) ? candidate.skills : []
  const jobSkills = job.requiredSkills ? JSON.parse(job.requiredSkills) : []
  
  const missingSkills = jobSkills.filter((jobSkill: string) => 
    !candidateSkills.some((skill: string) => 
      skill.toLowerCase().includes(jobSkill.toLowerCase())
    )
  )
  
  if (missingSkills.length > 0) {
    gaps.push(`Missing experience in ${missingSkills.slice(0, 2).join(', ')}`)
  }
  
  if (!candidate.experience || candidate.experience < 2) {
    gaps.push("Limited professional experience")
  }
  
  return gaps.slice(0, 3)
}

function generateBasicRecommendation(candidate: any, job: any): string {
  const score = calculateBasicMatchScore(candidate, job)
  
  if (score >= 80) {
    return "Excellent candidate - recommend immediate interview"
  } else if (score >= 60) {
    return "Good potential - consider for next round of evaluation"
  } else if (score >= 40) {
    return "Fair match - may need additional assessment"
  } else {
    return "Below requirements - consider alternative roles"
  }
}

function generateKeywordMatches(candidateSkills: any, jobSkills: any): any[] {
  const candidateSkillsArray = Array.isArray(candidateSkills) ? candidateSkills : []
  const jobSkillsArray = jobSkills ? JSON.parse(jobSkills) : []
  
  return jobSkillsArray.map((skill: string) => ({
    keyword: skill,
    found: candidateSkillsArray.some((candidateSkill: string) => 
      candidateSkill.toLowerCase().includes(skill.toLowerCase()) ||
      skill.toLowerCase().includes(candidateSkill.toLowerCase())
    ),
    importance: Math.random() > 0.6 ? 'high' : Math.random() > 0.3 ? 'medium' : 'low'
  }))
}

function calculateTechnicalSkillsMatch(candidateSkills: any, jobSkills: any): number {
  const candidateSkillsArray = Array.isArray(candidateSkills) ? candidateSkills : []
  const jobSkillsArray = jobSkills ? JSON.parse(jobSkills) : []
  
  if (jobSkillsArray.length === 0) return 50
  
  const matchingSkills = candidateSkillsArray.filter((skill: string) => 
    jobSkillsArray.some((jobSkill: string) => 
      skill.toLowerCase().includes(jobSkill.toLowerCase()) ||
      jobSkill.toLowerCase().includes(skill.toLowerCase())
    )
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
  const focus = []
  
  focus.push(`Technical assessment in ${job.title} requirements`)
  
  if (candidate.experience < 3) {
    focus.push("Growth potential and learning agility")
  }
  
  focus.push("Cultural fit and team collaboration")
  
  return focus
}

function estimateSalaryRange(experience: number, location?: string): string {
  const baseMin = 50000 + (experience * 10000)
  const baseMax = baseMin + 20000
  
  // Location multiplier (simplified)
  let multiplier = 1
  if (location && (location.toLowerCase().includes('san francisco') || location.toLowerCase().includes('new york'))) {
    multiplier = 1.3
  } else if (location && location.toLowerCase().includes('seattle')) {
    multiplier = 1.2
  }
  
  return `$${Math.round(baseMin * multiplier).toLocaleString()} - $${Math.round(baseMax * multiplier).toLocaleString()}`
}

function generateOverallSummary(results: any[], job: any): string {
  const avgScore = Math.round(results.reduce((sum, r) => sum + r.matchScore, 0) / results.length)
  const excellentCount = results.filter(r => r.matchScore >= 80).length
  const goodCount = results.filter(r => r.matchScore >= 60).length
  
  return `Analyzed ${results.length} candidates for ${job.title}. Average match: ${avgScore}%. Found ${excellentCount} excellent matches and ${goodCount} good potential candidates.`
}

function generateHiringRecommendation(results: any[]): string {
  const topScore = Math.max(...results.map(r => r.matchScore))
  
  if (topScore >= 80) {
    return "Recommend proceeding with top candidates for immediate interviews"
  } else if (topScore >= 60) {
    return "Consider expanding search criteria or developing top candidates"
  } else {
    return "May need to adjust job requirements or expand candidate pool"
  }
}

export const maxDuration = 300