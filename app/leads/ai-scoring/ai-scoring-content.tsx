'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { ResponsiveTable, createColumns } from '@/components/ui/responsive-table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
    Brain,
    Target,
    Star,
    TrendingUp,
    Users,
    Building,
    MapPin,
    Mail,
    Phone,
    Loader2,
    CheckCircle,
    AlertCircle,
    BarChart3,
    Eye,
    RefreshCw,
    Filter
} from 'lucide-react'
import { toast } from 'sonner'

interface Lead {
    id: string
    companyName: string
    industry?: string
    location?: string
    companySize?: string
    contactName?: string
    contactTitle?: string
    contactEmail?: string
    status: string
    priority: string
    qualityScore?: number
    matchScore?: number
    hiringLikelihood?: number
    decisionMakerConfidence?: number
    budgetEstimate?: string
    aiAnalysis?: {
        strengths: string[]
        concerns: string[]
        recommendations: string[]
        nextBestActions: string[]
        qualityReasons: string[]
        marketInsights: string[]
    }
    createdAt: string
    updatedAt: string
}

interface ScoringCriteria {
    industryMatch: number
    companySizePreference: number
    locationPreference: number
    technicalFitWeight: number
    budgetWeight: number
    urgencyWeight: number
}

interface ScoringJob {
    id: string
    leadIds: string[]
    status: 'pending' | 'processing' | 'completed' | 'failed'
    progress: number
    totalLeads: number
    processedLeads: number
    results: any[]
    tokensUsed: number
    startedAt: string
    completedAt?: string
}

