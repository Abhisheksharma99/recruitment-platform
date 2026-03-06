'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DashboardLayout } from '@/components/layouts/dashboard-layout'
import { ActivityLog } from '@/components/automations/activity-log'
import {
  useAutomationConfig,
  useAutomationStatus,
  useUpdateAutomationConfig,
  useRunAutomation,
  useScheduledPosts,
  useAddScheduledPost,
  useDeleteScheduledPost,
  useRunAutoPost,
  useProducts,
  useAddProduct,
  useUpdateProduct,
  useDeleteProduct,
  useGeneratePost,
} from '@/hooks/use-automations'
import {
  Bot,
  Play,
  Pause,
  Zap,
  Clock,
  Send,
  Plus,
  Trash2,
  Settings,
  Shield,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Calendar,
  X,
  Package,
  Pencil,
  ExternalLink,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AutomationConfig, Product } from '@/types/automation'

// Chip Input component for subreddits/keywords
function ChipInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[]
  onChange: (v: string[]) => void
  placeholder: string
}) {
  const [input, setInput] = useState('')

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ',') && input.trim()) {
      e.preventDefault()
      const trimmed = input.trim().replace(/^r\//, '')
      if (!value.includes(trimmed)) {
        onChange([...value, trimmed])
      }
      setInput('')
    }
    if (e.key === 'Backspace' && !input && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5 p-2 border rounded-md min-h-[42px] bg-background">
      {value.map((chip) => (
        <Badge key={chip} variant="secondary" className="gap-1 text-xs">
          {chip}
          <X
            className="h-3 w-3 cursor-pointer hover:text-destructive"
            onClick={() => onChange(value.filter((v) => v !== chip))}
          />
        </Badge>
      ))}
      <input
        className="flex-1 min-w-[120px] outline-none bg-transparent text-sm"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={value.length === 0 ? placeholder : ''}
      />
    </div>
  )
}

const RUN_INTERVALS = [
  { value: 30, label: 'Every 30min' },
  { value: 60, label: 'Every 1hr' },
  { value: 120, label: 'Every 2hr' },
  { value: 240, label: 'Every 4hr' },
  { value: 360, label: 'Every 6hr' },
]

const CATEGORIES = ['SaaS', 'Mobile App', 'Browser Extension', 'Desktop App', 'API / Developer Tool', 'Marketplace', 'Other']

const emptyProductForm: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '',
  tagline: '',
  description: '',
  url: '',
  category: '',
  features: [],
  targetAudience: '',
  keywords: [],
  tone: 'professional',
  isDefault: false,
}

