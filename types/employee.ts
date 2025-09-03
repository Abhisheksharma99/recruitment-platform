// Employee Management Type Definitions

export interface Department {
  id: string
  name: string
  description?: string
  headOfDepartment?: string
  parentDepartment?: string
  budget?: number
  costCenter?: string
  location?: string
  tenantId: string
  isActive: boolean
  createdAt: string
  updatedAt: string
  
  // Computed fields
  headOfDepartmentName?: string
  parentDepartmentName?: string
  employeeCount?: number
  subDepartments?: Department[]
}

export interface EmployeeProfile {
  id: string
  userId: string
  employeeId?: string
  departmentId?: string
  jobTitle?: string
  jobLevel?: 'intern' | 'junior' | 'senior' | 'lead' | 'manager' | 'director' | 'vp' | 'c_level'
  employmentType?: 'full_time' | 'part_time' | 'contract' | 'intern'
  employmentStatus?: 'active' | 'inactive' | 'terminated' | 'on_leave'
  hireDate?: string
  terminationDate?: string
  probationEndDate?: string
  
  // Reporting Structure
  managerId?: string
  directReports?: string[]
  
  // Personal Information
  dateOfBirth?: string
  gender?: string
  maritalStatus?: string
  nationality?: string
  workAuthorization?: 'citizen' | 'permanent_resident' | 'visa_holder'
  
  // Contact Information
  emergencyContactName?: string
  emergencyContactRelationship?: string
  emergencyContactPhone?: string
  emergencyContactEmail?: string
  
  // Work Information
  workLocation?: string
  remoteWorkEligible?: boolean
  officeLocation?: string
  workSchedule?: 'standard' | 'flexible' | 'shift_work'
  
  // Compensation
  salaryCurrency?: string
  salaryFrequency?: 'annual' | 'monthly' | 'hourly'
  overtimeEligible?: boolean
  
  // Leave Information
  annualLeaveDays?: number
  sickLeaveDays?: number
  personalLeaveDays?: number
  leaveDaysUsed?: number
  leaveYearStart?: string
  
  // Professional Information
  skills?: string[]
  certifications?: Certification[]
  educationLevel?: string
  languages?: Language[]
  
  // System Fields
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed/Related Fields
  user?: {
    name: string
    email: string
    phone?: string
    avatar?: string
  }
  department?: {
    name: string
    location?: string
  }
  manager?: {
    name: string
    email: string
  }
  directReportDetails?: Array<{
    id: string
    name: string
    jobTitle?: string
  }>
}

export interface Certification {
  name: string
  issuingOrganization: string
  issueDate?: string
  expiryDate?: string
  credentialId?: string
  verificationUrl?: string
}

export interface Language {
  language: string
  proficiency: 'basic' | 'intermediate' | 'advanced' | 'native'
}

export interface EmployeeDocument {
  id: string
  employeeId: string
  documentType: string
  documentName: string
  filePath?: string
  fileSize?: number
  mimeType?: string
  uploadedBy?: string
  isConfidential: boolean
  isRequired: boolean
  expiryDate?: string
  status: 'active' | 'archived' | 'expired'
  notes?: string
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  uploadedByName?: string
  daysUntilExpiry?: number
  isExpired?: boolean
  isExpiringSoon?: boolean
}

export interface PerformanceReview {
  id: string
  employeeId: string
  reviewerId: string
  reviewPeriodStart: string
  reviewPeriodEnd: string
  reviewType: 'annual' | 'quarterly' | 'probation' | 'project'
  
  // Ratings (1-5 scale)
  overallRating?: number
  technicalSkillsRating?: number
  communicationRating?: number
  teamworkRating?: number
  leadershipRating?: number
  
  // Review Content
  achievements?: string
  areasForImprovement?: string
  goalsNextPeriod?: string
  reviewerComments?: string
  employeeComments?: string
  
  // Status
  status: 'draft' | 'in_review' | 'completed' | 'archived'
  dueDate?: string
  completedDate?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  employee?: {
    name: string
    jobTitle?: string
  }
  reviewer?: {
    name: string
    jobTitle?: string
  }
}

export interface EmployeeGoal {
  id: string
  employeeId: string
  managerId: string
  title: string
  description?: string
  category?: 'professional' | 'personal' | 'skill_development' | 'project'
  priority: 'low' | 'medium' | 'high' | 'critical'
  targetDate?: string
  completionDate?: string
  status: 'not_started' | 'in_progress' | 'completed' | 'cancelled'
  progressPercentage: number
  successCriteria?: string
  notes?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  employee?: {
    name: string
    jobTitle?: string
  }
  manager?: {
    name: string
  }
  daysUntilDue?: number
  isOverdue?: boolean
}

