// Automation Engine Type Definitions

export interface Product {
  id: string
  name: string
  tagline: string
  description: string
  url: string
  category: string
  features: string[]
  targetAudience: string
  keywords: string[]
  tone: 'professional' | 'casual' | 'friendly' | 'technical' | 'humorous'
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface SubredditRule {
  subreddit: string
  tone: 'professional' | 'casual' | 'friendly' | 'technical' | 'humorous'
  maxRepliesPerDay: number
  postingAllowed: boolean
}

export interface AutomationConfig {
  // Product info
  productName: string
  productDescription: string
  productUrl: string
  tone: 'professional' | 'casual' | 'friendly' | 'technical' | 'humorous'

  // Targeting
  subreddits: string[]
  keywords: string[]

  // Auto-reply settings
  maxHoursOld: number
  repliesPerRun: number
  autoPost: boolean
  runIntervalMinutes: number
  isActive: boolean

  // Auto-post settings
  minPostIntervalMinutes: number
  maxPostsPerDayPerSubreddit: number

  // Per-subreddit rules
  subredditRules: SubredditRule[]

  // Safety
  maxRepliesPerSubredditPerDay: number
  minTimeBetweenSameSubredditMinutes: number
  maxActionsPerHour: number

  // Product selection
  activeProductId?: string

  // Metadata
  updatedAt: string
}

export type AutomationLogActionType =
  | 'scan'
  | 'filter'
  | 'generate_reply'
  | 'post_reply'
  | 'queue_reply'
  | 'auto_post'
  | 'error'

export interface AutomationLogEntry {
  id: string
  timestamp: string
  actionType: AutomationLogActionType
  details: string
  status: 'success' | 'error' | 'skipped'
  metadata?: Record<string, unknown>
}

export interface AutomationRunResult {
  scanned: number
  filtered: number
  generated: number
  posted: number
  queued: number
  errors: number
  logEntries: AutomationLogEntry[]
}

export interface ScheduledPost {
  id: string
  subreddit: string
  title: string
  body: string
  scheduledAt: string
  status: 'pending' | 'posted' | 'failed' | 'cancelled'
  postedAt?: string
  error?: string
  productId?: string
  isRecurring: boolean
  recurringSchedule?: {
    dayOfWeek: number // 0=Sunday, 6=Saturday
    hour: number
    minute: number
  }
  createdAt: string
  updatedAt: string
}

export interface AutomationStatus {
  isActive: boolean
  lastRunAt: string | null
  nextRunAt: string | null
  config: AutomationConfig
  recentLogs: AutomationLogEntry[]
  stats: {
    totalRuns: number
    totalRepliesPosted: number
    totalRepliesQueued: number
    totalErrors: number
  }
}
