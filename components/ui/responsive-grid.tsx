"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type GridCols = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export interface ResponsiveGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  className?: string
  // Explicit column counts for each breakpoint
  cols?: GridCols
  sm?: GridCols
  md?: GridCols
  lg?: GridCols
  xl?: GridCols
  // Gap size
  gap?: 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12
  // Preset layouts
  preset?: "analytics" | "features" | "forms" | "cards" | "list"
}

const gridColsMap: Record<GridCols, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
  7: "grid-cols-7",
  8: "grid-cols-8",
  9: "grid-cols-9",
  10: "grid-cols-10",
  11: "grid-cols-11",
  12: "grid-cols-12",
}

const gapMap: Record<number, string> = {
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  5: "gap-5",
  6: "gap-6",
  8: "gap-8",
  10: "gap-10",
  12: "gap-12",
}

const presetLayouts: Record<string, string> = {
  // Analytics: 1 col mobile, 2 col tablet, 3 col desktop, 4 col large
  analytics: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4",

  // Features: 1 col mobile, 2 col tablet, 3 col desktop
  features: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",

  // Forms: 1 col mobile, 2 col desktop
  forms: "grid-cols-1 md:grid-cols-2",

  // Cards: 1 col mobile, 2 col tablet, 3 col desktop, 4 col large
  cards: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",

  // List: Always 1 column (for vertical lists)
  list: "grid-cols-1",
}

export function ResponsiveGrid({
  children,
  className,
  cols,
  sm,
  md,
  lg,
  xl,
  gap = 4,
  preset,
  ...props
}: ResponsiveGridProps) {
  // Build responsive classes
  const gridClasses = React.useMemo(() => {
    // If preset is provided, use it
    if (preset && presetLayouts[preset]) {
      return presetLayouts[preset]
    }

    // Otherwise, build from individual breakpoints
    const classes: string[] = []

    if (cols) classes.push(gridColsMap[cols])
    if (sm) classes.push(`sm:${gridColsMap[sm]}`)
    if (md) classes.push(`md:${gridColsMap[md]}`)
    if (lg) classes.push(`lg:${gridColsMap[lg]}`)
    if (xl) classes.push(`xl:${gridColsMap[xl]}`)

    // Default to single column if nothing specified
    if (classes.length === 0) {
      return "grid-cols-1"
    }

    return classes.join(" ")
  }, [cols, sm, md, lg, xl, preset])

  return (
    <div
      className={cn(
        "grid",
        gridClasses,
        gapMap[gap],
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

// Convenience components for common patterns
export function AnalyticsGrid({ children, className, gap = 4, ...props }: Omit<ResponsiveGridProps, "preset">) {
  return (
    <ResponsiveGrid preset="analytics" gap={gap} className={className} {...props}>
      {children}
    </ResponsiveGrid>
  )
}

export function FeaturesGrid({ children, className, gap = 6, ...props }: Omit<ResponsiveGridProps, "preset">) {
  return (
    <ResponsiveGrid preset="features" gap={gap} className={className} {...props}>
      {children}
    </ResponsiveGrid>
  )
}

export function FormsGrid({ children, className, gap = 4, ...props }: Omit<ResponsiveGridProps, "preset">) {
  return (
    <ResponsiveGrid preset="forms" gap={gap} className={className} {...props}>
      {children}
    </ResponsiveGrid>
  )
}

export function CardsGrid({ children, className, gap = 4, ...props }: Omit<ResponsiveGridProps, "preset">) {
  return (
    <ResponsiveGrid preset="cards" gap={gap} className={className} {...props}>
      {children}
    </ResponsiveGrid>
  )
}

// Grid item component for fine-grained control
export interface GridItemProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  className?: string
  colSpan?: GridCols
  smColSpan?: GridCols
  mdColSpan?: GridCols
  lgColSpan?: GridCols
  xlColSpan?: GridCols
}

const colSpanMap: Record<GridCols, string> = {
  1: "col-span-1",
  2: "col-span-2",
  3: "col-span-3",
  4: "col-span-4",
  5: "col-span-5",
  6: "col-span-6",
  7: "col-span-7",
  8: "col-span-8",
  9: "col-span-9",
  10: "col-span-10",
  11: "col-span-11",
  12: "col-span-12",
}

export function GridItem({
  children,
  className,
  colSpan,
  smColSpan,
  mdColSpan,
  lgColSpan,
  xlColSpan,
  ...props
}: GridItemProps) {
  const spanClasses = React.useMemo(() => {
    const classes: string[] = []

    if (colSpan) classes.push(colSpanMap[colSpan])
    if (smColSpan) classes.push(`sm:${colSpanMap[smColSpan]}`)
    if (mdColSpan) classes.push(`md:${colSpanMap[mdColSpan]}`)
    if (lgColSpan) classes.push(`lg:${colSpanMap[lgColSpan]}`)
    if (xlColSpan) classes.push(`xl:${colSpanMap[xlColSpan]}`)

    return classes.join(" ")
  }, [colSpan, smColSpan, mdColSpan, lgColSpan, xlColSpan])

  return (
    <div className={cn(spanClasses, className)} {...props}>
      {children}
    </div>
  )
}
