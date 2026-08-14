"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Briefcase, Calendar, ClipboardList, UserPlus } from "lucide-react"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  navigationGroups,
  paletteTools,
  shouldShowNavItem,
  type NavItem,
} from "@/components/layouts/nav-config"

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  role?: string
  hasFeature: (feature: string) => boolean
}

const quickActions: NavItem[] = [
  { title: "Create job opening", href: "/admin/jobs", icon: Briefcase, roles: ["admin"] },
  { title: "Create job opening", href: "/recruiter/jobs", icon: Briefcase, roles: ["recruiter"] },
  { title: "Add candidate", href: "/admin/candidates", icon: UserPlus, roles: ["admin"] },
  { title: "Add candidate", href: "/recruiter/candidates", icon: UserPlus, roles: ["recruiter"] },
  { title: "Schedule interview", href: "/scheduling/smart-scheduler", icon: Calendar, roles: ["admin", "recruiter"] },
  { title: "Assign assessment", href: "/tests/assign", icon: ClipboardList, roles: ["admin", "recruiter"] },
]

export function CommandPalette({ open, onOpenChange, role, hasFeature }: CommandPaletteProps) {
  const router = useRouter()

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [open, onOpenChange])

  const go = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  const visible = (item: NavItem) => shouldShowNavItem(item, role, hasFeature)
  const actions = quickActions.filter(visible)
  const groups = navigationGroups
    .map((group) => ({ ...group, items: group.items.filter(visible) }))
    .filter((group) => group.items.length > 0)
  const tools = paletteTools.filter(visible)

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search pages and actions…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {actions.length > 0 && (
          <CommandGroup heading="Quick actions">
            {actions.map((item) => {
              const Icon = item.icon
              return (
                <CommandItem key={`action-${item.href}`} value={`action ${item.title}`} onSelect={() => go(item.href)}>
                  <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                  {item.title}
                </CommandItem>
              )
            })}
          </CommandGroup>
        )}
        {groups.map((group) => (
          <React.Fragment key={group.title}>
            <CommandSeparator />
            <CommandGroup heading={group.title}>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <CommandItem
                    key={`${group.title}-${item.href}`}
                    value={`${group.title} ${item.title}`}
                    onSelect={() => go(item.href)}
                  >
                    <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                    {item.title}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </React.Fragment>
        ))}
        {tools.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Tools & AI">
              {tools.map((item) => {
                const Icon = item.icon
                return (
                  <CommandItem key={`tool-${item.href}`} value={`tool ${item.title}`} onSelect={() => go(item.href)}>
                    <Icon className="mr-2 h-4 w-4 text-muted-foreground" />
                    {item.title}
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  )
}
