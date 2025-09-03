// Payroll & Compensation Management Type Definitions

export interface PayGrade {
  id: string
  gradeName: string
  gradeCode: string
  gradeLevel: number
  
  // Salary range
  minSalary: number
  midSalary: number
  maxSalary: number
  
  // Currency and market data
  currencyCode: string
  marketDataSource?: string
  lastMarketReviewDate?: string
  
  // Grade configuration
  description?: string
  jobFamilies: string[]
  locations: string[]
  
  tenantId: string
  isActive: boolean
  effectiveDate: string
  createdAt: string
  updatedAt: string
}

export interface EmployeeCompensation {
  id: string
  employeeId: string
  
  // Current compensation
  baseSalary: number
  hourlyRate?: number
  annualSalary?: number
  
  // Compensation structure
  payGradeId?: string
  payType: 'salary' | 'hourly' | 'contract' | 'commission'
  payFrequency: 'weekly' | 'bi_weekly' | 'monthly' | 'annual'
  
  // Position in range
  compaRatio?: number
  percentileInRange?: number
  
  // Variable compensation
  targetBonusPercentage: number
  commissionRate: number
  equityGrants?: Array<{
    grantDate: string
    shares: number
    strikePrice?: number
    vestingSchedule: string
  }>
  
  // Benefits and allowances
  benefitsPackageId?: string
  allowances: Record<string, number>
  
  // Effective dates
  effectiveDate: string
  endDate?: string
  changeReason?: string
  changeNotes?: string
  
  // Approval workflow
  approvedBy?: string
  approvalDate?: string
  approvalStatus: 'pending' | 'approved' | 'rejected'
  
  tenantId: string
  createdBy?: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
  payGrade?: PayGrade
  approver?: {
    name: string
  }
}

export interface PayrollCycle {
  id: string
  cycleName: string
  payPeriodStart: string
  payPeriodEnd: string
  payDate: string
  
  // Cycle configuration
  payFrequency: 'weekly' | 'bi_weekly' | 'monthly'
  cycleType: 'regular' | 'bonus' | 'adjustment' | 'final'
  
  // Processing status
  status: 'draft' | 'processing' | 'calculated' | 'approved' | 'paid' | 'archived'
  totalGrossPay: number
  totalDeductions: number
  totalNetPay: number
  totalTaxWithholdings: number
  
  // Processing metadata
  processedBy?: string
  processingDate?: string
  approvalRequired: boolean
  approvedBy?: string
  approvalDate?: string
  
  // Cut-off dates
  timesheetCutoffDate?: string
  changesCutoffDate?: string
  
  // Integration
  externalPayrollId?: string
  exportFilePath?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Computed fields
  totalEmployees?: number
  processedPayslips?: number
  pendingPayslips?: number
}

export interface Payslip {
  id: string
  employeeId: string
  payrollCycleId: string
  
  // Pay period information
  payPeriodStart: string
  payPeriodEnd: string
  payDate: string
  
  // Time-based calculations
  regularHours: number
  overtimeHours: number
  vacationHours: number
  sickHours: number
  holidayHours: number
  
  // Earnings breakdown
  basePay: number
  overtimePay: number
  vacationPay: number
  sickPay: number
  holidayPay: number
  bonusAmount: number
  commissionAmount: number
  allowancesTotal: number
  otherEarnings: number
  
  // Gross pay
  grossPay: number
  
  // Tax withholdings
  federalIncomeTax: number
  stateIncomeTax: number
  socialSecurityTax: number
  medicareTax: number
  unemploymentTax: number
  disabilityTax: number
  
  // Pre-tax deductions
  healthInsuranceDeduction: number
  dentalInsuranceDeduction: number
  visionInsuranceDeduction: number
  retirement401kDeduction: number
  hsaDeduction: number
  parkingDeduction: number
  
  // Post-tax deductions
  lifeInsuranceDeduction: number
  disabilityInsuranceDeduction: number
  unionDues: number
  charitableContributions: number
  loanRepayments: number
  garnishments: number
  otherDeductions: number
  
  // Totals
  totalTaxWithholdings: number
  totalPreTaxDeductions: number
  totalPostTaxDeductions: number
  totalDeductions: number
  netPay: number
  
  // Year-to-date tracking
  ytdGrossPay: number
  ytdTaxWithholdings: number
  ytdDeductions: number
  ytdNetPay: number
  
  // Additional information
  payMethod: 'direct_deposit' | 'check' | 'cash'
  bankAccountLastFour?: string
  notes?: string
  
  // Document management
  payslipPdfPath?: string
  employeeViewedDate?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
  payrollCycle?: PayrollCycle
}

export interface BenefitsPackage {
  id: string
  packageName: string
  packageCode?: string
  description?: string
  
  // Package configuration
  employeeTiers: string[]
  locations: string[]
  
