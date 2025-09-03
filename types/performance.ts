// Performance Management Type Definitions

export interface PerformanceGoal {
  id: string
  employeeId: string
  parentGoalId?: string
  
  // Goal details
  title: string
  description?: string
  goalCategory: string
  goalType: 'objective' | 'key_result' | 'kpi' | 'project' | 'skill_development'
  
  // SMART criteria
  specificDescription?: string
  measurableCriteria?: string
  achievableNotes?: string
  relevantJustification?: string
  timeBoundDeadline?: string
  
  // Progress tracking
  targetValue?: number
  currentValue?: number
  unitOfMeasure?: string
  progressPercentage: number
  
  // Status and workflow
  status: 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'critical'
  completionStatus: 'not_started' | 'in_progress' | 'completed' | 'exceeded' | 'failed'
  
  // Dates
  startDate?: string
  endDate?: string
  lastUpdatedDate: string
  completedDate?: string
  
  // Review and approval
  createdBy?: string
  approvedBy?: string
  approvalDate?: string
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'revision_requested'
  
  // Weighting and scoring
  weightPercentage: number
  finalScore?: number
  managerAssessment?: number
  selfAssessment?: number
  
  // Comments and feedback
  employeeComments?: string
  managerComments?: string
  finalComments?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
  parentGoal?: PerformanceGoal
  childGoals?: PerformanceGoal[]
  creator?: {
    name: string
  }
  approver?: {
    name: string
  }
}

export interface PerformanceReviewCycle {
  id: string
  cycleName: string
  cycleType: 'annual' | 'quarterly' | 'monthly' | 'probationary' | 'project_based'
  
  // Cycle dates
  startDate: string
  endDate: string
  reviewDeadline?: string
  calibrationDeadline?: string
  
  // Cycle configuration
  reviewTemplateId?: string
  selfAssessmentEnabled: boolean
  peerReviewEnabled: boolean
  upwardReviewEnabled: boolean
  goalSettingEnabled: boolean
  developmentPlanningEnabled: boolean
  
  // Cycle status
  status: 'planning' | 'active' | 'review_period' | 'calibration' | 'completed' | 'archived'
  participationMandatory: boolean
  
  // Notifications and reminders
  reminderFrequency: number
  autoReminderEnabled: boolean
  
  tenantId: string
  createdBy?: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  totalEmployees?: number
  completedReviews?: number
  pendingReviews?: number
  averageRating?: number
}

export interface PerformanceReview {
  id: string
  employeeId: string
  reviewerId: string
  cycleId?: string
  
  // Review details
  reviewPeriodStart: string
  reviewPeriodEnd: string
  reviewType: 'annual' | 'quarterly' | 'probationary' | 'project_based' | 'ad_hoc'
  
  // Review scores
  overallRating?: number
  goalAchievementScore?: number
  competencyScore?: number
  behavioralScore?: number
  
  // Review components
  selfAssessment?: Record<string, any>
  managerAssessment?: Record<string, any>
  peerFeedback?: Record<string, any>
  upwardFeedback?: Record<string, any>
  
  // Development planning
  strengths?: string
  developmentAreas?: string
  developmentPlan?: Record<string, any>
  careerAspirations?: string
  
  // Review status and workflow
  status: 'not_started' | 'self_assessment' | 'manager_review' | 'discussion_scheduled' | 'completed' | 'acknowledged'
  selfAssessmentCompletedDate?: string
  managerReviewCompletedDate?: string
  reviewDiscussionDate?: string
  employeeAcknowledgmentDate?: string
  
  // Meeting and discussion
  reviewMeetingScheduled: boolean
  reviewMeetingDate?: string
  reviewMeetingNotes?: string
  employeeAcknowledged: boolean
  employeeAcknowledgmentComments?: string
  
