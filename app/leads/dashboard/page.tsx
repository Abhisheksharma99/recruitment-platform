'use client'

import { useEffect, useState } from 'react'
import { FeatureGate } from '@/components/subscription/feature-gate'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  BarChart3,
  TrendingUp,
  Users,
  Target,
  Mail,
  Phone,
  Calendar,
  DollarSign,
  Activity,
  Search,
  Zap,
  Eye,
  Globe,
  MapPin,
  Building,
  ExternalLink
} from 'lucide-react'

interface LeadStats {
  totalLeads: number
  newLeads: number
  qualifiedLeads: number
  contactedLeads: number
  interestedLeads: number
  proposalSentLeads: number
  wonLeads: number
  lostLeads: number
  avgQualityScore: number
  highPriorityLeads: number
  leadsThisMonth: number
  recentlyContacted: number
}

interface RecentActivity {
  id: string
  type: string
  description: string
  leadName: string
  timestamp: string
  outcome?: string
  created_at: string
}

interface TopLead {
  id: string
  companyName: string
  companyWebsite?: string
  companyDescription?: string
  industry: string
  location?: string
  companySize?: string
  contactName?: string
  contactTitle?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedin?: string
  qualityScore: number
  leadScore?: number
  matchScore?: number
  hiringLikelihood?: number
  confidence?: number
  engagementScore?: number
  status: string
  priority?: string
  platform?: string
  postCount?: number
  hiringUrgency?: string
  totalActivities?: number
  lastActivityDate?: string
  createdAt: string
  updatedAt?: string
}