  // Health insurance
  healthInsurancePlans: Array<{
    planName: string
    planCode: string
    coverageTiers: Array<{
      tier: string
      employeeCost: number
      employerCost: number
    }>
  }>
  dentalInsuranceAvailable: boolean
  visionInsuranceAvailable: boolean
  
  // Retirement
  retirement401kAvailable: boolean
  retirementMatchPercentage: number
  retirementVestingSchedule?: Record<string, any>
  
  // Time off
  ptoDaysAnnual: number
  sickDaysAnnual: number
  personalDaysAnnual: number
  holidaysAnnual: number
  
  // Other benefits
  lifeInsuranceCoverage: number
  disabilityInsuranceAvailable: boolean
  hsaAvailable: boolean
  commuterBenefitsAvailable: boolean
  
  // Costs and employer contributions
  employerHealthContributionPercentage: number
  employerDentalContributionPercentage: number
  employerLifeInsuranceCost: number
  
  tenantId: string
  isActive: boolean
  effectiveDate: string
  createdAt: string
  updatedAt: string
}

export interface EmployeeBenefits {
  id: string
  employeeId: string
  benefitsPackageId: string
  
  // Enrollment details
  enrollmentDate: string
  effectiveDate: string
  endDate?: string
  
  // Health insurance elections
  healthPlanElected?: string
  healthCoverageTier?: 'employee' | 'employee_spouse' | 'employee_family'
  dentalPlanElected?: string
  visionPlanElected?: string
  
  // Retirement elections
  retirement401kElected: boolean
  retirementContributionPercentage: number
  retirementContributionAmount: number
  
  // Other elections
  lifeInsuranceElected: boolean
  disabilityInsuranceElected: boolean
  hsaElected: boolean
  hsaContributionAmount: number
  
  // Beneficiaries
  lifeInsuranceBeneficiaries?: Array<{
    name: string
    relationship: string
    percentage: number
  }>
  retirementBeneficiaries?: Array<{
    name: string
    relationship: string
    percentage: number
  }>
  
  // Monthly costs
  employeeHealthCost: number
  employeeDentalCost: number
  employeeVisionCost: number
  totalMonthlyCost: number
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
  }
  benefitsPackage?: BenefitsPackage
}

export interface CompensationChange {
  id: string
  employeeId: string
  
  // Change details
  changeType: 'salary_increase' | 'promotion' | 'bonus' | 'adjustment' | 'market_correction'
  changeDate: string
  effectiveDate: string
  
  // Before and after values
  previousBaseSalary?: number
  newBaseSalary?: number
  previousPayGradeId?: string
  newPayGradeId?: string
  
  // Change amounts
  salaryChangeAmount?: number
  salaryChangePercentage?: number
  
  // Justification and approval
  changeReason?: string
  businessJustification?: string
  budgetImpact?: number
  
  // Approval workflow
  requestedBy?: string
  approvedBy?: string
  hrApprovedBy?: string
  approvalDate?: string
  approvalStatus: 'pending' | 'approved' | 'rejected'
  
  // Performance linkage
  performanceReviewId?: string
  performanceRating?: number
  meritIncreasePercentage?: number
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
  previousPayGrade?: PayGrade
  newPayGrade?: PayGrade
  requester?: {
    name: string
  }
  approver?: {
    name: string
  }
}

export interface BonusIncentive {
  id: string
  employeeId: string
  
  // Bonus details
  bonusType: 'performance' | 'signing' | 'retention' | 'referral' | 'spot' | 'annual'
  bonusName: string
  bonusDescription?: string
  
  // Bonus calculation
  bonusAmount: number
  calculationMethod?: 'fixed_amount' | 'percentage_salary' | 'percentage_target'
  targetAchievementPercentage?: number
  
  // Performance linkage
  performanceReviewId?: string
  performancePeriodStart?: string
  performancePeriodEnd?: string
  performanceCriteria?: Array<{
    criterion: string
    target: number
    actual: number
    weight: number
  }>
  
  // Payment details
  paymentDate?: string
  payDate?: string
  payrollCycleId?: string
  
  // Tax treatment
  taxTreatment: 'regular' | 'supplemental'
  
  // Approval workflow
  nominatedBy?: string
  approvedBy?: string
  approvalDate?: string
  approvalStatus: 'pending' | 'approved' | 'rejected'
  approvalNotes?: string
  
  tenantId: string
  createdAt: string
  updatedAt: string
  
  // Related data
  employee?: {
    name: string
    employeeId?: string
    departmentName?: string
  }
  nominator?: {
    name: string
  }
  approver?: {
    name: string
  }
}

export interface PayEquityAnalysis {
  id: string
  analysisName: string
  analysisDate: string
  analysisType: 'gender' | 'ethnicity' | 'age' | 'comprehensive'
  
