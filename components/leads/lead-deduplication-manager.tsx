'use client'

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import {
  Search,
  GitMerge,
  Eye,
  Trash2,
  RefreshCw,
  Settings,
  AlertTriangle,
  CheckCircle,
  X,
  Merge,
  Split,
  BarChart3,
  TrendingUp,
  FileText,
  Mail,
  Building,
  Globe,
  Phone
} from 'lucide-react'

interface LeadDuplicate {
  id: string
  primaryLeadId: string
  duplicateLeadId: string
  similarityScore: number
  matchCriteria: {
    companyName?: number
    domain?: number
    email?: number
    phone?: number
  }
  status: 'detected' | 'confirmed' | 'ignored' | 'merged'
  detectedAt: string
  resolvedAt?: string
  primaryLead: {
    companyName: string
    contactName?: string
    contactEmail?: string
    companyDomain?: string
    contactPhone?: string
    priority: string
    qualityScore?: number
  }
  duplicateLead: {
    companyName: string
    contactName?: string
    contactEmail?: string
    companyDomain?: string
    contactPhone?: string
    priority: string
    qualityScore?: number
  }
}

interface DeduplicationStats {
  total: number
  detected: number
  confirmed: number
  ignored: number
  merged: number
  averageSimilarity: number
}

export default function LeadDeduplicationManager() {
  const [duplicates, setDuplicates] = useState<LeadDuplicate[]>([])
  const [stats, setStats] = useState<DeduplicationStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('detected')
  const [selectedDuplicate, setSelectedDuplicate] = useState<LeadDuplicate | null>(null)

  // Settings
  const [similarityThreshold, setSimilarityThreshold] = useState([70])
  const [autoMerge, setAutoMerge] = useState(false)
  const [autoMergeThreshold, setAutoMergeThreshold] = useState([95])

  const fetchDuplicates = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        status: statusFilter,
        ...(searchTerm && { search: searchTerm })
      })

      const response = await fetch(`/api/leads/deduplication?${params}`)
      if (response.ok) {
        const data = await response.json()
        setDuplicates(data.duplicates)
        setStats(data.stats)
      } else {
        toast.error('Failed to fetch duplicates')
      }
    } catch (error) {
      console.error('Error fetching duplicates:', error)
      toast.error('Error loading duplicates')
    } finally {
      setLoading(false)
    }
  }

  const runDeduplication = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/leads/deduplication', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threshold: similarityThreshold[0],
          criteria: {
            companyName: 0.8,
            domain: 0.9,
            email: 1.0,
            phone: 0.95
          }
        })
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(`Found ${data.duplicatesFound} potential duplicates`)
        fetchDuplicates()
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to run deduplication')
      }
    } catch (error) {
      toast.error('Error running deduplication')
    } finally {
      setLoading(false)
    }
  }

  const handleDuplicateAction = async (
    duplicateId: string,
    action: 'confirm' | 'ignore' | 'merge',
    mergeStrategy?: 'primary' | 'duplicate' | 'merge'
  ) => {
    try {
      const response = await fetch('/api/leads/deduplication', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duplicateId,
          action,
          mergeStrategy
        })
      })

      if (response.ok) {
        toast.success(`Duplicate ${action}ed successfully`)
        fetchDuplicates()
        setSelectedDuplicate(null)
      } else {
        const error = await response.json()
        toast.error(error.error || `Failed to ${action} duplicate`)
      }
    } catch (error) {
      toast.error(`Error ${action}ing duplicate`)
    }
  }

  useEffect(() => {
    fetchDuplicates()
  }, [statusFilter])

  const getSimilarityColor = (score: number) => {
    if (score >= 90) return 'text-red-600'
    if (score >= 70) return 'text-yellow-600'
    return 'text-green-600'
  }

  const getSimilarityBadgeVariant = (score: number) => {
    if (score >= 90) return 'destructive'
    if (score >= 70) return 'default'
    return 'secondary'
  }

  const filteredDuplicates = duplicates.filter(dup =>
    dup.primaryLead.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    dup.duplicateLead.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    dup.primaryLead.contactEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    dup.duplicateLead.contactEmail?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Lead Deduplication</h1>
          <p className="text-muted-foreground">
            Identify and manage duplicate leads to maintain data quality
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchDuplicates} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={runDeduplication} disabled={loading}>
            <Search className="h-4 w-4 mr-2" />
            Run Deduplication
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Duplicates</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Detected</CardTitle>
              <AlertTriangle className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{stats.detected}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Confirmed</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{stats.confirmed}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Merged</CardTitle>
              <GitMerge className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stats.merged}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg. Similarity</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.averageSimilarity.toFixed(1)}%</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="duplicates" className="space-y-4">
        <TabsList>
          <TabsTrigger value="duplicates">Duplicates</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="duplicates" className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search by company name, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant={statusFilter === 'detected' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('detected')}
              >
                Detected
              </Button>
              <Button
                variant={statusFilter === 'confirmed' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('confirmed')}
              >
                Confirmed
              </Button>
              <Button
                variant={statusFilter === 'ignored' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('ignored')}
              >
                Ignored
              </Button>
              <Button
                variant={statusFilter === 'merged' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('merged')}
              >
                Merged
              </Button>
            </div>
          </div>

          {/* Duplicates List */}
          <div className="space-y-4">
            {filteredDuplicates.length === 0 ? (
              <Card>
                <CardContent className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold">No Duplicates Found</h3>
                    <p className="text-muted-foreground">
                      {statusFilter === 'detected'
                        ? 'No potential duplicates detected. Your data looks clean!'
                        : `No ${statusFilter} duplicates found.`
                      }
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              filteredDuplicates.map((duplicate) => (
                <Card key={duplicate.id} className="relative">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-2">
                        <Badge variant={getSimilarityBadgeVariant(duplicate.similarityScore)}>
                          {duplicate.similarityScore.toFixed(1)}% Match
                        </Badge>
                        <Badge variant="outline">{duplicate.status}</Badge>
                      </div>
                      <div className="flex space-x-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedDuplicate(duplicate)}
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              Details
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl">
                            <DialogHeader>
                              <DialogTitle>Duplicate Details</DialogTitle>
                              <DialogDescription>
                                Compare the potential duplicate leads
                              </DialogDescription>
                            </DialogHeader>
                            {selectedDuplicate && (
                              <div className="space-y-6">
                                <div className="grid grid-cols-2 gap-6">
                                  {/* Primary Lead */}
                                  <Card>
                                    <CardHeader>
                                      <CardTitle className="text-lg">Primary Lead</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                      <div className="flex items-center space-x-2">
                                        <Building className="h-4 w-4 text-muted-foreground" />
                                        <span className="font-medium">{selectedDuplicate.primaryLead.companyName}</span>
                                      </div>
                                      {selectedDuplicate.primaryLead.contactName && (
                                        <div className="flex items-center space-x-2">
                                          <FileText className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.primaryLead.contactName}</span>
                                        </div>
                                      )}
                                      {selectedDuplicate.primaryLead.contactEmail && (
                                        <div className="flex items-center space-x-2">
                                          <Mail className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.primaryLead.contactEmail}</span>
                                        </div>
                                      )}
                                      {selectedDuplicate.primaryLead.companyDomain && (
                                        <div className="flex items-center space-x-2">
                                          <Globe className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.primaryLead.companyDomain}</span>
                                        </div>
                                      )}
                                      {selectedDuplicate.primaryLead.contactPhone && (
                                        <div className="flex items-center space-x-2">
                                          <Phone className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.primaryLead.contactPhone}</span>
                                        </div>
                                      )}
                                      <div className="flex justify-between pt-2">
                                        <Badge variant="outline">{selectedDuplicate.primaryLead.priority}</Badge>
                                        {selectedDuplicate.primaryLead.qualityScore && (
                                          <Badge variant="secondary">
                                            Quality: {selectedDuplicate.primaryLead.qualityScore}%
                                          </Badge>
                                        )}
                                      </div>
                                    </CardContent>
                                  </Card>

                                  {/* Duplicate Lead */}
                                  <Card>
                                    <CardHeader>
                                      <CardTitle className="text-lg">Potential Duplicate</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                      <div className="flex items-center space-x-2">
                                        <Building className="h-4 w-4 text-muted-foreground" />
                                        <span className="font-medium">{selectedDuplicate.duplicateLead.companyName}</span>
                                      </div>
                                      {selectedDuplicate.duplicateLead.contactName && (
                                        <div className="flex items-center space-x-2">
                                          <FileText className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.duplicateLead.contactName}</span>
                                        </div>
                                      )}
                                      {selectedDuplicate.duplicateLead.contactEmail && (
                                        <div className="flex items-center space-x-2">
                                          <Mail className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.duplicateLead.contactEmail}</span>
                                        </div>
                                      )}
                                      {selectedDuplicate.duplicateLead.companyDomain && (
                                        <div className="flex items-center space-x-2">
                                          <Globe className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.duplicateLead.companyDomain}</span>
                                        </div>
                                      )}
                                      {selectedDuplicate.duplicateLead.contactPhone && (
                                        <div className="flex items-center space-x-2">
                                          <Phone className="h-4 w-4 text-muted-foreground" />
                                          <span>{selectedDuplicate.duplicateLead.contactPhone}</span>
                                        </div>
                                      )}
                                      <div className="flex justify-between pt-2">
                                        <Badge variant="outline">{selectedDuplicate.duplicateLead.priority}</Badge>
                                        {selectedDuplicate.duplicateLead.qualityScore && (
                                          <Badge variant="secondary">
                                            Quality: {selectedDuplicate.duplicateLead.qualityScore}%
                                          </Badge>
                                        )}
                                      </div>
                                    </CardContent>
                                  </Card>
                                </div>

                                {/* Match Criteria */}
                                <Card>
                                  <CardHeader>
                                    <CardTitle>Match Criteria</CardTitle>
                                  </CardHeader>
                                  <CardContent>
                                    <div className="grid grid-cols-2 gap-4">
                                      {Object.entries(selectedDuplicate.matchCriteria).map(([key, score]) => (
                                        <div key={key} className="flex justify-between">
                                          <span className="capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                                          <span className={getSimilarityColor(score * 100)}>
                                            {(score * 100).toFixed(1)}%
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </CardContent>
                                </Card>

                                {/* Actions */}
                                {selectedDuplicate.status === 'detected' && (
                                  <div className="flex justify-center space-x-4">
                                    <Button
                                      variant="outline"
                                      onClick={() => handleDuplicateAction(selectedDuplicate.id, 'ignore')}
                                    >
                                      <X className="h-4 w-4 mr-2" />
                                      Ignore
                                    </Button>
                                    <Button
                                      variant="outline"
                                      onClick={() => handleDuplicateAction(selectedDuplicate.id, 'confirm')}
                                    >
                                      <CheckCircle className="h-4 w-4 mr-2" />
                                      Confirm Duplicate
                                    </Button>
                                    <Button
                                      onClick={() => handleDuplicateAction(selectedDuplicate.id, 'merge', 'primary')}
                                    >
                                      <GitMerge className="h-4 w-4 mr-2" />
                                      Merge Leads
                                    </Button>
                                  </div>
                                )}
                              </div>
                            )}
                          </DialogContent>
                        </Dialog>

                        {duplicate.status === 'detected' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDuplicateAction(duplicate.id, 'ignore')}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleDuplicateAction(duplicate.id, 'confirm')}
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleDuplicateAction(duplicate.id, 'merge', 'primary')}
                            >
                              <GitMerge className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-medium mb-2">Primary Lead</h4>
                        <p className="text-sm font-medium">{duplicate.primaryLead.companyName}</p>
                        <p className="text-sm text-muted-foreground">{duplicate.primaryLead.contactEmail}</p>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2">Potential Duplicate</h4>
                        <p className="text-sm font-medium">{duplicate.duplicateLead.companyName}</p>
                        <p className="text-sm text-muted-foreground">{duplicate.duplicateLead.contactEmail}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Deduplication Settings</CardTitle>
              <CardDescription>
                Configure how duplicates are detected and handled
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label>Similarity Threshold: {similarityThreshold[0]}%</Label>
                  <Slider
                    value={similarityThreshold}
                    onValueChange={setSimilarityThreshold}
                    max={100}
                    min={50}
                    step={5}
                    className="mt-2"
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Minimum similarity score to consider leads as potential duplicates
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto-merge high confidence duplicates</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically merge duplicates above the auto-merge threshold
                    </p>
                  </div>
                  <Switch checked={autoMerge} onCheckedChange={setAutoMerge} />
                </div>

                {autoMerge && (
                  <div>
                    <Label>Auto-merge Threshold: {autoMergeThreshold[0]}%</Label>
                    <Slider
                      value={autoMergeThreshold}
                      onValueChange={setAutoMergeThreshold}
                      max={100}
                      min={80}
                      step={5}
                      className="mt-2"
                    />
                    <p className="text-sm text-muted-foreground mt-1">
                      Duplicates above this threshold will be automatically merged
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <Button onClick={() => toast.success('Settings saved')}>
                  Save Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}