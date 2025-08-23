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