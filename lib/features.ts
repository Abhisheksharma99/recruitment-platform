// Unified feature definitions for the entire application

export interface Feature {
  id: string
  name: string
  description: string
  category: string
  routePath?: string
  requiredTier: "free" | "pro" | "enterprise"
  icon?: string
}

export const FEATURES: Feature[] = [
  // Core Features (Free)
  {
    id: "basic_dashboard",
    name: "Basic Dashboard",
    description: "Basic dashboard access with essential metrics",
    category: "Core",
    requiredTier: "free"
  },
  {
    id: "job_search",
    name: "Job Search",
    description: "Search and browse job listings",
    category: "Core",
    requiredTier: "free"
  },
  {
    id: "basic_applications",
    name: "Basic Applications",
    description: "Submit and track job applications",
    category: "Core",
    requiredTier: "free"
  },
  {
    id: "profile_management",
    name: "Profile Management",
    description: "Manage user profile and basic information",
    category: "Core",
    requiredTier: "free"
  },

  // Pro Features
  {
    id: "ai_resume_matching",
    name: "AI Resume Matching",
    description: "AI-powered resume matching and candidate scoring",
    category: "AI & Analytics",
    routePath: "/ai/resume-matching",
    requiredTier: "pro"
  },
  {
    id: "next_best_action",
    name: "Next Best Action",
    description: "AI-powered recommendations for optimal HR decisions",
    category: "AI & Analytics",
    routePath: "/ai/next-best-action",
    requiredTier: "pro"
  },
  {
    id: "advanced_analytics",
    name: "Advanced Analytics",
    description: "Detailed reports and advanced insights",
    category: "AI & Analytics",
    routePath: "/admin/analytics",
    requiredTier: "pro"
  },
  {
    id: "culture_fit_scoring",
    name: "Culture Fit Scoring",
    description: "AI-based culture fit assessment",
    category: "AI & Analytics",
    routePath: "/ai/culture-fit-scoring",
    requiredTier: "pro"
  },
  {
    id: "employee_management",
    name: "Employee Management",
    description: "Comprehensive employee profiles and management",
    category: "HR Management",
    routePath: "/hrm/employees",
    requiredTier: "pro"
  },
  {
    id: "department_management",
    name: "Department Management", 
    description: "Department hierarchy and organizational structure",
    category: "HR Management",
    routePath: "/hrm/departments",
    requiredTier: "pro"
  },
  {
    id: "time_attendance",
    name: "Time & Attendance",
    description: "Employee time tracking, attendance records, and scheduling",
    category: "HR Management",
    routePath: "/hrm/attendance",
    requiredTier: "free"
  },
  {
    id: "admin_time_attendance",
    name: "Admin Time & Attendance",
    description: "Admin access to employee time tracking and attendance records",
    category: "HR Management",
    routePath: "/admin/attendance",
    requiredTier: "free"
  },
  {
    id: "timesheet_management",
    name: "Timesheet Management",
    description: "Timesheet creation, approval, and payroll integration",
    category: "HR Management", 
    routePath: "/hrm/timesheets",
    requiredTier: "free"
  },
  {
    id: "admin_timesheet_management",
    name: "Admin Timesheet Management", 
    description: "Admin access to timesheet approval and payroll integration",
    category: "HR Management",
    routePath: "/admin/timesheets",
    requiredTier: "free"
  },
  {
    id: "performance_management",
    name: "Performance Management",
    description: "Goal setting, performance reviews, and employee development",
    category: "HR Management",
    routePath: "/hrm/performance",
    requiredTier: "pro"
  },
  {
    id: "goal_management",
    name: "Goal Management",
    description: "SMART goal setting and progress tracking",
    category: "HR Management",
    routePath: "/hrm/performance/goals",
    requiredTier: "pro"
  },
  {
    id: "performance_reviews",
    name: "Performance Reviews",
    description: "Comprehensive performance review cycles and evaluations",
    category: "HR Management",
    routePath: "/hrm/performance/reviews",
    requiredTier: "pro"
  },
  {
    id: "payroll_management",
    name: "Payroll Management",
    description: "Complete payroll processing and management",
    category: "HR Management",
    routePath: "/hrm/payroll",
    requiredTier: "free"
  },
  {
    id: "compensation_management", 
    name: "Compensation Management",
    description: "Employee compensation plans and pay grade management",
    category: "HR Management",
    routePath: "/hrm/compensation",
    requiredTier: "free"
  },
  {
    id: "payroll_analytics",
    name: "Payroll Analytics",
    description: "Advanced payroll reporting and analytics",
    category: "HR Management",
    routePath: "/hrm/payroll/analytics", 
    requiredTier: "free"
  },
  {
    id: "skill_gap_analysis",
    name: "Skill Gap Analysis",
    description: "Identify skill gaps and training needs",
    category: "HR Management",
    routePath: "/hrm/skill-gap-analysis",
    requiredTier: "pro"
  },
  {
    id: "bias_detection",
    name: "Bias Detection",
    description: "AI-powered bias detection in hiring",
    category: "AI & Analytics",
    requiredTier: "pro"
  },
  {
    id: "advanced_testing",
    name: "Advanced Testing",
    description: "Advanced candidate testing and assessment",
    category: "Testing & Assessment",
    routePath: "/tests/assign",
    requiredTier: "pro"
  },
  {
    id: "test_review",
    name: "Test Review",
    description: "Review and evaluate candidate test submissions",
    category: "Testing & Assessment",
    routePath: "/tests/review",
    requiredTier: "pro"
  },

  // Enterprise Features
  {
    id: "org_chart_builder",
    name: "Org Chart Builder",
    description: "Build and visualize organizational charts",
    category: "HR Management",
    routePath: "/ai/org-chart-builder",
    requiredTier: "enterprise"
  },
  {
    id: "compensation_modeling",
    name: "Compensation Modeling",
    description: "Advanced compensation analysis and modeling",
    category: "HR Management",
    routePath: "/hrm/compensation-modeling",
    requiredTier: "enterprise"
  },
  {
    id: "automated_onboarding",
    name: "Automated Onboarding",
    description: "Automated employee onboarding workflows",
    category: "HR Management",
    routePath: "/hrm/onboarding-workflows",
    requiredTier: "enterprise"
  },
  {
    id: "vr_onboarding",
    name: "VR Onboarding",
    description: "Virtual reality onboarding experiences",
    category: "HR Management",
    routePath: "/vr-onboarding",
    requiredTier: "enterprise"
  },
  {
    id: "wellbeing_pulse",
    name: "Wellbeing Pulse",
    description: "Employee wellbeing monitoring and insights",
    category: "HR Management",
    routePath: "/wellbeing/pulse",
    requiredTier: "enterprise"
  },
  {
    id: "credential_vault",
    name: "Credential Vault",
    description: "Secure credential and certificate management",
    category: "Security & Compliance",
    routePath: "/credentials",
    requiredTier: "enterprise"
  },
  {
    id: "smart_scheduler",
    name: "Smart Scheduler",
    description: "AI-powered intelligent scheduling system",
    category: "Communication",
    routePath: "/scheduling/smart-scheduler",
    requiredTier: "enterprise"
  },
  {
    id: "custom_integrations",
    name: "Custom Integrations",
    description: "API access and custom system integrations",
    category: "Enterprise Tools",
    requiredTier: "enterprise"
  },
  {
    id: "white_label_branding",
    name: "White Label Branding",
    description: "Custom branding and white-label solutions",
    category: "Enterprise Tools",
    requiredTier: "enterprise"
  },
  {
    id: "sso_integration",
    name: "Single Sign-On",
    description: "SAML/OAuth SSO integration",
    category: "Security & Compliance",
    requiredTier: "enterprise"
  },
  {
    id: "bulk_operations",
    name: "Bulk Import/Export",
    description: "Bulk import/export of candidates and data",
    category: "Enterprise Tools",
    requiredTier: "enterprise"
  },
  {
    id: "video_interviews",
    name: "Video Interviews",
    description: "Integrated video interview scheduling and recording",
    category: "Communication",
    requiredTier: "enterprise"
  },

  // Lead Generation Features
  {
    id: "lead_generation",
    name: "Lead Generation",
    description: "Complete lead generation and management system",
    category: "Lead Generation",
    routePath: "/leads/dashboard",
    requiredTier: "pro"
  },
  {
    id: "lead_discovery",
    name: "Lead Discovery",
    description: "Multi-source lead discovery with AI integration",
    category: "Lead Generation",
    routePath: "/leads/discovery",
    requiredTier: "pro"
  },
  {
    id: "lead_management",
    name: "Lead Management",
    description: "Comprehensive lead database and CRM",
    category: "Lead Generation",
    routePath: "/leads/management",
    requiredTier: "pro"
  },
  {
    id: "lead_ai_scoring",
    name: "AI Lead Scoring",
    description: "AI-powered lead scoring and qualification",
    category: "Lead Generation",
    routePath: "/leads/ai-scoring",
    requiredTier: "pro"
  },
  {
    id: "lead_outreach",
    name: "Cold Outreach",
    description: "Automated cold outreach campaigns",
    category: "Lead Generation",
    routePath: "/leads/outreach",
    requiredTier: "pro"
  },
  {
    id: "lead_automation",
    name: "Lead Automation",
    description: "Automated lead nurturing workflows",
    category: "Lead Generation",
    routePath: "/leads/automation",
    requiredTier: "enterprise"
  },
  {
    id: "lead_campaigns",
    name: "Campaign Management",
    description: "Multi-channel campaign management",
    category: "Lead Generation",
    routePath: "/leads/campaigns",
    requiredTier: "enterprise"
  },
  {
    id: "lead_analytics",
    name: "Lead Analytics",
    description: "Advanced lead analytics and forecasting",
    category: "Lead Generation",
    routePath: "/leads/analytics",
    requiredTier: "pro"
  },
  {
    id: "lead_sources",
    name: "Lead Sources",
    description: "Lead source management and integration",
    category: "Lead Generation",
    routePath: "/leads/sources",
    requiredTier: "pro"
  },
  {
    id: "custom_crawler_integration",
    name: "Custom Web Crawler",
    description: "Advanced web crawling for lead discovery",
    category: "Lead Generation",
    requiredTier: "pro"
  }
]

