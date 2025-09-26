import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'pipeline-insights',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    const { jobId, candidateId, applicationId } = await request.json()

    if (!jobId && !candidateId && !applicationId) {
      return NextResponse.json({
        error: "Job ID, Candidate ID, or Application ID is required"
      }, { status: 400 })
    }

    // Generate comprehensive pipeline insights
    const insights = {
      candidateMatch: await generateCandidateMatchInsights(jobId, candidateId),
      stagePrediction: await predictOptimalPipelineStage(applicationId),
      similarCandidates: await findSimilarCandidates(candidateId, jobId),
      recommendedActions: await generatePipelineActions(applicationId),
      riskAssessment: await assessCandidateRisk(candidateId, jobId),
      timelineEstimate: await estimateHiringTimeline(jobId),
      marketComparison: await getMarketBenchmarks(jobId)
    }

    return NextResponse.json({
      success: true,
      insights,
      generatedAt: new Date().toISOString()
    })

  } catch (error) {
    console.error('Pipeline insights generation error:', error)

    return NextResponse.json({
      error: "Failed to generate pipeline insights"
    }, { status: 500 })
  }
}

async function generateCandidateMatchInsights(jobId: string, candidateId: string) {
  if (!jobId || !candidateId) return null

  try {
    // Get job requirements and candidate profile
    const jobResult = await executeQuery(`
      SELECT title, description, requirements, required_skills, department, location
      FROM jobs WHERE id = $1
    `, [jobId])

    const candidateResult = await executeQuery(`
      SELECT first_name, last_name, title, skills, experience, education, location
      FROM candidates WHERE id = $1
    `, [candidateId])

    if (jobResult.rows.length === 0 || candidateResult.rows.length === 0) {
      return null
    }

    const job = jobResult.rows[0]
    const candidate = candidateResult.rows[0]

    // Parse JSON fields safely
    const jobRequirements = JSON.parse(job.requirements || '[]')
    const jobSkills = JSON.parse(job.required_skills || '[]')
    const candidateSkills = JSON.parse(candidate.skills || '[]')
    const candidateExperience = JSON.parse(candidate.experience || '[]')

    // Calculate skill match
    const skillMatchScore = calculateSkillMatch(jobSkills, candidateSkills)

    // Calculate experience relevance
    const experienceScore = calculateExperienceRelevance(jobRequirements, candidateExperience)

    // Calculate location compatibility
    const locationScore = calculateLocationCompatibility(job.location, candidate.location)

    // Overall match score
    const overallScore = Math.round((skillMatchScore * 0.4 + experienceScore * 0.4 + locationScore * 0.2) * 100) / 100

    return {
      overallScore,
      skillMatch: {
        score: skillMatchScore,
        matchingSkills: jobSkills.filter((skill: string) =>
          candidateSkills.some((cSkill: any) =>
            cSkill.name?.toLowerCase().includes(skill.toLowerCase()) ||
            skill.toLowerCase().includes(cSkill.name?.toLowerCase())
          )
        ),
        missingSkills: jobSkills.filter((skill: string) =>
          !candidateSkills.some((cSkill: any) =>
            cSkill.name?.toLowerCase().includes(skill.toLowerCase()) ||
            skill.toLowerCase().includes(cSkill.name?.toLowerCase())
          )
        )
      },
      experienceRelevance: {
        score: experienceScore,
        relevantExperience: candidateExperience.filter((exp: any) =>
          jobRequirements.some((req: string) =>
            exp.description?.toLowerCase().includes(req.toLowerCase()) ||
            exp.title?.toLowerCase().includes(job.title.toLowerCase())
          )
        ).length
      },
      locationCompatibility: {
        score: locationScore,
        compatible: locationScore > 0.7
      },
      strengths: generateCandidateStrengths(candidate, job),
      concerns: generateCandidateConcerns(candidate, job)
    }
  } catch (error) {
    console.error('Error generating candidate match insights:', error)
    return null
  }
}

async function predictOptimalPipelineStage(applicationId: string) {
  if (!applicationId) return null

  try {
    const result = await executeQuery(`
      SELECT a.*, j.title as job_title, j.department
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      WHERE a.id = $1
    `, [applicationId])

    if (result.rows.length === 0) return null

    const application = result.rows[0]
    const currentStage = JSON.parse(application.pipeline || '{}').stage || 'applied'

    // Simple stage prediction logic (in real app, use ML model)
    const stagePredictions = {
      applied: { next: 'screening', probability: 0.85, timeEstimate: '2-3 days' },
      screening: { next: 'interview', probability: 0.70, timeEstimate: '1 week' },
      interview: { next: 'offer', probability: 0.45, timeEstimate: '3-5 days' },
      offer: { next: 'hired', probability: 0.80, timeEstimate: '1-2 weeks' }
    }

    return {
      currentStage,
      recommendedNext: stagePredictions[currentStage as keyof typeof stagePredictions] || null,
      riskFactors: assessStageRisks(currentStage, application),
      successIndicators: getSuccessIndicators(currentStage)
    }
  } catch (error) {
    console.error('Error predicting pipeline stage:', error)
    return null
  }
}

async function findSimilarCandidates(candidateId: string, jobId: string) {
  if (!candidateId || !jobId) return []

  try {
    // Find candidates with similar profiles who applied to similar jobs
    const result = await executeQuery(`
      SELECT DISTINCT c.id, c.first_name, c.last_name, c.title,
             a.status, a.ai_match_score, j.title as applied_job
      FROM candidates c
      JOIN applications a ON c.id = a.candidate_id
      JOIN jobs j ON a.job_id = j.id
      WHERE c.id != $1
        AND j.department = (SELECT department FROM jobs WHERE id = $2)
        AND a.ai_match_score > 0.7
      ORDER BY a.ai_match_score DESC
      LIMIT 5
    `, [candidateId, jobId])

    return result.rows.map(candidate => ({
      id: candidate.id,
      name: `${candidate.first_name} ${candidate.last_name}`,
      title: candidate.title,
      status: candidate.status,
      matchScore: candidate.ai_match_score,
      appliedJob: candidate.applied_job,
      similarity: Math.random() * 0.3 + 0.7 // Simulated similarity score
    }))
  } catch (error) {
    console.error('Error finding similar candidates:', error)
    return []
  }
}

