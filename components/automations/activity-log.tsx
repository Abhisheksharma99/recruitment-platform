'use client'

import { useState, useRef, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Search,
  Filter as FilterIcon,
  MessageSquare,
  Send,
  AlertCircle,
  CheckCircle,
  Clock,
  Trash2,
  Eye,
  Bot,
} from 'lucide-react'
import type { AutomationLogEntry, AutomationLogActionType } from '@/types/automation'

const ACTION_TYPE_CONFIG: Record<
  AutomationLogActionType,
  { label: string; color: string; icon: React.ElementType }
> = {
  scan: { label: 'Scan', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200', icon: Search },
  filter: { label: 'Filter', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200', icon: FilterIcon },
  generate_reply: { label: 'Generate', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200', icon: MessageSquare },
  post_reply: { label: 'Posted', color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200', icon: Send },
  queue_reply: { label: 'Queued', color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200', icon: Eye },
  auto_post: { label: 'Auto Post', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200', icon: Bot },
  error: { label: 'Error', color: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200', icon: AlertCircle },
}

const STATUS_ICONS: Record<string, React.ElementType> = {
  success: CheckCircle,
  error: AlertCircle,
  skipped: Clock,
}

function getRelativeTime(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime()
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}hr ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

interface ActivityLogProps {
  entries: AutomationLogEntry[]
  onClear?: () => void
  maxHeight?: string
}

export function ActivityLog({ entries, onClear, maxHeight = '600px' }: ActivityLogProps) {
  const [filterType, setFilterType] = useState<string>('all')
  const scrollRef = useRef<HTMLDivElement>(null)

  const filtered =
    filterType === 'all'
      ? entries
      : entries.filter((e) => e.actionType === filterType)

  // Auto-scroll to top when new entries arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0
    }
  }, [entries.length])

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Activity Log</CardTitle>
          <div className="flex items-center gap-2">
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[140px] h-8 text-xs">
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="scan">Scans</SelectItem>
                <SelectItem value="filter">Filters</SelectItem>
                <SelectItem value="generate_reply">Generated</SelectItem>
                <SelectItem value="post_reply">Posted</SelectItem>
                <SelectItem value="queue_reply">Queued</SelectItem>
                <SelectItem value="auto_post">Auto Posts</SelectItem>
                <SelectItem value="error">Errors</SelectItem>
              </SelectContent>
            </Select>
            {onClear && (
              <Button variant="outline" size="sm" onClick={onClear} className="h-8 text-xs">
                <Trash2 className="h-3 w-3 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea style={{ height: maxHeight }} ref={scrollRef}>
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bot className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No activity logs yet</p>
              <p className="text-xs mt-1">Run an automation to see activity here</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((entry) => {
                const actionConfig = ACTION_TYPE_CONFIG[entry.actionType]
                const ActionIcon = actionConfig.icon
                const StatusIcon = STATUS_ICONS[entry.status] || Clock

                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/30 transition-colors"
                  >
                    <div className="shrink-0 mt-0.5">
                      <ActionIcon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={`${actionConfig.color} text-xs px-1.5 py-0`}>
                          {actionConfig.label}
                        </Badge>
                        <StatusIcon
                          className={`h-3.5 w-3.5 ${
                            entry.status === 'success'
                              ? 'text-green-500'
                              : entry.status === 'error'
                                ? 'text-red-500'
                                : 'text-yellow-500'
                          }`}
                        />
                        <span className="text-xs text-muted-foreground ml-auto shrink-0">
                          {getRelativeTime(entry.timestamp)}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/80 break-words">{entry.details}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
