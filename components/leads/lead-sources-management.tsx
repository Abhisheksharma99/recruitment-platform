'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Plus,
  Settings,
  Trash2,
  Edit,
  Eye,
  RefreshCw,
  Activity,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Database,
  Zap,
  Globe,
  Code,
  Upload,
  Download,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'

interface LeadSource {
  id: string
  tenantId: string
  name: string
  type: string
  status: string
  configuration: any
  apiCredentials?: any
  rateLimits?: any
  lastSyncAt?: string
  syncStatus?: string
  totalLeadsCollected: number
  leadsCount: number
  leadsThisMonth: number
  leadsThisWeek: number
  qualifiedLeads: number
  avgQualityScore: number
  createdAt: string
  updatedAt: string
  createdBy: string
  createdByName?: string
}

interface SourceStats {
  total: number
  active: number
  inactive: number
  byType: Record<string, number>
  recentlySynced: number
  totalLeadsCollected: number
}

interface CreateSourceForm {
  name: string
  type: string
  configuration: any
  apiCredentials?: any
  rateLimits?: any
}

const SOURCE_TYPES = [
  { value: 'manual', label: 'Manual Entry', icon: Edit },
  { value: 'api', label: 'API Integration', icon: Code },
  { value: 'csv_import', label: 'CSV Import', icon: Upload },
  { value: 'linkedin', label: 'LinkedIn Scraping', icon: Globe },
  { value: 'jobspy', label: 'JobSpy Multi-Platform', icon: Database },
  { value: 'phantombuster', label: 'PhantomBuster', icon: Zap },
  { value: 'webhook', label: 'Webhook', icon: Activity }
]