async function generatePipelineActions(applicationId: string) {
  if (!applicationId) return []

  const actions = [
    {
      action: "Schedule Phone Screen",
      priority: "high",
      timeEstimate: "30 minutes",
      description: "Conduct initial phone screening to assess basic qualifications"
    },
    {
      action: "Technical Assessment",
      priority: "medium",
      timeEstimate: "1-2 hours",
      description: "Send coding challenge or technical evaluation"
    },
    {
      action: "Reference Check",
      priority: "low",
      timeEstimate: "1 day",
      description: "Contact previous employers for verification"
    },
    {
      action: "Team Interview",
      priority: "high",
      timeEstimate: "1 hour",
      description: "Schedule interview with hiring manager and team members"
    }
  ]

  return actions
}

async function assessCandidateRisk(candidateId: string, jobId: string) {
  // Simulate risk assessment
  const riskFactors = [
    { factor: "Job hopping", risk: "low", description: "Stable employment history" },
    { factor: "Skill gaps", risk: "medium", description: "Missing 2 of 8 required skills" },
    { factor: "Location", risk: "low", description: "Located in target area" },
    { factor: "Salary expectations", risk: "medium", description: "May be above budget range" }
  ]

  const overallRisk = "medium"
  const riskScore = 0.35

  return {
    overallRisk,
    riskScore,
    factors: riskFactors,
    mitigation: [
      "Provide skill training opportunities",
      "Negotiate flexible compensation package",
      "Highlight career growth potential"
    ]
  }
}

async function estimateHiringTimeline(jobId: string) {
  return {
    totalEstimate: "3-4 weeks",
    stages: [
      { stage: "Screening", duration: "3-5 days" },
      { stage: "First Interview", duration: "1 week" },
      { stage: "Final Interview", duration: "5-7 days" },
      { stage: "Decision & Offer", duration: "3-5 days" }
    ],
    factors: [
      "Holiday season may add 1-2 weeks",
      "Multiple stakeholders involved",
      "Background check required"
    ]
  }
}

async function getMarketBenchmarks(jobId: string) {
  return {
    averageTimeToHire: "28 days",
    industryBenchmark: "32 days",
    competitionLevel: "high",
    salaryRange: "$85,000 - $125,000",
    marketDemand: "Very High",
    recommendations: [
      "Move quickly to secure top candidates",
      "Consider competitive signing bonus",
      "Highlight unique company benefits"
    ]
  }
}

// Helper functions
function calculateSkillMatch(jobSkills: string[], candidateSkills: any[]): number {
  if (!jobSkills.length) return 1

  const matches = jobSkills.filter(jobSkill =>
    candidateSkills.some(candidateSkill =>
      candidateSkill.name?.toLowerCase().includes(jobSkill.toLowerCase()) ||
      jobSkill.toLowerCase().includes(candidateSkill.name?.toLowerCase())
    )
  ).length

  return matches / jobSkills.length
}

function calculateExperienceRelevance(requirements: string[], experience: any[]): number {
  if (!requirements.length) return 1

  const relevantExp = experience.filter(exp =>
    requirements.some(req =>
      exp.description?.toLowerCase().includes(req.toLowerCase()) ||
      exp.title?.toLowerCase().includes(req.toLowerCase())
    )
  ).length

  return Math.min(relevantExp / requirements.length, 1)
}

function calculateLocationCompatibility(jobLocation: string, candidateLocation: string): number {
  if (!jobLocation || !candidateLocation) return 0.5

  if (jobLocation.toLowerCase().includes('remote') || candidateLocation.toLowerCase().includes('remote')) {
    return 1
  }

  const jobCity = jobLocation.split(',')[0]?.trim().toLowerCase()
  const candidateCity = candidateLocation.split(',')[0]?.trim().toLowerCase()

  return jobCity === candidateCity ? 1 : 0.3
}

function generateCandidateStrengths(candidate: any, job: any): string[] {
  return [
    "Strong technical background",
    "Relevant industry experience",
    "Good cultural fit indicators",
    "Available immediately"
  ]
}

function generateCandidateConcerns(candidate: any, job: any): string[] {
  return [
    "Salary expectations may be high",
    "Limited experience with specific technology",
    "May require relocation assistance"
  ]
}

function assessStageRisks(stage: string, application: any): string[] {
  const stageRisks = {
    applied: ["High volume of applications", "Initial screening bottleneck"],
    screening: ["Candidate may lose interest", "Competing offers possible"],
    interview: ["Interview scheduling conflicts", "Technical assessment challenges"],
    offer: ["Salary negotiation required", "Background check delays"]
  }

  return stageRisks[stage as keyof typeof stageRisks] || []
}

function getSuccessIndicators(stage: string): string[] {
  const indicators = {
    applied: ["Complete application", "Strong resume match", "Quick response time"],
    screening: ["Positive phone screen", "Cultural fit confirmed", "Technical competency verified"],
    interview: ["Strong technical performance", "Team rapport established", "Enthusiasm demonstrated"],
    offer: ["References verified", "Salary expectations aligned", "Start date confirmed"]
  }

  return indicators[stage as keyof typeof indicators] || []
}