export interface TimeOffRequest {
  id: string
  employeeId: string
  managerId?: string
  leaveType: 'annual' | 'sick' | 'personal' | 'maternity' | 'paternity' | 'unpaid'
  startDate: string
  endDate: string
  totalDays: number
  reason?: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  approvedBy?: string
  approvedDate?: string
  rejectionReason?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  employee?: {
    name: string
    jobTitle?: string
  }
  manager?: {
    name: string
  }
  approver?: {
    name: string
  }
  daysFromNow?: number
  duration?: string
}

export interface OnboardingWorkflow {
  id: string
  name: string
  description?: string
  departmentId?: string
  jobLevel?: string
  isActive: boolean
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  tasks?: OnboardingTask[]
  department?: {
    name: string
  }
}

export interface OnboardingTask {
  id: string
  workflowId: string
  taskName: string
  description?: string
  assignedToRole: 'hr' | 'manager' | 'it' | 'employee'
  dueDaysAfterStart: number
  isRequired: boolean
  taskOrder: number
}

export interface EmployeeOnboarding {
  id: string
  employeeId: string
  workflowId: string
  taskId: string
  status: 'not_started' | 'in_progress' | 'completed' | 'skipped'
  assignedTo?: string
  completedBy?: string
  dueDate?: string
  completedDate?: string
  notes?: string
  
  // Related data
  employee?: {
    name: string
    jobTitle?: string
  }
  task?: {
    taskName: string
    description?: string
    assignedToRole: string
  }
  assignee?: {
    name: string
  }
  completer?: {
    name: string
  }
}

// API Request/Response Types
export interface CreateEmployeeProfileData {
  userId: string
  employeeId?: string
  departmentId?: string
  jobTitle?: string
  jobLevel?: string
  employmentType?: string
  hireDate?: string
  managerId?: string
  workLocation?: string
  annualLeaveDays?: number
  sickLeaveDays?: number
  personalLeaveDays?: number
  skills?: string[]
  certifications?: Certification[]
  languages?: Language[]
}

export interface UpdateEmployeeProfileData {
  departmentId?: string
  jobTitle?: string
  jobLevel?: string
  employmentType?: string
  employmentStatus?: string
  managerId?: string
  workLocation?: string
  remoteWorkEligible?: boolean
  skills?: string[]
  certifications?: Certification[]
  languages?: Language[]
}

export interface CreateDepartmentData {
  name: string
  description?: string
  headOfDepartment?: string
  parentDepartment?: string
  budget?: number
  costCenter?: string
  location?: string
}

export interface UpdateDepartmentData {
  name?: string
  description?: string
  headOfDepartment?: string
  parentDepartment?: string
  budget?: number
  costCenter?: string
  location?: string
  isActive?: boolean
}

export interface CreateTimeOffRequestData {
  leaveType: string
  startDate: string
  endDate: string
  totalDays: number
  reason?: string
}

export interface UpdateTimeOffRequestData {
  status?: 'approved' | 'rejected'
  rejectionReason?: string
}

export interface CreatePerformanceReviewData {
  employeeId: string
  reviewPeriodStart: string
  reviewPeriodEnd: string
  reviewType: string
  dueDate?: string
}

export interface UpdatePerformanceReviewData {
  overallRating?: number
  technicalSkillsRating?: number
  communicationRating?: number
  teamworkRating?: number
  leadershipRating?: number
  achievements?: string
  areasForImprovement?: string
  goalsNextPeriod?: string
  reviewerComments?: string
  employeeComments?: string
  status?: string
  completedDate?: string
}

// Filter and Query Types
export interface EmployeeFilters {
  department?: string
  employmentStatus?: string
  jobLevel?: string
  managerId?: string
  search?: string
  skills?: string[]
}

export interface DepartmentFilters {
  parentDepartment?: string
  headOfDepartment?: string
  isActive?: boolean
  search?: string
}

export interface TimeOffFilters {
  employeeId?: string
  status?: string
  leaveType?: string
  startDate?: string
  endDate?: string
}

// Statistics and Analytics Types
export interface EmployeeStats {
  totalEmployees: number
  activeEmployees: number
  newHiresThisMonth: number
  averageExperience: number
  departmentDistribution: Array<{
    department: string
    count: number
  }>
  jobLevelDistribution: Array<{
    level: string
    count: number
  }>
  employmentTypeDistribution: Array<{
    type: string
    count: number
  }>
}

export interface DepartmentStats {
  totalDepartments: number
  averageEmployeesPerDepartment: number
  largestDepartment: {
    name: string
    employeeCount: number
  }
  departmentBudgetTotal?: number
}

export interface TimeOffStats {
  totalPendingRequests: number
  totalApprovedRequests: number
  averageDaysRequested: number
  leaveTypeDistribution: Array<{
    type: string
    count: number
    totalDays: number
  }>
  monthlyTrends: Array<{
    month: string
    requests: number
    totalDays: number
  }>
}