// Helper functions
export const getFeatureById = (id: string): Feature | undefined => {
  return FEATURES.find(feature => feature.id === id)
}

export const getFeaturesByTier = (tier: "free" | "pro" | "enterprise"): Feature[] => {
  const tierOrder = { free: 0, pro: 1, enterprise: 2 }
  const currentTierLevel = tierOrder[tier]
  
  return FEATURES.filter(feature => {
    const requiredTierLevel = tierOrder[feature.requiredTier]
    return requiredTierLevel <= currentTierLevel
  })
}

export const getFeaturesByCategory = (category: string): Feature[] => {
  return FEATURES.filter(feature => feature.category === category)
}

export const getAllCategories = (): string[] => {
  return [...new Set(FEATURES.map(feature => feature.category))].sort()
}

// Default feature sets for backward compatibility
export const TIER_FEATURES = {
  free: getFeaturesByTier("free").map(f => f.id),
  pro: getFeaturesByTier("pro").map(f => f.id),
  enterprise: getFeaturesByTier("enterprise").map(f => f.id),
}

// Navigation-to-feature mapping
export const ROUTE_TO_FEATURE: Record<string, string> = {}
FEATURES.forEach(feature => {
  if (feature.routePath) {
    ROUTE_TO_FEATURE[feature.routePath] = feature.id
  }
})