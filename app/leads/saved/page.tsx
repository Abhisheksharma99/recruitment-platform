'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Search,
  Filter,
  Building2,
  Mail,
  Globe,
  Users,
  Calendar,
  ChevronLeft,
  ChevronRight
} from "lucide-react"
import { toast } from "sonner"

interface SavedLead {
  id: string
  companyName: string
  companyWebsite: string
  companyDomain: string
  industry: string
  location: string
  companySize: string
  contacts: Array<{
    name: string
    title: string
    email: string
    phone: string
  }>
  status: string
  priority: string
  quality: {
    score: number
    confidence: number
  }
  sources: {
    primary: string
  }
  metadata: {
    createdAt: string
    updatedAt: string
    notes: string
  }
}

interface SavedLeadsResponse {
  success: boolean
  leads: SavedLead[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
  summary: {
    totalLeads: number
    bySource: Record<string, number>
    byStatus: Record<string, number>
  }
}

export default function SavedLeadsPage() {
  const [leads, setLeads] = useState<SavedLead[]>([])
  const [loading, setLoading] = useState(true)
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false
  })
  const [summary, setSummary] = useState({
    totalLeads: 0,
    bySource: {} as Record<string, number>,
    byStatus: {} as Record<string, number>
  })
  const [search, setSearch] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const fetchLeads = async (page = 1) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString()
      })

      if (search) params.set('search', search)
      if (sourceFilter) params.set('source', sourceFilter)
      if (statusFilter) params.set('status', statusFilter)

      const response = await fetch(`/api/leads/saved?${params}`)
      if (!response.ok) throw new Error('Failed to fetch leads')

      const data: SavedLeadsResponse = await response.json()

      setLeads(data.leads)
      setPagination(data.pagination)
      setSummary(data.summary)
    } catch (error) {
      console.error('Error fetching leads:', error)
      toast.error('Failed to fetch saved leads')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLeads()
  }, [])

  const handleSearch = () => {
    fetchLeads(1)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new': return 'bg-blue-100 text-blue-800'
      case 'contacted': return 'bg-yellow-100 text-yellow-800'
      case 'qualified': return 'bg-green-100 text-green-800'
      case 'converted': return 'bg-purple-100 text-purple-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800'
      case 'medium': return 'bg-orange-100 text-orange-800'
      case 'low': return 'bg-green-100 text-green-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading && leads.length === 0) {
    return (
      <div className="container mx-auto py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading saved leads...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Saved Leads</h1>
          <p className="text-muted-foreground">
            View and manage your discovered leads
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm text-muted-foreground">Total Leads</p>
                <p className="text-2xl font-bold">{summary.totalLeads}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Search className="h-5 w-5 text-green-500" />
              <div>
                <p className="text-sm text-muted-foreground">Custom Crawler</p>
                <p className="text-2xl font-bold">{summary.bySource.custom_crawler || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-purple-500" />
              <div>
                <p className="text-sm text-muted-foreground">AI Search</p>
                <p className="text-2xl font-bold">{summary.bySource.ai_search || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-orange-500" />
              <div>
                <p className="text-sm text-muted-foreground">New Status</p>
                <p className="text-2xl font-bold">{summary.byStatus.new || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4 items-center">
            <div className="flex-1">
              <Input
                placeholder="Search leads by company name, contact name, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <Button onClick={handleSearch}>
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Leads List */}
      <div className="space-y-4">
        {leads.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No saved leads found</h3>
              <p className="text-muted-foreground">
                Start by discovering leads using the Lead Discovery tool
              </p>
            </CardContent>
          </Card>
        ) : (
          leads.map((lead) => (
            <Card key={lead.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold">{lead.companyName}</h3>
                      <Badge className={getStatusColor(lead.status)}>
                        {lead.status}
                      </Badge>
                      <Badge className={getPriorityColor(lead.priority)}>
                        {lead.priority}
                      </Badge>
                      <Badge variant="outline">
                        {lead.sources.primary}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Industry & Location</p>
                        <p className="font-medium">{lead.industry} • {lead.location}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Company Size</p>
                        <p className="font-medium">{lead.companySize}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Quality Score</p>
                        <p className="font-medium">{lead.quality.score}/100</p>
                      </div>
                    </div>

                    {lead.contacts.length > 0 && (
                      <div className="mt-3">
                        <p className="text-muted-foreground text-sm mb-1">Primary Contact</p>
                        <div className="flex items-center gap-4 text-sm">
                          {lead.contacts[0].name && (
                            <span className="font-medium">{lead.contacts[0].name}</span>
                          )}
                          {lead.contacts[0].title && (
                            <span className="text-muted-foreground">{lead.contacts[0].title}</span>
                          )}
                          {lead.contacts[0].email && (
                            <div className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              <span>{lead.contacts[0].email}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {lead.companyWebsite && (
                      <div className="mt-2">
                        <a
                          href={lead.companyWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                        >
                          <Globe className="h-3 w-3" />
                          {lead.companyWebsite}
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="text-right text-sm text-muted-foreground">
                    <p>Created: {new Date(lead.metadata.createdAt).toLocaleDateString()}</p>
                    <p>Updated: {new Date(lead.metadata.updatedAt).toLocaleDateString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                {pagination.total} leads
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchLeads(pagination.page - 1)}
                  disabled={!pagination.hasPrev}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchLeads(pagination.page + 1)}
                  disabled={!pagination.hasNext}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}