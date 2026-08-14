"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Bell,
  Archive,
  Trash2,
  CheckCircle2,
  Circle,
  Filter,
  RefreshCw,
  AlertCircle,
  Info,
  AlertTriangle,
  CheckCircle,
  Zap,
  ChevronLeft,
  ChevronRight,
  ExternalLink
} from "lucide-react"
import { format } from "date-fns"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"

interface Notification {
  id: string
  title: string
  message: string
  type: "info" | "warning" | "error" | "success" | "alert"
  category: "tenant" | "subscription" | "user" | "system" | "security"
  priority: "low" | "medium" | "high" | "critical"
  tenantId?: string
  userId?: string
  subscriptionId?: string
  tenantName?: string
  userEmail?: string
  userName?: string
  metadata?: any
  actionUrl?: string
  actionLabel?: string
  isRead: boolean
  readAt?: string
  isArchived: boolean
  archivedAt?: string
  createdAt: string
  expiresAt?: string
}

export function NotificationsPanel() {
  const router = useRouter()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [unreadCount, setUnreadCount] = useState(0)
  const [hasMore, setHasMore] = useState(false)

  // Filters
  const [categoryFilter, setCategoryFilter] = useState("")
  const [typeFilter, setTypeFilter] = useState("")
  const [priorityFilter, setPriorityFilter] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [includeArchived, setIncludeArchived] = useState(false)

  const limit = 20

  useEffect(() => {
    fetchNotifications()
  }, [currentPage, categoryFilter, typeFilter, priorityFilter, unreadOnly, includeArchived])

  const fetchNotifications = async () => {
    setLoading(true)
    try {
      const offset = (currentPage - 1) * limit
      const params = new URLSearchParams({
        limit: limit.toString(),
        offset: offset.toString(),
        unreadOnly: unreadOnly.toString(),
        includeArchived: includeArchived.toString()
      })

      if (categoryFilter) params.append("category", categoryFilter)
      if (typeFilter) params.append("type", typeFilter)
      if (priorityFilter) params.append("priority", priorityFilter)

      const response = await fetch(`/api/super-admin/notifications?${params}`, {
        credentials: 'include'
      })
      const data = await response.json()

      setNotifications(data.notifications)
      setTotal(data.total)
      setUnreadCount(data.unreadCount)
      setHasMore(data.hasMore)
    } catch (error) {
      console.error("Failed to fetch notifications:", error)
      toast.error("Failed to load notifications")
    } finally {
      setLoading(false)
    }
  }

  const handleBulkOperation = async (operation: string) => {
    if (selectedIds.length === 0) {
      toast.error("Please select at least one notification")
      return
    }

    try {
      const response = await fetch("/api/super-admin/notifications", {
        method: "PUT",
        credentials: 'include',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operation,
          notificationIds: selectedIds
        })
      })

      const data = await response.json()

      if (response.ok) {
        toast.success(`${data.affected} notification(s) updated`)
        setSelectedIds([])
        fetchNotifications()
      } else {
        toast.error(data.error || "Operation failed")
      }
    } catch (error) {
      console.error("Bulk operation error:", error)
      toast.error("Operation failed")
    }
  }

  const handleMarkRead = async (notificationId: string, isRead: boolean) => {
    try {
      const response = await fetch(`/api/super-admin/notifications/${notificationId}`, {
        method: "PATCH",
        credentials: 'include',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRead })
      })

      if (response.ok) {
        fetchNotifications()
      }
    } catch (error) {
      console.error("Failed to update notification:", error)
    }
  }

  const handleArchive = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/super-admin/notifications/${notificationId}`, {
        method: "PATCH",
        credentials: 'include',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: true })
      })

      if (response.ok) {
        toast.success("Notification archived")
        fetchNotifications()
      }
    } catch (error) {
      console.error("Failed to archive notification:", error)
      toast.error("Failed to archive notification")
    }
  }

  const handleDelete = async (notificationId: string) => {
    try {
      const response = await fetch(`/api/super-admin/notifications/${notificationId}`, {
        method: "DELETE",
        credentials: 'include'
      })

      if (response.ok) {
        toast.success("Notification deleted")
        fetchNotifications()
      }
    } catch (error) {
      console.error("Failed to delete notification:", error)
      toast.error("Failed to delete notification")
    }
  }

  const handleSelectAll = () => {
    if (selectedIds.length === notifications.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(notifications.map(n => n.id))
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "success":
 return <CheckCircle className="h-4 w-4" />
      case "error":
 return <AlertCircle className="h-4 w-4" />
      case "warning":
 return <AlertTriangle className="h-4 w-4" />
      case "alert":
 return <Zap className="h-4 w-4" />
      default:
 return <Info className="h-4 w-4" />
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case "success":
        return "bg-success-soft text-success"
      case "error":
        return "bg-destructive-soft text-destructive"
      case "warning":
        return "bg-warning-soft text-warning"
      case "alert":
        return "bg-warning-soft text-warning"
      default:
        return "bg-primary-soft text-primary"
    }
  }

  const getTypeTone = (type: string): StatusTone => {
    switch (type) {
      case "success":
        return "success"
      case "error":
        return "danger"
      case "warning":
      case "alert":
        return "warning"
      default:
        return "accent"
    }
  }

  const getPriorityTone = (priority: string): StatusTone => {
    switch (priority) {
      case "critical":
        return "danger"
      case "high":
        return "warning"
      case "medium":
        return "accent"
      default:
        return "neutral"
    }
  }

  return (
 <div className="space-y-6">
      {/* Header */}
 <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
 <h1 className="page-title text-foreground">
            Notifications
          </h1>
 <p className="text-meta text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
 <Button onClick={fetchNotifications} variant="outline" className="h-8 text-[12.5px]">
 <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
 <Card className="rounded-lg">
 <CardHeader className="border-b px-4 py-2.5">
 <CardTitle className="section-header flex items-center">
 <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
            Filters
          </CardTitle>
        </CardHeader>
 <CardContent className="px-4 py-4">
 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
 <label className="text-sm font-medium mb-2 block">Category</label>
              <Select value={categoryFilter || "all"} onValueChange={(value) => setCategoryFilter(value === "all" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="tenant">Tenant</SelectItem>
                  <SelectItem value="subscription">Subscription</SelectItem>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                  <SelectItem value="security">Security</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
 <label className="text-sm font-medium mb-2 block">Type</label>
              <Select value={typeFilter || "all"} onValueChange={(value) => setTypeFilter(value === "all" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                  <SelectItem value="alert">Alert</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
 <label className="text-sm font-medium mb-2 block">Priority</label>
              <Select value={priorityFilter || "all"} onValueChange={(value) => setPriorityFilter(value === "all" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="All priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>

 <div className="flex flex-col justify-end space-y-2">
 <div className="flex items-center space-x-2">
                <Checkbox
                  id="unread-only"
                  checked={unreadOnly}
                  onCheckedChange={(checked) => setUnreadOnly(checked as boolean)}
                />
 <label htmlFor="unread-only" className="text-sm font-medium">
                  Unread only
                </label>
              </div>
 <div className="flex items-center space-x-2">
                <Checkbox
                  id="include-archived"
                  checked={includeArchived}
                  onCheckedChange={(checked) => setIncludeArchived(checked as boolean)}
                />
 <label htmlFor="include-archived" className="text-sm font-medium">
                  Include archived
                </label>
              </div>
            </div>
          </div>

 <div className="flex justify-end mt-4">
            <Button
              variant="outline"
 className="h-8 text-[12.5px]"
              onClick={() => {
                setCategoryFilter("")
                setTypeFilter("")
                setPriorityFilter("")
                setUnreadOnly(false)
                setIncludeArchived(false)
                setCurrentPage(1)
              }}
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedIds.length > 0 && (
 <Card className="rounded-lg bg-primary-soft border-primary-soft-border">
 <CardContent className="p-4">
 <div className="flex items-center justify-between flex-wrap gap-2">
 <span className="text-sm font-medium">
                {selectedIds.length} notification{selectedIds.length !== 1 ? 's' : ''} selected
              </span>
 <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
 className="h-8 text-[12.5px]"
                  onClick={() => handleBulkOperation("markRead")}
                >
 <CheckCircle2 className="h-4 w-4 mr-2" />
                  Mark Read
                </Button>
                <Button
                  variant="outline"
                  size="sm"
 className="h-8 text-[12.5px]"
                  onClick={() => handleBulkOperation("archive")}
                >
 <Archive className="h-4 w-4 mr-2" />
                  Archive
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleBulkOperation("delete")}
 className="h-8 text-[12.5px] text-destructive hover:text-destructive"
                >
 <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notifications List */}
 <Card className="rounded-lg">
 <CardHeader className="border-b px-4 py-2.5">
 <div className="flex items-center justify-between">
 <CardTitle className="section-header">Notifications ({total})</CardTitle>
 <div className="flex items-center space-x-2">
              <Checkbox
                checked={selectedIds?.length === notifications?.length && notifications?.length > 0}
                onCheckedChange={handleSelectAll}
              />
 <label className="text-sm font-medium">Select all</label>
            </div>
          </div>
        </CardHeader>
 <CardContent className="p-0">
          {loading && currentPage === 1 ? (
 <div className="divide-y divide-border-subtle">
              {Array.from({ length: 5 }).map((_, i) => (
 <div key={i} className="flex items-start gap-3 px-4 py-3">
 <Skeleton className="h-8 w-8 rounded-full" />
 <div className="flex-1 space-y-2">
 <Skeleton className="h-4 w-1/3" />
 <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications?.length === 0 ? (
 <div className="text-center py-12 text-muted-foreground">
 <Bell className="h-10 w-10 mx-auto mb-3 text-faint" />
 <p className="font-medium text-foreground">No notifications found</p>
 <p className="text-meta mt-1">Platform alerts and tenant events will appear here as they happen.</p>
              <Button
                variant="outline"
 className="h-8 text-[12.5px] mt-4"
                onClick={fetchNotifications}
              >
 <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          ) : (
 <div className="divide-y divide-border-subtle">
              {notifications?.length > 0 && notifications.map((notification) => (
                <div
                  key={notification.id}
 className={cn(
                    "px-4 py-3 transition-colors duration-150 hover:bg-surface-subtle",
                    !notification.isRead && "bg-primary-soft/40",
                    notification.isArchived && "opacity-60"
                  )}
                >
 <div className="flex items-start space-x-3">
                    <Checkbox
                      checked={selectedIds.includes(notification.id)}
                      onCheckedChange={(checked) => {
                        setSelectedIds(prev =>
                          checked
                            ? [...prev, notification.id]
                            : prev.filter(id => id !== notification.id)
                        )
                      }}
                    />

 <div className={cn("p-2 rounded-full", getTypeColor(notification.type))}>
                      {getTypeIcon(notification.type)}
                    </div>

 <div className="flex-1 min-w-0">
 <div className="flex items-start justify-between mb-2">
 <div className="flex items-center gap-2 flex-wrap">
 <h3 className={cn("text-foreground", notification.isRead ? "font-medium" : "font-semibold")}>
                            {notification.title}
                          </h3>
                          <StatusBadge tone={getTypeTone(notification.type)} label={notification.type} />
                          <StatusBadge tone={getPriorityTone(notification.priority)} label={notification.priority} />
                          <StatusBadge tone="neutral" label={notification.category} />
                          {notification.isArchived && (
                            <StatusBadge tone="neutral" label="Archived" />
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleMarkRead(notification.id, !notification.isRead)}
                        >
                          {notification.isRead ? (
 <Circle className="h-4 w-4" />
                          ) : (
 <CheckCircle2 className="h-4 w-4 text-primary" />
                          )}
                        </Button>
                      </div>

 <p className="text-sm text-muted-foreground mb-2">
                        {notification.message}
                      </p>

                      {/* Related entities */}
                      {(notification.tenantName || notification.userName) && (
 <div className="flex items-center space-x-4 text-meta text-muted-foreground mb-2">
                          {notification.tenantName && (
                            <span>Tenant: {notification.tenantName}</span>
                          )}
                          {notification.userName && (
                            <span>User: {notification.userName} ({notification.userEmail})</span>
                          )}
                        </div>
                      )}

 <div className="flex items-center justify-between mt-3">
 <span className="text-meta text-faint">
                          {format(new Date(notification.createdAt), "PPp")}
                        </span>

 <div className="flex items-center space-x-2">
                          {notification.actionUrl && notification.actionLabel && (
                            <Button
                              variant="outline"
                              size="sm"
 className="h-8 text-[12.5px]"
                              onClick={() => router.push(notification.actionUrl!)}
                            >
                              {notification.actionLabel}
 <ExternalLink className="h-3 w-3 ml-2" />
                            </Button>
                          )}
                          {!notification.isArchived && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleArchive(notification.id)}
                            >
 <Archive className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(notification.id)}
 className="text-destructive hover:text-destructive"
                          >
 <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {total > limit && (
 <div className="flex items-center justify-between px-4 py-3 border-t border-border-subtle">
 <div className="text-meta text-muted-foreground">
                Showing {(currentPage - 1) * limit + 1} to{" "}
                {Math.min(currentPage * limit, total)} of {total}
              </div>
 <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
 className="h-8 text-[12.5px]"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
 <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
 <span className="text-meta text-muted-foreground">
                  Page {currentPage} of {Math.ceil(total / limit)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
 className="h-8 text-[12.5px]"
                  onClick={() => setCurrentPage(p => p + 1)}
                  disabled={!hasMore}
                >
                  Next
 <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
