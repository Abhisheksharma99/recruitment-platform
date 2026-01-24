'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Plus,
  Settings,
  Play,
  Pause,
  Trash2,
  Edit,
  Globe,
  Users,
  BarChart3,
  Activity,
  AlertCircle,
  CheckCircle,
  Clock,
  Zap,
  ExternalLink,
  RefreshCw,
  Eye
} from 'lucide-react'
import { toast } from 'sonner'

interface LeadSource {
  id: string
  tenantId: string
  name: string
  type: string
  status: string
  configuration: any
  apiCredentials: any
  rateLimits: any
  lastSyncAt?: string
  syncStatus?: string
  totalLeadsCollected: number
  createdAt: string
  updatedAt: string
  createdBy: string
  createdByName?: string
  leadsCount: number
  leadsThisMonth: number
  avgQualityScore: number
}

interface CreateSourceData {
  name: string
  type: string
  configuration: {
    searchKeywords?: string[]
    locations?: string[]
    industries?: string[]
    filters?: any
  }
  apiCredentials?: {
    apiKey?: string
    username?: string
    password?: string
    accessToken?: string
  }
  rateLimits?: {
    requestsPerMinute?: number
    requestsPerDay?: number
    maxConcurrent?: number
  }
  autoSync?: boolean
  syncFrequency?: string
}