export default function AutomationsPage() {
  const { data: config, isLoading: configLoading } = useAutomationConfig()
  const { data: status, isLoading: statusLoading } = useAutomationStatus()
  const { data: scheduledPosts } = useScheduledPosts()
  const { data: products } = useProducts()
  const updateConfig = useUpdateAutomationConfig()
  const runAutomation = useRunAutomation()
  const addPost = useAddScheduledPost()
  const deletePost = useDeleteScheduledPost()
  const runAutoPost = useRunAutoPost()
  const addProduct = useAddProduct()
  const updateProduct = useUpdateProduct()
  const deleteProduct = useDeleteProduct()
  const generatePostMutation = useGeneratePost()

  const [activeTab, setActiveTab] = useState('auto-reply')
  const [localConfig, setLocalConfig] = useState<Partial<AutomationConfig>>({})
  const [isRunning, setIsRunning] = useState(false)
  const [lastRunAt, setLastRunAt] = useState<string | null>(null)
  const [nextRunIn, setNextRunIn] = useState<number | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Product dialog state
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [productForm, setProductForm] = useState(emptyProductForm)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  // New post form
  const [newPost, setNewPost] = useState({
    subreddit: '',
    title: '',
    body: '',
    scheduledAt: '',
    isRecurring: false,
    productId: '',
  })

  // Merge fetched config into local state
  useEffect(() => {
    if (config) {
      setLocalConfig(config)
      setIsRunning(config.isActive)
    }
  }, [config])

  useEffect(() => {
    if (status?.lastRunAt) {
      setLastRunAt(status.lastRunAt)
    }
  }, [status])

  const effectiveConfig = { ...config, ...localConfig } as AutomationConfig

  // Derived: selected product for auto-reply
  const selectedProduct = products?.find((p) => p.id === localConfig.activeProductId)

  // Automation loop
  const runCycle = useCallback(async () => {
    try {
      await runAutomation.mutateAsync(undefined)
      setLastRunAt(new Date().toISOString())
    } catch {
      // Error handled by hook
    }
  }, [runAutomation])

  // Start/stop automation interval
  useEffect(() => {
    if (isRunning && effectiveConfig.runIntervalMinutes) {
      const ms = effectiveConfig.runIntervalMinutes * 60 * 1000
      intervalRef.current = setInterval(runCycle, ms)
      setNextRunIn(effectiveConfig.runIntervalMinutes)
      countdownRef.current = setInterval(() => {
        setNextRunIn((prev) => (prev !== null && prev > 0 ? prev - 1 : effectiveConfig.runIntervalMinutes))
      }, 60000)

      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current)
        if (countdownRef.current) clearInterval(countdownRef.current)
      }
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (countdownRef.current) clearInterval(countdownRef.current)
      setNextRunIn(null)
    }
  }, [isRunning, effectiveConfig.runIntervalMinutes, runCycle])

  const handleToggleActive = async () => {
    const newState = !isRunning
    setIsRunning(newState)
    await updateConfig.mutateAsync({ isActive: newState })
  }

  const handleRunNow = async () => {
    await runCycle()
    if (isRunning) {
      setNextRunIn(effectiveConfig.runIntervalMinutes)
    }
  }

  const handleSaveConfig = async () => {
    await updateConfig.mutateAsync(localConfig)
  }

  const handleAddPost = async () => {
    if (!newPost.subreddit || !newPost.title) {
      toast.error('Subreddit and title are required')
      return
    }
    await addPost.mutateAsync({
      subreddit: newPost.subreddit,
      title: newPost.title,
      body: newPost.body,
      scheduledAt: newPost.scheduledAt || new Date().toISOString(),
      isRecurring: newPost.isRecurring,
      productId: newPost.productId || undefined,
    })
    setNewPost({ subreddit: '', title: '', body: '', scheduledAt: '', isRecurring: false, productId: '' })
  }

  const handleClearLogs = async () => {
    try {
      await fetch('/api/automations/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      toast.success('Logs cleared')
    } catch {
      toast.error('Failed to clear logs')
    }
  }

  // Product CRUD handlers
  const openAddProduct = () => {
    setEditingProduct(null)
    setProductForm({ ...emptyProductForm })
    setProductDialogOpen(true)
  }

  const openEditProduct = (product: Product) => {
    setEditingProduct(product)
    setProductForm({
      name: product.name,
      tagline: product.tagline,
      description: product.description,
      url: product.url,
      category: product.category,
      features: product.features,
      targetAudience: product.targetAudience,
      keywords: product.keywords,
      tone: product.tone,
      isDefault: product.isDefault,
    })
    setProductDialogOpen(true)
  }

  const handleSaveProduct = async () => {
    if (!productForm.name) {
      toast.error('Product name is required')
      return
    }
    if (editingProduct) {
      await updateProduct.mutateAsync({ ...productForm, id: editingProduct.id })
    } else {
      await addProduct.mutateAsync(productForm)
    }
    setProductDialogOpen(false)
  }

  const handleDeleteProduct = async (id: string) => {
    await deleteProduct.mutateAsync(id)
    setDeleteConfirmId(null)
    // If deleted product was the active one, clear it
    if (localConfig.activeProductId === id) {
      setLocalConfig((p) => ({ ...p, activeProductId: undefined }))
      await updateConfig.mutateAsync({ activeProductId: undefined })
    }
  }

  const handleGeneratePost = async () => {
    if (!newPost.productId || !newPost.subreddit) {
      toast.error('Select a product and enter a subreddit first')
      return
    }
    const result = await generatePostMutation.mutateAsync({
      productId: newPost.productId,
      subreddit: newPost.subreddit,
    })
    setNewPost((p) => ({ ...p, title: result.title, body: result.body }))
    toast.success('Post content generated')
  }

  if (configLoading || statusLoading) {
    return (
      <DashboardLayout>
        <div className="container mx-auto p-6">
          <div className="animate-pulse">
            <div className="h-8 bg-muted rounded w-1/4 mb-6" />
            <div className="grid gap-4 md:grid-cols-4 mb-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-28 bg-muted rounded-lg" />
              ))}
            </div>
            <div className="h-96 bg-muted rounded-lg" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="container mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Bot className="h-7 w-7" />
              Automation Engine
            </h1>
            <p className="text-muted-foreground">
              Configure and monitor automated Reddit marketing workflows
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant={isRunning ? 'destructive' : 'default'}
              size="lg"
              onClick={handleToggleActive}
              disabled={updateConfig.isPending}
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4 mr-2" /> Deactivate
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" /> Activate
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Status</CardTitle>
              <Zap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div
                  className={`h-2.5 w-2.5 rounded-full ${
                    isRunning ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground'
                  }`}
                />
                <span className="text-lg font-bold">
                  {runAutomation.isPending ? 'Running...' : isRunning ? 'Active' : 'Idle'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {isRunning
                  ? `Interval: ${effectiveConfig.runIntervalMinutes}min`
                  : 'Automation paused'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Last Run</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold">
                {lastRunAt
                  ? `${Math.round((Date.now() - new Date(lastRunAt).getTime()) / 60000)}m ago`
                  : 'Never'}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {nextRunIn !== null ? `Next in: ${nextRunIn}min` : 'Not scheduled'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Replies</CardTitle>
              <Send className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold">
                {(status?.stats.totalRepliesPosted || 0) + (status?.stats.totalRepliesQueued || 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {status?.stats.totalRepliesPosted || 0} posted, {status?.stats.totalRepliesQueued || 0} queued
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Errors</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold">{status?.stats.totalErrors || 0}</div>
              <p className="text-xs text-muted-foreground mt-1">Total errors logged</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid grid-cols-5 w-full max-w-[700px]">
            <TabsTrigger value="auto-reply">Auto-Reply</TabsTrigger>
            <TabsTrigger value="auto-post">Auto-Post</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="products">Products</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          {/* Tab 1: Auto-Reply Engine */}
          <TabsContent value="auto-reply" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Configuration */}
              <Card>
                <CardHeader>
                  <CardTitle>Auto-Reply Configuration</CardTitle>
                  <CardDescription>
                    Configure how the bot scans Reddit and generates replies
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Product Selector */}
                  <div>
                    <Label>Product</Label>
                    <Select
                      value={localConfig.activeProductId ?? 'none'}
                      onValueChange={(v) =>
                        setLocalConfig((p) => ({
                          ...p,
                          activeProductId: v === 'none' ? undefined : v,
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a product..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No product selected</SelectItem>
                        {products?.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} {p.isDefault ? '(Default)' : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Selected Product Summary */}
                  {selectedProduct && (
                    <div className="p-3 rounded-lg border bg-muted/30 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-sm">{selectedProduct.name}</p>
                        <Badge variant="outline" className="text-xs">{selectedProduct.category}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{selectedProduct.tagline}</p>
                      <p className="text-xs text-muted-foreground truncate">{selectedProduct.url}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedProduct.features.length} features | Tone: {selectedProduct.tone}
                      </p>
                    </div>
                  )}

                  <div>
                    <Label>Tone Override</Label>
                    <Select
                      value={localConfig.tone ?? 'professional'}
                      onValueChange={(v) =>
                        setLocalConfig((p) => ({
                          ...p,
                          tone: v as AutomationConfig['tone'],
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="professional">Professional</SelectItem>
                        <SelectItem value="casual">Casual</SelectItem>
                        <SelectItem value="friendly">Friendly</SelectItem>
                        <SelectItem value="technical">Technical</SelectItem>
                        <SelectItem value="humorous">Humorous</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Target Subreddits</Label>
                    <ChipInput
                      value={localConfig.subreddits ?? []}
                      onChange={(v) => setLocalConfig((p) => ({ ...p, subreddits: v }))}
                      placeholder="Type subreddit name and press Enter"
                    />
                  </div>

                  <div>
                    <Label>Keywords</Label>
                    <ChipInput
                      value={localConfig.keywords ?? []}
                      onChange={(v) => setLocalConfig((p) => ({ ...p, keywords: v }))}
                      placeholder="Type keyword and press Enter"
                    />
                  </div>

                  <div>
                    <Label>
                      Max Post Age: {localConfig.maxHoursOld ?? 6} hours
                    </Label>
                    <Slider
                      value={[localConfig.maxHoursOld ?? 6]}
                      onValueChange={([v]) =>
                        setLocalConfig((p) => ({ ...p, maxHoursOld: v }))
                      }
                      min={1}
                      max={12}
                      step={1}
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label>
                      Replies Per Run: {localConfig.repliesPerRun ?? 3}
                    </Label>
                    <Slider
                      value={[localConfig.repliesPerRun ?? 3]}
                      onValueChange={([v]) =>
                        setLocalConfig((p) => ({ ...p, repliesPerRun: v }))
                      }
                      min={1}
                      max={10}
                      step={1}
                      className="mt-2"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Auto-Post Replies</Label>
                      <p className="text-xs text-muted-foreground">
                        Post replies automatically instead of queuing for review
                      </p>
                    </div>
                    <Switch
                      checked={localConfig.autoPost ?? false}
                      onCheckedChange={(v) =>
                        setLocalConfig((p) => ({ ...p, autoPost: v }))
                      }
                    />
                  </div>

                  <div>
                    <Label>Run Interval</Label>
                    <Select
                      value={String(localConfig.runIntervalMinutes ?? 60)}
                      onValueChange={(v) =>
                        setLocalConfig((p) => ({
                          ...p,
                          runIntervalMinutes: parseInt(v),
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RUN_INTERVALS.map((i) => (
                          <SelectItem key={i.value} value={String(i.value)}>
                            {i.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button onClick={handleSaveConfig} disabled={updateConfig.isPending}>
                      {updateConfig.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Settings className="h-4 w-4 mr-2" />
                      )}
                      Save Config
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleRunNow}
                      disabled={runAutomation.isPending}
                    >
                      {runAutomation.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4 mr-2" />
                      )}
                      Run Now
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Last Run Results */}
              <Card>
                <CardHeader>
                  <CardTitle>Last Run Results</CardTitle>
                  <CardDescription>
                    Summary of the most recent automation run
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {status?.recentLogs && status.recentLogs.length > 0 ? (
                    <div className="space-y-3">
                      {/* Stats summary */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                          <p className="text-xs text-muted-foreground">Posts Scanned</p>
                          <p className="text-xl font-bold">
                            {status.recentLogs
                              .filter((l) => l.actionType === 'scan')
                              .reduce((sum, l) => sum + ((l.metadata?.count as number) || 0), 0)}
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-950/30">
                          <p className="text-xs text-muted-foreground">Filtered</p>
                          <p className="text-xl font-bold">
                            {status.recentLogs.find((l) => l.actionType === 'filter')?.metadata
                              ?.eligible as number || 0}
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30">
                          <p className="text-xs text-muted-foreground">Replies Generated</p>
                          <p className="text-xl font-bold">
                            {status.recentLogs.filter((l) => l.actionType === 'generate_reply' && l.status === 'success').length}
                          </p>
                        </div>
                        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                          <p className="text-xs text-muted-foreground">Posted / Queued</p>
                          <p className="text-xl font-bold">
                            {status.recentLogs.filter((l) => l.actionType === 'post_reply' && l.status === 'success').length}
                            {' / '}
                            {status.recentLogs.filter((l) => l.actionType === 'queue_reply' && l.status === 'success').length}
                          </p>
                        </div>
                      </div>

                      <Separator />

                      {/* Recent log entries preview */}
                      <div className="space-y-2">
                        <p className="text-sm font-medium">Recent Actions</p>
                        {status.recentLogs.slice(0, 8).map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center gap-2 text-sm p-2 rounded bg-muted/50"
                          >
                            <Badge
                              variant="outline"
                              className={`text-xs ${
                                entry.status === 'success'
                                  ? 'border-green-300 text-green-700'
                                  : entry.status === 'error'
                                    ? 'border-red-300 text-red-700'
                                    : 'border-yellow-300 text-yellow-700'
                              }`}
                            >
                              {entry.actionType.replace('_', ' ')}
                            </Badge>
                            <span className="text-muted-foreground truncate flex-1">
                              {entry.details}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <Bot className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <p className="text-sm">No runs yet</p>
                      <p className="text-xs mt-1">Click &quot;Run Now&quot; to trigger a scan</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Tab 2: Auto-Post Scheduler */}
          <TabsContent value="auto-post" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-3">
              {/* Add Post Form */}
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle>Schedule New Post</CardTitle>
                  <CardDescription>Add a post to the publishing queue</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Product (optional)</Label>
                    <Select
                      value={newPost.productId || 'none'}
                      onValueChange={(v) =>
                        setNewPost((p) => ({ ...p, productId: v === 'none' ? '' : v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a product..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {products?.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Subreddit</Label>
                    <Input
                      value={newPost.subreddit}
                      onChange={(e) =>
                        setNewPost((p) => ({ ...p, subreddit: e.target.value.replace(/^r\//, '') }))
                      }
                      placeholder="SaaS"
                    />
                  </div>

                  {/* Generate Post Button */}
                  {newPost.productId && newPost.subreddit && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={handleGeneratePost}
                      disabled={generatePostMutation.isPending}
                    >
                      {generatePostMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4 mr-2" />
                      )}
                      Generate Post with AI
                    </Button>
                  )}

                  <div>
                    <Label>Title</Label>
                    <Input
                      value={newPost.title}
                      onChange={(e) => setNewPost((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Post title"
                    />
                  </div>
                  <div>
                    <Label>Body</Label>
                    <Textarea
                      value={newPost.body}
                      onChange={(e) => setNewPost((p) => ({ ...p, body: e.target.value }))}
                      placeholder="Post content..."
                      rows={4}
                    />
                  </div>
                  <div>
                    <Label>Schedule Time</Label>
                    <Input
                      type="datetime-local"
                      value={newPost.scheduledAt}
                      onChange={(e) =>
                        setNewPost((p) => ({ ...p, scheduledAt: e.target.value }))
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Recurring (Weekly)</Label>
                      <p className="text-xs text-muted-foreground">Repeat every week</p>
                    </div>
                    <Switch
                      checked={newPost.isRecurring}
                      onCheckedChange={(v) =>
                        setNewPost((p) => ({ ...p, isRecurring: v }))
                      }
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={handleAddPost} disabled={addPost.isPending} className="flex-1">
                      <Calendar className="h-4 w-4 mr-2" />
                      Schedule
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setNewPost((p) => ({ ...p, scheduledAt: new Date().toISOString() }))
                        handleAddPost()
                      }}
                      disabled={addPost.isPending}
                    >
                      <Send className="h-4 w-4 mr-2" />
                      Post Now
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Scheduled Posts Queue */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Scheduled Posts Queue</CardTitle>
                      <CardDescription>
                        {scheduledPosts?.filter((p) => p.status === 'pending').length || 0} pending
                      </CardDescription>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => runAutoPost.mutate()}
                      disabled={runAutoPost.isPending}
                    >
                      {runAutoPost.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Play className="h-4 w-4 mr-2" />
                      )}
                      Publish Due
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {!scheduledPosts || scheduledPosts.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Calendar className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <p className="text-sm">No scheduled posts</p>
                      <p className="text-xs mt-1">Add a post to the queue to get started</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {scheduledPosts.map((post) => (
                        <div
                          key={post.id}
                          className="flex items-start justify-between p-3 border rounded-lg"
                        >
                          <div className="flex-1 min-w-0 mr-3">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="outline" className="text-xs">
                                r/{post.subreddit}
                              </Badge>
                              <Badge
                                className={`text-xs ${
                                  post.status === 'pending'
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : post.status === 'posted'
                                      ? 'bg-green-100 text-green-800'
                                      : post.status === 'failed'
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-muted text-foreground'
                                }`}
                              >
                                {post.status}
                              </Badge>
                              {post.isRecurring && (
                                <Badge variant="secondary" className="text-xs">
                                  <RefreshCw className="h-3 w-3 mr-1" />
                                  Weekly
                                </Badge>
                              )}
                              {post.productId && (
                                <Badge variant="secondary" className="text-xs">
                                  <Package className="h-3 w-3 mr-1" />
                                  {products?.find((pr) => pr.id === post.productId)?.name || 'Product'}
                                </Badge>
                              )}
                            </div>
                            <p className="font-medium text-sm truncate">{post.title}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Scheduled: {new Date(post.scheduledAt).toLocaleString()}
                            </p>
                            {post.error && (
                              <p className="text-xs text-red-500 mt-0.5">{post.error}</p>
                            )}
                          </div>
                          <div className="flex gap-1 shrink-0">
                            {post.status === 'pending' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deletePost.mutate(post.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Post Interval Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Post Interval Settings</CardTitle>
                <CardDescription>Anti-spam controls for auto-posting</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>
                      Minimum Time Between Posts: {localConfig.minPostIntervalMinutes ?? 120} min
                    </Label>
                    <Slider
                      value={[localConfig.minPostIntervalMinutes ?? 120]}
                      onValueChange={([v]) =>
                        setLocalConfig((p) => ({ ...p, minPostIntervalMinutes: v }))
                      }
                      min={30}
                      max={480}
                      step={30}
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label>
                      Max Posts Per Day Per Subreddit: {localConfig.maxPostsPerDayPerSubreddit ?? 2}
                    </Label>
                    <Slider
                      value={[localConfig.maxPostsPerDayPerSubreddit ?? 2]}
                      onValueChange={([v]) =>
                        setLocalConfig((p) => ({ ...p, maxPostsPerDayPerSubreddit: v }))
                      }
                      min={1}
                      max={5}
                      step={1}
                      className="mt-2"
                    />
                  </div>
                </div>
                <Button onClick={handleSaveConfig} disabled={updateConfig.isPending} className="mt-4">
                  Save Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 3: Activity Log */}
          <TabsContent value="activity" className="space-y-4">
            <ActivityLog
              entries={status?.recentLogs || []}
              onClear={handleClearLogs}
              maxHeight="700px"
            />
          </TabsContent>

          {/* Tab 4: Products */}
          <TabsContent value="products" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="h-5 w-5" />
                      Product Catalog
                    </CardTitle>
                    <CardDescription>
                      Manage products used across auto-reply and auto-post features
                    </CardDescription>
                  </div>
                  <Button onClick={openAddProduct}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Product
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {!products || products.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Package className="h-10 w-10 mx-auto mb-3 opacity-40" />
                    <p className="text-sm">No products yet</p>
                    <p className="text-xs mt-1">Add your first product to get started</p>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {products.map((product) => (
                      <div
                        key={product.id}
                        className="border rounded-lg p-4 space-y-3 relative"
                      >
                        {product.isDefault && (
                          <Badge className="absolute top-2 right-2 text-xs bg-green-100 text-green-800">
                            Default
                          </Badge>
                        )}
                        <div>
                          <h3 className="font-semibold text-sm">{product.name}</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">{product.tagline}</p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className="text-xs">{product.category}</Badge>
                          <Badge variant="secondary" className="text-xs">
                            {product.features.length} features
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {product.tone}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {product.description}
                        </p>
                        <a
                          href={product.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {product.url}
                        </a>
                        {product.keywords.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {product.keywords.slice(0, 5).map((kw) => (
                              <Badge key={kw} variant="secondary" className="text-[10px]">
                                {kw}
                              </Badge>
                            ))}
                            {product.keywords.length > 5 && (
                              <Badge variant="secondary" className="text-[10px]">
                                +{product.keywords.length - 5}
                              </Badge>
                            )}
                          </div>
                        )}
                        <div className="flex gap-2 pt-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditProduct(product)}
                          >
                            <Pencil className="h-3 w-3 mr-1" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteConfirmId(product.id)}
                          >
                            <Trash2 className="h-3 w-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 5: Settings & Rules */}
          <TabsContent value="settings" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Default Product Selector */}
              <Card>
                <CardHeader>
                  <CardTitle>Default Product for Auto-Reply</CardTitle>
                  <CardDescription>
                    Select which product is used when auto-reply runs
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Select
                    value={localConfig.activeProductId ?? 'none'}
                    onValueChange={(v) =>
                      setLocalConfig((p) => ({
                        ...p,
                        activeProductId: v === 'none' ? undefined : v,
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a product..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No product selected</SelectItem>
                      {products?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} {p.isDefault ? '(Default)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedProduct && (
                    <div className="p-3 rounded-lg border bg-muted/30">
                      <p className="font-medium text-sm">{selectedProduct.name}</p>
                      <p className="text-xs text-muted-foreground">{selectedProduct.tagline}</p>
                    </div>
                  )}
                  <Button onClick={handleSaveConfig} disabled={updateConfig.isPending}>
                    Save Default Product
                  </Button>
                </CardContent>
              </Card>

              {/* Safety Rules */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Safety Rules
                  </CardTitle>
                  <CardDescription>
                    Built-in protections always enforced by the engine
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <SafetyRule
                      label={`Max ${effectiveConfig.maxRepliesPerSubredditPerDay} replies per subreddit per day`}
                    />
                    <SafetyRule
                      label={`Min ${effectiveConfig.minTimeBetweenSameSubredditMinutes} min between posts to same subreddit`}
                    />
                    <SafetyRule label="Never reply to own posts" />
                    <SafetyRule
                      label={`Skip posts older than ${effectiveConfig.maxHoursOld} hours`}
                    />
                    <SafetyRule label="Keyword match required (skip irrelevant posts)" />
                    <SafetyRule
                      label={`Rate limit: max ${effectiveConfig.maxActionsPerHour} actions per hour`}
                    />
                    <SafetyRule label="Duplicate reply prevention (replied-posts tracking)" />
                  </div>

                  <Separator className="my-4" />

                  <div>
                    <p className="text-sm font-medium mb-3">Adjust Safety Limits</p>
                    <div className="space-y-4">
                      <div>
                        <Label>
                          Max Replies/Subreddit/Day:{' '}
                          {localConfig.maxRepliesPerSubredditPerDay ?? 3}
                        </Label>
                        <Slider
                          value={[localConfig.maxRepliesPerSubredditPerDay ?? 3]}
                          onValueChange={([v]) =>
                            setLocalConfig((p) => ({
                              ...p,
                              maxRepliesPerSubredditPerDay: v,
                            }))
                          }
                          min={1}
                          max={10}
                          step={1}
                          className="mt-2"
                        />
                      </div>
                      <div>
                        <Label>
                          Min Time Between Same Subreddit:{' '}
                          {localConfig.minTimeBetweenSameSubredditMinutes ?? 120} min
                        </Label>
                        <Slider
                          value={[localConfig.minTimeBetweenSameSubredditMinutes ?? 120]}
                          onValueChange={([v]) =>
                            setLocalConfig((p) => ({
                              ...p,
                              minTimeBetweenSameSubredditMinutes: v,
                            }))
                          }
                          min={30}
                          max={480}
                          step={30}
                          className="mt-2"
                        />
                      </div>
                      <div>
                        <Label>
                          Max Actions/Hour: {localConfig.maxActionsPerHour ?? 10}
                        </Label>
                        <Slider
                          value={[localConfig.maxActionsPerHour ?? 10]}
                          onValueChange={([v]) =>
                            setLocalConfig((p) => ({
                              ...p,
                              maxActionsPerHour: v,
                            }))
                          }
                          min={1}
                          max={30}
                          step={1}
                          className="mt-2"
                        />
                      </div>
                    </div>
                    <Button
                      onClick={handleSaveConfig}
                      disabled={updateConfig.isPending}
                      className="mt-4"
                    >
                      Save Safety Rules
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Anti-Spam Checklist */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  Anti-Spam Checklist
                </CardTitle>
                <CardDescription>
                  All safety measures currently active
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <ChecklistItem label="Per-subreddit daily reply limits" active />
                  <ChecklistItem label="Minimum time gap between actions" active />
                  <ChecklistItem label="Self-post detection & skip" active />
                  <ChecklistItem label="Post age filtering" active />
                  <ChecklistItem label="Keyword relevance matching" active />
                  <ChecklistItem label="Hourly rate limiting" active />
                  <ChecklistItem label="Duplicate reply prevention" active />
                  <ChecklistItem
                    label="Review-first mode"
                    active={!effectiveConfig.autoPost}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Product Add/Edit Dialog */}
      <Dialog open={productDialogOpen} onOpenChange={setProductDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              {editingProduct
                ? 'Update product details below.'
                : 'Fill in the product details below.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Name *</Label>
                <Input
                  value={productForm.name}
                  onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Product name"
                />
              </div>
              <div>
                <Label>Category</Label>
                <Select
                  value={productForm.category || 'Other'}
                  onValueChange={(v) => setProductForm((p) => ({ ...p, category: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Tagline</Label>
              <Input
                value={productForm.tagline}
                onChange={(e) => setProductForm((p) => ({ ...p, tagline: e.target.value }))}
                placeholder="Short one-liner"
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={productForm.description}
                onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Full product description..."
                rows={3}
              />
            </div>
            <div>
              <Label>URL</Label>
              <Input
                value={productForm.url}
                onChange={(e) => setProductForm((p) => ({ ...p, url: e.target.value }))}
                placeholder="https://myproduct.com"
              />
            </div>
            <div>
              <Label>Features</Label>
              <ChipInput
                value={productForm.features}
                onChange={(v) => setProductForm((p) => ({ ...p, features: v }))}
                placeholder="Type feature and press Enter"
              />
            </div>
            <div>
              <Label>Target Audience</Label>
              <Input
                value={productForm.targetAudience}
                onChange={(e) => setProductForm((p) => ({ ...p, targetAudience: e.target.value }))}
                placeholder="Who is this for?"
              />
            </div>
            <div>
              <Label>Keywords</Label>
              <ChipInput
                value={productForm.keywords}
                onChange={(v) => setProductForm((p) => ({ ...p, keywords: v }))}
                placeholder="Type keyword and press Enter"
              />
            </div>
            <div>
              <Label>Tone</Label>
              <Select
                value={productForm.tone}
                onValueChange={(v) =>
                  setProductForm((p) => ({ ...p, tone: v as Product['tone'] }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="technical">Technical</SelectItem>
                  <SelectItem value="humorous">Humorous</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Set as Default</Label>
                <p className="text-xs text-muted-foreground">
                  Used by default for auto-reply
                </p>
              </div>
              <Switch
                checked={productForm.isDefault}
                onCheckedChange={(v) => setProductForm((p) => ({ ...p, isDefault: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProductDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveProduct}
              disabled={addProduct.isPending || updateProduct.isPending}
            >
              {(addProduct.isPending || updateProduct.isPending) && (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingProduct ? 'Update' : 'Add'} Product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this product? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmId && handleDeleteProduct(deleteConfirmId)}
              disabled={deleteProduct.isPending}
            >
              {deleteProduct.isPending && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}

function SafetyRule({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 p-2 rounded bg-muted/50">
      <Shield className="h-4 w-4 text-green-500 shrink-0" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

function ChecklistItem({ label, active }: { label: string; active: boolean }) {
  return (
    <div className="flex items-center gap-2 p-2 rounded border">
      {active ? (
        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
      ) : (
        <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />
      )}
      <span className="text-sm">{label}</span>
    </div>
  )
}
