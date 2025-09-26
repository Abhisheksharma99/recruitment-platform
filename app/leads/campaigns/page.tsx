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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import {
  Plus,
  Mail,
  Send,
  Users,
  Calendar,
  Play,
  Pause,
  Edit,
  Eye,
  Trash2,
  BarChart3,
  TrendingUp,
  Clock,
  Target,
  Brain,
  Settings,
  Filter,
  Download,
  RefreshCw,
  CheckCircle,
  AlertCircle
} from 'lucide-react'
import { toast } from 'sonner'

interface Campaign {
  id: string
  tenantId: string
  name: string
  description: string
  type: 'email' | 'linkedin' | 'phone' | 'multi_channel'
  status: 'draft' | 'active' | 'paused' | 'completed' | 'archived'
  targetCriteria: any
  messageTemplates: any
  sequenceConfig: any
  scheduleConfig: any
  totalLeads: number
  contactedLeads: number
  responsesReceived: number
  meetingsScheduled: number
  conversions: number
  openRate?: number
  responseRate?: number
  conversionRate?: number
  costPerLead?: number
  startDate?: string
  endDate?: string
  createdAt: string
  updatedAt: string
  createdBy: string
  createdByName?: string
}

interface Lead {
  id: string
  companyName: string
  contactName?: string
  contactEmail?: string
  status: string
  priority: string
  qualityScore?: number
}

interface CreateCampaignData {
  name: string
  description: string
  type: 'email' | 'linkedin' | 'phone' | 'multi_channel'
  targetCriteria: {
    industries?: string[]
    companySizes?: string[]
    priorities?: string[]
    qualityScoreMin?: number
  }
  messageTemplates: {
    subject?: string
    emailTemplate?: string
    linkedinTemplate?: string
    followUpTemplates?: string[]
  }
  sequenceConfig: {
    followUpDays: number[]
    maxFollowUps: number
    autoStopOnReply: boolean
  }
  scheduleConfig: {
    startDate?: string
    sendDays: string[]
    sendTimes: string[]
    timezone: string
  }
}