export default function AILeadScoringContent() {
    const [leads, setLeads] = useState<Lead[]>([])
    const [selectedLeads, setSelectedLeads] = useState<string[]>([])
    const [loading, setLoading] = useState(true)
    const [scoring, setScoring] = useState(false)
    const [scoringProgress, setScoringProgress] = useState(0)
    const [currentJob, setCurrentJob] = useState<ScoringJob | null>(null)

    const [criteria, setCriteria] = useState<ScoringCriteria>({
        industryMatch: 30,
        companySizePreference: 20,
        locationPreference: 15,
        technicalFitWeight: 15,
        budgetWeight: 10,
        urgencyWeight: 10
    })

    const [filters, setFilters] = useState({
        status: 'all',
        priority: 'all',
        scored: 'all',
        search: ''
    })

    useEffect(() => {
        fetchLeads()
    }, [filters])

    const fetchLeads = async () => {
        try {
            setLoading(true)
            const params = new URLSearchParams({
                search: filters.search,
                status: filters.status,
                priority: filters.priority,
                limit: '100'
            })

            const response = await fetch(`/api/leads?${params}`)
            if (response.ok) {
                const data = await response.json()
                let leadsData = data.leads || []

                // Apply scored filter
                if (filters.scored === 'scored') {
                    leadsData = leadsData.filter((lead: Lead) => lead.qualityScore !== null && lead.qualityScore !== undefined)
                } else if (filters.scored === 'unscored') {
                    leadsData = leadsData.filter((lead: Lead) => lead.qualityScore === null || lead.qualityScore === undefined)
                }

                setLeads(leadsData)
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

    const handleStartScoring = async () => {
        if (selectedLeads.length === 0) {
            toast.error('Please select leads to score')
            return
        }

        if (selectedLeads.length > 50) {
            toast.error('Maximum 50 leads can be scored at once')
            return
        }

        try {
            setScoring(true)
            setScoringProgress(0)

            const jobId = `scoring_${Date.now()}`
            setCurrentJob({
                id: jobId,
                leadIds: selectedLeads,
                status: 'processing',
                progress: 0,
                totalLeads: selectedLeads.length,
                processedLeads: 0,
                results: [],
                tokensUsed: 0,
                startedAt: new Date().toISOString()
            })

            // Simulate progress updates
            const progressInterval = setInterval(() => {
                setScoringProgress(prev => {
                    const newProgress = Math.min(prev + Math.random() * 15, 90)
                    setCurrentJob(prevJob => prevJob ? { ...prevJob, progress: newProgress } : null)
                    return newProgress
                })
            }, 1000)

            const response = await fetch('/api/leads/ai-scoring', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    leadIds: selectedLeads,
                    analysisType: 'comprehensive',
                    criteria
                }),
            })

            clearInterval(progressInterval)

            if (response.ok) {
                const data = await response.json()
                setScoringProgress(100)
                setCurrentJob(prevJob => prevJob ? {
                    ...prevJob,
                    status: 'completed',
                    progress: 100,
                    processedLeads: data.results.length,
                    results: data.results,
                    tokensUsed: data.tokensUsed,
                    completedAt: new Date().toISOString()
                } : null)

                toast.success(`Successfully scored ${data.results.length} leads using ${data.tokensUsed} tokens`)
                setSelectedLeads([])
                fetchLeads() // Refresh to see updated scores
            } else {
                const error = await response.json()
                setCurrentJob(prevJob => prevJob ? { ...prevJob, status: 'failed' } : null)
                toast.error(error.error || 'AI scoring failed')
            }
        } catch (error) {
            console.error('Error with AI scoring:', error)
            setCurrentJob(prevJob => prevJob ? { ...prevJob, status: 'failed' } : null)
            toast.error('Error with AI scoring')
        } finally {
            setScoring(false)
            setTimeout(() => {
                setScoringProgress(0)
                setCurrentJob(null)
            }, 3000)
        }
    }

    const handleSelectLead = (leadId: string) => {
        setSelectedLeads(prev =>
            prev.includes(leadId)
                ? prev.filter(id => id !== leadId)
                : [...prev, leadId]
        )
    }

    const handleSelectAll = () => {
        const unscoredLeads = leads.filter(lead => !lead.qualityScore).map(lead => lead.id)
        setSelectedLeads(prev =>
            prev.length === unscoredLeads.length ? [] : unscoredLeads
        )
    }

    const getQualityScoreColor = (score?: number) => {
        if (!score) return 'text-gray-400'
        if (score >= 80) return 'text-green-600'
        if (score >= 60) return 'text-yellow-600'
        return 'text-red-600'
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

    const scoredLeads = leads.filter(lead => lead.qualityScore)
    const unscoredLeads = leads.filter(lead => !lead.qualityScore)

    return (
        <div className="container mx-auto p-6">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Lead Scoring</h1>
                    <p className="text-muted-foreground">Analyze and score your leads using advanced AI algorithms</p>
                </div>
                <div className="flex gap-2">
                    <Button
                        onClick={handleStartScoring}
                        disabled={selectedLeads.length === 0 || scoring}
                        className="bg-blue-600 hover:bg-blue-700"
                    >
                        {scoring ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Scoring... ({Math.round(scoringProgress)}%)
                            </>
                        ) : (
                            <>
                                <Brain className="h-4 w-4 mr-2" />
                                Score Selected ({selectedLeads.length})
                            </>
                        )}
                    </Button>
                    <Button variant="outline" onClick={() => setSelectedLeads([])}>
                        Clear Selection
                    </Button>
                </div>
            </div>

            {/* Scoring Progress */}
            {currentJob && (
                <Card className="mb-6">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            {currentJob.status === 'processing' && <Loader2 className="h-5 w-5 animate-spin" />}
                            {currentJob.status === 'completed' && <CheckCircle className="h-5 w-5 text-green-600" />}
                            {currentJob.status === 'failed' && <AlertCircle className="h-5 w-5 text-red-600" />}
                            AI Scoring Job - {currentJob.status}
                        </CardTitle>
                        <CardDescription>
                            Processing {currentJob.totalLeads} leads with AI analysis
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div>
                                <div className="flex justify-between text-sm mb-2">
                                    <span>Progress</span>
                                    <span>{Math.round(currentJob.progress)}%</span>
                                </div>
                                <Progress value={currentJob.progress} className="h-3" />
                            </div>
                            <div className="grid grid-cols-4 gap-4 text-sm">
                                <div>
                                    <div className="text-muted-foreground">Total Leads</div>
                                    <div className="font-semibold">{currentJob.totalLeads}</div>
                                </div>
                                <div>
                                    <div className="text-muted-foreground">Processed</div>
                                    <div className="font-semibold">{currentJob.processedLeads}</div>
                                </div>
                                <div>
                                    <div className="text-muted-foreground">Tokens Used</div>
                                    <div className="font-semibold">{currentJob.tokensUsed}</div>
                                </div>
                                <div>
                                    <div className="text-muted-foreground">Status</div>
                                    <div className="font-semibold capitalize">{currentJob.status}</div>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <div className="grid gap-6 lg:grid-cols-4">
                {/* Scoring Configuration */}
                <div className="lg:col-span-1">
                    <Card>
                        <CardHeader>
                            <CardTitle>Scoring Criteria</CardTitle>
                            <CardDescription>Adjust AI analysis parameters</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <Label>Industry Match ({criteria.industryMatch}%)</Label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={criteria.industryMatch}
                                    onChange={(e) => setCriteria(prev => ({ ...prev, industryMatch: parseInt(e.target.value) }))}
                                    className="w-full mt-2"
                                />
                            </div>

                            <div>
                                <Label>Company Size ({criteria.companySizePreference}%)</Label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={criteria.companySizePreference}
                                    onChange={(e) => setCriteria(prev => ({ ...prev, companySizePreference: parseInt(e.target.value) }))}
                                    className="w-full mt-2"
                                />
                            </div>

                            <div>
                                <Label>Location ({criteria.locationPreference}%)</Label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={criteria.locationPreference}
                                    onChange={(e) => setCriteria(prev => ({ ...prev, locationPreference: parseInt(e.target.value) }))}
                                    className="w-full mt-2"
                                />
                            </div>

                            <div>
                                <Label>Technical Fit ({criteria.technicalFitWeight}%)</Label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={criteria.technicalFitWeight}
                                    onChange={(e) => setCriteria(prev => ({ ...prev, technicalFitWeight: parseInt(e.target.value) }))}
                                    className="w-full mt-2"
                                />
                            </div>

                            <div>
                                <Label>Budget ({criteria.budgetWeight}%)</Label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={criteria.budgetWeight}
                                    onChange={(e) => setCriteria(prev => ({ ...prev, budgetWeight: parseInt(e.target.value) }))}
                                    className="w-full mt-2"
                                />
                            </div>

                            <div>
                                <Label>Urgency ({criteria.urgencyWeight}%)</Label>
                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={criteria.urgencyWeight}
                                    onChange={(e) => setCriteria(prev => ({ ...prev, urgencyWeight: parseInt(e.target.value) }))}
                                    className="w-full mt-2"
                                />
                            </div>

                            <div className="pt-4 border-t">
                                <div className="text-sm text-muted-foreground">
                                    Total Weight: {Object.values(criteria).reduce((a, b) => a + b, 0)}%
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Quick Stats */}
                    <Card className="mt-6">
                        <CardHeader>
                            <CardTitle>Quick Stats</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex justify-between">
                                <span className="text-sm">Total Leads</span>
                                <span className="font-semibold">{leads.length}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-sm">Scored</span>
                                <span className="font-semibold text-green-600">{scoredLeads.length}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-sm">Unscored</span>
                                <span className="font-semibold text-orange-600">{unscoredLeads.length}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-sm">Selected</span>
                                <span className="font-semibold text-blue-600">{selectedLeads.length}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Leads Table */}
                <div className="lg:col-span-3">
                    {/* Filters */}
                    <Card className="mb-6">
                        <CardContent className="pt-6">
                            <div className="flex flex-wrap gap-4 items-end">
                                <div className="flex-1 min-w-[300px]">
                                    <Label>Search Leads</Label>
                                    <Input
                                        placeholder="Search by company, contact, or email..."
                                        value={filters.search}
                                        onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <Label>Status</Label>
                                    <Select value={filters.status} onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}>
                                        <SelectTrigger className="w-[150px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Status</SelectItem>
                                            <SelectItem value="new">New</SelectItem>
                                            <SelectItem value="qualified">Qualified</SelectItem>
                                            <SelectItem value="contacted">Contacted</SelectItem>
                                            <SelectItem value="interested">Interested</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Scored</Label>
                                    <Select value={filters.scored} onValueChange={(value) => setFilters(prev => ({ ...prev, scored: value }))}>
                                        <SelectTrigger className="w-[150px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Leads</SelectItem>
                                            <SelectItem value="scored">Scored Only</SelectItem>
                                            <SelectItem value="unscored">Unscored Only</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button
                                    variant="outline"
                                    onClick={handleSelectAll}
                                    disabled={unscoredLeads.length === 0}
                                >
                                    {selectedLeads.length === unscoredLeads.length ? 'Deselect All' : 'Select All Unscored'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Leads for AI Scoring ({leads.length})</CardTitle>
                            <CardDescription>Select leads to analyze with AI scoring algorithms</CardDescription>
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
                                    <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                                    <p className="text-lg font-medium">No leads found</p>
                                    <p className="text-muted-foreground">Adjust your filters or add more leads to score</p>
                                </div>
                            ) : (
                                <ResponsiveTable
                                    columns={createColumns<Lead>([
                                        {
                                            key: 'select',
                                            label: <Checkbox
                                                checked={selectedLeads.length > 0 && selectedLeads.length === unscoredLeads.length}
                                                onCheckedChange={handleSelectAll}
                                            /> as any,
                                            mobileLabel: 'Select',
                                            mobileOrder: 8,
                                            hideOnMobile: true,
                                            render: (lead) => (
                                                <Checkbox
                                                    checked={selectedLeads.includes(lead.id)}
                                                    onCheckedChange={() => handleSelectLead(lead.id)}
                                                    disabled={!!lead.qualityScore}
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
                                                    <div className="text-sm text-muted-foreground">
                                                        {lead.industry} • {lead.location}
                                                    </div>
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
                                                    <div className="text-sm text-muted-foreground">{lead.contactTitle || ''}</div>
                                                </div>
                                            )
                                        },
                                        {
                                            key: 'status',
                                            label: 'Status',
                                            mobileOrder: 3,
                                            render: (lead) => (
                                                <Badge className={getStatusColor(lead.status)}>
                                                    {lead.status.replace('_', ' ')}
                                                </Badge>
                                            )
                                        },
                                        {
                                            key: 'priority',
                                            label: 'Priority',
                                            mobileOrder: 4,
                                            render: (lead) => (
                                                <Badge className={getPriorityColor(lead.priority)}>
                                                    {lead.priority}
                                                </Badge>
                                            )
                                        },
                                        {
                                            key: 'qualityScore',
                                            label: 'Quality Score',
                                            mobileOrder: 5,
                                            render: (lead) => (
                                                <div className="flex items-center gap-2">
                                                    <div className={`font-semibold ${getQualityScoreColor(lead.qualityScore)}`}>
                                                        {lead.qualityScore ? `${lead.qualityScore}%` : 'Not scored'}
                                                    </div>
                                                    {lead.qualityScore && lead.qualityScore >= 80 && (
                                                        <Star className="h-4 w-4 text-yellow-500" />
                                                    )}
                                                </div>
                                            )
                                        },
                                        {
                                            key: 'matchScore',
                                            label: 'Match Score',
                                            mobileOrder: 6,
                                            render: (lead) => (
                                                <div className={`font-medium ${getQualityScoreColor(lead.matchScore)}`}>
                                                    {lead.matchScore ? `${lead.matchScore}%` : '-'}
                                                </div>
                                            )
                                        },
                                        {
                                            key: 'hiringLikelihood',
                                            label: 'Hiring Likelihood',
                                            mobileOrder: 7,
                                            render: (lead) => (
                                                <div className="font-medium">
                                                    {lead.hiringLikelihood ? `${Math.round(lead.hiringLikelihood * 100)}%` : '-'}
                                                </div>
                                            )
                                        },
                                        {
                                            key: 'actions',
                                            label: 'Actions',
                                            mobileOrder: 9,
                                            render: (lead) => (
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            toast.info('Lead details feature coming soon')
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            handleStartScoring()
                                                        }}
                                                        disabled={!lead.qualityScore}
                                                    >
                                                        <RefreshCw className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            )
                                        }
                                    ])}
                                    data={leads}
                                    getRowKey={(lead) => lead.id}
                                    mobileCardTitle={(lead) => lead.companyName}
                                    mobileCardSubtitle={(lead) => `${lead.industry} • ${lead.location}`}
                                    emptyMessage="No leads found"
                                />
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}
