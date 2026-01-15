export interface ParsedCandidateData {
  // Basic Information
  name: string
  email: string
  phone: string
  location: string
  currentLocation?: string

  // Experience & Summary
  experience: number
  summary: string

  // Skills & Education
  skills: string[]
  education: string
  highestEducation?: string
  specialization?: string

  // Professional URLs
  linkedinUrl: string
  githubUrl: string
  portfolioUrl: string
  resumeUrl?: string

  // Employment Details
  currentCompany?: string
  currentDesignation?: string
  totalExperienceYears?: number
  relevantExperienceYears?: number

  // Compensation
  currentCtc?: number
  currentCtcCurrency?: string
  expectedCtc?: number
  expectedCtcCurrency?: string
  salaryNegotiable?: boolean

  // Availability
  noticePeriod?: number
  noticePeriodNegotiable?: boolean
  earliestJoiningDate?: string | null
  availabilityForInterview?: string

  // Location Preferences
  preferredLocations?: string[]
  willingToRelocate?: boolean
  workModePreference?: 'remote' | 'hybrid' | 'onsite'

  // Work Authorization
  workAuthorization?: string
  visaStatus?: string
  requiresSponsorship?: boolean

  // Source & Referral
  source?: string
  referralName?: string
}

export interface ParseResult {
  success: boolean
  data?: ParsedCandidateData
  metadata?: {
    processingTime: number
    tokensUsed: number
    fileSize: number
    fileName: string
    modelUsed?: string
    fieldsExtracted?: number
    missingFields?: string[]
  }
  error?: string
}
