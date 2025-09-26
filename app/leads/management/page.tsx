'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Plus,
  Search,
  Filter,
  Eye,
  Edit,
  Mail,
  Phone,
  Calendar,
  Brain,
  Star,
  Building,
  MapPin,
  Users,
  Globe,
  MoreVertical,
  Download,
  Upload
} from 'lucide-react'
import { toast } from 'sonner'

interface Lead {
  id: string
  companyName: string
  companyWebsite?: string
  industry?: string
  location?: string
  companySize?: string
  contactName?: string
  contactTitle?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedin?: string
  status: string
  qualityScore?: number
  priority: string
  matchScore?: number
  hiringLikelihood?: number
  budgetEstimate?: string
  assignedUserName?: string
  createdAt: string
  lastActivityDate?: string
  totalActivities: number
}

export default function LeadManagement() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [industryFilter, setIndustryFilter] = useState('all')

  // Form state for creating new lead
  const [newLead, setNewLead] = useState({
    companyName: '',
    companyWebsite: '',
    industry: '',
    location: '',
    companySize: '',
    contactName: '',
    contactTitle: '',
    contactEmail: '',
    contactPhone: '',
    contactLinkedin: '',
    priority: 'medium',
    notes: ''
  })

  useEffect(() => {
    fetchLeads()
  }, [searchTerm, statusFilter, priorityFilter, industryFilter])

  const fetchLeads = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        search: searchTerm,
        status: statusFilter,
        priority: priorityFilter,
        industry: industryFilter,
        limit: '50'
      })

      const response = await fetch(`/api/leads?${params}`)
      if (response.ok) {
        const data = await response.json()
        setLeads(data.leads || [])
      } else {
        toast.error('Failed to fetch leads')
      }
    } catch (error) {
      console.error('Error fetching leads:', error)
      toast.error('Error fetching leads')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateLead = async () => {
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newLead),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success('Lead created successfully')
        setIsCreateDialogOpen(false)
        setNewLead({
          companyName: '',
          companyWebsite: '',
          industry: '',
          location: '',
          companySize: '',
          contactName: '',
          contactTitle: '',
          contactEmail: '',
          contactPhone: '',
          contactLinkedin: '',
          priority: 'medium',
          notes: ''
        })
        fetchLeads()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to create lead')
      }
    } catch (error) {
      console.error('Error creating lead:', error)
      toast.error('Error creating lead')
    }
  }

  const handleAIScoring = async (leadIds: string[]) => {
    try {
      toast.info('AI scoring in progress...')
      const response = await fetch('/api/leads/ai-scoring', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          leadIds,
          analysisType: 'comprehensive',
          criteria: {
            industryMatch: 30,
            companySizePreference: 20,
            locationPreference: 15,
            technicalFitWeight: 15,
            budgetWeight: 10,
            urgencyWeight: 10
          }
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(`AI scoring completed for ${data.results.length} leads`)
        fetchLeads()
      } else {
        const error = await response.json()
        toast.error(error.error || 'AI scoring failed')
      }
    } catch (error) {
      console.error('Error with AI scoring:', error)
      toast.error('Error with AI scoring')
    }
  }

  const handleSendEmail = async (leadId: string) => {
    try {
      const response = await fetch('/api/leads/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          leadId,
          activityType: 'email_sent',
          subject: 'Initial outreach email',
          message: 'Sent initial outreach email to lead',
          outcome: 'sent'
        }),
      })

      if (response.ok) {
        toast.success('Email activity logged')
        // Redirect to outreach page for full email composition
        window.location.href = `/leads/outreach?leadId=${leadId}`
      } else {
        toast.error('Failed to log email activity')
      }
    } catch (error) {
      console.error('Error logging email:', error)
      toast.error('Error logging email')
    }
  }

  const handleLogCall = async (leadId: string) => {
    try {
      const response = await fetch('/api/leads/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          leadId,
          activityType: 'phone_call',
          subject: 'Phone call logged',
          message: 'Phone call with lead completed',
          outcome: 'completed'
        }),
      })

      if (response.ok) {
        toast.success('Call activity logged')
        setIsViewDialogOpen(false)
        fetchLeads()
      } else {
        toast.error('Failed to log call activity')
      }
    } catch (error) {
      console.error('Error logging call:', error)
      toast.error('Error logging call')
    }
  }

  const handleScheduleMeeting = async (leadId: string) => {
    try {
      const response = await fetch('/api/leads/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          leadId,
          activityType: 'meeting_scheduled',
          subject: 'Meeting scheduled',
          message: 'Demo meeting scheduled with lead',
          outcome: 'scheduled',
          scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // Tomorrow
        }),
      })

      if (response.ok) {
        toast.success('Meeting scheduled and logged')
        setIsViewDialogOpen(false)
        fetchLeads()
      } else {
        toast.error('Failed to schedule meeting')
      }
    } catch (error) {
      console.error('Error scheduling meeting:', error)
      toast.error('Error scheduling meeting')
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800'
      case 'medium': return 'bg-yellow-100 text-yellow-800'
      case 'low': return 'bg-green-100 text-green-800'
      case 'urgent': return 'bg-purple-100 text-purple-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new': return 'bg-blue-100 text-blue-800'
      case 'qualified': return 'bg-green-100 text-green-800'
      case 'contacted': return 'bg-yellow-100 text-yellow-800'
      case 'interested': return 'bg-purple-100 text-purple-800'
      case 'proposal_sent': return 'bg-orange-100 text-orange-800'
      case 'closed_won': return 'bg-emerald-100 text-emerald-800'
      case 'closed_lost': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getQualityScoreColor = (score?: number) => {
    if (!score) return 'text-gray-500'
    if (score >= 80) return 'text-green-600'
    if (score >= 60) return 'text-yellow-600'
    return 'text-red-600'
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lead Management</h1>
          <p className="text-muted-foreground">Manage and track your lead generation efforts</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Upload className="h-4 w-4 mr-2" />
            Import
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Add Lead
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add New Lead</DialogTitle>
                <DialogDescription>Create a new lead record with company and contact information</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyName">Company Name *</Label>
                    <Input
                      id="companyName"
                      value={newLead.companyName}
                      onChange={(e) => setNewLead({...newLead, companyName: e.target.value})}
                      placeholder="Enter company name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyWebsite">Company Website</Label>
                    <Input
                      id="companyWebsite"
                      value={newLead.companyWebsite}
                      onChange={(e) => setNewLead({...newLead, companyWebsite: e.target.value})}
                      placeholder="https://company.com"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="industry">Industry</Label>
                    <Select value={newLead.industry} onValueChange={(value) => setNewLead({...newLead, industry: value})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select industry" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Technology">Technology</SelectItem>
                        <SelectItem value="Healthcare">Healthcare</SelectItem>
                        <SelectItem value="Finance">Finance</SelectItem>
                        <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                        <SelectItem value="Retail">Retail</SelectItem>
                        <SelectItem value="Education">Education</SelectItem>
                        <SelectItem value="Real Estate">Real Estate</SelectItem>
                        <SelectItem value="Media">Media</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companySize">Company Size</Label>
                    <Select value={newLead.companySize} onValueChange={(value) => setNewLead({...newLead, companySize: value})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select company size" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1-10">1-10 employees</SelectItem>
                        <SelectItem value="11-50">11-50 employees</SelectItem>
                        <SelectItem value="51-200">51-200 employees</SelectItem>
                        <SelectItem value="201-500">201-500 employees</SelectItem>
                        <SelectItem value="501-1000">501-1000 employees</SelectItem>
                        <SelectItem value="1000+">1000+ employees</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    value={newLead.location}
                    onChange={(e) => setNewLead({...newLead, location: e.target.value})}
                    placeholder="City, Country"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="contactName">Contact Name</Label>
                    <Input
                      id="contactName"
                      value={newLead.contactName}
                      onChange={(e) => setNewLead({...newLead, contactName: e.target.value})}
                      placeholder="Contact person name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contactTitle">Contact Title</Label>
                    <Input
                      id="contactTitle"
                      value={newLead.contactTitle}
                      onChange={(e) => setNewLead({...newLead, contactTitle: e.target.value})}
                      placeholder="Job title"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="contactEmail">Contact Email</Label>
                    <Input
                      id="contactEmail"
                      type="email"
                      value={newLead.contactEmail}
                      onChange={(e) => setNewLead({...newLead, contactEmail: e.target.value})}
                      placeholder="email@company.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contactPhone">Contact Phone</Label>
                    <Input
                      id="contactPhone"
                      value={newLead.contactPhone}
                      onChange={(e) => setNewLead({...newLead, contactPhone: e.target.value})}
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactLinkedin">LinkedIn Profile</Label>
                  <Input
                    id="contactLinkedin"
                    value={newLead.contactLinkedin}
                    onChange={(e) => setNewLead({...newLead, contactLinkedin: e.target.value})}
                    placeholder="https://linkedin.com/in/contact"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority</Label>
                  <Select value={newLead.priority} onValueChange={(value) => setNewLead({...newLead, priority: value})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={newLead.notes}
                    onChange={(e) => setNewLead({...newLead, notes: e.target.value})}
                    placeholder="Additional notes about this lead"
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateLead} disabled={!newLead.companyName}>
                  Create Lead
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[300px]">
              <Label htmlFor="search">Search Leads</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by company, contact, email, or location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="qualified">Qualified</SelectItem>
                  <SelectItem value="contacted">Contacted</SelectItem>
                  <SelectItem value="interested">Interested</SelectItem>
                  <SelectItem value="proposal_sent">Proposal Sent</SelectItem>
                  <SelectItem value="closed_won">Closed Won</SelectItem>
                  <SelectItem value="closed_lost">Closed Lost</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Industry</Label>
              <Select value={industryFilter} onValueChange={setIndustryFilter}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Industries</SelectItem>
                  <SelectItem value="Technology">Technology</SelectItem>
                  <SelectItem value="Healthcare">Healthcare</SelectItem>
                  <SelectItem value="Finance">Finance</SelectItem>
                  <SelectItem value="Manufacturing">Manufacturing</SelectItem>
                  <SelectItem value="Retail">Retail</SelectItem>
                  <SelectItem value="Education">Education</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                const selectedLeadIds = leads.map(lead => lead.id)
                if (selectedLeadIds.length > 0) {
                  handleAIScoring(selectedLeadIds.slice(0, 10)) // Limit to 10 for demo
                }
              }}
              disabled={leads.length === 0}
            >
              <Brain className="h-4 w-4 mr-2" />
              AI Score All
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Leads Table */}
      <Card>
        <CardHeader>
          <CardTitle>Leads ({leads.length})</CardTitle>
          <CardDescription>Manage your lead database and track progress</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-12 bg-gray-200 rounded animate-pulse"></div>
              ))}
            </div>
          ) : leads.length === 0 ? (
            <div className="text-center py-12">
              <Building className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-lg font-medium">No leads found</p>
              <p className="text-muted-foreground mb-4">Start by adding your first lead or discover new prospects</p>
              <div className="flex gap-2 justify-center">
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Lead
                </Button>
                <Button variant="outline">
                  <Search className="h-4 w-4 mr-2" />
                  Discover Leads
                </Button>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Quality Score</TableHead>
                  <TableHead>Industry</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Activities</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead.id} className="hover:bg-muted/50">
                    <TableCell>
                      <div>
                        <div className="font-medium">{lead.companyName}</div>
                        <div className="text-sm text-muted-foreground flex items-center">
                          <Users className="h-3 w-3 mr-1" />
                          {lead.companySize || 'Unknown size'}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{lead.contactName || 'No contact'}</div>
                        <div className="text-sm text-muted-foreground">{lead.contactTitle || ''}</div>
                        {lead.contactEmail && (
                          <div className="text-xs text-muted-foreground">{lead.contactEmail}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(lead.status)}>
                        {lead.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getPriorityColor(lead.priority)}>
                        {lead.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className={`font-medium ${getQualityScoreColor(lead.qualityScore)}`}>
                        {lead.qualityScore ? `${lead.qualityScore}%` : 'Not scored'}
                      </div>
                      {lead.qualityScore && lead.qualityScore >= 80 && (
                        <Star className="h-3 w-3 text-yellow-500 inline ml-1" />
                      )}
                    </TableCell>
                    <TableCell>{lead.industry || 'Unknown'}</TableCell>
                    <TableCell>
                      <div className="flex items-center text-sm">
                        <MapPin className="h-3 w-3 mr-1" />
                        {lead.location || 'Unknown'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        {lead.totalActivities || 0} activities
                      </div>
                      {lead.lastActivityDate && (
                        <div className="text-xs text-muted-foreground">
                          Last: {new Date(lead.lastActivityDate).toLocaleDateString()}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedLead(lead)
                            setIsViewDialogOpen(true)
                          }}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Mail className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Phone className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleAIScoring([lead.id])}
                        >
                          <Brain className="h-4 w-4" />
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

      {/* Lead Details Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              {selectedLead?.companyName}
            </DialogTitle>
            <DialogDescription>
              Lead details and interaction history
            </DialogDescription>
          </DialogHeader>
          {selectedLead && (
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="contact">Contact Info</TabsTrigger>
                <TabsTrigger value="scoring">AI Scoring</TabsTrigger>
                <TabsTrigger value="activities">Activities</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Company Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Industry:</span>
                        <span>{selectedLead.industry || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Size:</span>
                        <span>{selectedLead.companySize || 'Unknown'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Location:</span>
                        <span>{selectedLead.location || 'Unknown'}</span>
                      </div>
                      {selectedLead.companyWebsite && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Website:</span>
                          <a
                            href={selectedLead.companyWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            <Globe className="h-4 w-4 inline mr-1" />
                            Visit
                          </a>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Lead Status</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Status:</span>
                        <Badge className={getStatusColor(selectedLead.status)}>
                          {selectedLead.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Priority:</span>
                        <Badge className={getPriorityColor(selectedLead.priority)}>
                          {selectedLead.priority}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created:</span>
                        <span>{new Date(selectedLead.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Activities:</span>
                        <span>{selectedLead.totalActivities || 0}</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="contact" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Contact Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label>Contact Name</Label>
                        <p className="text-sm">{selectedLead.contactName || 'Not available'}</p>
                      </div>
                      <div>
                        <Label>Job Title</Label>
                        <p className="text-sm">{selectedLead.contactTitle || 'Not available'}</p>
                      </div>
                      <div>
                        <Label>Email</Label>
                        <p className="text-sm">
                          {selectedLead.contactEmail ? (
                            <a href={`mailto:${selectedLead.contactEmail}`} className="text-blue-600 hover:underline">
                              {selectedLead.contactEmail}
                            </a>
                          ) : (
                            'Not available'
                          )}
                        </p>
                      </div>
                      <div>
                        <Label>Phone</Label>
                        <p className="text-sm">
                          {selectedLead.contactPhone ? (
                            <a href={`tel:${selectedLead.contactPhone}`} className="text-blue-600 hover:underline">
                              {selectedLead.contactPhone}
                            </a>
                          ) : (
                            'Not available'
                          )}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <Label>LinkedIn</Label>
                        <p className="text-sm">
                          {selectedLead.contactLinkedin ? (
                            <a
                              href={selectedLead.contactLinkedin}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              View LinkedIn Profile
                            </a>
                          ) : (
                            'Not available'
                          )}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="scoring" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">AI Scoring & Analysis</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {selectedLead.qualityScore ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-4">
                          <div className="text-center">
                            <div className={`text-2xl font-bold ${getQualityScoreColor(selectedLead.qualityScore)}`}>
                              {selectedLead.qualityScore}%
                            </div>
                            <p className="text-sm text-muted-foreground">Quality Score</p>
                          </div>
                          <div className="text-center">
                            <div className={`text-2xl font-bold ${getQualityScoreColor(selectedLead.matchScore)}`}>
                              {selectedLead.matchScore || 0}%
                            </div>
                            <p className="text-sm text-muted-foreground">Match Score</p>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">
                              {Math.round((selectedLead.hiringLikelihood || 0) * 100)}%
                            </div>
                            <p className="text-sm text-muted-foreground">Hiring Likelihood</p>
                          </div>
                        </div>
                        {selectedLead.budgetEstimate && (
                          <div className="text-center">
                            <div className="text-lg font-medium">Estimated Budget: {selectedLead.budgetEstimate}</div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-lg font-medium">No AI analysis available</p>
                        <p className="text-muted-foreground mb-4">Run AI scoring to get detailed insights</p>
                        <Button onClick={() => handleAIScoring([selectedLead.id])}>
                          <Brain className="h-4 w-4 mr-2" />
                          Run AI Analysis
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="activities" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Activity History</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8">
                      <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-lg font-medium">No activities yet</p>
                      <p className="text-muted-foreground mb-4">Start engaging with this lead</p>
                      <div className="flex gap-2 justify-center">
                        <Button variant="outline" size="sm" onClick={() => handleSendEmail(selectedLead.id)}>
                          <Mail className="h-4 w-4 mr-2" />
                          Send Email
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleLogCall(selectedLead.id)}>
                          <Phone className="h-4 w-4 mr-2" />
                          Log Call
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleScheduleMeeting(selectedLead.id)}>
                          <Calendar className="h-4 w-4 mr-2" />
                          Schedule Meeting
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}