export default function LeadSources() {
  const [sources, setSources] = useState<LeadSource[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [selectedSource, setSelectedSource] = useState<LeadSource | null>(null)

  // Form state for creating/editing source
  const [formData, setFormData] = useState<CreateSourceData>({
    name: '',
    type: '',
    configuration: {
      searchKeywords: [],
      locations: [],
      industries: []
    },
    apiCredentials: {},
    rateLimits: {
      requestsPerMinute: 10,
      requestsPerDay: 1000,
      maxConcurrent: 3
    },
    autoSync: false,
    syncFrequency: 'daily'
  })

  const sourceTypes = [
    { id: 'reddit', name: 'Reddit Jobs', description: 'Job postings from Reddit communities', icon: Users },
    { id: 'linkedin', name: 'LinkedIn', description: 'Professional network job search', icon: Users },
    { id: 'naukri', name: 'Naukri.com', description: 'Indian job portal', icon: Zap },
    { id: 'indeed', name: 'Indeed', description: 'Global job search platform', icon: Globe },
    { id: 'github', name: 'GitHub Jobs', description: 'Developer job postings', icon: Settings },
    { id: 'stackoverflow', name: 'Stack Overflow', description: 'Developer community jobs', icon: RefreshCw },
    { id: 'angellist', name: 'AngelList', description: 'Startup job platform', icon: Activity },
    { id: 'glassdoor', name: 'Glassdoor', description: 'Company reviews and jobs', icon: Eye },
    { id: 'remote_ok', name: 'Remote OK', description: 'Remote job opportunities', icon: Globe },
    { id: 'we_work_remotely', name: 'We Work Remotely', description: 'Remote-first job board', icon: Globe },
    { id: 'instahyre', name: 'Instahyre', description: 'Indian tech job platform', icon: Zap },
    { id: 'hirist', name: 'Hirist', description: 'IT job portal India', icon: Zap },
    { id: 'foundit', name: 'Foundit (Monster)', description: 'Indian job search', icon: Globe },
    { id: 'hackernews', name: 'Hacker News', description: 'Tech community hiring posts', icon: RefreshCw },
    { id: 'ycombinator', name: 'Y Combinator', description: 'Startup job opportunities', icon: Activity },
    { id: 'startup_jobs', name: 'Startup Jobs', description: 'Startup-focused job board', icon: Activity },
    { id: 'twitter', name: 'Twitter Hiring', description: 'Job posts from Twitter', icon: RefreshCw },
    { id: 'crunchbase', name: 'Crunchbase', description: 'Company hiring intelligence', icon: BarChart3 },
    { id: 'rss_feeds', name: 'RSS Feeds', description: 'Custom RSS job feeds', icon: RefreshCw },
    { id: 'custom_crawler', name: 'Custom Crawler', description: 'Custom web scraping', icon: RefreshCw },
    { id: 'ai_search', name: 'AI Search', description: 'AI-powered job discovery', icon: Settings },
    { id: 'phantombuster', name: 'PhantomBuster', description: 'Automated data extraction', icon: Activity },
    { id: 'crawl4ai', name: 'Crawl4AI', description: 'AI-powered web crawler', icon: Settings },
    { id: 'jobspy', name: 'JobSpy', description: 'Job aggregation service', icon: Eye },
    { id: 'manual', name: 'Manual Entry', description: 'Manually added leads', icon: Edit },
    { id: 'api', name: 'API Integration', description: 'Custom API connection', icon: Settings }
  ]

  useEffect(() => {
    fetchSources()
  }, [])

  const fetchSources = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/leads/sources')
      if (response.ok) {
        const data = await response.json()
        setSources(data.sources || [])
      } else {
        toast.error('Failed to fetch lead sources')
      }
    } catch (error) {
      console.error('Error fetching sources:', error)
      toast.error('Error fetching sources')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateSource = async () => {
    try {
      if (!formData.name || !formData.type) {
        toast.error('Name and type are required')
        return
      }

      const response = await fetch('/api/leads/sources', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast.success('Lead source created successfully')
        setIsCreateDialogOpen(false)
        resetForm()
        fetchSources()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create lead source')
      }
    } catch (error) {
      console.error('Error creating source:', error)
      toast.error('Error creating source')
    }
  }

  const handleUpdateSource = async () => {
    try {
      if (!selectedSource) return

      const response = await fetch('/api/leads/sources', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourceId: selectedSource.id,
          name: formData.name,
          configuration: formData.configuration,
          apiCredentials: formData.apiCredentials,
          rateLimits: formData.rateLimits
        }),
      })

      if (response.ok) {
        toast.success('Lead source updated successfully')
        setIsEditDialogOpen(false)
        resetForm()
        fetchSources()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to update lead source')
      }
    } catch (error) {
      console.error('Error updating source:', error)
      toast.error('Error updating source')
    }
  }

  const handleToggleSourceStatus = async (sourceId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active'

      const response = await fetch(`/api/leads/sources?sourceId=${sourceId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: newStatus
        }),
      })

      if (response.ok) {
        toast.success(`Source ${newStatus === 'active' ? 'activated' : 'deactivated'}`)
        fetchSources()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to update source status')
      }
    } catch (error) {
      console.error('Error toggling source status:', error)
      toast.error('Error updating source')
    }
  }

  const handleSyncSource = async (sourceId: string) => {
    try {
      const source = sources.find(s => s.id === sourceId)
      if (!source) return

      toast.info(`Starting ${source.name} sync...`)

      // Use the lead discovery API endpoint instead of direct backend calls
      const response = await fetch('/api/leads/discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: sourceId,
          sourceType: source.type,
          keywords: source.configuration?.searchKeywords || ['hiring', 'recruitment'],
          locations: source.configuration?.locations || [],
          industries: source.configuration?.industries || [],
          maxResults: source.rateLimits?.requestsPerDay || 50
        })
      })

      if (response.ok) {
        const data = await response.json()
        const leadsFound = data.leads?.length || data.totalLeads || 0

        // Update last sync time via PUT request
        await fetch(`/api/leads/sources?sourceId=${sourceId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lastSyncAt: new Date().toISOString(),
            syncStatus: 'completed',
            totalLeadsCollected: (source.totalLeadsCollected || 0) + leadsFound
          })
        })

        toast.success(`${source.name} sync completed! Found ${leadsFound} new leads`)
      } else {
        const error = await response.json()
        toast.error(error.error || `Failed to sync ${source.name}`)

        // Update sync status to error
        await fetch(`/api/leads/sources?sourceId=${sourceId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            syncStatus: 'error'
          })
        })
      }

      fetchSources()
    } catch (error) {
      console.error('Error syncing source:', error)
      toast.error('Error syncing source - please try again')

      // Update sync status to error
      try {
        const source = sources.find(s => s.id === sourceId)
        if (source) {
          await fetch(`/api/leads/sources?sourceId=${sourceId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              syncStatus: 'error'
            })
          })
        }
      } catch (updateError) {
        console.error('Failed to update source status:', updateError)
      }
    }
  }

  const resetForm = () => {
    setFormData({
      name: '',
      type: '',
      configuration: {
        searchKeywords: [],
        locations: [],
        industries: []
      },
      apiCredentials: {},
      rateLimits: {
        requestsPerMinute: 10,
        requestsPerDay: 1000,
        maxConcurrent: 3
      },
      autoSync: false,
      syncFrequency: 'daily'
    })
    setSelectedSource(null)
  }

  const openEditDialog = (source: LeadSource) => {
    setSelectedSource(source)
    setFormData({
      name: source.name,
      type: source.type,
      configuration: source.configuration || { searchKeywords: [], locations: [], industries: [] },
      apiCredentials: source.apiCredentials || {},
      rateLimits: source.rateLimits || { requestsPerMinute: 10, requestsPerDay: 1000, maxConcurrent: 3 },
      autoSync: false,
      syncFrequency: 'daily'
    })
    setIsEditDialogOpen(true)
  }

  const getSourceTypeInfo = (type: string) => {
    return sourceTypes.find(st => st.id === type) || { name: type, description: '', icon: Globe }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'inactive': return 'bg-gray-100 text-gray-800'
      case 'error': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getSyncStatusIcon = (syncStatus?: string) => {
    switch (syncStatus) {
      case 'syncing': return <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />
      case 'completed': return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'error': return <AlertCircle className="h-4 w-4 text-red-500" />
      default: return <Clock className="h-4 w-4 text-gray-400" />
    }
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Lead Sources</h1>
          <p className="text-muted-foreground">Manage your lead generation sources and configurations</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Source
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Lead Source</DialogTitle>
              <DialogDescription>Configure a new lead generation source</DialogDescription>
            </DialogHeader>
            <Tabs defaultValue="basic" className="space-y-4">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="basic">Basic Info</TabsTrigger>
                <TabsTrigger value="config">Configuration</TabsTrigger>
                <TabsTrigger value="credentials">Credentials</TabsTrigger>
              </TabsList>

              <TabsContent value="basic" className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Source Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                      placeholder="Enter source name"
                    />
                  </div>

                  <div>
                    <Label htmlFor="type">Source Type</Label>
                    <Select value={formData.type} onValueChange={(value) => setFormData({...formData, type: value})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select source type" />
                      </SelectTrigger>
                      <SelectContent>
                        {sourceTypes.map(type => (
                          <SelectItem key={type.id} value={type.id}>
                            <div className="flex items-center">
                              <type.icon className="h-4 w-4 mr-2" />
                              <div>
                                <div className="font-medium">{type.name}</div>
                                <div className="text-xs text-muted-foreground">{type.description}</div>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="config" className="space-y-4">
                <div className="space-y-4">
                  <div>
                    <Label>Search Keywords</Label>
                    <Textarea
                      placeholder="Enter keywords separated by commas (e.g., hiring, recruitment, talent acquisition)"
                      value={formData.configuration.searchKeywords?.join(', ') || ''}
                      onChange={(e) => {
                        const keywords = e.target.value.split(',').map(k => k.trim()).filter(k => k)
                        setFormData({
                          ...formData,
                          configuration: { ...formData.configuration, searchKeywords: keywords }
                        })
                      }}
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label>Target Locations</Label>
                    <Textarea
                      placeholder="Enter locations separated by commas (e.g., Mumbai, Bangalore, Delhi)"
                      value={formData.configuration.locations?.join(', ') || ''}
                      onChange={(e) => {
                        const locations = e.target.value.split(',').map(l => l.trim()).filter(l => l)
                        setFormData({
                          ...formData,
                          configuration: { ...formData.configuration, locations }
                        })
                      }}
                      rows={2}
                    />
                  </div>

                  <div>
                    <Label>Target Industries</Label>
                    <Textarea
                      placeholder="Enter industries separated by commas (e.g., Technology, Healthcare, Finance)"
                      value={formData.configuration.industries?.join(', ') || ''}
                      onChange={(e) => {
                        const industries = e.target.value.split(',').map(i => i.trim()).filter(i => i)
                        setFormData({
                          ...formData,
                          configuration: { ...formData.configuration, industries }
                        })
                      }}
                      rows={2}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label>Requests/Minute</Label>
                      <Input
                        type="number"
                        value={formData.rateLimits?.requestsPerMinute || 10}
                        onChange={(e) => setFormData({
                          ...formData,
                          rateLimits: {
                            ...formData.rateLimits,
                            requestsPerMinute: parseInt(e.target.value) || 10
                          }
                        })}
                      />
                    </div>
                    <div>
                      <Label>Requests/Day</Label>
                      <Input
                        type="number"
                        value={formData.rateLimits?.requestsPerDay || 1000}
                        onChange={(e) => setFormData({
                          ...formData,
                          rateLimits: {
                            ...formData.rateLimits,
                            requestsPerDay: parseInt(e.target.value) || 1000
                          }
                        })}
                      />
                    </div>
                    <div>
                      <Label>Max Concurrent</Label>
                      <Input
                        type="number"
                        value={formData.rateLimits?.maxConcurrent || 3}
                        onChange={(e) => setFormData({
                          ...formData,
                          rateLimits: {
                            ...formData.rateLimits,
                            maxConcurrent: parseInt(e.target.value) || 3
                          }
                        })}
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="credentials" className="space-y-4">
                <div className="space-y-4">
                  {formData.type && (
                    <>
                      {(formData.type === 'linkedin' || formData.type === 'phantombuster') && (
                        <div>
                          <Label>API Key</Label>
                          <Input
                            type="password"
                            placeholder="Enter API key"
                            value={formData.apiCredentials?.apiKey || ''}
                            onChange={(e) => setFormData({
                              ...formData,
                              apiCredentials: { ...formData.apiCredentials, apiKey: e.target.value }
                            })}
                          />
                        </div>
                      )}

                      {(formData.type === 'naukri' || formData.type === 'indeed') && (
                        <>
                          <div>
                            <Label>Username</Label>
                            <Input
                              placeholder="Enter username"
                              value={formData.apiCredentials?.username || ''}
                              onChange={(e) => setFormData({
                                ...formData,
                                apiCredentials: { ...formData.apiCredentials, username: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Password</Label>
                            <Input
                              type="password"
                              placeholder="Enter password"
                              value={formData.apiCredentials?.password || ''}
                              onChange={(e) => setFormData({
                                ...formData,
                                apiCredentials: { ...formData.apiCredentials, password: e.target.value }
                              })}
                            />
                          </div>
                        </>
                      )}

                      <div className="flex items-center space-x-2">
                        <Switch
                          id="autoSync"
                          checked={formData.autoSync}
                          onCheckedChange={(checked) => setFormData({...formData, autoSync: checked})}
                        />
                        <Label htmlFor="autoSync">Enable automatic sync</Label>
                      </div>

                      {formData.autoSync && (
                        <div>
                          <Label>Sync Frequency</Label>
                          <Select
                            value={formData.syncFrequency}
                            onValueChange={(value) => setFormData({...formData, syncFrequency: value})}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="hourly">Every Hour</SelectItem>
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="weekly">Weekly</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </TabsContent>
            </Tabs>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateDialogOpen(false); resetForm(); }}>
                Cancel
              </Button>
              <Button onClick={handleCreateSource} disabled={!formData.name || !formData.type}>
                Create Source
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Sources Table */}
      <Card>
        <CardHeader>
          <CardTitle>Lead Sources ({sources.length})</CardTitle>
          <CardDescription>Manage and monitor your lead generation sources</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-12 bg-gray-200 rounded animate-pulse"></div>
              ))}
            </div>
          ) : sources.length === 0 ? (
            <div className="text-center py-12">
              <Globe className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg font-medium">No lead sources configured</p>
              <p className="text-muted-foreground mb-4">Add your first lead source to start generating leads</p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Source
              </Button>
            </div>
          ) : (
            <ResponsiveTable
              columns={createColumns<LeadSource>([
                {
                  key: 'source',
                  label: 'Source',
                  mobileOrder: 1,
                  render: (source) => {
                    const typeInfo = getSourceTypeInfo(source.type)
                    return (
                      <div className="flex items-center space-x-3">
                        <typeInfo.icon className="h-6 w-6 text-muted-foreground" />
                        <div>
                          <div className="font-medium">{source.name}</div>
                          <div className="text-sm text-muted-foreground">{typeInfo.description}</div>
                        </div>
                      </div>
                    )
                  }
                },
                {
                  key: 'type',
                  label: 'Type',
                  mobileOrder: 2,
                  render: (source) => {
                    const typeInfo = getSourceTypeInfo(source.type)
                    return <Badge variant="outline">{typeInfo.name}</Badge>
                  }
                },
                {
                  key: 'status',
                  label: 'Status',
                  mobileOrder: 3,
                  render: (source) => (
                    <div className="flex items-center space-x-2">
                      <Badge className={getStatusColor(source.status)}>
                        {source.status}
                      </Badge>
                      {getSyncStatusIcon(source.syncStatus)}
                    </div>
                  )
                },
                {
                  key: 'performance',
                  label: 'Performance',
                  mobileOrder: 4,
                  render: (source) => (
                    <div className="space-y-1">
                      <div className="text-sm font-medium">{source.leadsCount.toLocaleString()} total leads</div>
                      <div className="text-xs text-muted-foreground">
                        {source.leadsThisMonth} this month • Quality: {source.avgQualityScore.toFixed(1)}
                      </div>
                    </div>
                  )
                },
                {
                  key: 'lastSyncAt',
                  label: 'Last Sync',
                  mobileOrder: 5,
                  render: (source) => (
                    <div className="text-sm">
                      {source.lastSyncAt
                        ? new Date(source.lastSyncAt).toLocaleDateString()
                        : 'Never'
                      }
                    </div>
                  )
                },
                {
                  key: 'actions',
                  label: 'Actions',
                  mobileOrder: 6,
                  render: (source) => (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSyncSource(source.id)
                        }}
                        disabled={source.status !== 'active'}
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleToggleSourceStatus(source.id, source.status)
                        }}
                      >
                        {source.status === 'active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          openEditDialog(source)
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          toast.info('Source details feature coming soon')
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  )
                }
              ])}
              data={sources}
              getRowKey={(source) => source.id}
              mobileCardTitle={(source) => source.name}
              mobileCardSubtitle={(source) => getSourceTypeInfo(source.type).name}
              emptyMessage="No lead sources found"
            />
          )}
        </CardContent>
      </Card>

      {/* Edit Source Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Lead Source</DialogTitle>
            <DialogDescription>Update source configuration and settings</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="editName">Source Name</Label>
              <Input
                id="editName"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="Enter source name"
              />
            </div>

            <div>
              <Label>Search Keywords</Label>
              <Textarea
                placeholder="Enter keywords separated by commas"
                value={formData.configuration.searchKeywords?.join(', ') || ''}
                onChange={(e) => {
                  const keywords = e.target.value.split(',').map(k => k.trim()).filter(k => k)
                  setFormData({
                    ...formData,
                    configuration: { ...formData.configuration, searchKeywords: keywords }
                  })
                }}
                rows={3}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Requests/Minute</Label>
                <Input
                  type="number"
                  value={formData.rateLimits?.requestsPerMinute || 10}
                  onChange={(e) => setFormData({
                    ...formData,
                    rateLimits: {
                      ...formData.rateLimits,
                      requestsPerMinute: parseInt(e.target.value) || 10
                    }
                  })}
                />
              </div>
              <div>
                <Label>Requests/Day</Label>
                <Input
                  type="number"
                  value={formData.rateLimits?.requestsPerDay || 1000}
                  onChange={(e) => setFormData({
                    ...formData,
                    rateLimits: {
                      ...formData.rateLimits,
                      requestsPerDay: parseInt(e.target.value) || 1000
                    }
                  })}
                />
              </div>
              <div>
                <Label>Max Concurrent</Label>
                <Input
                  type="number"
                  value={formData.rateLimits?.maxConcurrent || 3}
                  onChange={(e) => setFormData({
                    ...formData,
                    rateLimits: {
                      ...formData.rateLimits,
                      maxConcurrent: parseInt(e.target.value) || 3
                    }
                  })}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsEditDialogOpen(false); resetForm(); }}>
              Cancel
            </Button>
            <Button onClick={handleUpdateSource}>
              Update Source
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}