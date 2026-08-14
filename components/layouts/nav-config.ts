import type { LucideIcon } from "lucide-react"
import {
  Home,
  BarChart3,
  Briefcase,
  Kanban,
  Users,
  User,
  Clock,
  Calendar,
  FileText,
  ClipboardList,
  Target,
  Mail,
  Zap,
  SlidersHorizontal,
  Building2,
  UserPlus,
  Shield,
  DollarSign,
  Calculator,
  Activity,
  Brain,
  Heart,
  Search,
  Send,
  Globe,
  TrendingUp,
  Bot,
} from "lucide-react"
import { ROUTE_TO_FEATURE } from "@/lib/features"

export interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  roles: string[]
}

export interface NavGroup {
  title: string
  items: NavItem[]
  roles: string[]
}

// Flat groups per role — no nesting, one click to any workflow (design handoff §2).
// Old routes stay alive; entries removed from the sidebar remain reachable via ⌘K (paletteTools).
export const navigationGroups: NavGroup[] = [
  {
    title: "Overview",
    roles: ["admin", "recruiter", "candidate", "super_admin"],
    items: [
      { title: "Dashboard", href: "/dashboard/admin", icon: Home, roles: ["admin"] },
      { title: "My dashboard", href: "/dashboard/recruiter", icon: Home, roles: ["recruiter"] },
      { title: "Home", href: "/dashboard/candidate", icon: Home, roles: ["candidate"] },
      { title: "Dashboard", href: "/super-admin", icon: Shield, roles: ["super_admin"] },
      { title: "Reports & Analytics", href: "/admin/analytics", icon: BarChart3, roles: ["admin"] },
      { title: "Analytics", href: "/super-admin/analytics", icon: BarChart3, roles: ["super_admin"] },
    ],
  },
  {
    title: "Recruitment",
    roles: ["admin", "recruiter"],
    items: [
      { title: "Job openings", href: "/admin/jobs", icon: Briefcase, roles: ["admin"] },
      { title: "Job openings", href: "/recruiter/jobs", icon: Briefcase, roles: ["recruiter"] },
      { title: "Pipeline", href: "/admin/pipeline", icon: Kanban, roles: ["admin"] },
      { title: "Pipeline", href: "/recruiter/pipeline", icon: Kanban, roles: ["recruiter"] },
      { title: "Candidates", href: "/admin/candidates", icon: Users, roles: ["admin"] },
      { title: "Candidates", href: "/recruiter/candidates", icon: Users, roles: ["recruiter"] },
      { title: "Applications", href: "/admin/applications", icon: FileText, roles: ["admin"] },
      { title: "Applications", href: "/recruiter/applications", icon: FileText, roles: ["recruiter"] },
      { title: "Interviews", href: "/scheduling/smart-scheduler", icon: Calendar, roles: ["admin", "recruiter"] },
      { title: "Assessments", href: "/tests/assign", icon: ClipboardList, roles: ["admin", "recruiter"] },
      { title: "Assessment review", href: "/tests/review", icon: FileText, roles: ["admin", "recruiter"] },
    ],
  },
  {
    title: "People",
    roles: ["admin", "recruiter"],
    items: [
      { title: "Employees", href: "/hrm/employees", icon: Users, roles: ["admin", "recruiter"] },
      { title: "Attendance", href: "/hrm/attendance", icon: Clock, roles: ["admin", "recruiter"] },
      { title: "Timesheets", href: "/hrm/timesheets", icon: FileText, roles: ["admin", "recruiter"] },
      { title: "Payroll", href: "/hrm/payroll", icon: DollarSign, roles: ["admin", "recruiter"] },
      { title: "Compensation", href: "/hrm/compensation", icon: Calculator, roles: ["admin", "recruiter"] },
      { title: "Performance", href: "/hrm/performance", icon: Target, roles: ["admin", "recruiter"] },
      { title: "Onboarding", href: "/hrm/onboarding-workflows", icon: UserPlus, roles: ["admin", "recruiter"] },
      { title: "Departments", href: "/hrm/departments", icon: Building2, roles: ["admin", "recruiter"] },
    ],
  },
  {
    title: "Growth",
    roles: ["admin", "recruiter"],
    items: [
      { title: "Leads", href: "/leads/dashboard", icon: Target, roles: ["admin", "recruiter"] },
      { title: "Automations", href: "/automations", icon: Zap, roles: ["admin", "recruiter"] },
      { title: "Messages", href: "/admin/messages", icon: Mail, roles: ["admin"] },
      { title: "Messages", href: "/recruiter/messages", icon: Mail, roles: ["recruiter"] },
    ],
  },
  {
    title: "Admin",
    roles: ["admin"],
    items: [
      { title: "Users", href: "/admin/users", icon: Users, roles: ["admin"] },
      { title: "Companies", href: "/admin/companies", icon: Building2, roles: ["admin"] },
      { title: "AI usage", href: "/admin/ai-usage", icon: Activity, roles: ["admin"] },
      { title: "Settings", href: "/admin/settings", icon: SlidersHorizontal, roles: ["admin"] },
    ],
  },
  {
    title: "Candidate portal",
    roles: ["candidate"],
    items: [
      { title: "My applications", href: "/candidate/applications", icon: FileText, roles: ["candidate"] },
      { title: "Browse jobs", href: "/candidate/jobs", icon: Briefcase, roles: ["candidate"] },
      { title: "My assessments", href: "/candidate/tests", icon: ClipboardList, roles: ["candidate"] },
      { title: "Messages", href: "/candidate/messages", icon: Mail, roles: ["candidate"] },
    ],
  },
  {
    title: "My space",
    roles: ["candidate"],
    items: [
      { title: "My profile", href: "/candidate/profile", icon: User, roles: ["candidate"] },
      { title: "Credential vault", href: "/credentials", icon: Shield, roles: ["candidate"] },
      { title: "My time", href: "/hrm/attendance", icon: Clock, roles: ["candidate"] },
      { title: "My pay & benefits", href: "/hrm/compensation", icon: DollarSign, roles: ["candidate"] },
      { title: "Goals", href: "/hrm/performance/goals", icon: Target, roles: ["candidate"] },
      { title: "Reviews", href: "/hrm/performance/reviews", icon: FileText, roles: ["candidate"] },
      { title: "My performance", href: "/hrm/performance", icon: Target, roles: ["candidate"] },
    ],
  },
  {
    title: "Administration",
    roles: ["super_admin"],
    items: [
      { title: "Tenants", href: "/super-admin/tenants", icon: Building2, roles: ["super_admin"] },
      { title: "Plans & tokens", href: "/super-admin/subscriptions", icon: Zap, roles: ["super_admin"] },
      { title: "Audit logs", href: "/super-admin/audit-logs", icon: FileText, roles: ["super_admin"] },
      { title: "AI usage", href: "/admin/ai-usage", icon: Activity, roles: ["super_admin"] },
    ],
  },
]

