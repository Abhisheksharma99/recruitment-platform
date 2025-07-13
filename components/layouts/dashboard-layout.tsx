"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { UserNav } from "@/components/user-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { useAuth } from "@/components/providers/auth-provider"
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
} from "lucide-react"

interface NavItem {
  title: string
  href: string
  icon: any
  roles: string[]
}

const navigationItems: NavItem[] = [
  // Admin Navigation
  { title: "Admin Dashboard", href: "/dashboard/admin", icon: Home, roles: ["admin"] },
  { title: "Users", href: "/admin/users", icon: Users, roles: ["admin"] },
  { title: "Companies", href: "/admin/companies", icon: Building, roles: ["admin"] },
  { title: "Jobs", href: "/admin/jobs", icon: Briefcase, roles: ["admin"] },
  { title: "Applications", href: "/admin/applications", icon: FileText, roles: ["admin"] },
  { title: "Analytics", href: "/admin/analytics", icon: BarChart3, roles: ["admin"] },
  { title: "Settings", href: "/admin/settings", icon: Settings, roles: ["admin"] },

  // Recruiter Navigation
  { title: "Recruiter Dashboard", href: "/dashboard/recruiter", icon: Home, roles: ["recruiter"] },
  { title: "Jobs", href: "/recruiter/jobs", icon: Briefcase, roles: ["recruiter"] },
  { title: "Candidates", href: "/recruiter/candidates", icon: Users, roles: ["recruiter"] },
  { title: "Applications", href: "/recruiter/applications", icon: FileText, roles: ["recruiter"] },
  { title: "Pipeline", href: "/recruiter/pipeline", icon: BarChart3, roles: ["recruiter"] },
  { title: "Messages", href: "/recruiter/messages", icon: MessageSquare, roles: ["recruiter"] },

  // Candidate Navigation
  { title: "Candidate Dashboard", href: "/dashboard/candidate", icon: Home, roles: ["candidate"] },
  { title: "Jobs", href: "/candidate/jobs", icon: Briefcase, roles: ["candidate"] },
  { title: "Applications", href: "/candidate/applications", icon: FileText, roles: ["candidate"] },
  { title: "Profile", href: "/candidate/profile", icon: UserCheck, roles: ["candidate"] },
  { title: "Messages", href: "/candidate/messages", icon: MessageSquare, roles: ["candidate"] },

  // Super Admin Navigation
  { title: "Super Admin Dashboard", href: "/super-admin", icon: Shield, roles: ["super_admin"] },
  { title: "Tenants", href: "/super-admin/tenants", icon: Building, roles: ["super_admin"] },
  { title: "Subscriptions", href: "/super-admin/subscriptions", icon: Zap, roles: ["super_admin"] },
  { title: "Analytics", href: "/super-admin/analytics", icon: BarChart3, roles: ["super_admin"] },
  { title: "Audit Logs", href: "/super-admin/audit-logs", icon: FileText, roles: ["super_admin"] },

  // Shared Navigation
  { title: "Test Assignment", href: "/tests/assign", icon: TestTube, roles: ["admin", "recruiter"] },
  { title: "Test Review", href: "/tests/review", icon: FileText, roles: ["admin", "recruiter"] },
  { title: "AI Resume Matching", href: "/ai/resume-matching", icon: Brain, roles: ["admin", "recruiter"] },
  { title: "AI Sentiment Analysis", href: "/ai/sentiment-analysis", icon: Brain, roles: ["admin", "recruiter"] },
  { title: "Next Best Action", href: "/ai/next-best-action", icon: Zap, roles: ["admin", "recruiter"] },
  { title: "Culture Fit Scoring", href: "/ai/culture-fit-scoring", icon: Heart, roles: ["admin", "recruiter"] },
  { title: "Org Chart Builder", href: "/ai/org-chart-builder", icon: Users, roles: ["admin", "recruiter"] },
  { title: "Bias Detector", href: "/ai/bias-detector", icon: Shield, roles: ["admin", "recruiter"] },
  { title: "Skill Gap Analysis", href: "/hrm/skill-gap-analysis", icon: BarChart3, roles: ["admin", "recruiter"] },
  { title: "Onboarding Workflows", href: "/hrm/onboarding-workflows", icon: UserCheck, roles: ["admin", "recruiter"] },
  { title: "Compensation Modeling", href: "/hrm/compensation-modeling", icon: Award, roles: ["admin", "recruiter"] },
  { title: "VR Onboarding", href: "/vr-onboarding", icon: Zap, roles: ["admin", "recruiter"] },
  { title: "Wellbeing Pulse", href: "/wellbeing/pulse", icon: Heart, roles: ["admin", "recruiter"] },
  { title: "Credential Vault", href: "/credentials", icon: Shield, roles: ["candidate"] },
  { title: "Smart Scheduler", href: "/scheduling/smart-scheduler", icon: Clock, roles: ["admin", "recruiter"] },
]

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const pathname = usePathname()
  const { user } = useAuth()

  const filteredNavItems = navigationItems.filter((item) => (user?.role ? item.roles.includes(user.role) : false))

  const NavItems = ({ mobile = false }: { mobile?: boolean }) => (
    <nav className={cn("space-y-2", mobile && "px-4")}>
      {filteredNavItems.map((item) => {
        const Icon = item.icon
        const isActive = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => mobile && setSidebarOpen(false)}
            className={cn(
              "flex items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{item.title}</span>
          </Link>
        )
      })}
    </nav>
  )

  return (
    <div className="flex h-screen bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden w-64 flex-col border-r bg-card lg:flex">
        <div className="flex h-16 items-center border-b px-6">
          <h1 className="text-lg font-semibold">Recruitment Platform</h1>
        </div>
        <div className="flex-1 overflow-auto p-4">
          <NavItems />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-16 items-center justify-between border-b bg-card px-6">
          <div className="flex items-center space-x-4">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <div className="flex h-16 items-center border-b px-6">
                  <h1 className="text-lg font-semibold">Recruitment Platform</h1>
                </div>
                <div className="flex-1 overflow-auto py-4">
                  <NavItems mobile />
                </div>
              </SheetContent>
            </Sheet>
            <h2 className="text-lg font-semibold lg:hidden">Recruitment Platform</h2>
          </div>
          <div className="flex items-center space-x-4">
            <ThemeToggle />
            <UserNav />
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </div>
  )
}