  // Calibration
  calibrationSessionId?: string
  preCalibrationRating?: number
  postCalibrationRating?: number
  calibrationNotes?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
    managerName?: string
  }
  reviewer?: {
    name: string
  }
  cycle?: PerformanceReviewCycle
  goals?: PerformanceGoal[]
}

export interface PerformanceReviewTemplate {
  id: string
  templateName: string
  templateDescription?: string
  
  // Template configuration
  reviewType: 'annual' | 'quarterly' | 'probationary'
  ratingScaleType: '5_point' | '4_point' | '10_point' | 'percentage'
  ratingScaleLabels?: Record<string, string>
  
  // Sections and questions
  templateStructure: Record<string, any>
  competencies?: Record<string, any>
  behavioralIndicators?: Record<string, any>
  
  // Template settings
  selfAssessmentRequired: boolean
  goalReviewRequired: boolean
  developmentPlanningRequired: boolean
  managerCommentsRequired: boolean
  
  // Template status
  isActive: boolean
  isDefault: boolean
  version: string
  
  tenantId: string
  createdBy?: string
  createdAt: string
  updatedAt: string
}

export interface PerformanceCompetency {
  id: string
  competencyName: string
  competencyDescription?: string
  competencyCategory: 'technical' | 'leadership' | 'behavioral' | 'core_values'
  
  // Competency levels
  competencyLevels?: Array<{
    level: number
    name: string
    description: string
  }>
  behavioralIndicators?: Record<string, string[]>
  
  // Competency settings
  isCoreCompetency: boolean
  applicableRoles?: string[]
  applicableDepartments?: string[]
  applicableLevels?: string[]
  
  // Weighting
  defaultWeight: number
  
  tenantId: string
  createdBy?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface PerformanceCalibrationSession {
  id: string
  sessionName: string
  cycleId: string
  
  // Session details
  sessionDate?: string
  sessionDurationMinutes?: number
  facilitatorId?: string
  
  // Participants
  participants?: string[]
  employeesReviewed?: string[]
  
  // Session outcomes
  ratingAdjustments?: Record<string, any>
  calibrationNotes?: string
  consensusAchieved: boolean
  
  // Session status
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  facilitator?: {
    name: string
  }
  cycle?: PerformanceReviewCycle
}

export interface DevelopmentPlan {
  id: string
  employeeId: string
  reviewId?: string
  
  // Plan details
  planName: string
  planDescription?: string
  planPeriodStart?: string
  planPeriodEnd?: string
  
  // Development areas
  developmentFocus?: string[]
  currentProficiency?: Record<string, number>
  targetProficiency?: Record<string, number>
  
  // Development activities
  learningActivities?: Array<{
    id: string
    title: string
    type: string
    description?: string
    dueDate?: string
    completed: boolean
  }>
  stretchAssignments?: Array<{
    id: string
    title: string
    description?: string
    startDate?: string
    endDate?: string
    status: string
  }>
  mentoringRelationships?: Array<{
    id: string
    mentorName: string
    mentorRole: string
    focusArea: string
    frequency: string
  }>
  coachingPlan?: Record<string, any>
  
  // Progress tracking
  progressMilestones?: Array<{
    id: string
    milestone: string
    targetDate: string
    completed: boolean
    completedDate?: string
  }>
  completionPercentage: number
  lastReviewDate?: string
  nextReviewDate?: string
  
  // Plan status
  status: 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled'
  
  // Approvals and ownership
  createdBy?: string
  approvedBy?: string
  approvalDate?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
  review?: PerformanceReview
}

export interface PerformanceAnalytics {
  id: string
  employeeId: string
  reviewId?: string
  cycleId?: string
  
  // Performance metrics
  overallRating?: number
  goalAchievementPercentage?: number
  competencyAverage?: number
  peerRatingAverage?: number
  
  // Trend data
  ratingTrend: 'improving' | 'declining' | 'stable'
  previousRating?: number
  ratingChange?: number
  