// Routes intentionally demoted from the sidebar (design handoff: "AI features stop being
// nav destinations — keep their routes alive"). Reachable through the ⌘K palette.
export const paletteTools: NavItem[] = [
  { title: "AI resume matching", href: "/ai/resume-matching", icon: Brain, roles: ["admin", "recruiter"] },
  { title: "Next best action", href: "/ai/next-best-action", icon: Zap, roles: ["admin", "recruiter"] },
  { title: "Culture fit scoring", href: "/ai/culture-fit-scoring", icon: Heart, roles: ["admin", "recruiter"] },
  { title: "Org chart builder", href: "/ai/org-chart-builder", icon: Users, roles: ["admin", "recruiter"] },
  { title: "VR onboarding", href: "/vr-onboarding", icon: Zap, roles: ["admin", "recruiter"] },
  { title: "Wellbeing pulse", href: "/wellbeing/pulse", icon: Heart, roles: ["admin", "recruiter"] },
  { title: "Skill gap analysis", href: "/hrm/skill-gap-analysis", icon: BarChart3, roles: ["admin", "recruiter"] },
  { title: "Compensation modeling", href: "/hrm/compensation-modeling", icon: Calculator, roles: ["admin", "recruiter"] },
  { title: "Lead discovery", href: "/leads/discovery", icon: Search, roles: ["admin", "recruiter"] },
  { title: "Lead management", href: "/leads/management", icon: Users, roles: ["admin", "recruiter"] },
  { title: "AI lead scoring", href: "/leads/ai-scoring", icon: Brain, roles: ["admin", "recruiter"] },
  { title: "Campaigns", href: "/leads/campaigns", icon: Mail, roles: ["admin", "recruiter"] },
  { title: "Cold outreach", href: "/leads/outreach", icon: Send, roles: ["admin", "recruiter"] },
  { title: "Lead sources", href: "/leads/sources", icon: Globe, roles: ["admin", "recruiter"] },
  { title: "Lead analytics", href: "/leads/analytics", icon: TrendingUp, roles: ["admin", "recruiter"] },
  { title: "Lead automation", href: "/leads/automation", icon: Bot, roles: ["admin", "recruiter"] },
  { title: "Token management", href: "/super-admin/token-management", icon: Activity, roles: ["super_admin"] },
  { title: "Custom plans", href: "/super-admin/custom-plans", icon: Zap, roles: ["super_admin"] },
  { title: "Reports", href: "/super-admin/reports", icon: BarChart3, roles: ["super_admin"] },
  { title: "Notifications", href: "/super-admin/notifications", icon: Mail, roles: ["super_admin"] },
  { title: "Platform settings", href: "/super-admin/settings", icon: SlidersHorizontal, roles: ["super_admin"] },
]

// Preserved gating logic — identical behavior to the previous dashboard-layout
// implementation (role check, lead feature bundle, ROUTE_TO_FEATURE).
export function shouldShowNavItem(
  item: NavItem,
  role: string | undefined,
  hasFeature: (feature: string) => boolean
): boolean {
  if (!role || !item.roles.includes(role)) {
    return false
  }

  if (item.href.includes("/leads/")) {
    const hasAnyLeadFeature =
      hasFeature("lead_generation") ||
      hasFeature("lead_discovery") ||
      hasFeature("lead_management") ||
      hasFeature("lead_ai_scoring") ||
      hasFeature("lead_outreach") ||
      hasFeature("lead_analytics") ||
      hasFeature("lead_sources") ||
      hasFeature("lead_automation") ||
      hasFeature("lead_campaigns")

    if (item.href.includes("/automation")) {
      return hasAnyLeadFeature && (hasFeature("lead_automation") || hasFeature("lead_generation"))
    }
    if (item.href.includes("/campaigns")) {
      return hasAnyLeadFeature && (hasFeature("lead_campaigns") || hasFeature("lead_generation"))
    }

    return hasAnyLeadFeature
  }

  const requiredFeature = ROUTE_TO_FEATURE[item.href]
  if (requiredFeature) {
    return hasFeature(requiredFeature)
  }

  return true
}
