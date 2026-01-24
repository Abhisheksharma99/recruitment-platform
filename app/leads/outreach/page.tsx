'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import {
  Send,
  Mail,
  Phone,
  MessageSquare,
  Users,
  Calendar,
  Clock,
  Target,
  TrendingUp,
  BarChart3,
  Plus,
  Play,
  Pause,
  Edit,
  Eye,
  Trash2,
  Brain,
  Zap,
  CheckCircle,
  AlertCircle,
  Loader2
} from 'lucide-react'
import { toast } from 'sonner'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'

interface Lead {
  id: string
  companyName: string
  contactName?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedin?: string
  industry?: string
  qualityScore?: number
  status: string
  priority: string
}

interface OutreachTemplate {
  id: string
  name: string
  type: 'email' | 'linkedin' | 'phone' | 'sms'
  subject?: string
  content: string
  personalizedFields: string[]
  isActive: boolean
  createdAt: string
}

interface OutreachCampaign {
  id: string
  name: string
  description: string
  type: 'email' | 'linkedin' | 'phone' | 'multi_channel'
  status: 'draft' | 'active' | 'paused' | 'completed'
  targetLeads: number
  sentMessages: number
  responses: number
  meetings: number
  openRate: number
  responseRate: number
  templateId: string
  scheduledAt?: string
  createdAt: string
}

interface OutreachSequence {
  id: string
  name: string
  steps: {
    stepNumber: number
    type: 'email' | 'linkedin' | 'phone'
    delay: number // days
    templateId: string
    conditions?: string[]
  }[]
  isActive: boolean
}

