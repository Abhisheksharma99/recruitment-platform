'use client'

import React, { useEffect, useState } from 'react'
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
  Upload,
  Trash2,
  ExternalLink,
  Hash,
  Clock,
  TrendingUp,
  Target,
  Zap,
  ChevronDown,
  ChevronUp,
  Link2,
  ThumbsUp,
  MessageSquare,
  BarChart3,
  Tag,
  Share2,
  Users2,
  Check,
  CheckSquare,
  Square,
  X
} from 'lucide-react'
import { toast } from 'sonner'
import LeadSharingModal from '@/components/leads/lead-sharing-modal'
import LeadDeduplicationManager from '@/components/leads/lead-deduplication-manager'
import TenantUsageMonitoringDashboard from '@/components/tenant/usage-monitoring-dashboard'
import AIRecommendationsPanel from '@/components/leads/ai-recommendations-panel'

interface Lead {
  id: string
  tenantId?: string
  // Company Information
  companyName: string
  companyWebsite?: string
  companyDomain?: string
  companyDescription?: string
  industry?: string
  location?: string
  companySize?: string
  website?: string

  // Contact Information
  contactName?: string
  contactTitle?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedin?: string

  // Lead Management
  status: string
  priority: string
  assignedUserName?: string
  createdAt: string
  updatedAt?: string
  lastActivityDate?: string
  totalActivities: number

  // Scoring & Analytics
  qualityScore?: number
  leadScore?: number
  matchScore?: number
  hiringLikelihood?: number
  confidence?: number
  engagementScore?: number
  budgetEstimate?: string

  // Source & Platform Data
  platform?: string
  postCount?: number
  hiringUrgency?: string
  sourcePlatforms?: string[]
  hiringKeywords?: string[]

  // Technical Information
  techStack?: string[]
  jobDetails?: any
  posterInfo?: any
  engagementMetrics?: {
    views?: number
    upvotes?: number
    applications?: number
    comments?: number
  }

  // Additional Metadata
  notes?: string
  tags?: string[]
  temperature?: 'hot' | 'warm' | 'cold'
  lifecycle_stage?: string
  source?: string
  createdBy?: string

  // Database fields
  [key: string]: any // Allow for dynamic properties
}

interface HiringPost {
  id: string
  tenantId?: string
  platform: string
  postTitle?: string
  postContent?: string
  postedDate?: string
  location?: string

  // Company Information
  companyName?: string
  companyDomain?: string

  // Technical Information
  techStack?: string[]
  hiringKeywords?: string[]
  jobDetails?: any
  posterInfo?: any

  // Analytics
  engagementMetrics?: {
    views?: number
    upvotes?: number
    applications?: number
    comments?: number
  }
  confidenceScore?: number

  // URLs and References
  postUrl?: string
  originalUrl?: string

  // Metadata
  createdAt?: string
  updatedAt?: string

  // Dynamic properties
  [key: string]: any
}