  // Rankings and comparisons
  departmentRank?: number
  companyRank?: number
  percentileRank?: number
  
  // Risk indicators
  flightRiskScore?: number
  performanceRisk: 'low' | 'medium' | 'high'
  developmentUrgency: 'low' | 'medium' | 'high' | 'critical'
  
  // Recommendations
  promotionReadiness: 'not_ready' | 'developing' | 'ready' | 'overdue'
  successionPotential: 'low' | 'medium' | 'high'
  developmentRecommendations?: string[]
  
  tenantId: string
  analysisDate: string
  createdAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
}

// API Request/Response Types
export interface CreateGoalData {
  title: string
  description?: string
  goalCategory: string
  goalType: string
  targetValue?: number
  unitOfMeasure?: string
  startDate?: string
  endDate?: string
  priority?: string
  weightPercentage?: number
  specificDescription?: string
  measurableCriteria?: string
  achievableNotes?: string
  relevantJustification?: string
  timeBoundDeadline?: string
}

export interface UpdateGoalProgressData {
  currentValue?: number
  progressPercentage?: number
  employeeComments?: string
  status?: string
  completionStatus?: string
}

export interface CreateReviewCycleData {
  cycleName: string
  cycleType: string
  startDate: string
  endDate: string
  reviewDeadline?: string
  selfAssessmentEnabled?: boolean
  peerReviewEnabled?: boolean
  goalSettingEnabled?: boolean
  participationMandatory?: boolean
}

export interface SubmitSelfAssessmentData {
  selfAssessment: Record<string, any>
  strengths?: string
  developmentAreas?: string
  careerAspirations?: string
}

export interface SubmitManagerReviewData {
  managerAssessment: Record<string, any>
  overallRating: number
  goalAchievementScore?: number
  competencyScore?: number
  strengths?: string
  developmentAreas?: string
  developmentPlan?: Record<string, any>
}

export interface CreateDevelopmentPlanData {
  planName: string
  planDescription?: string
  planPeriodStart?: string
  planPeriodEnd?: string
  developmentFocus?: string[]
  learningActivities?: Array<any>
  stretchAssignments?: Array<any>
}

// Filter and Query Types
export interface PerformanceFilters {
  employeeId?: string
  department?: string
  reviewCycle?: string
  goalStatus?: string
  reviewStatus?: string
  ratingRange?: {
    min: number
    max: number
  }
  dateRange?: {
    startDate: string
    endDate: string
  }
}

// Statistics and Analytics Types
export interface PerformanceStats {
  totalEmployees: number
  reviewsCompleted: number
  reviewsPending: number
  averageRating: number
  goalCompletionRate: number
  highPerformers: number
  lowPerformers: number
  calibrationSessions: number
  
  ratingDistribution: Array<{
    rating: string
    count: number
    percentage: number
  }>
  
  departmentStats: Array<{
    departmentName: string
    employeeCount: number
    averageRating: number
    completionRate: number
    topPerformers: number
  }>
  
  goalStats: Array<{
    goalType: string
    totalGoals: number
    completedGoals: number
    averageProgress: number
  }>
  
  trendsData: Array<{
    period: string
    averageRating: number
    completionRate: number
    employeeCount: number
  }>
}

export interface PerformanceDashboardData {
  upcomingDeadlines: Array<{
    type: 'review_due' | 'goal_deadline' | 'calibration' | 'development_plan'
    title: string
    dueDate: string
    priority: 'low' | 'medium' | 'high'
    employeeName?: string
  }>
  
  recentActivity: Array<{
    type: 'goal_completed' | 'review_submitted' | 'feedback_received'
    description: string
    timestamp: string
    employeeName: string
  }>
  
  performanceAlerts: Array<{
    type: 'low_performance' | 'high_potential' | 'flight_risk' | 'overdue_review'
    message: string
    severity: 'info' | 'warning' | 'error'
    employeeName: string
    actionRequired: boolean
  }>
}