export default function ColdOutreach() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [templates, setTemplates] = useState<OutreachTemplate[]>([])
  const [campaigns, setCampaigns] = useState<OutreachCampaign[]>([])
  const [selectedLeads, setSelectedLeads] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('campaigns')

  // Dialog states
  const [isNewCampaignOpen, setIsNewCampaignOpen] = useState(false)
  const [isNewTemplateOpen, setIsNewTemplateOpen] = useState(false)
  const [isQuickSendOpen, setIsQuickSendOpen] = useState(false)
  const [isViewTemplateOpen, setIsViewTemplateOpen] = useState(false)
  const [isEditTemplateOpen, setIsEditTemplateOpen] = useState(false)
  const [isDeleteTemplateOpen, setIsDeleteTemplateOpen] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<OutreachTemplate | null>(null)

  // Form states
  const [newCampaign, setNewCampaign] = useState({
    name: '',
    description: '',
    type: 'email' as const,
    templateId: '',
    targetCriteria: {
      minQualityScore: 60,
      statuses: ['new', 'qualified'],
      priorities: ['high', 'medium']
    },
    schedule: {
      startDate: '',
      frequency: 'immediate'
    }
  })

  const [newTemplate, setNewTemplate] = useState({
    name: '',
    type: 'email' as const,
    subject: '',
    content: '',
    personalizedFields: [] as string[]
  })

  const [quickSend, setQuickSend] = useState({
    type: 'email' as const,
    templateId: '',
    customMessage: '',
    scheduleFor: 'now'
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      await Promise.all([
        fetchLeads(),
        fetchTemplates(),
        fetchCampaigns()
      ])
    } catch (error) {
      console.error('Error fetching data:', error)
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const fetchLeads = async () => {
    try {
      const response = await fetch('/api/leads?limit=100')
      if (response.ok) {
        const data = await response.json()
        setLeads(data.leads || [])
      }
    } catch (error) {
      console.error('Error fetching leads:', error)
    }
  }

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/leads/outreach/templates')
      if (response.ok) {
        const data = await response.json()
        setTemplates(data.templates || [])
      } else {
        console.error('Failed to fetch outreach templates')
        setTemplates([])
      }
    } catch (error) {
      console.error('Error fetching templates:', error)
      setTemplates([])
    }
  }

  const fetchCampaigns = async () => {
    try {
      const response = await fetch('/api/leads/outreach/campaigns')
      if (response.ok) {
        const data = await response.json()
        setCampaigns(data.campaigns || [])
      } else {
        console.error('Failed to fetch outreach campaigns')
        setCampaigns([])
      }
    } catch (error) {
      console.error('Error fetching campaigns:', error)
      setCampaigns([])
    }
  }

  const handleCreateCampaign = async () => {
    try {
      if (!newCampaign.name || !newCampaign.templateId) {
        toast.error('Campaign name and template are required')
        return
      }

      const response = await fetch('/api/leads/outreach/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newCampaign.name,
          description: newCampaign.description,
          type: newCampaign.type,
          templateId: newCampaign.templateId,
          targetCriteria: newCampaign.targetCriteria,
          scheduledAt: newCampaign.schedule?.startDate || null
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setIsNewCampaignOpen(false)
        setNewCampaign({
          name: '',
          description: '',
          type: 'email',
          templateId: '',
          targetCriteria: {
            minQualityScore: 60,
            statuses: ['new', 'qualified'],
            priorities: ['high', 'medium']
          },
          schedule: {
            startDate: '',
            frequency: 'immediate'
          }
        })
        await fetchCampaigns() // Refresh the campaigns list
        toast.success('Campaign created successfully!')
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create campaign')
      }
    } catch (error) {
      console.error('Error creating campaign:', error)
      toast.error('Failed to create campaign')
    }
  }

  const handleCreateTemplate = async () => {
    try {
      if (!newTemplate.name || !newTemplate.content) {
        toast.error('Template name and content are required')
        return
      }

      const response = await fetch('/api/leads/outreach/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newTemplate.name,
          type: newTemplate.type,
          subject: newTemplate.subject,
          content: newTemplate.content,
          personalizedFields: newTemplate.personalizedFields,
          isActive: true
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setIsNewTemplateOpen(false)
        setNewTemplate({
          name: '',
          type: 'email',
          subject: '',
          content: '',
          personalizedFields: []
        })
        await fetchTemplates() // Refresh the templates list
        toast.success('Template created successfully!')
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create template')
      }
    } catch (error) {
      console.error('Error creating template:', error)
      toast.error('Failed to create template')
    }
  }

  const handleQuickSend = async () => {
    try {
      if (selectedLeads.length === 0) {
        toast.error('Please select leads to send messages to')
        return
      }

      if (!quickSend.templateId && !quickSend.customMessage) {
        toast.error('Please select a template or enter a custom message')
        return
      }

      // Mock quick send - replace with actual API call
      toast.success(`Messages scheduled for ${selectedLeads.length} leads!`)
      setIsQuickSendOpen(false)
      setSelectedLeads([])
    } catch (error) {
      console.error('Error sending messages:', error)
      toast.error('Failed to send messages')
    }
  }

  const handleViewTemplate = (template: OutreachTemplate) => {
    setSelectedTemplate(template)
    setIsViewTemplateOpen(true)
  }

  const handleEditTemplate = (template: OutreachTemplate) => {
    setSelectedTemplate(template)
    setNewTemplate({
      name: template.name,
      type: template.type,
      subject: template.subject || '',
      content: template.content,
      personalizedFields: template.personalizedFields || []
    })
    setIsEditTemplateOpen(true)
  }

  const handleUpdateTemplate = async () => {
    try {
      if (!selectedTemplate || !newTemplate.name || !newTemplate.content) {
        toast.error('Template name and content are required')
        return
      }

      const response = await fetch(`/api/leads/outreach/templates?templateId=${selectedTemplate.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newTemplate.name,
          type: newTemplate.type,
          subject: newTemplate.subject,
          content: newTemplate.content,
          personalizedFields: newTemplate.personalizedFields
        }),
      })

      if (response.ok) {
        setIsEditTemplateOpen(false)
        setSelectedTemplate(null)
        setNewTemplate({
          name: '',
          type: 'email',
          subject: '',
          content: '',
          personalizedFields: []
        })
        await fetchTemplates()
        toast.success('Template updated successfully!')
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to update template')
      }
    } catch (error) {
      console.error('Error updating template:', error)
      toast.error('Failed to update template')
    }
  }

  const handleDeleteTemplate = async () => {
    try {
      if (!selectedTemplate) return

      const response = await fetch(`/api/leads/outreach/templates?templateId=${selectedTemplate.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setIsDeleteTemplateOpen(false)
        setSelectedTemplate(null)
        await fetchTemplates()
        toast.success('Template deleted successfully!')
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to delete template')
      }
    } catch (error) {
      console.error('Error deleting template:', error)
      toast.error('Failed to delete template')
    }
  }

  const handleToggleCampaign = async (campaignId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active'
    setCampaigns(prev => prev.map(c =>
      c.id === campaignId ? { ...c, status: newStatus as any } : c
    ))
    toast.success(`Campaign ${newStatus === 'active' ? 'resumed' : 'paused'}`)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'paused': return 'bg-yellow-100 text-yellow-800'
      case 'draft': return 'bg-gray-100 text-gray-800'
      case 'completed': return 'bg-blue-100 text-blue-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'email': return <Mail className="h-4 w-4" />
      case 'linkedin': return <Users className="h-4 w-4" />
      case 'phone': return <Phone className="h-4 w-4" />
      case 'sms': return <MessageSquare className="h-4 w-4" />
      case 'multi_channel': return <Zap className="h-4 w-4" />
      default: return <Send className="h-4 w-4" />
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Cold Outreach</h1>
          <p className="text-muted-foreground">Manage and automate your lead outreach campaigns</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={isQuickSendOpen} onOpenChange={setIsQuickSendOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" disabled={selectedLeads.length === 0}>
                <Send className="h-4 w-4 mr-2" />
                Quick Send ({selectedLeads.length})
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Quick Send Message</DialogTitle>
                <DialogDescription>Send immediate message to {selectedLeads.length} selected leads</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Message Type</Label>
                  <Select value={quickSend.type} onValueChange={(value: any) => setQuickSend(prev => ({ ...prev, type: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="sms">SMS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Template</Label>
                  <Select value={quickSend.templateId} onValueChange={(value) => setQuickSend(prev => ({ ...prev, templateId: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select template" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.filter(t => t.type === quickSend.type).map(template => (
                        <SelectItem key={template.id} value={template.id}>{template.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Custom Message (Optional)</Label>
                  <Textarea
                    value={quickSend.customMessage}
                    onChange={(e) => setQuickSend(prev => ({ ...prev, customMessage: e.target.value }))}
                    placeholder="Override template with custom message..."
                    rows={4}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsQuickSendOpen(false)}>Cancel</Button>
                <Button onClick={handleQuickSend}>Send Messages</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isNewCampaignOpen} onOpenChange={setIsNewCampaignOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Campaign
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create Outreach Campaign</DialogTitle>
                <DialogDescription>Set up automated outreach to your leads</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Campaign Name</Label>
                    <Input
                      value={newCampaign.name}
                      onChange={(e) => setNewCampaign(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter campaign name"
                    />
                  </div>
                  <div>
                    <Label>Campaign Type</Label>
                    <Select value={newCampaign.type} onValueChange={(value: any) => setNewCampaign(prev => ({ ...prev, type: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">Email Only</SelectItem>
                        <SelectItem value="linkedin">LinkedIn Only</SelectItem>
                        <SelectItem value="multi_channel">Multi-Channel</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea
                    value={newCampaign.description}
                    onChange={(e) => setNewCampaign(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Describe your campaign..."
                    rows={3}
                  />
                </div>
                <div>
                  <Label>Message Template</Label>
                  <Select value={newCampaign.templateId} onValueChange={(value) => setNewCampaign(prev => ({ ...prev, templateId: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select template" />
                    </SelectTrigger>
                    <SelectContent>
                      {templates.map(template => (
                        <SelectItem key={template.id} value={template.id}>{template.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Target Leads: {selectedLeads.length} selected</Label>
                  <p className="text-sm text-muted-foreground">
                    Campaign will target the currently selected leads
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsNewCampaignOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateCampaign}>Create Campaign</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Campaigns</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{campaigns.filter(c => c.status === 'active').length}</div>
            <p className="text-xs text-muted-foreground">Running campaigns</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Messages Sent</CardTitle>
            <Send className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + c.sentMessages, 0)}</div>
            <p className="text-xs text-muted-foreground">Total outreach messages</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Response Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {campaigns.length > 0
                ? (campaigns.reduce((sum, c) => sum + c.responseRate, 0) / campaigns.length).toFixed(1)
                : 0}%
            </div>
            <p className="text-xs text-muted-foreground">Average response rate</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Meetings Booked</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + c.meetings, 0)}</div>
            <p className="text-xs text-muted-foreground">Total meetings scheduled</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="leads">Select Leads</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Outreach Campaigns</CardTitle>
              <CardDescription>Manage your automated outreach campaigns</CardDescription>
            </CardHeader>
            <CardContent>
              {campaigns.length === 0 ? (
                <div className="text-center py-12">
                  <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium">No campaigns yet</p>
                  <p className="text-muted-foreground mb-4">Create your first outreach campaign</p>
                  <Button onClick={() => setIsNewCampaignOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Campaign
                  </Button>
                </div>
              ) : (
                <ResponsiveTable
                  columns={createColumns<OutreachCampaign>([
                    {
                      key: 'campaign',
                      label: 'Campaign',
                      mobileOrder: 1,
                      render: (campaign) => (
                        <div>
                          <div className="font-medium">{campaign.name}</div>
                          <div className="text-sm text-muted-foreground">{campaign.description}</div>
                        </div>
                      )
                    },
                    {
                      key: 'type',
                      label: 'Type',
                      mobileOrder: 2,
                      render: (campaign) => (
                        <div className="flex items-center gap-2">
                          {getTypeIcon(campaign.type)}
                          <span className="capitalize">{campaign.type.replace('_', ' ')}</span>
                        </div>
                      )
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      mobileOrder: 3,
                      render: (campaign) => (
                        <Badge className={getStatusColor(campaign.status)}>
                          {campaign.status}
                        </Badge>
                      )
                    },
                    {
                      key: 'progress',
                      label: 'Progress',
                      mobileOrder: 4,
                      render: (campaign) => (
                        <div className="space-y-1">
                          <div className="text-sm">{campaign.sentMessages}/{campaign.targetLeads} sent</div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{width: `${(campaign.sentMessages / campaign.targetLeads) * 100}%`}}
                            ></div>
                          </div>
                        </div>
                      )
                    },
                    {
                      key: 'performance',
                      label: 'Performance',
                      mobileOrder: 5,
                      render: (campaign) => (
                        <div className="space-y-1">
                          <div className="text-sm">{campaign.responses} responses ({campaign.responseRate.toFixed(1)}%)</div>
                          <div className="text-sm">{campaign.meetings} meetings</div>
                        </div>
                      )
                    },
                    {
                      key: 'actions',
                      label: 'Actions',
                      mobileOrder: 6,
                      render: (campaign) => (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleCampaign(campaign.id, campaign.status)}
                          >
                            {campaign.status === 'active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      )
                    }
                  ])}
                  data={campaigns}
                  getRowKey={(campaign) => campaign.id}
                  mobileCardTitle={(campaign) => campaign.name}
                  mobileCardSubtitle={(campaign) => campaign.type.replace('_', ' ')}
                  emptyMessage="Create your first outreach campaign"
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Message Templates</CardTitle>
                <CardDescription>Create and manage your outreach templates</CardDescription>
              </div>
              <Dialog open={isNewTemplateOpen} onOpenChange={setIsNewTemplateOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    New Template
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Create Message Template</DialogTitle>
                    <DialogDescription>Design reusable templates for your outreach</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label>Template Name</Label>
                        <Input
                          value={newTemplate.name}
                          onChange={(e) => setNewTemplate(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Template name"
                        />
                      </div>
                      <div>
                        <Label>Type</Label>
                        <Select value={newTemplate.type} onValueChange={(value: any) => setNewTemplate(prev => ({ ...prev, type: value }))}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="email">Email</SelectItem>
                            <SelectItem value="linkedin">LinkedIn</SelectItem>
                            <SelectItem value="sms">SMS</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {newTemplate.type === 'email' && (
                      <div>
                        <Label>Subject Line</Label>
                        <Input
                          value={newTemplate.subject}
                          onChange={(e) => setNewTemplate(prev => ({ ...prev, subject: e.target.value }))}
                          placeholder="Email subject"
                        />
                      </div>
                    )}
                    <div>
                      <Label>Message Content</Label>
                      <Textarea
                        value={newTemplate.content}
                        onChange={(e) => setNewTemplate(prev => ({ ...prev, content: e.target.value }))}
                        placeholder="Use {{companyName}}, {{contactName}}, {{industry}} for personalization"
                        rows={8}
                      />
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Available placeholders: {`{companyName}, {contactName}, {industry}, {location}`}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsNewTemplateOpen(false)}>Cancel</Button>
                    <Button onClick={handleCreateTemplate}>Create Template</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* View Template Dialog */}
              <Dialog open={isViewTemplateOpen} onOpenChange={setIsViewTemplateOpen}>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>View Template</DialogTitle>
                    <DialogDescription>Template details</DialogDescription>
                  </DialogHeader>
                  {selectedTemplate && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label className="text-muted-foreground">Template Name</Label>
                          <p className="font-medium mt-1">{selectedTemplate.name}</p>
                        </div>
                        <div>
                          <Label className="text-muted-foreground">Type</Label>
                          <p className="font-medium mt-1 capitalize">{selectedTemplate.type}</p>
                        </div>
                      </div>
                      {selectedTemplate.subject && (
                        <div>
                          <Label className="text-muted-foreground">Subject Line</Label>
                          <p className="font-medium mt-1">{selectedTemplate.subject}</p>
                        </div>
                      )}
                      <div>
                        <Label className="text-muted-foreground">Message Content</Label>
                        <div className="mt-1 p-4 border rounded-md bg-muted/50 whitespace-pre-wrap">
                          {selectedTemplate.content}
                        </div>
                      </div>
                      {selectedTemplate.personalizedFields && selectedTemplate.personalizedFields.length > 0 && (
                        <div>
                          <Label className="text-muted-foreground">Personalized Fields</Label>
                          <div className="mt-1 flex flex-wrap gap-2">
                            {selectedTemplate.personalizedFields.map((field, idx) => (
                              <Badge key={idx} variant="secondary">{field}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsViewTemplateOpen(false)}>Close</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Edit Template Dialog */}
              <Dialog open={isEditTemplateOpen} onOpenChange={setIsEditTemplateOpen}>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Edit Template</DialogTitle>
                    <DialogDescription>Update your template details</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label>Template Name</Label>
                        <Input
                          value={newTemplate.name}
                          onChange={(e) => setNewTemplate(prev => ({ ...prev, name: e.target.value }))}
                          placeholder="Template name"
                        />
                      </div>
                      <div>
                        <Label>Type</Label>
                        <Select value={newTemplate.type} onValueChange={(value: any) => setNewTemplate(prev => ({ ...prev, type: value }))}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="email">Email</SelectItem>
                            <SelectItem value="linkedin">LinkedIn</SelectItem>
                            <SelectItem value="sms">SMS</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {newTemplate.type === 'email' && (
                      <div>
                        <Label>Subject Line</Label>
                        <Input
                          value={newTemplate.subject}
                          onChange={(e) => setNewTemplate(prev => ({ ...prev, subject: e.target.value }))}
                          placeholder="Email subject"
                        />
                      </div>
                    )}
                    <div>
                      <Label>Message Content</Label>
                      <Textarea
                        value={newTemplate.content}
                        onChange={(e) => setNewTemplate(prev => ({ ...prev, content: e.target.value }))}
                        placeholder="Use {{companyName}}, {{contactName}}, {{industry}} for personalization"
                        rows={8}
                      />
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Available placeholders: {`{companyName}, {contactName}, {industry}, {location}`}
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => {
                      setIsEditTemplateOpen(false)
                      setSelectedTemplate(null)
                      setNewTemplate({
                        name: '',
                        type: 'email',
                        subject: '',
                        content: '',
                        personalizedFields: []
                      })
                    }}>Cancel</Button>
                    <Button onClick={handleUpdateTemplate}>Update Template</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Delete Template Confirmation Dialog */}
              <Dialog open={isDeleteTemplateOpen} onOpenChange={setIsDeleteTemplateOpen}>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Delete Template</DialogTitle>
                    <DialogDescription>
                      Are you sure you want to delete this template? This action cannot be undone.
                    </DialogDescription>
                  </DialogHeader>
                  {selectedTemplate && (
                    <div className="py-4">
                      <div className="p-4 bg-muted rounded-lg">
                        <p className="font-medium">{selectedTemplate.name}</p>
                        <p className="text-sm text-muted-foreground capitalize mt-1">{selectedTemplate.type} template</p>
                      </div>
                    </div>
                  )}
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setIsDeleteTemplateOpen(false)
                        setSelectedTemplate(null)
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={handleDeleteTemplate}
                    >
                      Delete Template
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {templates.map((template) => (
                  <Card key={template.id} className="cursor-pointer hover:shadow-md transition-shadow">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {getTypeIcon(template.type)}
                          <div>
                            <h4 className="font-medium">{template.name}</h4>
                            <p className="text-sm text-muted-foreground capitalize">{template.type}</p>
                          </div>
                        </div>
                        <Badge variant={template.isActive ? 'default' : 'secondary'}>
                          {template.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {template.subject && (
                          <div>
                            <p className="text-xs text-muted-foreground">Subject:</p>
                            <p className="text-sm font-medium">{template.subject}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-xs text-muted-foreground">Preview:</p>
                          <p className="text-sm line-clamp-3">{template.content.substring(0, 100)}...</p>
                        </div>
                        <div className="flex justify-between items-center pt-2">
                          <div className="text-xs text-muted-foreground">
                            {template?.personalizedFields?.length || 0} personalized fields
                          </div>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleEditTemplate(template)
                              }}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleViewTemplate(template)
                              }}
                            >
                              <Eye className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedTemplate(template)
                                setIsDeleteTemplateOpen(true)
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leads" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Select Target Leads</CardTitle>
              <CardDescription>Choose leads for your outreach campaigns ({selectedLeads.length} selected)</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveTable
                columns={createColumns<Lead>([
                  {
                    key: 'checkbox',
                    label: '',
                    mobileOrder: 0,
                    render: (lead) => (
                      <Checkbox
                        checked={selectedLeads.includes(lead.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedLeads(prev => [...prev, lead.id])
                          } else {
                            setSelectedLeads(prev => prev.filter(id => id !== lead.id))
                          }
                        }}
                      />
                    )
                  },
                  {
                    key: 'company',
                    label: 'Company',
                    mobileOrder: 1,
                    render: (lead) => (
                      <div>
                        <div className="font-medium">{lead.companyName}</div>
                        <div className="text-sm text-muted-foreground">{lead.industry}</div>
                      </div>
                    )
                  },
                  {
                    key: 'contact',
                    label: 'Contact',
                    mobileOrder: 2,
                    render: (lead) => (
                      <div>
                        <div className="font-medium">{lead.contactName || 'No contact'}</div>
                        <div className="text-sm text-muted-foreground">{lead.contactEmail}</div>
                      </div>
                    )
                  },
                  {
                    key: 'qualityScore',
                    label: 'Quality Score',
                    mobileOrder: 3,
                    render: (lead) => (
                      <div className="font-medium">
                        {lead.qualityScore ? `${lead.qualityScore}%` : 'Not scored'}
                      </div>
                    )
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    mobileOrder: 4,
                    render: (lead) => (
                      <Badge variant="outline">{lead.status}</Badge>
                    )
                  },
                  {
                    key: 'priority',
                    label: 'Priority',
                    mobileOrder: 5,
                    render: (lead) => (
                      <Badge variant="outline">{lead.priority}</Badge>
                    )
                  }
                ])}
                data={leads.slice(0, 20)}
                getRowKey={(lead) => lead.id}
                mobileCardTitle={(lead) => lead.companyName}
                mobileCardSubtitle={(lead) => lead.industry}
                emptyMessage="No leads found"
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Campaign Performance</CardTitle>
                <CardDescription>Overview of all campaign metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {campaigns.map((campaign) => (
                    <div key={campaign.id} className="flex justify-between items-center p-3 border rounded">
                      <div>
                        <h4 className="font-medium">{campaign.name}</h4>
                        <p className="text-sm text-muted-foreground">{campaign.type}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium">{campaign.responseRate.toFixed(1)}% response</div>
                        <div className="text-xs text-muted-foreground">{campaign.meetings} meetings</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Best Performing Templates</CardTitle>
                <CardDescription>Templates with highest response rates</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {templates.slice(0, 3).map((template) => (
                    <div key={template.id} className="flex justify-between items-center p-3 border rounded">
                      <div>
                        <h4 className="font-medium">{template.name}</h4>
                        <p className="text-sm text-muted-foreground">{template.type}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium">15.2% response</div>
                        <div className="text-xs text-muted-foreground">125 sent</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}