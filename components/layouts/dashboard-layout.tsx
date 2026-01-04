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
      // Core Employee Management (Market-ready HRM features)
      { title: "Employees", href: "/hrm/employees", icon: Users, roles: ["admin", "recruiter"] },
      { title: "Departments", href: "/hrm/departments", icon: Building, roles: ["admin", "recruiter"] },
      { title: "My Profile", href: "/hrm/employees", icon: UserCheck, roles: ["candidate"] },
      
      // Time & Attendance (Market-ready HRM feature)
      { title: "Time & Attendance", href: "/hrm/attendance", icon: Clock, roles: ["admin", "recruiter"] },
      { title: "Timesheets", href: "/hrm/timesheets", icon: FileText, roles: ["admin", "recruiter"] },
      { title: "My Time", href: "/hrm/attendance", icon: Clock, roles: ["candidate"] },
      
      // Performance Management (Market-ready HRM feature)
      { title: "Performance Dashboard", href: "/hrm/performance", icon: Target, roles: ["admin", "recruiter"] },
      { title: "Goals", href: "/hrm/performance/goals", icon: Target, roles: ["admin", "recruiter", "candidate"] },
      { title: "Reviews", href: "/hrm/performance/reviews", icon: FileText, roles: ["admin", "recruiter", "candidate"] },
      { title: "My Performance", href: "/hrm/performance", icon: Target, roles: ["candidate"] },
      
      // Payroll & Compensation (Market-ready HRM feature)
      { title: "Payroll Dashboard", href: "/hrm/payroll", icon: DollarSign, roles: ["admin", "recruiter"] },
      { title: "Compensation Management", href: "/hrm/compensation", icon: Calculator, roles: ["admin", "recruiter"] },
      { title: "My Pay & Benefits", href: "/hrm/compensation", icon: DollarSign, roles: ["candidate"] },
      
      // Advanced HRM features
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
    console.error('❌ Subscription provider error:', error)
    setSubscriptionError(error?.message || 'Unknown subscription error')
    hasFeature = () => false
    subscriptionLoading = false
  }

  // Don't render navigation during subscription loading to prevent flickering
  if (subscriptionLoading) {
    return (
      <Sidebar>
        <SidebarContent>
          <div className="p-4 text-center text-muted-foreground">
            Loading...
          </div>
        </SidebarContent>
      </Sidebar>
    )
  }

  // Show error state but still render sidebar
  if (subscriptionError) {
    console.warn('⚠️ Subscription error, falling back to basic navigation:', subscriptionError)
  }

  // Helper function to check if a navigation item should be shown
  const shouldShowNavItem = (item: NavItem): boolean => {
    // First check role permissions
    if (!user?.role || !item.roles.includes(user.role)) {
      return false
    }

    // Special handling for lead generation routes
    if (item.href.includes('/leads/')) {
      // If user has any lead generation feature, show basic lead routes
      const hasAnyLeadFeature = hasFeature('lead_generation') ||
                                hasFeature('lead_discovery') ||
                                hasFeature('lead_management') ||
                                hasFeature('lead_ai_scoring') ||
                                hasFeature('lead_outreach') ||
                                hasFeature('lead_analytics') ||
                                hasFeature('lead_sources')


      // For advanced features, check specific requirements
      if (item.href.includes('/automation') || item.href.includes('/campaigns')) {
        return hasFeature('lead_automation') || hasFeature('lead_campaigns')
      }

      return hasAnyLeadFeature
    }

    // Check if the route requires a specific feature
    const requiredFeature = ROUTE_TO_FEATURE[item.href]
    if (requiredFeature) {
      return hasFeature(requiredFeature)
    }

    // If no feature requirement, show the item (role check passed)
    return true
  }

  const toggleGroup = (groupTitle: string) => {
    setManuallyOpenedGroups(prev => 
      prev.includes(groupTitle) 
        ? prev.filter(title => title !== groupTitle)
        : [...prev, groupTitle]
    )
  }

  // Determine which groups should be open
  const getOpenGroups = () => {
    const activeGroups = navigationGroups
      .filter(group => group.items.some(item => pathname === item.href))
      .map(group => group.title)
    
    // Combine manually opened groups with groups containing active items
    return [...new Set([...manuallyOpenedGroups, ...activeGroups])]
  }

  const openGroups = getOpenGroups()

  const filteredCoreItems = coreNavItems.filter(shouldShowNavItem)

  const filteredGroups = navigationGroups
    .map(group => {
      const filteredItems = group.items.filter(shouldShowNavItem)
      return {
        ...group,
        items: filteredItems
      }
    })
    .filter(group =>
      group.items.length > 0 && (user?.role ? group.roles.includes(user.role) : false)
    )

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex h-8 w-8 items-center justify-center">
            <Image
              src="/assets/nch_logo.png"
              alt="NCHRecruitPro Logo"
              width={32}
              height={32}
              className="rounded-md"
            />
          </div>
          <span className="text-lg font-semibold truncate">NCHRecruitPro</span>
        </div>
      </SidebarHeader>
      
      <SidebarContent>
        {/* Core Navigation */}
        {filteredCoreItems.length > 0 && (
          <SidebarGroup>
            <SidebarMenu>
              {filteredCoreItems.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.href}>
                        <Icon className="h-4 w-4" />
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
            <SidebarGroup key={group.title}>
              <Collapsible 
                open={isOpen} 
                onOpenChange={(open) => {
                  if (open) {
                    // Add to manually opened groups
                    setManuallyOpenedGroups(prev => 
                      prev.includes(group.title) ? prev : [...prev, group.title]
                    )
                  } else {
                    // Only close if it doesn't contain active item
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
                      "group/label cursor-pointer hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      hasActiveItem && "text-sidebar-accent-foreground bg-sidebar-accent"
                    )}
                  >
                    <GroupIcon className="h-4 w-4" />
                    <span className="flex-1">{group.title}</span>
                    <ChevronDown className={cn(
                      "h-4 w-4 transition-transform",
                      isOpen && "rotate-180"
                    )} />
                  </SidebarGroupLabel>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => {
                        const Icon = item.icon
                        const isActive = pathname === item.href
                        return (
                          <SidebarMenuItem key={`${group.title}-${item.href}`}>
                            <SidebarMenuButton asChild isActive={isActive} size="sm">
                              <Link href={item.href}>
                                <Icon className="h-4 w-4" />
                                <span>{item.title}</span>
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
      <div className="flex h-screen w-full">
        <AppSidebar />
        
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Header */}
          <header className="flex h-16 items-center justify-between border-b bg-card px-6">
            <div className="flex items-center space-x-4">
              <SidebarTrigger />
              <div className="flex items-center gap-2 lg:hidden">
                <Image
                  src="/assets/nch_logo.png"
                  alt="NCHRecruitPro Logo"
                  width={24}
                  height={24}
                  className="rounded-md"
                />
                <h2 className="text-lg font-semibold">NCHRecruitPro</h2>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <UserNav />
            </div>
          </header>

          {/* Global Token Warning - Only show on route navigation when tokens are below 5000 */}
          {user && (user.role === 'admin' || user.role === 'recruiter' || user.role === 'super_admin') && (
            <GlobalTokenWarning
              className="m-4 mb-0"
            />
          )}

          {/* Page Content */}
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </div>
        
        {/* AI Chatbot Widget - Only show for admin and recruiter roles */}
        {user && (user.role === 'admin' || user.role === 'recruiter') && (
          <EnhancedChatbotWidget />
        )}
      </div>
    </SidebarProvider>
  )
}