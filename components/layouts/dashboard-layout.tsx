"use client"

import type React from "react"
import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { UserNav } from "@/components/user-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { EnhancedChatbotWidget } from "@/components/ai/enhanced-chatbot-widget"
import { GlobalTokenWarning } from "@/components/tokens/global-token-warning"
import { useAuth } from "@/components/providers/auth-provider"
import { useSubscription } from "@/components/providers/subscription-provider"
import { ROUTE_TO_FEATURE } from "@/lib/features"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Menu,
  Home,
  Users,
  Briefcase,
  FileText,
  BarChart3,
  Settings,
  Brain,
  UserCheck,
  MessageSquare,
  Building,
  TestTube,
  Shield,
  Zap,
  Heart,
  Award,
  Clock,
  ChevronDown,
  Activity,
  Database,
  Workflow,
  Target,
  DollarSign,
  Calculator,
  Search,
  Mail,
  Send,
  Globe,
  TrendingUp,
  Bot,
} from "lucide-react"

interface NavItem {
  title: string
  href: string
  icon: any
  roles: string[]
}

interface NavGroup {
  title: string
  icon: any
  items: NavItem[]
  roles: string[]
}

// Core navigation items (always visible at top level)
const coreNavItems: NavItem[] = [
  { title: "Admin Dashboard", href: "/dashboard/admin", icon: Home, roles: ["admin"] },
  { title: "Recruiter Dashboard", href: "/dashboard/recruiter", icon: Home, roles: ["recruiter"] },
  { title: "Candidate Dashboard", href: "/dashboard/candidate", icon: Home, roles: ["candidate"] },
  { title: "Super Admin Dashboard", href: "/super-admin", icon: Shield, roles: ["super_admin"] },
]