export default function LeadDashboard() {
  const [stats, setStats] = useState<LeadStats | null>(null)
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([])
  const [topLeads, setTopLeads] = useState<TopLead[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLead, setSelectedLead] = useState<TopLead | null>(null)
  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      setLoading(true)

      // Fetch leads data (same as leads management)
      const leadsResponse = await fetch('/api/leads?limit=10&sortBy=quality_score&order=desc')
      if (leadsResponse.ok) {
        const leadsData = await leadsResponse.json()
        setTopLeads(leadsData.leads || [])
      }

      // Fetch recent activities
      const activitiesResponse = await fetch('/api/leads/activities?limit=10')
      if (activitiesResponse.ok) {
        const activitiesData = await activitiesResponse.json()
        setRecentActivities(activitiesData.activities || [])
      }

      // Fetch analytics data
      const analyticsResponse = await fetch('/api/leads/analytics?dateRange=30d')
      if (analyticsResponse.ok) {
        const { analytics } = await analyticsResponse.json()
        if (analytics && analytics.overview) {
          setStats({
            totalLeads: analytics.overview.totalLeads,
            newLeads: analytics.pipeline.new,
            qualifiedLeads: analytics.pipeline.qualified,
            contactedLeads: analytics.pipeline.contacted,
            interestedLeads: analytics.pipeline.interested,
            proposalSentLeads: analytics.pipeline.proposalSent,
            wonLeads: analytics.pipeline.closedWon,
            lostLeads: analytics.pipeline.closedLost,
            avgQualityScore: analytics.overview.avgQualityScore,
            highPriorityLeads: (analytics.urgency?.urgent || 0) + (analytics.urgency?.high || 0),
            leadsThisMonth: analytics.overview.newLeadsThisMonth,
            recentlyContacted: analytics.pipeline.contacted
          })
        }
      }
    } catch (error) {
      console.error('❌ Critical error in dashboard data fetch:', error)
      // Set empty states on error
      setStats(null)
      setRecentActivities([])
      setTopLeads([])
    } finally {
      setLoading(false)
    }
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'email_sent': return <Mail className="h-4 w-4" />
      case 'linkedin_connection': return <Users className="h-4 w-4" />
      case 'phone_call': return <Phone className="h-4 w-4" />
      case 'meeting': return <Calendar className="h-4 w-4" />
      default: return <Activity className="h-4 w-4" />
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

  const handleViewLead = async (leadId: string) => {
    try {
      // Fetch detailed lead information
      const response = await fetch(`/api/leads/${leadId}`)
      if (response.ok) {
        const leadData = await response.json()
        setSelectedLead(leadData.lead)
        setIsLeadModalOpen(true)
      } else {
        console.error('Failed to fetch lead details')
      }
    } catch (error) {
      console.error('Error fetching lead details:', error)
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
          <div className="grid gap-6 md:grid-cols-2">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-96 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <FeatureGate feature="lead_generation">
      <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Lead Generation Dashboard</h1>
          <p className="text-muted-foreground">Monitor and manage your lead generation performance</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.location.href = '/leads/discovery'}>
            <Search className="h-4 w-4 mr-2" />
            Discover Leads
          </Button>
          <Button size="sm" onClick={() => window.location.href = '/leads/automation'}>
            <Target className="h-4 w-4 mr-2" />
            New Campaign
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Leads</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalLeads || 0}</div>
            <p className="text-xs text-muted-foreground">
              {stats?.leadsThisMonth ? `+${stats.leadsThisMonth} this month` : 'No new leads this month'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quality Score</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(stats?.avgQualityScore || 0)}</div>
            <Progress value={stats?.avgQualityScore || 0} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Priority</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.highPriorityLeads || 0}</div>
            <p className="text-xs text-muted-foreground">
              Require immediate attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Won Deals</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.wonLeads || 0}</div>
            <p className="text-xs text-muted-foreground">
              Successfully closed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline Overview */}
      <div className="grid gap-6 md:grid-cols-2 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Lead Pipeline</CardTitle>
            <CardDescription>Current distribution of leads by status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>New Leads</span>
                <span>{stats?.newLeads || 0}</span>
              </div>
              <Progress value={(stats?.newLeads || 0) / (stats?.totalLeads || 1) * 100} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Qualified</span>
                <span>{stats?.qualifiedLeads || 0}</span>
              </div>
              <Progress value={(stats?.qualifiedLeads || 0) / (stats?.totalLeads || 1) * 100} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Contacted</span>
                <span>{stats?.contactedLeads || 0}</span>
              </div>
              <Progress value={(stats?.contactedLeads || 0) / (stats?.totalLeads || 1) * 100} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Interested</span>
                <span>{stats?.interestedLeads || 0}</span>
              </div>
              <Progress value={(stats?.interestedLeads || 0) / (stats?.totalLeads || 1) * 100} className="h-2" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conversion Metrics</CardTitle>
            <CardDescription>Key performance indicators</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm">Qualification Rate</span>
              <div className="text-right">
                <div className="text-2xl font-bold">
                  {stats?.totalLeads ? Math.round(((stats?.qualifiedLeads || 0) / stats.totalLeads) * 100) : 0}%
                </div>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Response Rate</span>
              <div className="text-right">
                <div className="text-2xl font-bold">
                  {stats?.contactedLeads ? Math.round(((stats?.interestedLeads || 0) / stats.contactedLeads) * 100) : 0}%
                </div>
              </div>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Conversion Rate</span>
              <div className="text-right">
                <div className="text-2xl font-bold">
                  {stats?.totalLeads ? Math.round(((stats?.wonLeads || 0) / stats.totalLeads) * 100) : 0}%
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Activity and Top Leads */}
      <Tabs defaultValue="activity" className="space-y-4">
        <TabsList>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
          <TabsTrigger value="top-leads">Top Leads</TabsTrigger>
          <TabsTrigger value="quick-actions">Quick Actions</TabsTrigger>
        </TabsList>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest lead interactions and updates</CardDescription>
            </CardHeader>
            <CardContent>
              {recentActivities.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-sm text-muted-foreground">No recent activities</p>
                  <p className="text-xs text-muted-foreground">Activity will appear here once you start engaging with leads</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recentActivities.map((activity) => (
                    <div key={activity.id} className="flex items-center space-x-4 p-4 border rounded-lg">
                      <div className="flex-shrink-0">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{activity.description || activity.type}</p>
                        <p className="text-sm text-muted-foreground">{activity.leadName || 'Unknown Lead'}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        {activity.outcome && (
                          <Badge variant="secondary" className="text-xs">
                            {activity.outcome}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {new Date(activity.timestamp || activity.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="top-leads">
          <Card>
            <CardHeader>
              <CardTitle>Top Quality Leads</CardTitle>
              <CardDescription>Highest scoring leads requiring attention</CardDescription>
            </CardHeader>
            <CardContent>
              {topLeads.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-sm text-muted-foreground">No leads available</p>
                  <p className="text-xs text-muted-foreground">High-quality leads will appear here once you start generating leads</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {topLeads.map((lead) => (
                  <div key={lead.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div>
                        <p className="font-medium">{lead.companyName}</p>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge className={getStatusColor(lead.status)}>
                            {lead.status}
                          </Badge>
                          <span className="text-sm text-muted-foreground">{lead.industry}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center space-x-4">
                        <div className="text-sm">
                          <div>Quality: {lead.qualityScore || 0}%</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => handleViewLead(lead.id)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="quick-actions">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/leads/discovery'}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Search className="h-5 w-5" />
                  <span>Discover New Leads</span>
                </CardTitle>
                <CardDescription>Find potential clients using AI-powered search</CardDescription>
              </CardHeader>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/leads/automation'}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Mail className="h-5 w-5" />
                  <span>Start Email Campaign</span>
                </CardTitle>
                <CardDescription>Launch targeted outreach to qualified leads</CardDescription>
              </CardHeader>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/leads/management'}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Zap className="h-5 w-5" />
                  <span>AI Lead Scoring</span>
                </CardTitle>
                <CardDescription>Analyze and score your existing leads</CardDescription>
              </CardHeader>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/leads/automation'}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Users className="h-5 w-5" />
                  <span>PhantomBuster Automation</span>
                </CardTitle>
                <CardDescription>Set up automated lead collection</CardDescription>
              </CardHeader>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/leads/analytics'}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="h-5 w-5" />
                  <span>Analytics Report</span>
                </CardTitle>
                <CardDescription>View detailed performance analytics</CardDescription>
              </CardHeader>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = '/leads/sources'}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Target className="h-5 w-5" />
                  <span>Lead Sources</span>
                </CardTitle>
                <CardDescription>Manage your lead generation sources</CardDescription>
              </CardHeader>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Lead Details Modal */}
      <Dialog open={isLeadModalOpen} onOpenChange={setIsLeadModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              {selectedLead?.companyName || 'Lead Details'}
            </DialogTitle>
            <DialogDescription>
              Detailed information about this lead
            </DialogDescription>
          </DialogHeader>

          {selectedLead && (
            <div className="space-y-6">
              {/* Lead Score Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-card border-border rounded-xl p-4 text-center border">
                  <div className="text-2xl sm:text-3xl font-bold text-primary">{selectedLead.leadScore || selectedLead.qualityScore || 0}</div>
                  <div className="text-sm font-medium text-foreground mt-1">Lead Score</div>
                  <div className="text-xs text-muted-foreground mt-1">Quality rating</div>
                </div>
                <div className="bg-card border-border rounded-xl p-4 text-center border">
                  <div className="text-2xl sm:text-3xl font-bold text-chart-2">{selectedLead.engagementScore || 0}</div>
                  <div className="text-sm font-medium text-foreground mt-1">Engagement</div>
                  <div className="text-xs text-muted-foreground mt-1">Activity level</div>
                </div>
                <div className="bg-card border-border rounded-xl p-4 text-center border">
                  <div className="text-2xl sm:text-3xl font-bold text-chart-4">{selectedLead.postCount || 0}</div>
                  <div className="text-sm font-medium text-foreground mt-1">Posts Found</div>
                  <div className="text-xs text-muted-foreground mt-1">Hiring signals</div>
                </div>
                <div className="bg-card border-border rounded-xl p-4 text-center border">
                  <div className="text-2xl sm:text-3xl font-bold text-chart-1">{selectedLead.confidence || 0}%</div>
                  <div className="text-sm font-medium text-foreground mt-1">Confidence</div>
                  <div className="text-xs text-muted-foreground mt-1">AI certainty</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Company Information */}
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
                        <span className="font-semibold text-gray-900">{selectedLead.companyName}</span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">Website:</span>
                        <div className="font-medium">
                          {selectedLead.companyWebsite ? (
                            <a
                              href={selectedLead.companyWebsite}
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
                          {selectedLead.industry || 'Unknown'}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">Size:</span>
                        <span className="font-medium text-gray-900">{selectedLead.companySize || 'Unknown'}</span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">Location:</span>
                        <div className="flex items-center gap-1 font-medium text-gray-900">
                          <MapPin className="h-3 w-3 text-gray-500" />
                          {selectedLead.location || 'Unknown'}
                        </div>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span className="text-gray-600 font-medium">Status:</span>
                        <Badge className={getStatusColor(selectedLead.status)}>
                          {selectedLead.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                    {selectedLead.companyDescription && (
                      <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                        <span className="text-gray-600 text-sm font-medium">Description:</span>
                        <p className="text-sm mt-1 text-gray-700 leading-relaxed">{selectedLead.companyDescription}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Contact Information */}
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
                        <span className="font-semibold text-gray-900">{selectedLead.contactName || 'Not available'}</span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">Title:</span>
                        <span className="font-medium text-gray-900">{selectedLead.contactTitle || 'Not available'}</span>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">Email:</span>
                        <div className="font-medium">
                          {selectedLead.contactEmail ? (
                            <a href={`mailto:${selectedLead.contactEmail}`} className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {selectedLead.contactEmail}
                            </a>
                          ) : 'Not available'}
                        </div>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">Phone:</span>
                        <div className="font-medium">
                          {selectedLead.contactPhone ? (
                            <a href={`tel:${selectedLead.contactPhone}`} className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1">
                              <Phone className="h-3 w-3" />
                              {selectedLead.contactPhone}
                            </a>
                          ) : 'Not available'}
                        </div>
                      </div>
                      <div className="flex items-center justify-between py-2 border-b border-gray-100">
                        <span className="text-gray-600 font-medium">LinkedIn:</span>
                        <div className="font-medium">
                          {selectedLead.contactLinkedin ? (
                            <a href={selectedLead.contactLinkedin} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-1">
                              <ExternalLink className="h-3 w-3" />
                              View Profile
                            </a>
                          ) : 'Not available'}
                        </div>
                      </div>
                      {selectedLead.priority && (
                        <div className="flex items-center justify-between py-2">
                          <span className="text-gray-600 font-medium">Priority:</span>
                          <Badge className={getPriorityColor(selectedLead.priority)}>
                            {selectedLead.priority.toUpperCase()}
                          </Badge>
                        </div>
                      )}
                    </div>

                    {/* Lead Intelligence */}
                    <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                      <h5 className="font-medium text-blue-900 mb-3">Lead Intelligence</h5>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-blue-700 font-medium">Quality Score:</span>
                          <span className="block text-blue-900 font-semibold">{selectedLead.qualityScore || 0}/100</span>
                        </div>
                        <div>
                          <span className="text-blue-700 font-medium">Match Score:</span>
                          <span className="block text-blue-900 font-semibold">{selectedLead.matchScore || 0}%</span>
                        </div>
                        <div>
                          <span className="text-blue-700 font-medium">Activities:</span>
                          <span className="block text-blue-900 font-semibold">{selectedLead.totalActivities || 0}</span>
                        </div>
                        <div>
                          <span className="text-blue-700 font-medium">Last Activity:</span>
                          <span className="block text-blue-900 font-semibold">{formatTimeAgo(selectedLead.lastActivityDate)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </FeatureGate>
  )
}