"use client"

import * as React from "react"
import { useIsMobile } from "@/components/ui/use-mobile"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export interface Column<T = any> {
  key: string
  label: string
  render?: (item: T) => React.ReactNode
  mobileLabel?: string  // Optional different label for mobile
  hideOnMobile?: boolean  // Hide this column on mobile
  mobileOrder?: number  // Order in mobile view (lower = higher priority)
}

export interface ResponsiveTableProps<T = any> {
  columns: Column<T>[]
  data: T[]
  getRowKey: (item: T) => string
  onRowClick?: (item: T) => void
  emptyMessage?: string
  className?: string
  mobileCardTitle?: (item: T) => React.ReactNode  // Custom title for mobile cards
  mobileCardSubtitle?: (item: T) => React.ReactNode  // Custom subtitle for mobile cards
}

export function ResponsiveTable<T = any>({
  columns,
  data,
  getRowKey,
  onRowClick,
  emptyMessage = "No data available",
  className,
  mobileCardTitle,
  mobileCardSubtitle
}: ResponsiveTableProps<T>) {
  const isMobile = useIsMobile()

  if (data.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        {emptyMessage}
      </div>
    )
  }

  if (isMobile) {
    return (
      <MobileCardView
        columns={columns}
        data={data}
        getRowKey={getRowKey}
        onRowClick={onRowClick}
        mobileCardTitle={mobileCardTitle}
        mobileCardSubtitle={mobileCardSubtitle}
        className={className}
      />
    )
  }

  return (
    <DesktopTableView
      columns={columns}
      data={data}
      getRowKey={getRowKey}
      onRowClick={onRowClick}
      className={className}
    />
  )
}

function DesktopTableView<T>({
  columns,
  data,
  getRowKey,
  onRowClick,
  className
}: ResponsiveTableProps<T>) {
  return (
    <div className={cn("overflow-x-auto rounded-lg border", className)}>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead key={column.key}>{column.label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item) => (
            <TableRow
              key={getRowKey(item)}
              onClick={() => onRowClick?.(item)}
              className={cn(onRowClick && "cursor-pointer hover:bg-muted/50")}
            >
              {columns.map((column) => (
                <TableCell key={column.key}>
                  {column.render ? column.render(item) : (item as any)[column.key]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function MobileCardView<T>({
  columns,
  data,
  getRowKey,
  onRowClick,
  mobileCardTitle,
  mobileCardSubtitle,
  className
}: ResponsiveTableProps<T>) {
  // Filter and sort columns for mobile
  const mobileColumns = columns
    .filter(col => !col.hideOnMobile)
    .sort((a, b) => (a.mobileOrder || 999) - (b.mobileOrder || 999))

  return (
    <div className={cn("space-y-3", className)}>
      {data.map((item) => (
        <Card
          key={getRowKey(item)}
          onClick={() => onRowClick?.(item)}
          className={cn(
            "transition-all",
            onRowClick && "cursor-pointer hover:shadow-md active:scale-[0.98]"
          )}
        >
          {(mobileCardTitle || mobileCardSubtitle) && (
            <CardHeader className="pb-3">
              {mobileCardTitle && (
                <CardTitle className="text-base">
                  {mobileCardTitle(item)}
                </CardTitle>
              )}
              {mobileCardSubtitle && (
                <div className="text-sm text-muted-foreground">
                  {mobileCardSubtitle(item)}
                </div>
              )}
            </CardHeader>
          )}
          <CardContent className={cn(!mobileCardTitle && !mobileCardSubtitle && "pt-6")}>
            <div className="space-y-2">
              {mobileColumns.map((column) => {
                const value = column.render ? column.render(item) : (item as any)[column.key]
                if (!value) return null

                return (
                  <div key={column.key} className="flex justify-between items-start gap-4">
                    <span className="text-sm font-medium text-muted-foreground min-w-[100px]">
                      {column.mobileLabel || column.label}:
                    </span>
                    <span className="text-sm text-right flex-1">
                      {value}
                    </span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// Utility function to create columns easily
export function createColumn<T = any>(config: Column<T>): Column<T> {
  return config
}

// Example usage helper
export function createColumns<T = any>(configs: Column<T>[]): Column<T>[] {
  return configs
}
