import * as React from "react"
import { cn } from "@/lib/utils"

// One status vocabulary product-wide (design handoff §7).
// Badges are always dot + text + tinted background — never color alone.
export type StatusTone = "accent" | "success" | "warning" | "danger" | "violet" | "neutral"

const toneClasses: Record<StatusTone, string> = {
  accent: "bg-primary-soft text-primary border-primary-soft-border",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  danger: "bg-destructive-soft text-destructive border-destructive/20",
  violet: "bg-violet-soft text-violet border-violet/20",
  neutral: "bg-surface-subtle text-muted-foreground border-border",
}

export const STATUS_TONE: Record<string, StatusTone> = {
  active: "success",
  approved: "success",
  hired: "success",
  working: "success",
  present: "success",
  completed: "success",
  published: "success",
  pending: "warning",
  late: "warning",
  warning: "warning",
  "on leave": "warning",
  "needs review": "warning",
  stalled: "warning",
  paused: "neutral",
  draft: "neutral",
  inactive: "neutral",
  closed: "neutral",
  offboarding: "neutral",
  declined: "danger",
  rejected: "danger",
  absent: "danger",
  blocking: "danger",
  overdue: "danger",
  failed: "danger",
  scheduled: "accent",
  offer: "accent",
  joining: "accent",
  open: "accent",
  new: "accent",
  interview: "violet",
  interviewing: "violet",
  evaluation: "violet",
}

export function statusTone(status: string): StatusTone {
  return STATUS_TONE[status.toLowerCase()] ?? "neutral"
}

interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone
  /** When tone is omitted, it is derived from the label via the shared vocabulary. */
  label: string
}

export function StatusBadge({ tone, label, className, ...props }: StatusBadgeProps) {
  const resolved = tone ?? statusTone(label)
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        toneClasses[resolved],
        className
      )}
      {...props}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current shrink-0" />
      {label}
    </span>
  )
}
