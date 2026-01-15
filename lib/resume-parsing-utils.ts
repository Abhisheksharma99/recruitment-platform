import type { ParsedCandidateData } from '@/lib/types/candidate'

/**
 * Comprehensive resume parsing prompt for extracting candidate information
 * Returns AI prompt that extracts 25+ candidate fields
 */
export function createComprehensiveResumeParsingPrompt(fileName: string): string {
  return `You are an expert resume parser for recruitment. Extract comprehensive information from this resume (${fileName}) and return ONLY a valid JSON object.

Return this EXACT JSON structure with ALL fields:
{
  "name": "candidate full name",
  "email": "email@example.com",
  "phone": "phone number with country code",
  "currentLocation": "current city, country",
  "experience": 5,
  "skills": ["skill1", "skill2", "skill3"],
  "education": "highest degree and institution",
  "linkedinUrl": "linkedin profile URL",
  "githubUrl": "github profile URL",
  "portfolioUrl": "portfolio website URL",
  "currentCompany": "current employer name",
  "currentDesignation": "current job title",
  "totalExperienceYears": 5.5,
  "relevantExperienceYears": 3.5,
  "currentCtc": 75000,
  "currentCtcCurrency": "USD",
  "expectedCtc": 90000,
  "expectedCtcCurrency": "USD",
  "salaryNegotiable": true,
  "noticePeriod": 30,
  "noticePeriodNegotiable": false,
  "earliestJoiningDate": "2026-02-01",
  "highestEducation": "Bachelor's in Computer Science",
  "specialization": "Software Engineering",
  "workModePreference": "hybrid",
  "preferredLocations": ["San Francisco", "New York"],
  "willingToRelocate": true,
  "workAuthorization": "US Citizen",
  "visaStatus": "H1B",
  "requiresSponsorship": false,
  "source": "LinkedIn",
  "referralName": "",
  "availabilityForInterview": "Available with 1 week notice",
  "summary": "Brief professional summary from resume"
}

EXTRACTION RULES:
- Extract ALL available information from the resume
- For experience: Calculate total years from work history (can be decimal like 5.5)
- For currentCtc/expectedCtc: Extract salary numbers only (no currency symbols)
- For currency: Use currency mentioned in resume or default to "USD"
- For salaryNegotiable: true if mentioned as "negotiable" or similar
- For noticePeriod: Extract in days (e.g., 30, 60, 90), default to 30 if not mentioned
- For noticePeriodNegotiable: true if notice period is mentioned as negotiable
- For earliestJoiningDate: Extract or calculate based on notice period (format: YYYY-MM-DD)
- For skills: Extract ALL technical and professional skills mentioned
- For workModePreference: Look for keywords like "remote", "hybrid", "onsite" - default to "hybrid"
- For preferredLocations: Extract from "preferred location" or "willing to work in" sections
- For willingToRelocate: true if mentioned, false otherwise
- For workAuthorization: Extract work authorization status (US Citizen, Green Card, H1B, OPT, etc.)
- For visaStatus: Current visa status if mentioned
- For requiresSponsorship: true if candidate needs visa sponsorship
- For source: Where the resume came from (LinkedIn, Referral, Direct, etc.) - use "Direct Upload" as default
- For referralName: Name of person who referred if mentioned
- For availabilityForInterview: When candidate is available for interviews
- For currentLocation: Current city and country where candidate is located
- For summary: Extract professional summary or objective (2-3 sentences max)
- Use empty string "" for missing text fields
- Use empty array [] for missing array fields
- Use 0 for missing numeric fields
- Use null for truly unavailable optional fields
- Use false for missing boolean fields

CRITICAL REQUIREMENTS:
- Return ONLY the JSON object, no markdown, no explanations, no extra text
- Ensure all JSON is valid and properly escaped
- Do not truncate the response - include complete JSON
- Be thorough and extract maximum information from the resume`
}

/**
 * Validates and cleans URL strings
 */
export function cleanUrl(url: string | null | undefined): string | null {
  if (!url || url === 'null' || url.trim() === '') return null
  const cleaned = url.trim()

  try {
    new URL(cleaned.startsWith('http') ? cleaned : `https://${cleaned}`)
    return cleaned.startsWith('http') ? cleaned : `https://${cleaned}`
  } catch {
    return null
  }
}

/**
 * Validates ISO 4217 currency codes
 */
export function validateCurrency(code: string | undefined): string {
  if (!code) return 'USD'

  const validCurrencies = [
    'USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'SGD', 'JPY',
    'CNY', 'HKD', 'CHF', 'SEK', 'NOK', 'DKK', 'NZD'
  ]

  const upper = code.toUpperCase().trim()
  return validCurrencies.includes(upper) ? upper : 'USD'
}

