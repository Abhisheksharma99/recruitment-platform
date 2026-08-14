"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const LEADS_TABS = [
  { label: "Dashboard", href: "/leads/dashboard" },
  { label: "Discovery", href: "/leads/discovery" },
  { label: "Management", href: "/leads/management" },
  { label: "AI scoring", href: "/leads/ai-scoring" },
  { label: "Campaigns", href: "/leads/campaigns" },
  { label: "Outreach", href: "/leads/outreach" },
  { label: "Sources", href: "/leads/sources" },
  { label: "Analytics", href: "/leads/analytics" },
  { label: "Automation", href: "/leads/automation" },
  { label: "Saved", href: "/leads/saved" },
]

export function LeadsSubNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Leads sections"
      className="mb-4 flex flex-wrap items-center gap-1 overflow-x-auto rounded-lg border bg-card p-1"
    >
      {LEADS_TABS.map((tab) => {
        const active = pathname === tab.href || pathname?.startsWith(`${tab.href}/`)
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors duration-150",
              active
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