export default function LeadManagement() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [leadToDelete, setLeadToDelete] = useState<Lead | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [industryFilter, setIndustryFilter] = useState('all')
  const [platformFilter, setPlatformFilter] = useState('all')
  const [timeFilter, setTimeFilter] = useState('all')
  const [hiringUrgencyFilter, setHiringUrgencyFilter] = useState('all')
  const [hiringPosts, setHiringPosts] = useState<HiringPost[]>([])
  const [loadingHiringPosts, setLoadingHiringPosts] = useState(false)
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null)

  // Bulk operations state
  const [selectedLeads, setSelectedLeads] = useState<string[]>([])
  const [isBulkShareDialogOpen, setIsBulkShareDialogOpen] = useState(false)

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
  }, [searchTerm, statusFilter, priorityFilter, industryFilter, platformFilter, timeFilter, hiringUrgencyFilter])

  const fetchHiringPosts = async (leadId: string) => {
    try {
      setLoadingHiringPosts(true)
      const response = await fetch(`/api/leads/${leadId}/hiring-posts`)
      if (response.ok) {
        const data = await response.json()
        setHiringPosts(data.hiringPosts || [])
      } else {
        console.error('Failed to fetch hiring posts')
        setHiringPosts([])
      }
    } catch (error) {
      console.error('Error fetching hiring posts:', error)
      setHiringPosts([])
    } finally {
      setLoadingHiringPosts(false)
    }
  }

  const handleDeleteLead = async () => {
    if (!leadToDelete) return

    try {
      const response = await fetch(`/api/leads/${leadToDelete.id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        toast.success('Lead deleted successfully')
        setIsDeleteDialogOpen(false)
        setLeadToDelete(null)
        fetchLeads()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to delete lead')
      }
    } catch (error) {
      console.error('Error deleting lead:', error)
      toast.error('Error deleting lead')
    }
  }

  const fetchLeads = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        search: searchTerm,
        status: statusFilter,
        priority: priorityFilter,
        industry: industryFilter,
        platform: platformFilter,
        timeFilter: timeFilter,
        hiringUrgency: hiringUrgencyFilter,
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

  const getHiringUrgencyColor = (urgency?: string) => {
    switch (urgency) {
      case 'urgent': return 'bg-red-100 text-red-800'
      case 'high': return 'bg-orange-100 text-orange-800'
      case 'medium': return 'bg-yellow-100 text-yellow-800'
      case 'low': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPlatformIcon = (platform?: string) => {
    switch (platform?.toLowerCase()) {
      case 'reddit': return '🔴'
      case 'linkedin': return '💼'
      case 'naukri': return '💼'
      case 'github': return '🐙'
      case 'stackoverflow': return '📚'
      case 'indeed': return '🔍'
      case 'glassdoor': return '🚪'
      case 'angellist': return '👼'
      case 'twitter': return '🐦'
      default: return '🌐'
    }
  }

  const formatTimeAgo = (dateString?: string) => {
    if (!dateString) return 'Unknown'
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
  }

  // Dynamic field mapping configuration
  const fieldConfig = {
    company: {
      label: 'Company Information',
      icon: Building,
      fields: [
        { key: 'companyName', label: 'Company Name', type: 'text', required: true },
        { key: 'companyWebsite', label: 'Website', type: 'url' },
        { key: 'companyDomain', label: 'Domain', type: 'text' },
        { key: 'companyDescription', label: 'Description', type: 'textarea' },
        { key: 'industry', label: 'Industry', type: 'badge' },
        { key: 'companySize', label: 'Company Size', type: 'text' },
        { key: 'location', label: 'Location', type: 'location' }
      ]
    },
    contact: {
      label: 'Contact Information',
      icon: Users,
      fields: [
        { key: 'contactName', label: 'Contact Name', type: 'text' },
        { key: 'contactTitle', label: 'Job Title', type: 'text' },
        { key: 'contactEmail', label: 'Email', type: 'email' },
        { key: 'contactPhone', label: 'Phone', type: 'phone' },
        { key: 'contactLinkedin', label: 'LinkedIn', type: 'url' }
      ]
    },
    scoring: {
      label: 'Lead Intelligence',
      icon: Brain,
      fields: [
        { key: 'leadScore', label: 'Lead Score', type: 'score' },
        { key: 'qualityScore', label: 'Quality Score', type: 'score' },
        { key: 'matchScore', label: 'Match Score', type: 'percentage' },
        { key: 'confidence', label: 'Confidence', type: 'percentage' },
        { key: 'engagementScore', label: 'Engagement', type: 'number' },
        { key: 'hiringLikelihood', label: 'Hiring Likelihood', type: 'percentage' }
      ]
    },
    platform: {
      label: 'Source & Platform',
      icon: Hash,
      fields: [
        { key: 'platform', label: 'Primary Platform', type: 'platform' },
        { key: 'sourcePlatforms', label: 'Source Platforms', type: 'array' },
        { key: 'postCount', label: 'Posts Found', type: 'number' },
        { key: 'source', label: 'Lead Source', type: 'text' }
      ]
    },
    hiring: {
      label: 'Hiring Intelligence',
      icon: Target,
      fields: [
        { key: 'hiringUrgency', label: 'Hiring Urgency', type: 'urgency' },
        { key: 'hiringKeywords', label: 'Keywords', type: 'keywords' },
        { key: 'techStack', label: 'Tech Stack', type: 'techstack' },
        { key: 'budgetEstimate', label: 'Budget Estimate', type: 'text' }
      ]
    },
    management: {
      label: 'Lead Management',
      icon: Calendar,
      fields: [
        { key: 'status', label: 'Status', type: 'status' },
        { key: 'priority', label: 'Priority', type: 'priority' },
        { key: 'temperature', label: 'Temperature', type: 'temperature' },
        { key: 'assignedUserName', label: 'Assigned To', type: 'text' },
        { key: 'totalActivities', label: 'Activities', type: 'number' },
        { key: 'createdAt', label: 'Created', type: 'date' },
        { key: 'lastActivityDate', label: 'Last Activity', type: 'date' }
      ]
    }
  }

  // Dynamic field renderer
  const renderField = (field: any, value: any, lead: Lead) => {
    if (!value && value !== 0) return null

    switch (field.type) {
      case 'url':
        return (
          <a href={value} target="_blank" rel="noopener noreferrer" className="text-primary hover:text-primary/80 hover:underline flex items-center gap-1">
            <ExternalLink className="h-3 w-3" />
            {field.label === 'Email' ? value : 'Visit'}
          </a>
        )
      case 'email':
        return (
          <a href={`mailto:${value}`} className="text-primary hover:text-primary/80 hover:underline flex items-center gap-1">
            <Mail className="h-3 w-3" />
            {value}
          </a>
        )
      case 'phone':
        return (
          <a href={`tel:${value}`} className="text-primary hover:text-primary/80 hover:underline flex items-center gap-1">
            <Phone className="h-3 w-3" />
            {value}
          </a>
        )
      case 'location':
        return (
          <div className="flex items-center gap-1">
            <MapPin className="h-3 w-3 text-muted-foreground" />
            {value}
          </div>
        )
      case 'badge':
        return (
          <Badge variant="outline">
            {value}
          </Badge>
        )
      case 'status':
        return (
          <Badge className={getStatusColor(value)}>
            {value.replace('_', ' ').toUpperCase()}
          </Badge>
        )
      case 'priority':
        return (
          <Badge className={getPriorityColor(value)}>
            {value.toUpperCase()}
          </Badge>
        )
      case 'urgency':
        return (
          <Badge className={getHiringUrgencyColor(value)}>
            {value.toUpperCase()}
          </Badge>
        )
      case 'temperature':
        const tempColors = {
          hot: 'bg-destructive/10 text-destructive',
          warm: 'bg-chart-1/10 text-chart-1',
          cold: 'bg-chart-3/10 text-chart-3'
        }
        return (
          <Badge className={tempColors[value as keyof typeof tempColors] || 'bg-muted text-muted-foreground'}>
            {value.toUpperCase()}
          </Badge>
        )
      case 'score':
      case 'percentage':
        return (
          <div className="flex items-center gap-2">
            <span className={`font-bold ${getQualityScoreColor(value)}`}>{value}{field.type === 'percentage' ? '%' : ''}</span>
            {value >= 80 && <Star className="h-3 w-3 text-yellow-500" />}
          </div>
        )
      case 'platform':
        return (
          <div className="flex items-center gap-2">
            <span className="text-lg">{getPlatformIcon(value)}</span>
            <span className="capitalize">{value}</span>
          </div>
        )
      case 'array':
        return (
          <div className="flex flex-wrap gap-1">
            {value.slice(0, 3).map((item: string, idx: number) => (
              <Badge key={idx} variant="outline" className="text-xs">
                {field.key === 'sourcePlatforms' ? `${getPlatformIcon(item)} ${item}` : item}
              </Badge>
            ))}
            {value.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{value.length - 3} more
              </Badge>
            )}
          </div>
        )
      case 'keywords':
        return (
          <div className="flex flex-wrap gap-1">
            {value.slice(0, 4).map((keyword: string, idx: number) => (
              <Badge key={idx} variant="secondary" className="text-xs">
                {keyword}
              </Badge>
            ))}
            {value.length > 4 && (
              <Badge variant="secondary" className="text-xs">
                +{value.length - 4} more
              </Badge>
            )}
          </div>
        )
      case 'techstack':
        return (
          <div className="flex flex-wrap gap-1">
            {value.slice(0, 4).map((tech: string, idx: number) => (
              <Badge key={idx} variant="secondary" className="text-xs">
                {tech}
              </Badge>
            ))}
            {value.length > 4 && (
              <Badge variant="secondary" className="text-xs">
                +{value.length - 4} more
              </Badge>
            )}
          </div>
        )
      case 'date':
        return (
          <div className="flex items-center gap-1 text-muted-foreground">
            <Clock className="h-3 w-3" />
            {formatTimeAgo(value)}
          </div>
        )
      case 'textarea':
        return (
          <div className="text-sm text-foreground bg-muted p-2 rounded">
            {value.length > 150 ? `${value.substring(0, 150)}...` : value}
          </div>
        )
      case 'number':
        return <span className="font-medium text-foreground">{value}</span>
      default:
        return <span className="font-medium text-foreground">{value}</span>
    }
  }

  // Bulk operations functions
  const handleSelectLead = (leadId: string) => {
    setSelectedLeads(prev =>
      prev.includes(leadId)
        ? prev.filter(id => id !== leadId)
        : [...prev, leadId]
    )
  }

  const handleSelectAll = () => {
    if (selectedLeads.length === leads.length) {
      setSelectedLeads([])
    } else {
      setSelectedLeads(leads.map(lead => lead.id))
    }
  }

  const handleBulkShare = () => {
    if (selectedLeads.length === 0) {
      toast.error('Please select leads to share')
      return
    }
    setIsBulkShareDialogOpen(true)
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Modern Header with Theme Background */}
      <div className="bg-card/80 backdrop-blur-sm border-b border-border sticky top-0 z-10">
        <div className="container mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                Lead Management Dashboard
              </h1>
              <p className="text-muted-foreground font-medium">Manage and track your lead generation pipeline</p>
            </div>
            <div className="flex items-center gap-3">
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
        </div>
      </div>

      <div className="container mx-auto px-6 py-6 space-y-6">
        {/* Dashboard Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="bg-card border-border shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-primary text-sm font-medium uppercase tracking-wide">Total Leads</p>
                  <p className="text-2xl sm:text-3xl font-bold text-foreground">{leads.length}</p>
                  <p className="text-muted-foreground text-sm mt-1">Active opportunities</p>
                </div>
                <div className="bg-primary p-3 rounded-lg">
                  <Users className="h-6 w-6 text-primary-foreground" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-chart-2 text-sm font-medium uppercase tracking-wide">High Quality</p>
                  <p className="text-2xl sm:text-3xl font-bold text-foreground">
                    {leads.filter(lead => (lead.leadScore || lead.qualityScore || 0) >= 80).length}
                  </p>
                  <p className="text-muted-foreground text-sm mt-1">Score 80+</p>
                </div>
                <div className="bg-chart-2 p-3 rounded-lg">
                  <Star className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-chart-4 text-sm font-medium uppercase tracking-wide">Urgent Hiring</p>
                  <p className="text-2xl sm:text-3xl font-bold text-foreground">
                    {leads.filter(lead => lead.hiringUrgency === 'urgent' || lead.hiringUrgency === 'high').length}
                  </p>
                  <p className="text-muted-foreground text-sm mt-1">Need attention</p>
                </div>
                <div className="bg-chart-4 p-3 rounded-lg">
                  <Zap className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card border-border shadow-lg hover:shadow-xl transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-chart-1 text-sm font-medium uppercase tracking-wide">Avg Score</p>
                  <p className="text-2xl sm:text-3xl font-bold text-foreground">
                    {leads.length > 0 ? Math.round(leads.reduce((sum, lead) => sum + (lead.leadScore || lead.qualityScore || 0), 0) / leads.length) : 0}
                  </p>
                  <p className="text-muted-foreground text-sm mt-1">Lead quality</p>
                </div>
                <div className="bg-chart-1 p-3 rounded-lg">
                  <TrendingUp className="h-6 w-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lead Deduplication Manager */}
        <LeadDeduplicationManager />

        {/* Usage Monitoring Alerts */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-foreground">Usage & Alerts</h3>
          <TenantUsageMonitoringDashboard />
        </div>

        {/* AI Recommendations */}
        <AIRecommendationsPanel
          selectedLeadIds={selectedLeads}
          onRecommendationAction={(leadId, action) => {
            console.log(`Implementing ${action} for lead ${leadId}`)
            // Could trigger specific actions like email templates, scheduling, etc.
          }}
        />

        {/* Modern Filters Section */}
        <Card className="bg-card border-border shadow-lg">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-primary" />
              <CardTitle className="text-foreground">Advanced Filters</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search Bar - Full Width */}
            <div className="w-full">
              <Label htmlFor="search" className="text-foreground font-medium">Search Leads</Label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by company, contact, email, location, or keywords..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-12 h-12"
                />
              </div>
            </div>

            {/* Filter Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
              <div className="space-y-2">
                <Label className="text-foreground font-medium">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-11">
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
                <Label className="text-foreground font-medium">Priority</Label>
                <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                  <SelectTrigger className="h-11">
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
                <Label className="text-foreground font-medium">Industry</Label>
                <Select value={industryFilter} onValueChange={setIndustryFilter}>
                  <SelectTrigger className="h-11">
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
              <div className="space-y-2">
                <Label className="text-foreground font-medium">Platform</Label>
                <Select value={platformFilter} onValueChange={setPlatformFilter}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Platforms</SelectItem>
                  <SelectItem value="reddit">Reddit</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                  <SelectItem value="naukri">Naukri</SelectItem>
                  <SelectItem value="github">GitHub</SelectItem>
                  <SelectItem value="stackoverflow">Stack Overflow</SelectItem>
                  <SelectItem value="indeed">Indeed</SelectItem>
                  <SelectItem value="glassdoor">Glassdoor</SelectItem>
                  <SelectItem value="angellist">AngelList</SelectItem>
                  <SelectItem value="twitter">Twitter</SelectItem>
                </SelectContent>
              </Select>
            </div>
              <div className="space-y-2">
                <Label className="text-foreground font-medium">Time Period</Label>
                <Select value={timeFilter} onValueChange={setTimeFilter}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="quarter">This Quarter</SelectItem>
                </SelectContent>
              </Select>
            </div>
              <div className="space-y-2">
                <Label className="text-foreground font-medium">Urgency</Label>
                <Select value={hiringUrgencyFilter} onValueChange={setHiringUrgencyFilter}>
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Urgency</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
              <div className="space-y-2">
                <Label className="text-foreground font-medium">Actions</Label>
                <Button
                  variant="default"
                  onClick={() => {
                    const selectedLeadIds = leads.map(lead => lead.id)
                    if (selectedLeadIds.length > 0) {
                      handleAIScoring(selectedLeadIds.slice(0, 10))
                    }
                  }}
                  disabled={leads.length === 0}
                  className="h-11"
                >
                  <Brain className="h-4 w-4 mr-2" />
                  AI Score All
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Modern Leads Table */}
        <Card className="bg-card border-border shadow-xl overflow-hidden">
          <CardHeader className="bg-muted/50 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl text-foreground flex items-center gap-2">
                  <Building className="h-5 w-5 text-primary" />
                  Leads Database ({leads.length})
                </CardTitle>
                <CardDescription className="text-muted-foreground mt-1">Manage your pipeline and track lead progress</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {leads.filter(lead => lead.status === 'new').length} New
                </Badge>
                <Badge variant="secondary">
                  {leads.filter(lead => lead.status === 'qualified').length} Qualified
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6">
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <div className="h-12 w-12 bg-gray-200 rounded-lg animate-pulse"></div>
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-200 rounded animate-pulse w-1/3"></div>
                        <div className="h-3 bg-gray-100 rounded animate-pulse w-1/4"></div>
                      </div>
                      <div className="h-8 w-20 bg-gray-200 rounded animate-pulse"></div>
                    </div>
                  ))}
                </div>
              </div>
            ) : leads.length === 0 ? (
              <div className="text-center py-16">
                <div className="bg-muted rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                  <Building className="h-12 w-12 text-muted-foreground" />
                </div>
                <p className="text-xl font-semibold text-foreground mb-2">No leads found</p>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">Get started by adding your first lead or discover new prospects from our integrated sources</p>
                <div className="flex gap-3 justify-center">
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
              <div className="overflow-x-auto">
                {/* Bulk Actions Bar */}
                {selectedLeads.length > 0 && (
                  <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-4 flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <span className="text-sm font-medium text-primary">
                        {selectedLeads.length} lead{selectedLeads.length > 1 ? 's' : ''} selected
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleBulkShare}
                        className="flex items-center space-x-2"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>Share Selected</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedLeads([])}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
                <Table className="min-w-full">
                  <TableHeader>
                    <TableRow className="bg-muted/50 border-b border-border">
                      <TableHead className="w-[50px] text-foreground font-semibold px-6 py-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleSelectAll}
                          className="h-8 w-8 p-0"
                        >
                          {selectedLeads.length === leads.length && leads.length > 0 ? (
                            <CheckSquare className="h-4 w-4" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </Button>
                      </TableHead>
                      <TableHead className="w-[280px] text-foreground font-semibold px-6 py-4">Company Information</TableHead>
                      <TableHead className="w-[220px] text-foreground font-semibold px-6 py-4">Contact Details</TableHead>
                      <TableHead className="text-foreground font-semibold px-6 py-4">Status & Priority</TableHead>
                      <TableHead className="text-foreground font-semibold px-6 py-4">Lead Intelligence</TableHead>
                      <TableHead className="text-foreground font-semibold px-6 py-4">Source & Platform</TableHead>
                      <TableHead className="text-foreground font-semibold px-6 py-4">Hiring Signals</TableHead>
                      <TableHead className="text-foreground font-semibold px-6 py-4">Performance</TableHead>
                      <TableHead className="w-[140px] text-foreground font-semibold px-6 py-4">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead) => (
                      <React.Fragment key={lead.id}>
                        <TableRow className="hover:bg-muted/50 border-b border-border transition-all duration-200">
                          <TableCell className="px-6 py-5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSelectLead(lead.id)}
                              className="h-8 w-8 p-0"
                            >
                              {selectedLeads.includes(lead.id) ? (
                                <CheckSquare className="h-4 w-4 text-primary" />
                              ) : (
                                <Square className="h-4 w-4" />
                              )}
                            </Button>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="flex items-start space-x-4">
                              <div className="flex-shrink-0">
                                <div className="h-12 w-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">
                                  {lead.companyName.charAt(0).toUpperCase()}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center space-x-2">
                                  <h3 className="text-lg font-semibold text-gray-900 truncate">{lead.companyName}</h3>
                                  {(lead as any)?.isSharedWithMe && (
                                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 flex items-center gap-1">
                                      <Users2 className="h-3 w-3" />
                                      Shared by {(lead as any)?.sharedByName}
                                    </Badge>
                                  )}
                                  {lead.companyWebsite && (
                                    <Button variant="ghost" size="sm" asChild className="h-6 w-6 p-0">
                                      <a href={lead.companyWebsite} target="_blank" rel="noopener noreferrer">
                                        <ExternalLink className="h-3 w-3 text-gray-400" />
                                      </a>
                                    </Button>
                                  )}
                                </div>
                                <div className="mt-1 flex items-center space-x-4 text-sm text-gray-600">
                                  <div className="flex items-center">
                                    <Users className="h-4 w-4 mr-1 text-gray-400" />
                                    <span>{lead.companySize || 'Unknown size'}</span>
                                  </div>
                                  <div className="flex items-center">
                                    <MapPin className="h-4 w-4 mr-1 text-gray-400" />
                                    <span>{lead.location || 'Unknown'}</span>
                                  </div>
                                </div>
                                {lead.industry && (
                                  <div className="mt-2">
                                    <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
                                      {lead.industry}
                                    </Badge>
                                  </div>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <div className="h-8 w-8 bg-gray-100 rounded-full flex items-center justify-center">
                                  <Users className="h-4 w-4 text-gray-600" />
                                </div>
                                <div>
                                  <p className="font-medium text-gray-900">{lead.contactName || 'No contact'}</p>
                                  <p className="text-sm text-gray-600">{lead.contactTitle || 'No title'}</p>
                                </div>
                              </div>
                              {lead.contactEmail && (
                                <div className="flex items-center space-x-1 text-xs">
                                  <Mail className="h-3 w-3 text-gray-400" />
                                  <span className="text-gray-600 truncate max-w-[160px]">{lead.contactEmail}</span>
                                </div>
                              )}
                              {lead.contactPhone && (
                                <div className="flex items-center space-x-1 text-xs">
                                  <Phone className="h-3 w-3 text-gray-400" />
                                  <span className="text-gray-600">{lead.contactPhone}</span>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="space-y-3">
                              <div className="flex flex-col space-y-2">
                                <Badge className={`${getStatusColor(lead.status)} font-medium`}>
                                  {lead.status.replace('_', ' ').toUpperCase()}
                                </Badge>
                                {(lead.priority || lead.hiringUrgency) && (
                                  <Badge className={`${getPriorityColor(lead.priority || lead.hiringUrgency || 'medium')} text-xs`}>
                                    {(lead.priority || lead.hiringUrgency || 'medium').toUpperCase()}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center text-xs text-gray-500">
                                <Clock className="h-3 w-3 mr-1" />
                                {formatTimeAgo(lead.createdAt)}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="space-y-3">
                              <div className="flex items-center space-x-3">
                                <div className="text-center">
                                  <div className={`text-2xl font-bold ${getQualityScoreColor(lead.leadScore || lead.qualityScore)}`}>
                                    {lead.leadScore || lead.qualityScore || 0}
                                  </div>
                                  <div className="text-xs text-gray-500">Score</div>
                                </div>
                                {(lead.leadScore || lead.qualityScore) && (lead.leadScore || lead.qualityScore)! >= 80 && (
                                  <div className="flex items-center justify-center w-6 h-6 bg-yellow-100 rounded-full">
                                    <Star className="h-3 w-3 text-yellow-600" />
                                  </div>
                                )}
                              </div>
                              <div className="grid grid-cols-1 gap-1 text-xs">
                                <div className="flex justify-between">
                                  <span className="text-gray-500">Confidence:</span>
                                  <span className="font-medium text-gray-700">{lead.confidence || 0}%</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-gray-500">Match:</span>
                                  <span className="font-medium text-gray-700">{lead.matchScore || 0}%</span>
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="space-y-3">
                              {lead.platform && (
                                <div className="flex items-center space-x-2">
                                  <div className="h-8 w-8 bg-gray-100 rounded-lg flex items-center justify-center">
                                    <span className="text-lg">{getPlatformIcon(lead.platform)}</span>
                                  </div>
                                  <div>
                                    <p className="font-medium text-gray-900 capitalize">{lead.platform}</p>
                                    <p className="text-xs text-gray-500">Primary source</p>
                                  </div>
                                </div>
                              )}
                              {lead.sourcePlatforms && lead.sourcePlatforms.length > 0 && (
                                <div className="space-y-1">
                                  <p className="text-xs text-gray-500 font-medium">All Sources:</p>
                                  <div className="flex flex-wrap gap-1">
                                    {lead.sourcePlatforms.slice(0, 2).map((platform, idx) => (
                                      <Badge key={idx} variant="outline" className="text-xs bg-gray-50 text-gray-700 border-gray-200">
                                        {getPlatformIcon(platform)} {platform}
                                      </Badge>
                                    ))}
                                    {lead.sourcePlatforms.length > 2 && (
                                      <Badge variant="outline" className="text-xs bg-gray-50 text-gray-700 border-gray-200">
                                        +{lead.sourcePlatforms.length - 2}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="space-y-3">
                              {(lead.postCount && lead.postCount > 0) && (
                                <div className="flex items-center space-x-2">
                                  <div className="h-8 w-8 bg-green-100 rounded-lg flex items-center justify-center">
                                    <Hash className="h-4 w-4 text-green-600" />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-green-700">{lead.postCount} posts</p>
                                    <p className="text-xs text-gray-500">Hiring activity</p>
                                  </div>
                                </div>
                              )}
                              {lead.hiringKeywords && lead.hiringKeywords.length > 0 && (
                                <div className="space-y-1">
                                  <p className="text-xs text-gray-500 font-medium">Keywords:</p>
                                  <div className="flex flex-wrap gap-1">
                                    {lead.hiringKeywords.slice(0, 2).map((keyword, idx) => (
                                      <Badge key={idx} variant="secondary" className="text-xs bg-blue-50 text-blue-700">
                                        {keyword}
                                      </Badge>
                                    ))}
                                    {lead.hiringKeywords.length > 2 && (
                                      <Badge variant="secondary" className="text-xs bg-blue-50 text-blue-700">
                                        +{lead.hiringKeywords.length - 2}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              )}
                              {lead.hiringUrgency && (
                                <Badge className={`${getHiringUrgencyColor(lead.hiringUrgency)} text-xs font-medium`}>
                                  {lead.hiringUrgency.toUpperCase()}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 gap-2">
                                <div className="flex items-center space-x-2">
                                  <div className="h-8 w-8 bg-orange-100 rounded-lg flex items-center justify-center">
                                    <TrendingUp className="h-4 w-4 text-orange-600" />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-orange-700">{lead.engagementScore || 0}</p>
                                    <p className="text-xs text-gray-500">Engagement</p>
                                  </div>
                                </div>
                                <div className="text-xs space-y-1">
                                  <div className="flex justify-between">
                                    <span className="text-gray-500">Activities:</span>
                                    <span className="font-medium text-gray-700">{lead.totalActivities || 0}</span>
                                  </div>
                                  {lead.lastActivityDate && (
                                    <div className="flex justify-between">
                                      <span className="text-gray-500">Last:</span>
                                      <span className="font-medium text-gray-700">{formatTimeAgo(lead.lastActivityDate)}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="px-6 py-5">
                            <div className="flex items-center space-x-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedLead(lead)
                                  setIsViewDialogOpen(true)
                                  fetchHiringPosts(lead.id)
                                }}
                                className="h-8 w-8 p-0"
                              >
                                <Eye className="h-4 w-4 text-primary" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSendEmail(lead.id)}
                                className="h-8 w-8 p-0"
                              >
                                <Mail className="h-4 w-4 text-chart-2" />
                              </Button>
                              <LeadSharingModal
                                leadId={lead.id}
                                leadCompanyName={lead.companyName}
                                trigger={
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0"
                                  >
                                    <Share2 className="h-4 w-4 text-blue-600" />
                                  </Button>
                                }
                              />
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setLeadToDelete(lead)
                                  setIsDeleteDialogOpen(true)
                                }}
                                className="h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (expandedLeadId === lead.id) {
                                    setExpandedLeadId(null)
                                  } else {
                                    setExpandedLeadId(lead.id)
                                    fetchHiringPosts(lead.id)
                                  }
                                }}
                                className="h-8 w-8 p-0"
                              >
                                {expandedLeadId === lead.id ? (
                                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                )}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        {expandedLeadId === lead.id && (
                          <TableRow>
                            <TableCell colSpan={8} className="bg-muted/30 border-t border-border">
                            <div className="p-8 space-y-8">
                              {/* Modern Stats Cards */}
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-card border-border rounded-xl p-4 text-center border">
                                  <div className="text-2xl sm:text-3xl font-bold text-primary">{lead.leadScore || lead.qualityScore || 0}</div>
                                  <div className="text-sm font-medium text-foreground mt-1">Lead Score</div>
                                  <div className="text-xs text-muted-foreground mt-1">Quality rating</div>
                                </div>
                                <div className="bg-card border-border rounded-xl p-4 text-center border">
                                  <div className="text-2xl sm:text-3xl font-bold text-chart-2">{lead.engagementScore || 0}</div>
                                  <div className="text-sm font-medium text-foreground mt-1">Engagement</div>
                                  <div className="text-xs text-muted-foreground mt-1">Activity level</div>
                                </div>
                                <div className="bg-card border-border rounded-xl p-4 text-center border">
                                  <div className="text-2xl sm:text-3xl font-bold text-chart-4">{lead.postCount || 0}</div>
                                  <div className="text-sm font-medium text-foreground mt-1">Posts Found</div>
                                  <div className="text-xs text-muted-foreground mt-1">Hiring signals</div>
                                </div>
                                <div className="bg-card border-border rounded-xl p-4 text-center border">
                                  <div className="text-2xl sm:text-3xl font-bold text-chart-1">{lead.confidence || 0}%</div>
                                  <div className="text-sm font-medium text-foreground mt-1">Confidence</div>
                                  <div className="text-xs text-muted-foreground mt-1">AI certainty</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Company Information Card */}
                                <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
                                  <h4 className="text-lg font-semibold flex items-center gap-2 text-gray-900 mb-4">
                                    <div className="h-8 w-8 bg-blue-100 rounded-lg flex items-center justify-center">
                                      <Building className="h-4 w-4 text-blue-600" />
                                    </div>
                                    Company Information
                                  </h4>
                                  <div className="space-y-4">
                                    <div className="space-y-3">
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Company:</span>
                                        <span className="font-semibold text-gray-900">{lead.companyName}</span>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Website:</span>
                                        <div className="font-medium">
                                          {lead.companyWebsite ? (
                                            <a
                                              href={lead.companyWebsite}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1"
                                            >
                                              <Globe className="h-3 w-3" />
                                              Visit site
                                            </a>
                                          ) : 'Not available'}
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Industry:</span>
                                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                                          {lead.industry || 'Unknown'}
                                        </Badge>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Size:</span>
                                        <span className="font-medium text-gray-900">{lead.companySize || 'Unknown'}</span>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Location:</span>
                                        <div className="flex items-center gap-1 font-medium text-gray-900">
                                          <MapPin className="h-3 w-3 text-gray-500" />
                                          {lead.location || 'Unknown'}
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between py-2">
                                        <span className="text-gray-600 font-medium">Status:</span>
                                        <Badge className={getStatusColor(lead.status)}>
                                          {lead.status.replace('_', ' ').toUpperCase()}
                                        </Badge>
                                      </div>
                                    </div>
                                    {lead.companyDescription && (
                                      <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                                        <span className="text-gray-600 text-sm font-medium">Description:</span>
                                        <p className="text-sm mt-1 text-gray-700 leading-relaxed">{lead.companyDescription}</p>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Contact & Lead Intelligence Card */}
                                <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
                                  <h4 className="text-lg font-semibold flex items-center gap-2 text-gray-900 mb-4">
                                    <div className="h-8 w-8 bg-green-100 rounded-lg flex items-center justify-center">
                                      <Users className="h-4 w-4 text-green-600" />
                                    </div>
                                    Contact & Intelligence
                                  </h4>
                                  <div className="space-y-4">
                                    <div className="space-y-3">
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Contact Name:</span>
                                        <span className="font-semibold text-gray-900">{lead.contactName || 'Not available'}</span>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Title:</span>
                                        <span className="font-medium text-gray-900">{lead.contactTitle || 'Not available'}</span>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Email:</span>
                                        <div className="font-medium">
                                          {lead.contactEmail ? (
                                            <a href={`mailto:${lead.contactEmail}`} className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1">
                                              <Mail className="h-3 w-3" />
                                              {lead.contactEmail}
                                            </a>
                                          ) : 'Not available'}
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                                        <span className="text-gray-600 font-medium">Phone:</span>
                                        <div className="font-medium">
                                          {lead.contactPhone ? (
                                            <a href={`tel:${lead.contactPhone}`} className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1">
                                              <Phone className="h-3 w-3" />
                                              {lead.contactPhone}
                                            </a>
                                          ) : 'Not available'}
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between py-2">
                                        <span className="text-gray-600 font-medium">LinkedIn:</span>
                                        <div className="font-medium">
                                          {lead.contactLinkedin ? (
                                            <a
                                              href={lead.contactLinkedin}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1"
                                            >
                                              <Link2 className="h-3 w-3" />
                                              View Profile
                                            </a>
                                          ) : 'Not available'}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Source Platforms & Keywords */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
                                  <h4 className="text-lg font-semibold flex items-center gap-2 text-gray-900 mb-4">
                                    <div className="h-8 w-8 bg-purple-100 rounded-lg flex items-center justify-center">
                                      <Hash className="h-4 w-4 text-purple-600" />
                                    </div>
                                    Source Platforms
                                  </h4>
                                  <div className="space-y-4">
                                    {lead.platform && (
                                      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                                        <span className="text-2xl">{getPlatformIcon(lead.platform)}</span>
                                        <div>
                                          <p className="font-semibold text-gray-900 capitalize">{lead.platform}</p>
                                          <p className="text-sm text-gray-600">Primary source</p>
                                        </div>
                                      </div>
                                    )}
                                    {lead.sourcePlatforms && lead.sourcePlatforms.length > 0 && (
                                      <div>
                                        <p className="text-sm font-medium text-gray-700 mb-2">All detected sources:</p>
                                        <div className="flex flex-wrap gap-2">
                                          {lead.sourcePlatforms.map((platform, idx) => (
                                            <Badge key={idx} variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                                              {getPlatformIcon(platform)} {platform}
                                            </Badge>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
                                  <h4 className="text-lg font-semibold flex items-center gap-2 text-gray-900 mb-4">
                                    <div className="h-8 w-8 bg-orange-100 rounded-lg flex items-center justify-center">
                                      <Tag className="h-4 w-4 text-orange-600" />
                                    </div>
                                    Hiring Intelligence
                                  </h4>
                                  <div className="space-y-4">
                                    {lead.hiringKeywords && lead.hiringKeywords.length > 0 ? (
                                      <div>
                                        <p className="text-sm font-medium text-gray-700 mb-2">Detected keywords:</p>
                                        <div className="flex flex-wrap gap-2">
                                          {lead.hiringKeywords.map((keyword, idx) => (
                                            <Badge key={idx} variant="secondary" className="bg-orange-50 text-orange-700">
                                              {keyword}
                                            </Badge>
                                          ))}
                                        </div>
                                      </div>
                                    ) : (
                                      <p className="text-sm text-gray-500">No hiring keywords detected</p>
                                    )}

                                    <div className="grid grid-cols-2 gap-4 mt-4">
                                      <div className="text-center p-3 bg-gray-50 rounded-lg">
                                        <div className="text-2xl font-bold text-gray-900">{lead.postCount || 0}</div>
                                        <div className="text-sm text-gray-600">Posts found</div>
                                      </div>
                                      <div className="text-center p-3 bg-gray-50 rounded-lg">
                                        <div className="text-2xl font-bold text-gray-900">{lead.totalActivities || 0}</div>
                                        <div className="text-sm text-gray-600">Activities</div>
                                      </div>
                                    </div>

                                    {lead.hiringUrgency && (
                                      <div className="mt-4">
                                        <p className="text-sm font-medium text-gray-700 mb-2">Hiring urgency:</p>
                                        <Badge className={`${getHiringUrgencyColor(lead.hiringUrgency)} text-sm font-medium px-3 py-1`}>
                                          {lead.hiringUrgency.toUpperCase()}
                                        </Badge>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>


                              {/* Hiring Posts Section */}
                              <div className="bg-card rounded-2xl p-6 shadow-lg border border-border">
                                <h4 className="text-lg font-semibold mb-4 flex items-center gap-2 text-foreground">
                                  <div className="h-8 w-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
                                    <Hash className="h-4 w-4" />
                                  </div>
                                  Related Hiring Posts ({hiringPosts.length})
                                </h4>
                                {loadingHiringPosts ? (
                                  <div className="flex items-center justify-center py-8">
                                    <div className="flex items-center gap-3 text-muted-foreground">
                                      <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                      <span>Loading hiring posts...</span>
                                    </div>
                                  </div>
                                ) : hiringPosts.length > 0 ? (
                                  <div className="space-y-4">
                                    {hiringPosts.map((post) => (
                                      <div key={post.id} className="border border-border rounded-xl p-4 bg-muted/30 hover:shadow-md transition-shadow">
                                    <div className="flex items-start justify-between mb-2">
                                      <div className="flex items-center gap-2">
                                        <span>{getPlatformIcon(post.platform)}</span>
                                        <span className="font-medium">{post.postTitle || 'Untitled Post'}</span>
                                        {post.confidenceScore && (
                                          <Badge variant="outline" className="text-xs">
                                            {Math.round(post.confidenceScore * 100)}% confidence
                                          </Badge>
                                        )}
                                      </div>
                                      {post.postUrl && (
                                        <Button variant="ghost" size="sm" asChild>
                                          <a href={post.postUrl} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="h-3 w-3" />
                                          </a>
                                        </Button>
                                      )}
                                    </div>
                                    {post.postContent && (
                                      <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                                        {post.postContent.substring(0, 200)}...
                                      </p>
                                    )}
                                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                      {post.postedDate && (
                                        <span className="flex items-center gap-1">
                                          <Clock className="h-3 w-3" />
                                          {formatTimeAgo(post.postedDate)}
                                        </span>
                                      )}
                                      {post.techStack && post.techStack.length > 0 && (
                                        <span className="flex items-center gap-1">
                                          <Target className="h-3 w-3" />
                                          {post.techStack.slice(0, 3).join(', ')}
                                          {post.techStack.length > 3 && ` +${post.techStack.length - 3} more`}
                                        </span>
                                      )}
                                      {post.engagementMetrics && (
                                        <div className="flex items-center gap-2">
                                          {post.engagementMetrics.upvotes && (
                                            <span className="flex items-center gap-1">
                                              <ThumbsUp className="h-3 w-3" />
                                              {post.engagementMetrics.upvotes}
                                            </span>
                                          )}
                                          {post.engagementMetrics.comments && (
                                            <span className="flex items-center gap-1">
                                              <MessageSquare className="h-3 w-3" />
                                              {post.engagementMetrics.comments}
                                            </span>
                                          )}
                                          {post.engagementMetrics.views && (
                                            <span className="flex items-center gap-1">
                                              <Eye className="h-3 w-3" />
                                              {post.engagementMetrics.views}
                                            </span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                                ) : (
                                  <div className="text-center py-12">
                                    <div className="bg-muted rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                                      <Hash className="h-8 w-8 text-muted-foreground" />
                                    </div>
                                    <p className="text-foreground font-medium">No hiring posts found</p>
                                    <p className="text-muted-foreground text-sm mt-1">This lead doesn't have any associated hiring posts yet</p>
                                  </div>
                                )}
                              </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                  </React.Fragment>
                ))}
                  </TableBody>
                </Table>
              </div>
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
                <TabsTrigger value="hiring">Hiring Posts</TabsTrigger>
                <TabsTrigger value="activities">Activities</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                      <CardTitle className="text-lg">Hiring Intelligence</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Primary Platform:</span>
                        <span className="flex items-center gap-1">
                          {selectedLead.platform && getPlatformIcon(selectedLead.platform)}
                          {selectedLead.platform || 'Unknown'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Hiring Posts:</span>
                        <span>{selectedLead.postCount || 0} posts</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Urgency:</span>
                        {selectedLead.hiringUrgency ? (
                          <Badge className={getHiringUrgencyColor(selectedLead.hiringUrgency)}>
                            {selectedLead.hiringUrgency}
                          </Badge>
                        ) : (
                          <span>Unknown</span>
                        )}
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Engagement Score:</span>
                        <span className="font-medium">{selectedLead.engagementScore || 0}</span>
                      </div>
                      {selectedLead.sourcePlatforms && selectedLead.sourcePlatforms.length > 0 && (
                        <div>
                          <span className="text-muted-foreground text-sm">Source Platforms:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {selectedLead.sourcePlatforms.map((platform, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {getPlatformIcon(platform)} {platform}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      {selectedLead.hiringKeywords && selectedLead.hiringKeywords.length > 0 && (
                        <div>
                          <span className="text-muted-foreground text-sm">Hiring Keywords:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {selectedLead.hiringKeywords.slice(0, 5).map((keyword, idx) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {keyword}
                              </Badge>
                            ))}
                            {selectedLead.hiringKeywords.length > 5 && (
                              <Badge variant="secondary" className="text-xs">
                                +{selectedLead.hiringKeywords.length - 5} more
                              </Badge>
                            )}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Lead Status & Performance</CardTitle>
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
                        <span className="text-muted-foreground">Lead Score:</span>
                        <span className={`font-bold ${getQualityScoreColor(selectedLead.leadScore || selectedLead.qualityScore)}`}>
                          {selectedLead.leadScore || selectedLead.qualityScore || 0}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Confidence:</span>
                        <span className="font-medium">{selectedLead.confidence || 0}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created:</span>
                        <span>{formatTimeAgo(selectedLead.createdAt)}</span>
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
                    {(selectedLead.qualityScore || selectedLead.leadScore) ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="text-center">
                            <div className={`text-2xl font-bold ${getQualityScoreColor(selectedLead.leadScore || selectedLead.qualityScore)}`}>
                              {selectedLead.leadScore || selectedLead.qualityScore}%
                            </div>
                            <p className="text-sm text-muted-foreground">Lead Score</p>
                          </div>
                          <div className="text-center">
                            <div className={`text-2xl font-bold ${getQualityScoreColor(selectedLead.matchScore)}`}>
                              {selectedLead.matchScore || 0}%
                            </div>
                            <p className="text-sm text-muted-foreground">Match Score</p>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">
                              {selectedLead.confidence || 0}%
                            </div>
                            <p className="text-sm text-muted-foreground">Confidence</p>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-green-600">
                              {selectedLead.engagementScore || 0}
                            </div>
                            <p className="text-sm text-muted-foreground">Engagement</p>
                          </div>
                        </div>
                        {selectedLead.budgetEstimate && (
                          <div className="text-center">
                            <div className="text-lg font-medium">Estimated Budget: {selectedLead.budgetEstimate}</div>
                          </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                          <div>
                            <h5 className="font-medium mb-2">Hiring Indicators</h5>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span>Posts Found:</span>
                                <span className="font-medium">{selectedLead.postCount || 0}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Urgency Level:</span>
                                {selectedLead.hiringUrgency ? (
                                  <Badge className={getHiringUrgencyColor(selectedLead.hiringUrgency)}>
                                    {selectedLead.hiringUrgency}
                                  </Badge>
                                ) : (
                                  <span>Unknown</span>
                                )}
                              </div>
                              <div className="flex justify-between">
                                <span>Platforms Active:</span>
                                <span className="font-medium">{selectedLead.sourcePlatforms?.length || 0}</span>
                              </div>
                            </div>
                          </div>
                          <div>
                            <h5 className="font-medium mb-2">Performance Metrics</h5>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span>Quality Score:</span>
                                <span className={`font-medium ${getQualityScoreColor(selectedLead.qualityScore)}`}>
                                  {selectedLead.qualityScore || 0}%
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Hiring Likelihood:</span>
                                <span className="font-medium text-purple-600">
                                  {Math.round((selectedLead.hiringLikelihood || 0) * 100)}%
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Keywords Found:</span>
                                <span className="font-medium">{selectedLead.hiringKeywords?.length || 0}</span>
                              </div>
                            </div>
                          </div>
                        </div>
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

              <TabsContent value="hiring" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Hash className="h-5 w-5" />
                      Hiring Posts ({hiringPosts.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {loadingHiringPosts ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <div className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          Loading hiring posts...
                        </div>
                      </div>
                    ) : hiringPosts.length > 0 ? (
                      <div className="space-y-4">
                        {hiringPosts.map((post) => (
                          <div key={post.id} className="border rounded-lg p-4 space-y-3">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-lg">{getPlatformIcon(post.platform)}</span>
                                <div>
                                  <h5 className="font-medium">{post.postTitle || 'Untitled Post'}</h5>
                                  <p className="text-sm text-muted-foreground capitalize">{post.platform}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {post.confidenceScore && (
                                  <Badge variant="outline">
                                    {Math.round(post.confidenceScore * 100)}% confidence
                                  </Badge>
                                )}
                                {post.postUrl && (
                                  <Button variant="ghost" size="sm" asChild>
                                    <a href={post.postUrl} target="_blank" rel="noopener noreferrer">
                                      <ExternalLink className="h-4 w-4" />
                                    </a>
                                  </Button>
                                )}
                              </div>
                            </div>

                            {post.postContent && (
                              <p className="text-sm text-muted-foreground bg-muted/30 p-3 rounded">
                                {post.postContent.length > 300
                                  ? `${post.postContent.substring(0, 300)}...`
                                  : post.postContent
                                }
                              </p>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                              <div className="space-y-2">
                                {post.postedDate && (
                                  <div className="flex items-center gap-2">
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                    <span>Posted {formatTimeAgo(post.postedDate)}</span>
                                  </div>
                                )}
                                {post.techStack && post.techStack.length > 0 && (
                                  <div className="flex items-start gap-2">
                                    <Target className="h-4 w-4 text-muted-foreground mt-0.5" />
                                    <div className="flex flex-wrap gap-1">
                                      {post.techStack.map((tech, idx) => (
                                        <Badge key={idx} variant="secondary" className="text-xs">
                                          {tech}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {post.engagementMetrics && (
                                <div className="space-y-2">
                                  <div className="flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                                    <span className="font-medium">Engagement</span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 text-xs">
                                    {post.engagementMetrics.upvotes && (
                                      <div className="flex items-center gap-1">
                                        <ThumbsUp className="h-3 w-3" />
                                        {post.engagementMetrics.upvotes} upvotes
                                      </div>
                                    )}
                                    {post.engagementMetrics.comments && (
                                      <div className="flex items-center gap-1">
                                        <MessageSquare className="h-3 w-3" />
                                        {post.engagementMetrics.comments} comments
                                      </div>
                                    )}
                                    {post.engagementMetrics.views && (
                                      <div className="flex items-center gap-1">
                                        <Eye className="h-3 w-3" />
                                        {post.engagementMetrics.views} views
                                      </div>
                                    )}
                                    {post.engagementMetrics.applications && (
                                      <div className="flex items-center gap-1">
                                        <Users className="h-3 w-3" />
                                        {post.engagementMetrics.applications} applications
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <Hash className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-lg font-medium">No hiring posts found</p>
                        <p className="text-muted-foreground">This lead doesn't have any associated hiring posts yet</p>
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

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              Delete Lead
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {leadToDelete?.companyName}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteLead}>
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Lead
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  )
}