/**
 * Validates and formats date strings (ISO 8601)
 */
export function validateDate(dateString: string | undefined): string | null {
  if (!dateString) return null

  try {
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return null

    // Check if date is not in the past and within 1 year
    const now = new Date()
    const oneYearFromNow = new Date()
    oneYearFromNow.setFullYear(now.getFullYear() + 1)

    if (date < now || date > oneYearFromNow) {
      return null
    }

    return date.toISOString().split('T')[0] // Return YYYY-MM-DD
  } catch {
    return null
  }
}

/**
 * Sanitizes and validates AI-extracted candidate data
 */
export function sanitizeCandidateData(parsedData: any): ParsedCandidateData {
  return {
    // Basic Information
    name: parsedData.name || '',
    email: parsedData.email || '',
    phone: parsedData.phone || '',
    location: parsedData.currentLocation || parsedData.location || '',
    currentLocation: parsedData.currentLocation || parsedData.location || '',

    // Experience & Summary (validate ranges)
    experience: Math.max(0, Math.min(50, parseInt(parsedData.experience) || 0)),
    summary: parsedData.summary || '',
    totalExperienceYears: parsedData.totalExperienceYears
      ? Math.max(0, Math.min(50, parseFloat(parsedData.totalExperienceYears)))
      : undefined,
    relevantExperienceYears: parsedData.relevantExperienceYears
      ? Math.max(0, Math.min(50, parseFloat(parsedData.relevantExperienceYears)))
      : undefined,

    // Skills & Education (validate arrays)
    skills: Array.isArray(parsedData.skills) ? parsedData.skills.slice(0, 30) : [],
    education: parsedData.education || '',
    highestEducation: parsedData.highestEducation || undefined,
    specialization: parsedData.specialization || undefined,

    // Professional URLs (validate and clean)
    linkedinUrl: cleanUrl(parsedData.linkedinUrl) || '',
    githubUrl: cleanUrl(parsedData.githubUrl) || '',
    portfolioUrl: cleanUrl(parsedData.portfolioUrl) || '',
    resumeUrl: parsedData.resumeUrl || undefined,

    // Employment Details
    currentCompany: parsedData.currentCompany || undefined,
    currentDesignation: parsedData.currentDesignation || undefined,

    // Compensation (validate ranges and currency)
    currentCtc: parsedData.currentCtc
      ? Math.max(0, Math.min(10000000, parseFloat(parsedData.currentCtc)))
      : undefined,
    currentCtcCurrency: validateCurrency(parsedData.currentCtcCurrency),
    expectedCtc: parsedData.expectedCtc
      ? Math.max(0, Math.min(10000000, parseFloat(parsedData.expectedCtc)))
      : undefined,
    expectedCtcCurrency: validateCurrency(parsedData.expectedCtcCurrency),
    salaryNegotiable: parsedData.salaryNegotiable === true ||
      parsedData.salaryNegotiable === 'true',

    // Availability (validate notice period and dates)
    noticePeriod: parsedData.noticePeriod
      ? Math.max(0, Math.min(365, parseInt(parsedData.noticePeriod)))
      : undefined,
    noticePeriodNegotiable: parsedData.noticePeriodNegotiable === true ||
      parsedData.noticePeriodNegotiable === 'true',
    earliestJoiningDate: validateDate(parsedData.earliestJoiningDate),
    availabilityForInterview: parsedData.availabilityForInterview || undefined,

    // Location Preferences (validate arrays and work mode)
    preferredLocations: Array.isArray(parsedData.preferredLocations)
      ? parsedData.preferredLocations.slice(0, 10)
      : undefined,
    willingToRelocate: parsedData.willingToRelocate === true ||
      parsedData.willingToRelocate === 'true',
    workModePreference: ['remote', 'hybrid', 'onsite'].includes(
      parsedData.workModePreference?.toLowerCase()
    )
      ? (parsedData.workModePreference.toLowerCase() as 'remote' | 'hybrid' | 'onsite')
      : 'hybrid',

    // Work Authorization
    workAuthorization: parsedData.workAuthorization || undefined,
    visaStatus: parsedData.visaStatus || undefined,
    requiresSponsorship: parsedData.requiresSponsorship === true ||
      parsedData.requiresSponsorship === 'true',

    // Source & Referral
    source: parsedData.source || undefined,
    referralName: parsedData.referralName || undefined
  }
}