export default function CampaignManagement() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [selectedLeads, setSelectedLeads] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)

  const [newCampaign, setNewCampaign] = useState<CreateCampaignData>({
    name: '',
    description: '',
    type: 'email',
    targetCriteria: {
      industries: [],
      companySizes: [],
      priorities: ['high', 'medium'],
      qualityScoreMin: 60
    },
    messageTemplates: {
      subject: '',
      emailTemplate: '',
      linkedinTemplate: '',
      followUpTemplates: []
    },
    sequenceConfig: {
      followUpDays: [3, 7, 14],
      maxFollowUps: 3,
      autoStopOnReply: true
    },
    scheduleConfig: {
      sendDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      sendTimes: ['09:00', '14:00'],
      timezone: 'Asia/Kolkata'
    }
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      await Promise.all([
        fetchCampaigns(),
        fetchLeads()
      ])
    } catch (error) {
      console.error('Error fetching data:', error)
      toast.error('Failed to load campaign data')
    } finally {
      setLoading(false)
    }
  }

  const fetchCampaigns = async () => {
    try {
      const response = await fetch('/api/leads/campaigns')
      if (response.ok) {
        const data = await response.json()
        setCampaigns(data.campaigns || [])
      } else {
        // Mock campaigns for now
        setCampaigns([
          {
            id: '1',
            tenantId: 'tenant_1',
            name: 'Q4 Tech Companies Outreach',
            description: 'Targeting high-quality tech companies for recruitment services',
            type: 'email',
            status: 'active',
            targetCriteria: { industries: ['Technology'], qualityScoreMin: 70 },
            messageTemplates: { subject: 'Partnership Opportunity' },
            sequenceConfig: { followUpDays: [3, 7], maxFollowUps: 2, autoStopOnReply: true },
            scheduleConfig: { sendDays: ['monday', 'wednesday'], sendTimes: ['09:00'] },
            totalLeads: 125,
            contactedLeads: 89,
            responsesReceived: 12,
            meetingsScheduled: 5,
            conversions: 2,
            openRate: 68.5,
            responseRate: 13.5,
            conversionRate: 2.2,
            startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: 'user_1',
            createdByName: 'Admin User'
          },
          {
            id: '2',
            tenantId: 'tenant_1',
            name: 'Healthcare Industry Focus',
            description: 'Specialized outreach for healthcare companies',
            type: 'multi_channel',
            status: 'paused',
            targetCriteria: { industries: ['Healthcare'], qualityScoreMin: 65 },
            messageTemplates: { subject: 'Healthcare Recruitment Solutions' },
            sequenceConfig: { followUpDays: [5, 10], maxFollowUps: 2, autoStopOnReply: true },
            scheduleConfig: { sendDays: ['tuesday', 'thursday'], sendTimes: ['10:00'] },
            totalLeads: 75,
            contactedLeads: 45,
            responsesReceived: 8,
            meetingsScheduled: 3,
            conversions: 1,
            openRate: 72.2,
            responseRate: 17.8,
            conversionRate: 2.2,
            startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
            createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
            updatedAt: new Date().toISOString(),
            createdBy: 'user_1',
            createdByName: 'Admin User'
          }
        ])
      }
    } catch (error) {
      console.error('Error fetching campaigns:', error)
    }
  }

  const fetchLeads = async () => {
    try {
      const response = await fetch('/api/leads?limit=50')
      if (response.ok) {
        const data = await response.json()
        setLeads(data.leads || [])
      }
    } catch (error) {
      console.error('Error fetching leads:', error)
    }
  }

  const handleCreateCampaign = async () => {
    try {
      if (!newCampaign.name) {
        toast.error('Campaign name is required')
        return
      }

      const response = await fetch('/api/leads/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newCampaign),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Campaign created successfully!')
        setIsCreateDialogOpen(false)
        resetForm()
        fetchCampaigns()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create campaign')
      }
    } catch (error) {
      console.error('Error creating campaign:', error)
      toast.error('Error creating campaign')
    }
  }

  const handleToggleCampaign = async (campaignId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active'
    setCampaigns(prev => prev.map(c =>
      c.id === campaignId ? { ...c, status: newStatus as any } : c
    ))
    toast.success(`Campaign ${newStatus === 'active' ? 'resumed' : 'paused'}`)
  }

  const handleDeleteCampaign = async (campaignId: string) => {
    setCampaigns(prev => prev.filter(c => c.id !== campaignId))
    toast.success('Campaign deleted successfully')
  }

  const resetForm = () => {
    setNewCampaign({
      name: '',
      description: '',
      type: 'email',
      targetCriteria: {
        industries: [],
        companySizes: [],
        priorities: ['high', 'medium'],
        qualityScoreMin: 60
      },
      messageTemplates: {
        subject: '',
        emailTemplate: '',
        linkedinTemplate: '',
        followUpTemplates: []
      },
      sequenceConfig: {
        followUpDays: [3, 7, 14],
        maxFollowUps: 3,
        autoStopOnReply: true
      },
      scheduleConfig: {
        sendDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        sendTimes: ['09:00', '14:00'],
        timezone: 'Asia/Kolkata'
      }
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'paused': return 'bg-yellow-100 text-yellow-800'
      case 'draft': return 'bg-gray-100 text-gray-800'
      case 'completed': return 'bg-blue-100 text-blue-800'
      case 'archived': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'email': return <Mail className="h-4 w-4" />
      case 'linkedin': return <Users className="h-4 w-4" />
      case 'phone': return <Send className="h-4 w-4" />
      case 'multi_channel': return <Target className="h-4 w-4" />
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
          <h1 className="text-3xl font-bold tracking-tight">Campaign Management</h1>
          <p className="text-muted-foreground">Create and manage your lead generation campaigns</p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Campaign
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Lead Campaign</DialogTitle>
              <DialogDescription>Set up automated lead generation campaign</DialogDescription>
            </DialogHeader>
            <Tabs defaultValue="basic" className="space-y-4">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="basic">Basic Info</TabsTrigger>
                <TabsTrigger value="targeting">Targeting</TabsTrigger>
                <TabsTrigger value="messaging">Messaging</TabsTrigger>
                <TabsTrigger value="schedule">Schedule</TabsTrigger>
              </TabsList>

              <TabsContent value="basic" className="space-y-4">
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
                        <SelectItem value="email">Email Campaign</SelectItem>
                        <SelectItem value="linkedin">LinkedIn Campaign</SelectItem>
                        <SelectItem value="phone">Phone Campaign</SelectItem>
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
                    placeholder="Describe your campaign goals and strategy..."
                    rows={3}
                  />
                </div>
              </TabsContent>

              <TabsContent value="targeting" className="space-y-4">
                <div>
                  <Label>Target Industries</Label>
                  <Textarea
                    placeholder="Enter industries separated by commas (e.g., Technology, Healthcare, Finance)"
                    value={newCampaign.targetCriteria.industries?.join(', ') || ''}
                    onChange={(e) => {
                      const industries = e.target.value.split(',').map(i => i.trim()).filter(i => i)
                      setNewCampaign(prev => ({
                        ...prev,
                        targetCriteria: { ...prev.targetCriteria, industries }
                      }))
                    }}
                    rows={2}
                  />
                </div>
                <div>
                  <Label>Company Sizes</Label>
                  <Textarea
                    placeholder="Enter company sizes separated by commas (e.g., 1-10, 11-50, 51-200)"
                    value={newCampaign.targetCriteria.companySizes?.join(', ') || ''}
                    onChange={(e) => {
                      const companySizes = e.target.value.split(',').map(s => s.trim()).filter(s => s)
                      setNewCampaign(prev => ({
                        ...prev,
                        targetCriteria: { ...prev.targetCriteria, companySizes }
                      }))
                    }}
                    rows={2}
                  />
                </div>
                <div>
                  <Label>Minimum Quality Score</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={newCampaign.targetCriteria.qualityScoreMin || 60}
                    onChange={(e) => setNewCampaign(prev => ({
                      ...prev,
                      targetCriteria: { ...prev.targetCriteria, qualityScoreMin: parseInt(e.target.value) }
                    }))}
                  />
                </div>
              </TabsContent>

              <TabsContent value="messaging" className="space-y-4">
                {newCampaign.type === 'email' && (
                  <div>
                    <Label>Email Subject</Label>
                    <Input
                      value={newCampaign.messageTemplates.subject || ''}
                      onChange={(e) => setNewCampaign(prev => ({
                        ...prev,
                        messageTemplates: { ...prev.messageTemplates, subject: e.target.value }
                      }))}
                      placeholder="Enter email subject line"
                    />
                  </div>
                )}
                <div>
                  <Label>Message Template</Label>
                  <Textarea
                    value={newCampaign.messageTemplates.emailTemplate || ''}
                    onChange={(e) => setNewCampaign(prev => ({
                      ...prev,
                      messageTemplates: { ...prev.messageTemplates, emailTemplate: e.target.value }
                    }))}
                    placeholder="Write your message template. Use {{companyName}}, {{contactName}} for personalization..."
                    rows={8}
                  />
                </div>
                <div>
                  <Label>Follow-up Messages</Label>
                  <Textarea
                    placeholder="Enter follow-up messages separated by ===. Each message will be sent based on your sequence settings."
                    rows={6}
                  />
                </div>
              </TabsContent>

              <TabsContent value="schedule" className="space-y-4">
                <div>
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={newCampaign.scheduleConfig.startDate || ''}
                    onChange={(e) => setNewCampaign(prev => ({
                      ...prev,
                      scheduleConfig: { ...prev.scheduleConfig, startDate: e.target.value }
                    }))}
                  />
                </div>
                <div>
                  <Label>Send Days</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                      <div key={day} className="flex items-center space-x-2">
                        <Checkbox
                          id={day}
                          checked={newCampaign.scheduleConfig.sendDays.includes(day)}
                          onCheckedChange={(checked) => {
                            const days = checked
                              ? [...newCampaign.scheduleConfig.sendDays, day]
                              : newCampaign.scheduleConfig.sendDays.filter(d => d !== day)
                            setNewCampaign(prev => ({
                              ...prev,
                              scheduleConfig: { ...prev.scheduleConfig, sendDays: days }
                            }))
                          }}
                        />
                        <Label htmlFor={day} className="capitalize">{day}</Label>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <Label>Send Times</Label>
                  <Input
                    placeholder="Enter times separated by commas (e.g., 09:00, 14:00, 17:00)"
                    value={newCampaign.scheduleConfig.sendTimes.join(', ')}
                    onChange={(e) => {
                      const times = e.target.value.split(',').map(t => t.trim()).filter(t => t)
                      setNewCampaign(prev => ({
                        ...prev,
                        scheduleConfig: { ...prev.scheduleConfig, sendTimes: times }
                      }))
                    }}
                  />
                </div>
              </TabsContent>
            </Tabs>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setIsCreateDialogOpen(false); resetForm(); }}>
                Cancel
              </Button>
              <Button onClick={handleCreateCampaign}>Create Campaign</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Campaign Stats */}
      <div className="grid gap-4 md:grid-cols-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Campaigns</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{campaigns.filter(c => c.status === 'active').length}</div>
            <p className="text-xs text-muted-foreground">Currently running</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Contacted</CardTitle>
            <Send className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + c.contactedLeads, 0)}</div>
            <p className="text-xs text-muted-foreground">Leads contacted</p>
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
                ? (campaigns.reduce((sum, c) => sum + (c.responseRate || 0), 0) / campaigns.length).toFixed(1)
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
            <div className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + c.meetingsScheduled, 0)}</div>
            <p className="text-xs text-muted-foreground">Total meetings</p>
          </CardContent>
        </Card>
      </div>

      {/* Campaigns Table */}
      <Card>
        <CardHeader>
          <CardTitle>Campaigns ({campaigns.length})</CardTitle>
          <CardDescription>Manage your lead generation campaigns</CardDescription>
        </CardHeader>
        <CardContent>
          {campaigns.length === 0 ? (
            <div className="text-center py-12">
              <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg font-medium">No campaigns yet</p>
              <p className="text-muted-foreground mb-4">Create your first lead generation campaign</p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Campaign
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Performance</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map((campaign) => (
                  <TableRow key={campaign.id} className="hover:bg-muted/50">
                    <TableCell>
                      <div>
                        <div className="font-medium">{campaign.name}</div>
                        <div className="text-sm text-muted-foreground">{campaign.description}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getTypeIcon(campaign.type)}
                        <span className="capitalize">{campaign.type.replace('_', ' ')}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(campaign.status)}>
                        {campaign.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-2">
                        <div className="text-sm">
                          {campaign.contactedLeads}/{campaign.totalLeads} contacted
                        </div>
                        <Progress
                          value={(campaign.contactedLeads / campaign.totalLeads) * 100}
                          className="h-2"
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="text-sm">
                          {campaign.responsesReceived} responses ({campaign.responseRate?.toFixed(1)}%)
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {campaign.meetingsScheduled} meetings • {campaign.conversions} conversions
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {new Date(campaign.createdAt).toLocaleDateString()}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        by {campaign.createdByName || 'Unknown'}
                      </div>
                    </TableCell>
                    <TableCell>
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
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteCampaign(campaign.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}