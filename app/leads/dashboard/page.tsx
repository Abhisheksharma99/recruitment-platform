'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FeatureGate } from '@/components/subscription/feature-gate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  BarChart3,
  Users,
  Target,
  Mail,
  Phone,
  Calendar,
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
  const router = useRouter()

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
      case 'email_sent': return <Mail className="h-3.5 w-3.5" />
      case 'linkedin_connection': return <Users className="h-3.5 w-3.5" />
      case 'phone_call': return <Phone className="h-3.5 w-3.5" />
      case 'meeting': return <Calendar className="h-3.5 w-3.5" />
      default: return <Activity className="h-3.5 w-3.5" />
    }
  }

  const getPriorityTone = (priority: string): StatusTone => {
    switch (priority) {
      case 'high': return 'danger'
      case 'medium': return 'warning'
      case 'low': return 'success'
      case 'urgent': return 'violet'
      default: return 'neutral'
    }
  }

  const getStatusTone = (status: string): StatusTone => {
    switch (status) {
      case 'new': return 'accent'
      case 'qualified': return 'success'
      case 'contacted': return 'warning'
      case 'interested': return 'violet'
      case 'proposal_sent': return 'accent'
      case 'closed_won': return 'success'
      case 'closed_lost': return 'danger'
      default: return 'neutral'
    }
  }

  const formatStatus = (status: string) => status.replace(/_/g, ' ')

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
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-[76px] w-full rounded-lg" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    )
  }

  const pipelineRows = [
    { label: 'New leads', value: stats?.newLeads || 0 },
    { label: 'Qualified', value: stats?.qualifiedLeads || 0 },
    { label: 'Contacted', value: stats?.contactedLeads || 0 },
    { label: 'Interested', value: stats?.interestedLeads || 0 },
  ]

  const conversionRows = [
    {
      label: 'Qualification rate',
      value: stats?.totalLeads ? Math.round(((stats?.qualifiedLeads || 0) / stats.totalLeads) * 100) : 0,
      context: 'qualified of all leads',
    },
    {
      label: 'Response rate',
      value: stats?.contactedLeads ? Math.round(((stats?.interestedLeads || 0) / stats.contactedLeads) * 100) : 0,
      context: 'interested of contacted',
    },
    {
      label: 'Conversion rate',
      value: stats?.totalLeads ? Math.round(((stats?.wonLeads || 0) / stats.totalLeads) * 100) : 0,
      context: 'won of all leads',
    },
  ]

  const quickActions = [
    { icon: Search, title: 'Discover new leads', description: 'Find potential clients using AI-powered search', href: '/leads/discovery' },
    { icon: Mail, title: 'Start email campaign', description: 'Launch targeted outreach to qualified leads', href: '/leads/automation' },
    { icon: Zap, title: 'AI lead scoring', description: 'Analyze and score your existing leads', href: '/leads/analytics' },
    { icon: Users, title: 'PhantomBuster automation', description: 'Set up automated lead collection', href: '/leads/automation' },
    { icon: BarChart3, title: 'Analytics report', description: 'View detailed performance analytics', href: '/leads/analytics' },
    { icon: Target, title: 'Lead sources', description: 'Manage your lead generation sources', href: '/leads/sources' },
  ]

  return (
    <FeatureGate feature="lead_generation">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">Lead generation</h1>
            <p className="text-[13px] text-muted-foreground">Monitor and manage your lead generation performance</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => router.push('/leads/discovery')}>
              <Search className="h-3.5 w-3.5 mr-1.5" />
              Discover leads
            </Button>
            <Button className="h-8 text-[12.5px]" onClick={() => router.push('/leads/automation')}>
              <Target className="h-3.5 w-3.5 mr-1.5" />
              New campaign
            </Button>
          </div>
        </div>

        {/* KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 rounded-lg border bg-card overflow-hidden">
          <div className="px-4 py-3 border-border-subtle border-b border-r lg:border-b-0">
            <div className="table-header-micro text-faint">Total leads</div>
            <div className="text-xl font-semibold mt-0.5">{stats?.totalLeads || 0}</div>
            <div className="text-meta text-muted-foreground">
              {stats?.leadsThisMonth ? `+${stats.leadsThisMonth} this month` : 'No new leads this month'}
            </div>
          </div>
          <div className="px-4 py-3 border-border-subtle border-b lg:border-b-0 lg:border-r">
            <div className="table-header-micro text-faint">Avg quality score</div>
            <div className="text-xl font-semibold mt-0.5">{Math.round(stats?.avgQualityScore || 0)}</div>
            <div className="mt-1.5 h-1 w-full max-w-[120px] rounded-full bg-surface-subtle">
              <div
                className="h-1 rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(0, stats?.avgQualityScore || 0))}%` }}
              />
            </div>
          </div>
          <div className="px-4 py-3 border-border-subtle border-r">
            <div className="table-header-micro text-faint">High priority</div>
            <div className="text-xl font-semibold mt-0.5">{stats?.highPriorityLeads || 0}</div>
            <div className="text-meta text-muted-foreground">Require immediate attention</div>
          </div>
          <div className="px-4 py-3">
            <div className="table-header-micro text-faint">Won deals</div>
            <div className="text-xl font-semibold mt-0.5">{stats?.wonLeads || 0}</div>
            <div className="text-meta text-muted-foreground">Successfully closed</div>
          </div>
        </div>

        {/* Pipeline + conversion */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border bg-card">
            <div className="section-header border-b border-border-subtle px-4 py-2.5">Lead pipeline</div>
            <div className="p-4 space-y-3.5">
              {pipelineRows.map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-[13px] mb-1">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="font-medium tabular-nums">{row.value}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-subtle">
                    <div
                      className="h-1.5 rounded-full bg-primary"
                      style={{ width: `${Math.min(100, (row.value / (stats?.totalLeads || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border bg-card">
            <div className="section-header border-b border-border-subtle px-4 py-2.5">Conversion metrics</div>
            <div className="divide-y divide-border-subtle">
              {conversionRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="text-[13px] font-medium">{row.label}</div>
                    <div className="text-meta text-muted-foreground">{row.context}</div>
                  </div>
                  <div className="text-xl font-semibold tabular-nums">{row.value}%</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Activity and Top Leads */}
        <Tabs defaultValue="activity" className="space-y-3">
          <TabsList>
            <TabsTrigger value="activity">Recent Activity</TabsTrigger>
            <TabsTrigger value="top-leads">Top Leads</TabsTrigger>
            <TabsTrigger value="quick-actions">Quick Actions</TabsTrigger>
          </TabsList>

          <TabsContent value="activity">
            <div className="rounded-lg border bg-card">
              <div className="section-header border-b border-border-subtle px-4 py-2.5">Recent activity</div>
              {recentActivities.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <Activity className="h-8 w-8 text-faint mx-auto mb-3" />
                  <p className="text-[13px] font-medium">No recent activity</p>
                  <p className="text-meta text-muted-foreground mt-0.5 mb-3">
                    Activity will appear here once you start engaging with leads
                  </p>
                  <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => router.push('/leads/discovery')}>
                    Discover leads
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {recentActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium truncate">{activity.description || activity.type}</p>
                        <p className="text-meta text-muted-foreground truncate">{activity.leadName || 'Unknown Lead'}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {activity.outcome && <StatusBadge tone="neutral" label={activity.outcome} />}
                        <span className="text-meta text-faint">
                          {new Date(activity.timestamp || activity.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="top-leads">
            <div className="rounded-lg border bg-card overflow-hidden">
              <div className="section-header border-b border-border-subtle px-4 py-2.5">Top quality leads</div>
              {topLeads.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <Users className="h-8 w-8 text-faint mx-auto mb-3" />
                  <p className="text-[13px] font-medium">No leads yet</p>
                  <p className="text-meta text-muted-foreground mt-0.5 mb-3">
                    High-quality leads will appear here once you start generating leads
                  </p>
                  <Button variant="outline" className="h-8 text-[12.5px]" onClick={() => router.push('/leads/discovery')}>
                    Discover leads
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="bg-surface-subtle">
                        <th className="table-header-micro text-faint text-left px-4 py-2">Company</th>
                        <th className="table-header-micro text-faint text-left px-4 py-2">Status</th>
                        <th className="table-header-micro text-faint text-left px-4 py-2">Quality</th>
                        <th className="table-header-micro text-faint text-left px-4 py-2">Added</th>
                        <th className="px-4 py-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {topLeads.map((lead) => (
                        <tr key={lead.id} className="hover:bg-surface-subtle transition-colors duration-150">
                          <td className="px-4 py-2.5">
                            <div className="text-[13px] font-medium">{lead.companyName}</div>
                            <div className="text-meta text-muted-foreground">{lead.industry}</div>
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge tone={getStatusTone(lead.status)} label={formatStatus(lead.status)} />
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium tabular-nums">{lead.qualityScore || 0}</span>
                              <div className="h-1 w-16 rounded-full bg-surface-subtle">
                                <div
                                  className="h-1 rounded-full bg-primary"
                                  style={{ width: `${Math.min(100, lead.qualityScore || 0)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-meta text-muted-foreground whitespace-nowrap">
                            {new Date(lead.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Button variant="outline" className="h-8 w-8 p-0" onClick={() => handleViewLead(lead.id)}>
                              <Eye className="h-3.5 w-3.5" />
                              <span className="sr-only">View lead</span>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="quick-actions">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((action) => (
                <button
                  key={action.title}
                  type="button"
                  onClick={() => router.push(action.href)}
                  className="flex items-start gap-3 rounded-lg border bg-card p-4 text-left hover:bg-surface-subtle transition-colors duration-150"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <action.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium">{action.title}</div>
                    <div className="text-meta text-muted-foreground">{action.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        {/* Lead Details Modal */}
        <Dialog open={isLeadModalOpen} onOpenChange={setIsLeadModalOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building className="h-4 w-4 text-muted-foreground" />
                {selectedLead?.companyName || 'Lead Details'}
              </DialogTitle>
              <DialogDescription>
                Detailed information about this lead
              </DialogDescription>
            </DialogHeader>

            {selectedLead && (
              <div className="space-y-4">
                {/* Lead score strip */}
                <div className="grid grid-cols-2 md:grid-cols-4 rounded-lg border bg-card overflow-hidden">
                  <div className="px-4 py-3 border-border-subtle border-b border-r md:border-b-0">
                    <div className="table-header-micro text-faint">Lead score</div>
                    <div className="text-xl font-semibold mt-0.5">{selectedLead.leadScore || selectedLead.qualityScore || 0}</div>
                    <div className="text-meta text-muted-foreground">Quality rating</div>
                  </div>
                  <div className="px-4 py-3 border-border-subtle border-b md:border-b-0 md:border-r">
                    <div className="table-header-micro text-faint">Engagement</div>
                    <div className="text-xl font-semibold mt-0.5">{selectedLead.engagementScore || 0}</div>
                    <div className="text-meta text-muted-foreground">Activity level</div>
                  </div>
                  <div className="px-4 py-3 border-border-subtle border-r">
                    <div className="table-header-micro text-faint">Posts found</div>
                    <div className="text-xl font-semibold mt-0.5">{selectedLead.postCount || 0}</div>
                    <div className="text-meta text-muted-foreground">Hiring signals</div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="table-header-micro text-faint">Confidence</div>
                    <div className="text-xl font-semibold mt-0.5">{selectedLead.confidence || 0}%</div>
                    <div className="text-meta text-muted-foreground">AI certainty</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Company Information */}
                  <div className="rounded-lg border bg-card">
                    <div className="section-header border-b border-border-subtle px-4 py-2.5 flex items-center gap-2">
                      <Building className="h-3.5 w-3.5 text-muted-foreground" />
                      Company information
                    </div>
                    <div className="p-4">
                      <div className="divide-y divide-border-subtle text-[13px]">
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Company</span>
                          <span className="font-medium">{selectedLead.companyName}</span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Website</span>
                          <div className="font-medium">
                            {selectedLead.companyWebsite ? (
                              <a
                                href={selectedLead.companyWebsite}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary hover:underline flex items-center gap-1"
                              >
                                <Globe className="h-3 w-3" />
                                Visit site
                              </a>
                            ) : 'Not available'}
                          </div>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Industry</span>
                          <Badge variant="outline" className="rounded-[5px] bg-primary-soft text-primary border-primary-soft-border">
                            {selectedLead.industry || 'Unknown'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Size</span>
                          <span className="font-medium">{selectedLead.companySize || 'Unknown'}</span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Location</span>
                          <div className="flex items-center gap-1 font-medium">
                            <MapPin className="h-3 w-3 text-muted-foreground" />
                            {selectedLead.location || 'Unknown'}
                          </div>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Status</span>
                          <StatusBadge tone={getStatusTone(selectedLead.status)} label={formatStatus(selectedLead.status)} />
                        </div>
                      </div>
                      {selectedLead.companyDescription && (
                        <div className="mt-3 rounded-md bg-surface-subtle p-3">
                          <span className="text-meta font-medium text-muted-foreground">Description</span>
                          <p className="text-[13px] mt-1 text-muted-foreground leading-relaxed">{selectedLead.companyDescription}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="rounded-lg border bg-card">
                    <div className="section-header border-b border-border-subtle px-4 py-2.5 flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      Contact &amp; intelligence
                    </div>
                    <div className="p-4">
                      <div className="divide-y divide-border-subtle text-[13px]">
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Contact name</span>
                          <span className="font-medium">{selectedLead.contactName || 'Not available'}</span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Title</span>
                          <span className="font-medium">{selectedLead.contactTitle || 'Not available'}</span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Email</span>
                          <div className="font-medium">
                            {selectedLead.contactEmail ? (
                              <a href={`mailto:${selectedLead.contactEmail}`} className="text-primary hover:underline flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                {selectedLead.contactEmail}
                              </a>
                            ) : 'Not available'}
                          </div>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">Phone</span>
                          <div className="font-medium">
                            {selectedLead.contactPhone ? (
                              <a href={`tel:${selectedLead.contactPhone}`} className="text-primary hover:underline flex items-center gap-1">
                                <Phone className="h-3 w-3" />
                                {selectedLead.contactPhone}
                              </a>
                            ) : 'Not available'}
                          </div>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-muted-foreground">LinkedIn</span>
                          <div className="font-medium">
                            {selectedLead.contactLinkedin ? (
                              <a href={selectedLead.contactLinkedin} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                                <ExternalLink className="h-3 w-3" />
                                View Profile
                              </a>
                            ) : 'Not available'}
                          </div>
                        </div>
                        {selectedLead.priority && (
                          <div className="flex items-center justify-between py-2">
                            <span className="text-muted-foreground">Priority</span>
                            <StatusBadge tone={getPriorityTone(selectedLead.priority)} label={selectedLead.priority} />
                          </div>
                        )}
                      </div>

                      {/* Lead Intelligence */}
                      <div className="mt-3 rounded-md border border-primary-soft-border bg-primary-soft p-3">
                        <h5 className="text-[13px] font-medium mb-2">Lead intelligence</h5>
                        <div className="grid grid-cols-2 gap-3 text-[13px]">
                          <div>
                            <span className="text-meta text-muted-foreground">Quality score</span>
                            <span className="block font-semibold">{selectedLead.qualityScore || 0}/100</span>
                          </div>
                          <div>
                            <span className="text-meta text-muted-foreground">Match score</span>
                            <span className="block font-semibold">{selectedLead.matchScore || 0}%</span>
                          </div>
                          <div>
                            <span className="text-meta text-muted-foreground">Activities</span>
                            <span className="block font-semibold">{selectedLead.totalActivities || 0}</span>
                          </div>
                          <div>
                            <span className="text-meta text-muted-foreground">Last activity</span>
                            <span className="block font-semibold">{formatTimeAgo(selectedLead.lastActivityDate)}</span>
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