// Grouped navigation items
const navigationGroups: NavGroup[] = [
  {
    title: "Management",
    icon: Database,
    roles: ["admin", "recruiter", "super_admin", "candidate"],
    items: [
      { title: "Users", href: "/admin/users", icon: Users, roles: ["admin"] },
      { title: "Companies", href: "/admin/companies", icon: Building, roles: ["admin"] },
      { title: "Tenants", href: "/super-admin/tenants", icon: Building, roles: ["super_admin"] },
      { title: "Jobs", href: "/admin/jobs", icon: Briefcase, roles: ["admin"] },
      { title: "Jobs", href: "/recruiter/jobs", icon: Briefcase, roles: ["recruiter"] },
      { title: "Jobs", href: "/candidate/jobs", icon: Briefcase, roles: ["candidate"] },
      { title: "Time & Attendance", href: "/admin/attendance", icon: Clock, roles: ["admin"] },
      { title: "Timesheets", href: "/admin/timesheets", icon: FileText, roles: ["admin"] },
    ]
  },
  {
    title: "Applications & Pipeline",
    icon: Workflow,
    roles: ["admin", "recruiter", "candidate"],
    items: [
      { title: "Applications", href: "/admin/applications", icon: FileText, roles: ["admin"] },
      { title: "Applications", href: "/recruiter/applications", icon: FileText, roles: ["recruiter"] },
      { title: "Applications", href: "/candidate/applications", icon: FileText, roles: ["candidate"] },
      { title: "Candidates", href: "/admin/candidates", icon: Users, roles: ["admin"] },
      { title: "Candidates", href: "/recruiter/candidates", icon: Users, roles: ["recruiter"] },
      { title: "Pipeline", href: "/admin/pipeline", icon: BarChart3, roles: ["admin"] },
      { title: "Pipeline", href: "/recruiter/pipeline", icon: BarChart3, roles: ["recruiter"] },
    ]
  },
  {
    title: "Lead Generation",
    icon: Target,
    roles: ["admin", "recruiter"],
    items: [
      { title: "Lead Dashboard", href: "/leads/dashboard", icon: BarChart3, roles: ["admin", "recruiter"] },
      { title: "Lead Discovery", href: "/leads/discovery", icon: Search, roles: ["admin", "recruiter"] },
      { title: "Lead Management", href: "/leads/management", icon: Users, roles: ["admin", "recruiter"] },
      { title: "AI Lead Scoring", href: "/leads/ai-scoring", icon: Brain, roles: ["admin", "recruiter"] },
      { title: "Campaign Management", href: "/leads/campaigns", icon: Mail, roles: ["admin", "recruiter"] },
      { title: "Cold Outreach", href: "/leads/outreach", icon: Send, roles: ["admin", "recruiter"] },
      { title: "Lead Sources", href: "/leads/sources", icon: Globe, roles: ["admin", "recruiter"] },
      { title: "Lead Analytics", href: "/leads/analytics", icon: TrendingUp, roles: ["admin", "recruiter"] },
      { title: "Automation", href: "/leads/automation", icon: Zap, roles: ["admin", "recruiter"] },
    ]
  },
  {
    title: "Automations",
    icon: Bot,
    roles: ["admin", "recruiter"],
    items: [
      { title: "Automation Engine", href: "/automations", icon: Bot, roles: ["admin", "recruiter"] },
    ]
  },
  {
    title: "AI & Analytics",
    icon: Brain,
    roles: ["admin", "recruiter", "super_admin"],
    items: [
      { title: "AI Resume Matching", href: "/ai/resume-matching", icon: Brain, roles: ["admin", "recruiter"] },
      { title: "Next Best Action", href: "/ai/next-best-action", icon: Zap, roles: ["admin", "recruiter"] },
      { title: "Culture Fit Scoring", href: "/ai/culture-fit-scoring", icon: Heart, roles: ["admin", "recruiter"] },
      { title: "Analytics", href: "/admin/analytics", icon: BarChart3, roles: ["admin"] },
      { title: "AI Usage", href: "/admin/ai-usage", icon: Activity, roles: ["admin"] },
      { title: "Analytics", href: "/super-admin/analytics", icon: BarChart3, roles: ["super_admin"] },
      { title: "AI Usage", href: "/admin/ai-usage", icon: Activity, roles: ["super_admin"] },
    ]
  },
  {
    title: "HR Management",
    icon: UserCheck,
    roles: ["admin", "recruiter"],
    items: [
      { title: "Employees", href: "/hrm/employees", icon: Users, roles: ["admin", "recruiter"] },
      { title: "Departments", href: "/hrm/departments", icon: Building, roles: ["admin", "recruiter"] },
      { title: "My Profile", href: "/hrm/employees", icon: UserCheck, roles: ["candidate"] },
      { title: "Time & Attendance", href: "/hrm/attendance", icon: Clock, roles: ["admin", "recruiter"] },
      { title: "Timesheets", href: "/hrm/timesheets", icon: FileText, roles: ["admin", "recruiter"] },
      { title: "My Time", href: "/hrm/attendance", icon: Clock, roles: ["candidate"] },
      { title: "Performance Dashboard", href: "/hrm/performance", icon: Target, roles: ["admin", "recruiter"] },
      { title: "Goals", href: "/hrm/performance/goals", icon: Target, roles: ["admin", "recruiter", "candidate"] },
      { title: "Reviews", href: "/hrm/performance/reviews", icon: FileText, roles: ["admin", "recruiter", "candidate"] },
      { title: "My Performance", href: "/hrm/performance", icon: Target, roles: ["candidate"] },
      { title: "Payroll Dashboard", href: "/hrm/payroll", icon: DollarSign, roles: ["admin", "recruiter"] },
      { title: "Compensation Management", href: "/hrm/compensation", icon: Calculator, roles: ["admin", "recruiter"] },
      { title: "My Pay & Benefits", href: "/hrm/compensation", icon: DollarSign, roles: ["candidate"] },
      { title: "Skill Gap Analysis", href: "/hrm/skill-gap-analysis", icon: BarChart3, roles: ["admin", "recruiter"] },
      { title: "Onboarding Workflows", href: "/hrm/onboarding-workflows", icon: UserCheck, roles: ["admin", "recruiter"] },
      { title: "Compensation Modeling", href: "/hrm/compensation-modeling", icon: Award, roles: ["admin", "recruiter"] },
      { title: "Org Chart Builder", href: "/ai/org-chart-builder", icon: Users, roles: ["admin", "recruiter"] },
      { title: "VR Onboarding", href: "/vr-onboarding", icon: Zap, roles: ["admin", "recruiter"] },
      { title: "Wellbeing Pulse", href: "/wellbeing/pulse", icon: Heart, roles: ["admin", "recruiter"] },
    ]
  },
  {
    title: "Tests & Assessments",
    icon: TestTube,
    roles: ["admin", "recruiter", "candidate"],
    items: [
      { title: "Test Assignment", href: "/tests/assign", icon: TestTube, roles: ["admin", "recruiter"] },
      { title: "Test Review", href: "/tests/review", icon: FileText, roles: ["admin", "recruiter"] },
      { title: "My Tests", href: "/candidate/tests", icon: TestTube, roles: ["candidate"] },
    ]
  },
  {
    title: "Communication",
    icon: MessageSquare,
    roles: ["admin", "recruiter", "candidate"],
    items: [
      { title: "Messages", href: "/admin/messages", icon: MessageSquare, roles: ["admin"] },
      { title: "Messages", href: "/recruiter/messages", icon: MessageSquare, roles: ["recruiter"] },
      { title: "Messages", href: "/candidate/messages", icon: MessageSquare, roles: ["candidate"] },
      { title: "Smart Scheduler", href: "/scheduling/smart-scheduler", icon: Clock, roles: ["admin", "recruiter"] },
    ]
  },
  {
    title: "Settings & Tools",
    icon: Settings,
    roles: ["admin", "super_admin", "candidate"],
    items: [
      { title: "Profile", href: "/candidate/profile", icon: UserCheck, roles: ["candidate"] },
      { title: "Credential Vault", href: "/credentials", icon: Shield, roles: ["candidate"] },
      { title: "Settings", href: "/admin/settings", icon: Settings, roles: ["admin"] },
      { title: "Subscriptions", href: "/super-admin/subscriptions", icon: Zap, roles: ["super_admin"] },
      { title: "Audit Logs", href: "/super-admin/audit-logs", icon: FileText, roles: ["super_admin"] },
    ]
  },
]

function AppSidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null)
  const [manuallyOpenedGroups, setManuallyOpenedGroups] = useState<string[]>([])

  // Add error handling for subscription provider
  let hasFeature: (feature: string) => boolean
  let subscriptionLoading: boolean

  try {
    const subscription = useSubscription()
    hasFeature = subscription.hasFeature
    subscriptionLoading = subscription.loading

  } catch (error: any) {
    console.error('Subscription provider error:', error)
    setSubscriptionError(error?.message || 'Unknown subscription error')
    hasFeature = () => false
    subscriptionLoading = false
  }

  // Don't render navigation during subscription loading to prevent flickering
  if (subscriptionLoading) {
    return (
      <Sidebar>
        <SidebarContent>
 <div className="p-6 space-y-3">
            {[...Array(6)].map((_, i) => (
 <div key={i} className="h-8 rounded-lg bg-muted animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
            ))}
          </div>
        </SidebarContent>
      </Sidebar>
    )
  }

  // Show error state but still render sidebar
  if (subscriptionError) {
    console.warn('Subscription error, falling back to basic navigation:', subscriptionError)
  }

  // Helper function to check if a navigation item should be shown
  const shouldShowNavItem = (item: NavItem): boolean => {
    if (!user?.role || !item.roles.includes(user.role)) {
      return false
    }

    if (item.href.includes('/leads/')) {
      const hasAnyLeadFeature = hasFeature('lead_generation') ||
                                hasFeature('lead_discovery') ||
                                hasFeature('lead_management') ||
                                hasFeature('lead_ai_scoring') ||
                                hasFeature('lead_outreach') ||
                                hasFeature('lead_analytics') ||
                                hasFeature('lead_sources') ||
                                hasFeature('lead_automation') ||
                                hasFeature('lead_campaigns')

      // For automation/campaigns, check specific features OR the general lead feature
      if (item.href.includes('/automation')) {
        return hasAnyLeadFeature && (hasFeature('lead_automation') || hasFeature('lead_generation'))
      }
      if (item.href.includes('/campaigns')) {
        return hasAnyLeadFeature && (hasFeature('lead_campaigns') || hasFeature('lead_generation'))
      }

      return hasAnyLeadFeature
    }

    const requiredFeature = ROUTE_TO_FEATURE[item.href]
    if (requiredFeature) {
      return hasFeature(requiredFeature)
    }

    return true
  }

  const toggleGroup = (groupTitle: string) => {
    setManuallyOpenedGroups(prev =>
      prev.includes(groupTitle)
        ? prev.filter(title => title !== groupTitle)
        : [...prev, groupTitle]
    )
  }

  const getOpenGroups = () => {
    const activeGroups = navigationGroups
      .filter(group => group.items.some(item => pathname === item.href))
      .map(group => group.title)

    return [...new Set([...manuallyOpenedGroups, ...activeGroups])]
  }

  const openGroups = getOpenGroups()
  const filteredCoreItems = coreNavItems.filter(shouldShowNavItem)

  const filteredGroups = navigationGroups
    .map(group => {
      const filteredItems = group.items.filter(shouldShowNavItem)
      return { ...group, items: filteredItems }
    })
    .filter(group =>
      group.items.length > 0 && (user?.role ? group.roles.includes(user.role) : false)
    )

  return (
    <Sidebar>
      {/* Sidebar Header — Brand */}
 <SidebarHeader className="border-b border-sidebar-border">
 <Link href="/" className="flex items-center gap-3 px-3 py-3 group">
 <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 shadow-md shadow-primary/20 group-hover:shadow-lg group-hover:shadow-primary/30 transition-all duration-300">
            <Image
              src="/assets/nch_logo.png"
              alt="NCHRecruitPro"
              width={36}
              height={36}
 className="rounded-lg"
            />
          </div>
 <div className="flex flex-col">
 <span className="text-sm font-bold tracking-tight">NCHRecruitPro</span>
 <span className="text-2xs text-muted-foreground font-medium">Recruitment Platform</span>
          </div>
        </Link>
      </SidebarHeader>

 <SidebarContent className="px-2">
        {/* Core Navigation */}
        {filteredCoreItems.length > 0 && (
 <SidebarGroup className="py-2">
            <SidebarMenu>
              {filteredCoreItems.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
 className={cn(
                        "h-10 rounded-xl transition-all duration-200",
                        isActive && "bg-primary/10 text-primary font-semibold shadow-sm"
                      )}
                    >
                      <Link href={item.href}>
 <Icon className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-primary" : "text-muted-foreground"
                        )} />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        )}

        {/* Grouped Navigation */}
        {filteredGroups.map((group) => {
          const GroupIcon = group.icon
          const isOpen = openGroups.includes(group.title)
          const hasActiveItem = group.items.some(item => pathname === item.href)

          return (
 <SidebarGroup key={group.title} className="py-0.5">
              <Collapsible
                open={isOpen}
                onOpenChange={(open) => {
                  if (open) {
                    setManuallyOpenedGroups(prev =>
                      prev.includes(group.title) ? prev : [...prev, group.title]
                    )
                  } else {
                    if (!hasActiveItem) {
                      setManuallyOpenedGroups(prev =>
                        prev.filter(title => title !== group.title)
                      )
                    }
                  }
                }}
              >
                <CollapsibleTrigger asChild>
                  <SidebarGroupLabel
 className={cn(
                      "group/label cursor-pointer rounded-xl px-3 py-2 transition-all duration-200",
                      "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      hasActiveItem && "text-primary font-semibold"
                    )}
                  >
 <GroupIcon className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      hasActiveItem ? "text-primary" : "text-muted-foreground"
                    )} />
 <span className="flex-1 text-xs">{group.title}</span>
 <ChevronDown className={cn(
                      "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200",
                      isOpen && "rotate-180"
                    )} />
                  </SidebarGroupLabel>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarGroupContent>
 <SidebarMenu className="pl-1">
                      {group.items.map((item) => {
                        const Icon = item.icon
                        const isActive = pathname === item.href
                        return (
                          <SidebarMenuItem key={`${group.title}-${item.href}`}>
                            <SidebarMenuButton
                              asChild
                              isActive={isActive}
                              size="sm"
 className={cn(
                                "h-9 rounded-lg transition-all duration-200",
                                isActive && "bg-primary/10 text-primary font-medium"
                              )}
                            >
                              <Link href={item.href}>
 <div className={cn(
                                  "flex items-center justify-center w-1 h-1 rounded-full mr-1 shrink-0",
                                  isActive ? "bg-primary" : "bg-transparent"
                                )} />
 <Icon className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  isActive ? "text-primary" : "text-muted-foreground"
                                )} />
 <span className="truncate">{item.title}</span>
                              </Link>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </Collapsible>
            </SidebarGroup>
          )
        })}
      </SidebarContent>
    </Sidebar>
  )
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()

  return (
    <SidebarProvider>
 <div className="flex h-screen w-full overflow-hidden">
        <AppSidebar />

 <div className="flex flex-1 flex-col overflow-hidden">
          {/* Header */}
 <header className="flex h-14 items-center justify-between border-b bg-card/80 backdrop-blur-lg px-4 md:px-6 shrink-0">
 <div className="flex items-center gap-3">
 <SidebarTrigger className="h-9 w-9" />
 <div className="flex items-center gap-2 lg:hidden">
 <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
                  <Image
                    src="/assets/nch_logo.png"
                    alt="NCHRecruitPro"
                    width={20}
                    height={20}
 className="rounded"
                  />
                </div>
 <span className="text-sm font-bold tracking-tight">NCHRecruitPro</span>
              </div>
            </div>
 <div className="flex items-center gap-2 md:gap-3">
              <ThemeToggle />
              <UserNav />
            </div>
          </header>

          {/* Token Warning */}
          {user && (user.role === 'admin' || user.role === 'recruiter' || user.role === 'super_admin') && (
 <GlobalTokenWarning className="mx-4 mt-3" />
          )}

          {/* Page Content */}
 <main className="flex-1 overflow-auto">
 <div className="p-4 md:p-6">{children}</div>
          </main>
        </div>

        {/* AI Chatbot Widget */}
        {user && (user.role === 'admin' || user.role === 'recruiter') && (
          <EnhancedChatbotWidget />
        )}
      </div>
    </SidebarProvider>
  )
}
