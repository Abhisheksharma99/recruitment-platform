import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'job-insights',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {

    const { jobDescription, jobTitle, department, requirements } = await request.json()

    if (!jobDescription || !jobTitle) {
      return NextResponse.json({
        error: "Job description and title are required"
    }, { status: 400 });
    }

    // AI-powered insights for job posting optimization
    const insights = {
      skillsExtracted: extractSkillsFromDescription(jobDescription, requirements),
      difficultyLevel: assessJobDifficulty(jobDescription, requirements),
      marketDemand: await getMarketDemandInsights(jobTitle, department),
      optimizationSuggestions: generateOptimizationSuggestions(jobDescription, jobTitle),
      salaryRecommendation: await getSalaryRecommendation(jobTitle, department),
      tagsGenerated: generateJobTags(jobDescription, jobTitle, department)
    }

    return NextResponse.json({
      success: true,
      insights,
      processingTime: Date.now()
    })
  } catch (error) {
    console.error('Job insights generation error:', error)
    return NextResponse.json({
      error: "Failed to generate job insights"
    }, { status: 500 })
  }
}

function extractSkillsFromDescription(description: string, requirements: string[]): string[] {
  const skillKeywords = [
    'JavaScript', 'TypeScript', 'React', 'Vue', 'Angular', 'Node.js', 'Python', 
    'Java', 'C#', 'PHP', 'Ruby', 'Go', 'Rust', 'SQL', 'MongoDB', 'PostgreSQL',
    'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Git', 'HTML', 'CSS',
    'Machine Learning', 'Data Science', 'AI', 'DevOps', 'Agile', 'Scrum',
    'REST API', 'GraphQL', 'Microservices', 'Testing', 'CI/CD'
  ]
  
  const text = (description + ' ' + requirements.join(' ')).toLowerCase()
  return skillKeywords.filter(skill => 
    text.includes(skill.toLowerCase())
  )
}

function assessJobDifficulty(description: string, requirements: string[]): {
  level: 'Entry' | 'Mid' | 'Senior' | 'Lead',
  score: number,
  factors: string[]
} {
  const text = (description + ' ' + requirements.join(' ')).toLowerCase()
  const factors = []
  let score = 0
  
  // Experience indicators
  if (text.includes('5+ years') || text.includes('senior') || text.includes('lead')) {
    score += 3
    factors.push('Senior experience required')
  }
  if (text.includes('3+ years') || text.includes('mid') || text.includes('intermediate')) {
    score += 2
    factors.push('Mid-level experience required')
  }
  if (text.includes('entry') || text.includes('junior') || text.includes('0-2 years')) {
    score += 1
    factors.push('Entry-level position')
  }
  
  // Technical complexity indicators
  if (text.includes('architecture') || text.includes('system design') || text.includes('scalability')) {
    score += 2
    factors.push('System architecture knowledge required')
  }
  if (text.includes('mentoring') || text.includes('leadership') || text.includes('team lead')) {
    score += 2
    factors.push('Leadership responsibilities')
  }
  
  const level = score >= 5 ? 'Lead' : score >= 3 ? 'Senior' : score >= 2 ? 'Mid' : 'Entry'
  
  return { level, score, factors }
}

async function getMarketDemandInsights(jobTitle: string, department: string): Promise<{
  demand: 'High' | 'Medium' | 'Low',
  trend: 'Growing' | 'Stable' | 'Declining',
  competitiveness: number
}> {
  // Simulate market data analysis
  const techRoles = ['developer', 'engineer', 'programmer', 'architect', 'devops']
  const isTechRole = techRoles.some(role => jobTitle.toLowerCase().includes(role))
  
  return {
    demand: isTechRole ? 'High' : 'Medium',
    trend: isTechRole ? 'Growing' : 'Stable',
    competitiveness: isTechRole ? 8.5 : 6.0
  }
}

function generateOptimizationSuggestions(description: string, title: string): string[] {
  const suggestions = []
  
  if (description.length < 200) {
    suggestions.push('Consider expanding the job description to provide more details about responsibilities and company culture')
  }
  
  if (!description.toLowerCase().includes('benefit') && !description.toLowerCase().includes('perk')) {
    suggestions.push('Adding information about benefits and perks can increase application rates')
  }
  
  if (!description.toLowerCase().includes('remote') && !description.toLowerCase().includes('hybrid')) {
    suggestions.push('Consider mentioning work arrangement (remote/hybrid/on-site) as it\'s important to candidates')
  }
  
  if (!title.toLowerCase().includes('senior') && !title.toLowerCase().includes('junior') && !title.toLowerCase().includes('lead')) {
    suggestions.push('Consider adding seniority level to the job title for better candidate matching')
  }
  
  return suggestions
}

async function getSalaryRecommendation(jobTitle: string, department: string): Promise<{
  range: string,
  confidence: number,
  source: string
}> {
  // Simulate salary data lookup
  const techSalaries: Record<string, string> = {
    'software engineer': '$70,000 - $120,000',
    'senior software engineer': '$90,000 - $150,000',
    'frontend developer': '$65,000 - $110,000',
    'backend developer': '$70,000 - $125,000',
    'full stack developer': '$75,000 - $130,000',
    'data scientist': '$80,000 - $140,000',
    'product manager': '$85,000 - $140,000',
    'designer': '$60,000 - $100,000'
  }
  
  const titleLower = jobTitle.toLowerCase()
  const matchedRole = Object.keys(techSalaries).find(role => titleLower.includes(role))
  
  return {
    range: matchedRole ? techSalaries[matchedRole] : '$50,000 - $90,000',
    confidence: matchedRole ? 0.85 : 0.60,
    source: 'Market analysis based on similar roles'
  }
}

function generateJobTags(description: string, title: string, department: string): string[] {
  const tags = []
  const text = (description + ' ' + title + ' ' + department).toLowerCase()
  
  // Technical tags
  if (text.includes('react') || text.includes('frontend')) tags.push('Frontend')
  if (text.includes('backend') || text.includes('api') || text.includes('server')) tags.push('Backend')
  if (text.includes('full stack') || text.includes('fullstack')) tags.push('Full Stack')
  if (text.includes('mobile') || text.includes('ios') || text.includes('android')) tags.push('Mobile')
  if (text.includes('data') || text.includes('analytics')) tags.push('Data')
  if (text.includes('machine learning') || text.includes('ai')) tags.push('AI/ML')
  if (text.includes('devops') || text.includes('infrastructure')) tags.push('DevOps')
  if (text.includes('security') || text.includes('cybersecurity')) tags.push('Security')
  
  // Level tags
  if (text.includes('senior') || text.includes('lead') || text.includes('principal')) tags.push('Senior Level')
  if (text.includes('junior') || text.includes('entry')) tags.push('Entry Level')
  if (text.includes('mid') || text.includes('intermediate')) tags.push('Mid Level')
  
  // Work arrangement tags
  if (text.includes('remote')) tags.push('Remote')
  if (text.includes('hybrid')) tags.push('Hybrid')
  if (text.includes('on-site') || text.includes('office')) tags.push('On-site')
  
  return [...new Set(tags)] // Remove duplicates
}