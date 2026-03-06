/**
 * Comprehensive Feature Management System
 * Defines all available features in the NCHRecruitPro platform
 */

export interface Feature {
  id: string
  name: string
  description: string
  category: FeatureCategory
  availableIn: SubscriptionPlan[]
  defaultEnabled: boolean
  requiresSetup?: boolean
  dependencies?: string[] // Feature IDs that must be enabled first
}

export enum FeatureCategory {
  CORE = 'core',
  AI_ANALYTICS = 'ai_analytics',
  RECRUITMENT = 'recruitment',
  HRM = 'hrm',
  LEADS = 'leads',
  TESTING = 'testing',
  COMMUNICATION = 'communication',
  INTEGRATIONS = 'integrations',
  ADVANCED = 'advanced',
  CUSTOMIZATION = 'customization',
  SECURITY = 'security',
  REPORTING = 'reporting'
}

export enum SubscriptionPlan {
  FREE = 'free',
  STARTER = 'starter',
  PROFESSIONAL = 'professional',
  ENTERPRISE = 'enterprise'
}

export const ALL_FEATURES: Feature[] = [
  // CORE FEATURES
  {
    id: 'job_posting',
    name: 'Job Posting',
    description: 'Create and publish job postings',
    category: FeatureCategory.CORE,
    availableIn: [SubscriptionPlan.FREE, SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'candidate_management',
    name: 'Candidate Management',
    description: 'Manage candidate profiles and applications',
    category: FeatureCategory.CORE,
    availableIn: [SubscriptionPlan.FREE, SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'application_tracking',
    name: 'Application Tracking',
    description: 'Track and manage job applications',
    category: FeatureCategory.CORE,
    availableIn: [SubscriptionPlan.FREE, SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'basic_dashboard',
    name: 'Basic Dashboard',
    description: 'Access to basic dashboard and analytics',
    category: FeatureCategory.CORE,
    availableIn: [SubscriptionPlan.FREE, SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },

  // AI & ANALYTICS FEATURES
  {
    id: 'ai_resume_matching',
    name: 'AI Resume Matching',
    description: 'AI-powered resume matching with job requirements',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'ai_culture_fit',
    name: 'AI Culture Fit Scoring',
    description: 'AI-driven culture fit assessment',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'ai_job_description',
    name: 'AI Job Description Generator',
    description: 'Generate job descriptions using AI',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'ai_next_best_action',
    name: 'AI Next Best Action',
    description: 'AI-powered recruitment recommendations',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'ai_org_chart',
    name: 'AI Org Chart Builder',
    description: 'AI-assisted organizational chart building',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'ai_chatbot',
    name: 'AI Chatbot Assistant',
    description: 'AI-powered chatbot for candidates and recruiters',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'advanced_analytics',
    name: 'Advanced Analytics',
    description: 'Detailed analytics and reporting dashboards',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'predictive_analytics',
    name: 'Predictive Analytics',
    description: 'ML-based hiring predictions and trends',
    category: FeatureCategory.AI_ANALYTICS,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // RECRUITMENT FEATURES
  {
    id: 'recruitment_pipeline',
    name: 'Recruitment Pipeline',
    description: 'Visual recruitment pipeline management',
    category: FeatureCategory.RECRUITMENT,
    availableIn: [SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'bulk_resume_parsing',
    name: 'Bulk Resume Parsing',
    description: 'Parse multiple resumes at once',
    category: FeatureCategory.RECRUITMENT,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'video_interviews',
    name: 'Video Interviews',
    description: 'Integrated video interview scheduling and recording',
    category: FeatureCategory.RECRUITMENT,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'interview_scheduling',
    name: 'Interview Scheduling',
    description: 'Smart interview scheduling with calendar integration',
    category: FeatureCategory.RECRUITMENT,
    availableIn: [SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'collaborative_hiring',
    name: 'Collaborative Hiring',
    description: 'Team-based hiring with feedback and ratings',
    category: FeatureCategory.RECRUITMENT,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'candidate_scoring',
    name: 'Candidate Scoring',
    description: 'Custom scoring systems for candidates',
    category: FeatureCategory.RECRUITMENT,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },

  // HRM FEATURES
  {
    id: 'employee_management',
    name: 'Employee Management',
    description: 'Complete employee lifecycle management',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'attendance_tracking',
    name: 'Attendance Tracking',
    description: 'Track employee attendance and time-off',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'time_clock',
    name: 'Time Clock',
    description: 'Employee time tracking and clock-in/out',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'payroll_management',
    name: 'Payroll Management',
    description: 'Payroll processing and management',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'payroll_analytics',
    name: 'Payroll Analytics',
    description: 'Detailed payroll analytics and reporting',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    dependencies: ['payroll_management']
  },
  {
    id: 'performance_management',
    name: 'Performance Management',
    description: 'Employee performance reviews and goals',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'compensation_management',
    name: 'Compensation Management',
    description: 'Manage employee compensation and benefits',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'onboarding_workflows',
    name: 'Onboarding Workflows',
    description: 'Automated employee onboarding processes',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'skill_gap_analysis',
    name: 'Skill Gap Analysis',
    description: 'Identify and track employee skill gaps',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'department_management',
    name: 'Department Management',
    description: 'Organize and manage departments',
    category: FeatureCategory.HRM,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // LEADS & SOURCING FEATURES
  {
    id: 'lead_generation',
    name: 'Lead Generation',
    description: 'Complete lead generation and management system',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_discovery',
    name: 'Lead Discovery',
    description: 'Discover potential candidates from various sources',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_management',
    name: 'Lead Management',
    description: 'Manage and track candidate leads',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_campaigns',
    name: 'Lead Campaigns',
    description: 'Create and manage outreach campaigns',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_automation',
    name: 'Lead Automation',
    description: 'Automated lead nurturing and follow-ups',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_ai_scoring',
    name: 'AI Lead Scoring',
    description: 'AI-powered lead quality scoring',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_sources',
    name: 'Lead Source Tracking',
    description: 'Track and analyze lead sources',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_outreach',
    name: 'Lead Outreach',
    description: 'Cold outreach campaigns and email sequences',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_sources',
    name: 'Lead Source Tracking',
    description: 'Track and analyze lead sources',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'lead_analytics',
    name: 'Lead Analytics',
    description: 'Detailed lead and sourcing analytics',
    category: FeatureCategory.LEADS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // TESTING & ASSESSMENT FEATURES
  {
    id: 'skill_tests',
    name: 'Skill Tests',
    description: 'Create and assign skill assessment tests',
    category: FeatureCategory.TESTING,
    availableIn: [SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'test_library',
    name: 'Test Library',
    description: 'Access to pre-built test templates',
    category: FeatureCategory.TESTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'custom_tests',
    name: 'Custom Test Creation',
    description: 'Create custom assessment tests',
    category: FeatureCategory.TESTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'proctored_tests',
    name: 'Proctored Tests',
    description: 'AI-proctored online assessments',
    category: FeatureCategory.TESTING,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'test_analytics',
    name: 'Test Analytics',
    description: 'Detailed test performance analytics',
    category: FeatureCategory.TESTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },

  // COMMUNICATION FEATURES
  {
    id: 'messaging',
    name: 'Internal Messaging',
    description: 'Internal messaging between recruiters and candidates',
    category: FeatureCategory.COMMUNICATION,
    availableIn: [SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'email_templates',
    name: 'Email Templates',
    description: 'Customizable email templates',
    category: FeatureCategory.COMMUNICATION,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'bulk_email',
    name: 'Bulk Email',
    description: 'Send bulk emails to candidates',
    category: FeatureCategory.COMMUNICATION,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'sms_notifications',
    name: 'SMS Notifications',
    description: 'Send SMS notifications to candidates',
    category: FeatureCategory.COMMUNICATION,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'email_tracking',
    name: 'Email Tracking',
    description: 'Track email opens and clicks',
    category: FeatureCategory.COMMUNICATION,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // INTEGRATIONS
  {
    id: 'calendar_integration',
    name: 'Calendar Integration',
    description: 'Google Calendar and Outlook integration',
    category: FeatureCategory.INTEGRATIONS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'job_board_posting',
    name: 'Job Board Posting',
    description: 'Post jobs to external job boards',
    category: FeatureCategory.INTEGRATIONS,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'linkedin_integration',
    name: 'LinkedIn Integration',
    description: 'Import candidates from LinkedIn',
    category: FeatureCategory.INTEGRATIONS,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'api_access',
    name: 'API Access',
    description: 'Access to REST API for custom integrations',
    category: FeatureCategory.INTEGRATIONS,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'webhook_support',
    name: 'Webhook Support',
    description: 'Configure webhooks for events',
    category: FeatureCategory.INTEGRATIONS,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'zapier_integration',
    name: 'Zapier Integration',
    description: 'Connect with 3000+ apps via Zapier',
    category: FeatureCategory.INTEGRATIONS,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },

  // ADVANCED FEATURES
  {
    id: 'multi_location',
    name: 'Multi-Location Support',
    description: 'Manage multiple office locations',
    category: FeatureCategory.ADVANCED,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'multi_currency',
    name: 'Multi-Currency Support',
    description: 'Support for multiple currencies',
    category: FeatureCategory.ADVANCED,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'multi_language',
    name: 'Multi-Language Support',
    description: 'Interface in multiple languages',
    category: FeatureCategory.ADVANCED,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'vr_onboarding',
    name: 'VR Onboarding',
    description: 'Virtual reality onboarding experiences',
    category: FeatureCategory.ADVANCED,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'wellbeing_pulse',
    name: 'Wellbeing Pulse',
    description: 'Employee wellbeing tracking',
    category: FeatureCategory.ADVANCED,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // CUSTOMIZATION
  {
    id: 'custom_branding',
    name: 'Custom Branding',
    description: 'Customize platform with your brand',
    category: FeatureCategory.CUSTOMIZATION,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'custom_domain',
    name: 'Custom Domain',
    description: 'Use your own domain name',
    category: FeatureCategory.CUSTOMIZATION,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'custom_fields',
    name: 'Custom Fields',
    description: 'Add custom fields to forms',
    category: FeatureCategory.CUSTOMIZATION,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'custom_workflows',
    name: 'Custom Workflows',
    description: 'Create custom recruitment workflows',
    category: FeatureCategory.CUSTOMIZATION,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // SECURITY & COMPLIANCE
  {
    id: 'sso',
    name: 'Single Sign-On (SSO)',
    description: 'SAML-based SSO authentication',
    category: FeatureCategory.SECURITY,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false,
    requiresSetup: true
  },
  {
    id: 'two_factor_auth',
    name: 'Two-Factor Authentication',
    description: 'Enhanced security with 2FA',
    category: FeatureCategory.SECURITY,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'audit_logs',
    name: 'Audit Logs',
    description: 'Complete audit trail of all actions',
    category: FeatureCategory.SECURITY,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'gdpr_compliance',
    name: 'GDPR Compliance Tools',
    description: 'Tools for GDPR compliance',
    category: FeatureCategory.SECURITY,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'data_encryption',
    name: 'Advanced Data Encryption',
    description: 'End-to-end data encryption',
    category: FeatureCategory.SECURITY,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'ip_whitelisting',
    name: 'IP Whitelisting',
    description: 'Restrict access by IP address',
    category: FeatureCategory.SECURITY,
    availableIn: [SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },

  // REPORTING
  {
    id: 'standard_reports',
    name: 'Standard Reports',
    description: 'Pre-built standard reports',
    category: FeatureCategory.REPORTING,
    availableIn: [SubscriptionPlan.STARTER, SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'custom_reports',
    name: 'Custom Reports',
    description: 'Create custom reports',
    category: FeatureCategory.REPORTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'scheduled_reports',
    name: 'Scheduled Reports',
    description: 'Schedule automated report delivery',
    category: FeatureCategory.REPORTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: false
  },
  {
    id: 'report_export',
    name: 'Report Export',
    description: 'Export reports in multiple formats',
    category: FeatureCategory.REPORTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  },
  {
    id: 'dashboard_customization',
    name: 'Dashboard Customization',
    description: 'Customize dashboard widgets',
    category: FeatureCategory.REPORTING,
    availableIn: [SubscriptionPlan.PROFESSIONAL, SubscriptionPlan.ENTERPRISE],
    defaultEnabled: true
  }
]

// Helper functions
export function getFeaturesByCategory(category: FeatureCategory): Feature[] {
  return ALL_FEATURES.filter(f => f.category === category)
}

export function getFeaturesByPlan(plan: SubscriptionPlan): Feature[] {
  return ALL_FEATURES.filter(f => f.availableIn.includes(plan))
}

export function getDefaultEnabledFeatures(plan: SubscriptionPlan): Feature[] {
  return ALL_FEATURES.filter(f => f.availableIn.includes(plan) && f.defaultEnabled)
}

export function getFeatureById(id: string): Feature | undefined {
  return ALL_FEATURES.find(f => f.id === id)
}

export function canEnableFeature(featureId: string, plan: SubscriptionPlan, enabledFeatures: string[]): { allowed: boolean; reason?: string } {
  const feature = getFeatureById(featureId)

  if (!feature) {
    return { allowed: false, reason: 'Feature not found' }
  }

  if (!feature.availableIn.includes(plan)) {
    return { allowed: false, reason: `Feature not available in ${plan} plan` }
  }

  if (feature.dependencies) {
    const missingDeps = feature.dependencies.filter(dep => !enabledFeatures.includes(dep))
    if (missingDeps.length > 0) {
      const depNames = missingDeps.map(id => getFeatureById(id)?.name || id).join(', ')
      return { allowed: false, reason: `Requires: ${depNames}` }
    }
  }

  return { allowed: true }
}

export const FEATURE_CATEGORIES_INFO = {
  [FeatureCategory.CORE]: {
    name: 'Core Features',
    description: 'Essential recruitment and ATS functionality',
    icon: 'Briefcase'
  },
  [FeatureCategory.AI_ANALYTICS]: {
    name: 'AI & Analytics',
    description: 'AI-powered features and advanced analytics',
    icon: 'Brain'
  },
  [FeatureCategory.RECRUITMENT]: {
    name: 'Recruitment',
    description: 'Advanced recruitment and hiring tools',
    icon: 'Users'
  },
  [FeatureCategory.HRM]: {
    name: 'HRM',
    description: 'Human resource management features',
    icon: 'UserCheck'
  },
  [FeatureCategory.LEADS]: {
    name: 'Leads & Sourcing',
    description: 'Candidate sourcing and lead management',
    icon: 'Target'
  },
  [FeatureCategory.TESTING]: {
    name: 'Testing & Assessment',
    description: 'Skills testing and assessments',
    icon: 'FileText'
  },
  [FeatureCategory.COMMUNICATION]: {
    name: 'Communication',
    description: 'Messaging and notifications',
    icon: 'MessageSquare'
  },
  [FeatureCategory.INTEGRATIONS]: {
    name: 'Integrations',
    description: 'Third-party integrations and API',
    icon: 'Link'
  },
  [FeatureCategory.ADVANCED]: {
    name: 'Advanced Features',
    description: 'Enterprise-grade advanced features',
    icon: 'Zap'
  },
  [FeatureCategory.CUSTOMIZATION]: {
    name: 'Customization',
    description: 'Brand and workflow customization',
    icon: 'Palette'
  },
  [FeatureCategory.SECURITY]: {
    name: 'Security & Compliance',
    description: 'Security and compliance features',
    icon: 'Shield'
  },
  [FeatureCategory.REPORTING]: {
    name: 'Reporting',
    description: 'Reports and data export',
    icon: 'BarChart'
  }
}