export default function LeadSourcesManagement() {
  const [sources, setSources] = useState<LeadSource[]>([])
  const [stats, setStats] = useState<SourceStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedSource, setSelectedSource] = useState<LeadSource | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showEditDialog, setShowEditDialog] = useState(false)

  // Form state
  const [createForm, setCreateForm] = useState<CreateSourceForm>({
    name: '',
    type: '',
    configuration: {},
    apiCredentials: {},
    rateLimits: { requestsPerMinute: 60 }
  })

  const fetchSources = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        includeStats: 'true',
        ...(typeFilter !== 'all' && { type: typeFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter })
      })

      const response = await fetch(`/api/leads/sources?${params}`)
      if (response.ok) {
        const data = await response.json()
        setSources(data.sources)
        setStats(data.stats)
      } else {
        toast.error('Failed to fetch lead sources')
      }
    } catch (error) {
      console.error('Error fetching sources:', error)
      toast.error('Error loading lead sources')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSource = async () => {
    if (!createForm.name || !createForm.type) {
      toast.error('Name and type are required')
      return
    }

    try {
      const response = await fetch('/api/leads/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm)
      })

      if (response.ok) {
        toast.success('Lead source created successfully')
        setShowCreateDialog(false)
        setCreateForm({
          name: '',
          type: '',
          configuration: {},
          apiCredentials: {},
          rateLimits: { requestsPerMinute: 60 }
        })
        fetchSources()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create source')
      }
    } catch (error) {
      toast.error('Error creating source')
    }
  }

  const handleUpdateSource = async (sourceId: string, updates: Partial<LeadSource>) => {
    try {
      const response = await fetch(`/api/leads/sources?sourceId=${sourceId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      })

      if (response.ok) {
        toast.success('Source updated successfully')
        fetchSources()
        setShowEditDialog(false)
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to update source')
      }
    } catch (error) {
      toast.error('Error updating source')
    }
  }

  const handleDeleteSource = async (sourceId: string) => {
    if (!confirm('Are you sure you want to delete this source?')) return

    try {
      const response = await fetch(`/api/leads/sources?sourceId=${sourceId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success('Source deleted successfully')
        fetchSources()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to delete source')
      }
    } catch (error) {
      toast.error('Error deleting source')
    }
  }

  useEffect(() => {
    fetchSources()
  }, [typeFilter, statusFilter])

  const filteredSources = sources.filter(source =>
    source.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    source.type.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getSourceIcon = (type: string) => {
    const sourceType = SOURCE_TYPES.find(st => st.value === type)
    return sourceType?.icon || Database
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'text-green-600'
      case 'inactive': return 'text-gray-600'
      case 'error': return 'text-red-600'
      default: return 'text-yellow-600'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'inactive': return <XCircle className="h-4 w-4 text-gray-500" />
      case 'error': return <AlertCircle className="h-4 w-4 text-red-500" />
      default: return <Clock className="h-4 w-4 text-yellow-500" />
    }
  }

  const getPerformanceColor = (score: number) => {
    if (score >= 70) return 'text-green-600'
    if (score >= 50) return 'text-yellow-600'
    return 'text-red-600'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Lead Sources</h1>
          <p className="text-muted-foreground">
            Manage and monitor your lead generation sources
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchSources} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Source
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create Lead Source</DialogTitle>
                <DialogDescription>
                  Add a new source for lead generation
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Source Name</Label>
                    <Input
                      id="name"
                      value={createForm.name}
                      onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g., LinkedIn Tech Companies"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="type">Source Type</Label>
                    <Select
                      value={createForm.type}
                      onValueChange={(value) => setCreateForm(prev => ({ ...prev, type: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        {SOURCE_TYPES.map(type => {
                          const Icon = type.icon
                          return (
                            <SelectItem key={type.value} value={type.value}>
                              <div className="flex items-center space-x-2">
                                <Icon className="h-4 w-4" />
                                <span>{type.label}</span>
                              </div>
                            </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Type-specific configuration */}
                {createForm.type === 'linkedin' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Search Keywords</Label>
                      <Textarea
                        placeholder="software engineer, developer, tech lead"
                        onChange={(e) => setCreateForm(prev => ({
                          ...prev,
                          configuration: {
                            ...prev.configuration,
                            searchKeywords: e.target.value.split(',').map(k => k.trim())
                          }
                        }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Daily Limit</Label>
                      <Input
                        type="number"
                        placeholder="50"
                        onChange={(e) => setCreateForm(prev => ({
                          ...prev,
                          configuration: {
                            ...prev.configuration,
                            daily_limit: parseInt(e.target.value)
                          }
                        }))}
                      />
                    </div>
                  </div>
                )}

                {createForm.type === 'api' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>API Endpoint</Label>
                      <Input
                        placeholder="https://api.example.com/leads"
                        onChange={(e) => setCreateForm(prev => ({
                          ...prev,
                          configuration: {
                            ...prev.configuration,
                            endpoint: e.target.value
                          }
                        }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>API Key</Label>
                      <Input
                        type="password"
                        placeholder="Your API key"
                        onChange={(e) => setCreateForm(prev => ({
                          ...prev,
                          apiCredentials: {
                            ...prev.apiCredentials,
                            apiKey: e.target.value
                          }
                        }))}
                      />
                    </div>
                  </div>
                )}

                {createForm.type === 'csv_import' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Required Fields</Label>
                      <Textarea
                        placeholder="company_name, contact_email, contact_name"
                        onChange={(e) => setCreateForm(prev => ({
                          ...prev,
                          configuration: {
                            ...prev.configuration,
                            required_fields: e.target.value.split(',').map(f => f.trim())
                          }
                        }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Max File Size (MB)</Label>
                      <Input
                        type="number"
                        placeholder="10"
                        onChange={(e) => setCreateForm(prev => ({
                          ...prev,
                          configuration: {
                            ...prev.configuration,
                            max_file_size: parseInt(e.target.value)
                          }
                        }))}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Rate Limit (requests per minute)</Label>
                  <Input
                    type="number"
                    value={createForm.rateLimits?.requestsPerMinute || 60}
                    onChange={(e) => setCreateForm(prev => ({
                      ...prev,
                      rateLimits: {
                        ...prev.rateLimits,
                        requestsPerMinute: parseInt(e.target.value)
                      }
                    }))}
                  />
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateSource}>
                    Create Source
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sources</CardTitle>
              <Database className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">
                {stats.active} active, {stats.inactive} inactive
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalLeadsCollected.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                Collected from all sources
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">API Sources</CardTitle>
              <Code className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.byType.api || 0}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">JobSpy Sources</CardTitle>
              <Zap className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.byType.jobspy || 0}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Recently Synced</CardTitle>
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.recentlySynced}</div>
              <p className="text-xs text-muted-foreground">
                Last 24 hours
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Search sources..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm"
          />
        </div>
        <div className="flex gap-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {SOURCE_TYPES.map(type => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Sources Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredSources.map((source) => {
          const SourceIcon = getSourceIcon(source.type)
          return (
            <Card key={source.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="flex items-center space-x-2">
                  <SourceIcon className="h-5 w-5" />
                  <CardTitle className="text-lg">{source.name}</CardTitle>
                </div>
                <div className="flex items-center space-x-2">
                  {getStatusIcon(source.status)}
                  <Badge variant="outline" className="text-xs">
                    {source.type}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Total Leads</p>
                    <p className="font-semibold">{source.leadsCount.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">This Month</p>
                    <p className="font-semibold">{source.leadsThisMonth}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Qualified</p>
                    <p className="font-semibold">{source.qualifiedLeads}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Quality Score</p>
                    <p className={`font-semibold ${getPerformanceColor(source.avgQualityScore)}`}>
                      {source.avgQualityScore ? source.avgQualityScore.toFixed(1) : 'N/A'}
                    </p>
                  </div>
                </div>

                {source.lastSyncAt && (
                  <div className="text-xs text-muted-foreground">
                    Last sync: {new Date(source.lastSyncAt).toLocaleDateString()}
                  </div>
                )}

                <div className="flex justify-between">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedSource(source)
                      setShowEditDialog(true)
                    }}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDeleteSource(source.id)}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {filteredSources.length === 0 && (
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center">
              <Database className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold">No Sources Found</h3>
              <p className="text-muted-foreground mb-4">
                {searchTerm || typeFilter !== 'all' || statusFilter !== 'all'
                  ? 'No sources match your current filters'
                  : 'Get started by adding your first lead source'
                }
              </p>
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Source
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Source: {selectedSource?.name}</DialogTitle>
            <DialogDescription>
              Update source configuration and settings
            </DialogDescription>
          </DialogHeader>
          {selectedSource && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">Source Name</Label>
                  <Input
                    id="edit-name"
                    defaultValue={selectedSource.name}
                    onChange={(e) => setSelectedSource(prev => prev ? { ...prev, name: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-status">Status</Label>
                  <Select
                    defaultValue={selectedSource.status}
                    onValueChange={(value) => setSelectedSource(prev => prev ? { ...prev, status: value } : null)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => selectedSource && handleUpdateSource(selectedSource.id, {
                    name: selectedSource.name,
                    status: selectedSource.status
                  })}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}