  // Analysis scope
  includeDepartments: string[]
  includeJobLevels: string[]
  includeLocations: string[]
  
  // Analysis results
  totalEmployeesAnalyzed: number
  payGapsIdentified: number
  medianPayGapPercentage: number
  largestPayGapPercentage: number
  
  // Statistical analysis
  analysisResults: Record<string, any>
  recommendations: string[]
  riskAssessment: 'low' | 'medium' | 'high'
  
  // Compliance
  complianceRequirements: string[]
  auditTrail: Record<string, any>
  
  // Follow-up
  actionPlanCreated: boolean
  remediationBudget?: number
  targetCompletionDate?: string
  
  tenantId: string
  createdBy?: string
  createdAt: string
  updatedAt: string
  
  // Related data
  creator?: {
    name: string
  }
}

// API Request/Response Types
export interface CreatePayGradeData {
  gradeName: string
  gradeCode: string
  gradeLevel: number
  minSalary: number
  midSalary: number
  maxSalary: number
  description?: string
  jobFamilies?: string[]
  locations?: string[]
}

export interface CreateCompensationData {
  employeeId: string
  baseSalary: number
  payType: string
  payFrequency: string
  payGradeId?: string
  targetBonusPercentage?: number
  commissionRate?: number
  benefitsPackageId?: string
  allowances?: Record<string, number>
  effectiveDate: string
  changeReason?: string
}

export interface CreatePayrollCycleData {
  cycleName: string
  payPeriodStart: string
  payPeriodEnd: string
  payDate: string
  payFrequency: string
  cycleType?: string
}

export interface ProcessPayrollData {
  includeEmployees?: string[]
  excludeEmployees?: string[]
  calculateTaxes: boolean
  calculateBenefits: boolean
  generatePayslips: boolean
}

export interface CreateBonusData {
  employeeId: string
  bonusType: string
  bonusName: string
  bonusAmount: number
  calculationMethod?: string
  performanceReviewId?: string
  payDate?: string
  taxTreatment?: string
}

// Filter and Query Types
export interface PayrollFilters {
  employeeId?: string
  department?: string
  payrollCycle?: string
  payPeriodStart?: string
  payPeriodEnd?: string
  status?: string
  payType?: string
}

export interface CompensationFilters {
  department?: string
  payGrade?: string
  payType?: string
  salaryRange?: {
    min: number
    max: number
  }
  effectiveDate?: string
}

// Statistics and Analytics Types
export interface PayrollStats {
  totalEmployees: number
  totalGrossPay: number
  totalNetPay: number
  totalTaxWithholdings: number
  averageGrossPay: number
  averageNetPay: number
  
  payrollCyclesThisYear: number
  totalPayrollProcessed: number
  
  payTypeDistribution: Array<{
    payType: string
    count: number
    percentage: number
    totalPay: number
  }>
  
  departmentPayroll: Array<{
    departmentName: string
    employeeCount: number
    totalGrossPay: number
    averagePay: number
  }>
  
  benefitsEnrollment: Array<{
    benefitType: string
    enrolledCount: number
    enrollmentRate: number
    totalCost: number
  }>
}

export interface CompensationAnalytics {
  totalEmployees: number
  averageBaseSalary: number
  medianBaseSalary: number
  salarySpread: {
    percentile25: number
    percentile50: number
    percentile75: number
    percentile90: number
  }
  
  compaRatioAnalysis: {
    averageCompaRatio: number
    belowRange: number
    inRange: number
    aboveRange: number
  }
  
  payEquityMetrics: {
    genderPayGap: number
    ethnicityPayGaps: Array<{
      ethnicity: string
      payGap: number
    }>
    departmentPayGaps: Array<{
      department: string
      payGap: number
      riskLevel: string
    }>
  }
  
  compensationTrends: Array<{
    period: string
    averageSalary: number
    salaryGrowth: number
    promotions: number
    bonusesPaid: number
  }>
}

export interface PayrollDashboardData {
  upcomingPayrolls: Array<{
    cycleId: string
    cycleName: string
    payDate: string
    status: string
    totalEmployees: number
    estimatedGrossPay: number
  }>
  
  recentActivity: Array<{
    type: 'payroll_processed' | 'compensation_change' | 'bonus_approved'
    description: string
    timestamp: string
    amount?: number
  }>
  
  payrollAlerts: Array<{
    type: 'pending_approval' | 'missing_timesheet' | 'tax_deadline' | 'compliance_issue'
    message: string
    severity: 'info' | 'warning' | 'error'
    actionRequired: boolean
    dueDate?: string
  }>
  
  complianceReminders: Array<{
    requirement: string
    dueDate: string
    status: 'pending' | 'in_progress' | 'completed'
    priority: 'low' | 'medium' | 'high'
  }>
}