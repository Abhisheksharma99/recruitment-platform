"use client"

import type React from "react"
import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { UserNav } from "@/components/user-nav"
import { ThemeToggle } from "@/components/theme-toggle"
import { EnhancedChatbotWidget } from "@/components/ai/enhanced-chatbot-widget"
import { GlobalTokenWarning } from "@/components/tokens/global-token-warning"
import { useAuth } from "@/components/providers/auth-provider"
import { useSubscription } from "@/components/providers/subscription-provider"
import { CommandPalette } from "@/components/layouts/command-palette"
import { navigationGroups, shouldShowNavItem, type NavItem } from "@/components/layouts/nav-config"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { Bell, Briefcase, Calendar, ClipboardList, Plus, Search, UserPlus } from "lucide-react"

const quickCreateItems: NavItem[] = [
  { title: "Job opening", href: "/admin/jobs", icon: Briefcase, roles: ["admin"] },
  { title: "Job opening", href: "/recruiter/jobs", icon: Briefcase, roles: ["recruiter"] },
  { title: "Candidate", href: "/admin/candidates", icon: UserPlus, roles: ["admin"] },
  { title: "Candidate", href: "/recruiter/candidates", icon: UserPlus, roles: ["recruiter"] },
  { title: "Interview", href: "/scheduling/smart-scheduler", icon: Calendar, roles: ["admin", "recruiter"] },
  { title: "Assessment", href: "/tests/assign", icon: ClipboardList, roles: ["admin", "recruiter"] },
]

const messagesRouteByRole: Record<string, string> = {
  admin: "/admin/messages",
  recruiter: "/recruiter/messages",
  candidate: "/candidate/messages",
}

function AppSidebar() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null)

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
              <div key={i} className="h-8 rounded-md bg-muted animate-pulse" style={{ animationDelay: `${i * 100}ms` }} />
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

  const filteredGroups = navigationGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => shouldShowNavItem(item, user?.role, hasFeature)),
    }))
    .filter(group =>
      group.items.length > 0 && (user?.role ? group.roles.includes(user.role) : false)
    )

  return (
    <Sidebar>
      {/* Sidebar Header — Brand */}
      <SidebarHeader className="border-b border-sidebar-border">
        <Link href="/" className="flex items-center gap-2.5 px-3 py-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-soft border border-primary-soft-border shrink-0">
            <Image
              src="/assets/nch_logo.png"
              alt="NCHRecruitPro"
              width={28}
              height={28}
              className="rounded"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[13px] font-semibold tracking-tight truncate">NCHRecruitPro</span>
            <span className="text-[11px] text-muted-foreground truncate">Recruitment Platform</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2">
        {/* Flat, role-scoped navigation groups — no collapsible nesting */}
        {filteredGroups.map((group) => (
          <SidebarGroup key={group.title} className="py-1">
            <SidebarGroupLabel className="table-header-micro px-3 text-faint">
              {group.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = pathname === item.href
                  return (
                    <SidebarMenuItem key={`${group.title}-${item.href}-${item.title}`}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        className={cn(
                          "h-8 rounded-md text-[13px] transition-colors duration-150",
                          isActive
                            ? "bg-accent text-accent-foreground font-medium"
                            : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                        )}
                      >
                        <Link href={item.href}>
                          <Icon className={cn(
                            "h-4 w-4 shrink-0",
                            isActive ? "text-accent-foreground" : "text-faint"
                          )} />
                          <span className="truncate">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      {/* User footer — account menu + theme toggle (design handoff §3) */}
      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <div className="flex items-center gap-2 min-w-0">
            <UserNav />
            {user && (
              <div className="flex flex-col min-w-0">
                <span className="text-[12.5px] font-medium truncate">{user.name}</span>
                <span className="text-[11px] text-muted-foreground truncate">{user.email}</span>
              </div>
            )}
          </div>
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

function TopbarActions({ onOpenPalette }: { onOpenPalette: () => void }) {
  const { user } = useAuth()

  let hasFeature: (feature: string) => boolean
  try {
    hasFeature = useSubscription().hasFeature
  } catch {
    hasFeature = () => false
  }

  const createItems = quickCreateItems.filter(item => shouldShowNavItem(item, user?.role, hasFeature))
  const messagesHref = user?.role ? messagesRouteByRole[user.role] : undefined

  return (
    <>
      {/* Global search trigger — opens ⌘K palette */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="hidden md:flex h-8 w-64 items-center gap-2 rounded-md border bg-surface-subtle px-3 text-[12.5px] text-muted-foreground transition-colors duration-150 hover:border-primary-soft-border hover:text-foreground"
      >
        <Search className="h-3.5 w-3.5 shrink-0" />
        <span className="flex-1 text-left">Search…</span>
        <kbd className="pointer-events-none rounded border bg-card px-1.5 py-0.5 text-[10px] font-medium text-faint">
          ⌘K
        </kbd>
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 md:hidden"
        onClick={onOpenPalette}
        aria-label="Search"
      >
        <Search className="h-4 w-4" />
      </Button>

      {createItems.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="h-8 gap-1.5 rounded-md px-3 text-[12.5px]">
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {createItems.map(item => {
              const Icon = item.icon
              return (
                <DropdownMenuItem key={`${item.href}-${item.title}`} asChild>
                  <Link href={item.href}>
                    <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                    {item.title}
                  </Link>
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {messagesHref && (
        <Button variant="outline" size="icon" className="h-8 w-8" asChild aria-label="Notifications">
          <Link href={messagesHref}>
            <Bell className="h-4 w-4" />
          </Link>
        </Button>
      )}
    </>
  )
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [paletteOpen, setPaletteOpen] = useState(false)

  let hasFeature: (feature: string) => boolean
  try {
    hasFeature = useSubscription().hasFeature
  } catch {
    hasFeature = () => false
  }

  return (
    <SidebarProvider style={{ "--sidebar-width": "224px" } as React.CSSProperties}>
      <div className="flex h-screen w-full overflow-hidden">
        <AppSidebar />

        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Topbar — 50px */}
          <header className="flex h-[50px] items-center justify-between gap-3 border-b bg-card px-4 md:px-5 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <SidebarTrigger className="h-8 w-8" />
              <div className="flex items-center gap-2 lg:hidden">
                <Image
                  src="/assets/nch_logo.png"
                  alt="NCHRecruitPro"
                  width={20}
                  height={20}
                  className="rounded"
                />
                <span className="text-[13px] font-semibold tracking-tight">NCHRecruitPro</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <TopbarActions onOpenPalette={() => setPaletteOpen(true)} />
            </div>
          </header>

          {/* Token Warning */}
          {user && (user.role === 'admin' || user.role === 'recruiter' || user.role === 'super_admin') && (
            <GlobalTokenWarning className="mx-4 mt-3" />
          )}

          {/* Page Content */}
          <main className="flex-1 overflow-auto app-shell">
            <div className="p-4 md:p-6">{children}</div>
          </main>
        </div>

        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          role={user?.role}
          hasFeature={hasFeature}
        />

        {/* AI Chatbot Widget */}
        {user && (user.role === 'admin' || user.role === 'recruiter') && (
          <EnhancedChatbotWidget />
        )}
      </div>
    </SidebarProvider>
  )
}
