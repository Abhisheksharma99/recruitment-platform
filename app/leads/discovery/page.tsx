"use client"

import React, { useState, useEffect } from 'react'
import {
  Search,
  Bot,
  Globe,
  Database,
  Sparkles,
  Settings,
  Play,
  Download,
  BarChart3,
  Users,
  User,
  Building,
  MapPin,
  Code,
  Briefcase,
  Target,
  CheckCircle,
  ExternalLink,
  Mail,
  Star,
  TrendingUp,
  Clock,
  RefreshCw,
  Eye,
  Plus,
  Loader2
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { useLeadDiscoveryQueue, useLeadDiscoveryActions } from '@/stores/lead-discovery-store'

interface ComprehensiveLeadCriteria {
  industries: string[]
  locations: string[]
  companySizes: string[]
  keywords: string[]
  jobTitles: string[]
  technologies: string[]
}

interface DiscoveryConfiguration {
  criteria: ComprehensiveLeadCriteria
  sources: {
    custom_crawler: boolean
    jobspy: boolean
    crawl4ai: boolean
    ai_search: boolean
  }
  limits: {
    maxResults: number
    maxTimeMinutes: number
  }
  enrichment: {
    contactEnrichment: boolean
    companyIntelligence: boolean
    hiringSignalsAnalysis: boolean
    competitorResearch: boolean
  }
}

interface DiscoveredCompany {
  id: string
  companyName: string
  industry: string
  location: string
  companySize: string
  website: string
  activeJobPostings: Array<{
    title: string
    location: string
    jobUrl: string
    datePosted: string
    salaryMin?: number
    salaryMax?: number
    jobType: string
    remote: boolean
    skills: string[]
    experienceLevel: string
    description: string
  }>
  contacts: Array<{
    email?: string
    type: string
    name?: string
    title?: string
    linkedin?: string
  }>
  hiringManager: {
    name: string
    title: string
    email: string
    likely_contacts: string[]
  }
  hiringSignals: {
    totalJobPostings: number
    recentJobPostings: number
    urgentPositions: string[]
    growthIndicators: string[]
    technicalRoles: string[]
  }
  intelligence: {
    technologies: string[]
    competitors: string[]
    recentNews: any[]
    socialPresence: any
    keyPeople: any[]
  }
  quality: {
    score: number
    confidence: number
    completeness: number
    freshness: number
    relevance: number
  }
  sources: {
    primary: string
    secondary: string[]
    lastUpdated: Record<string, string>
    verificationStatus: 'pending' | 'verified' | 'failed'
  }
  metadata: {
    createdAt: string
    updatedAt: string
    processedBy: string[]
    errors: string[]
  }
}

// Keep backward compatibility with EnhancedLead type
interface EnhancedLead extends DiscoveredCompany {
  companyWebsite?: string
  companyDomain?: string
  employeeCount?: number
  enrichment?: {
    emailVerified: boolean
    phoneVerified: boolean
    socialLinked: boolean
    companyVerified: boolean
    contactsFound: number
    lastEnriched: string
  }
}

const defaultConfiguration: DiscoveryConfiguration = {
  criteria: {
    industries: [],
    locations: [],
    companySizes: [],
    keywords: [],
    jobTitles: [],
    technologies: []
  },
  sources: {
    custom_crawler: true,
    jobspy: true,
    crawl4ai: true,
    ai_search: true
  },
  limits: {
    maxResults: 100,
    maxTimeMinutes: 30
  },
  enrichment: {
    contactEnrichment: true,
    companyIntelligence: true,
    hiringSignalsAnalysis: true,
    competitorResearch: false
  }
}

export default function LeadDiscoveryEnhanced() {
  const [configuration, setConfiguration] = useState<DiscoveryConfiguration>(defaultConfiguration)
  const [discoveredLeads, setDiscoveredLeads] = useState<DiscoveredCompany[]>([])
  const [isDiscovering, setIsDiscovering] = useState(false)
  const [selectedLead, setSelectedLead] = useState<DiscoveredCompany | null>(null)
  const [showLeadDetail, setShowLeadDetail] = useState(false)
  const [discoveryResults, setDiscoveryResults] = useState<any>(null)

  const { hasActiveTasks } = useLeadDiscoveryQueue()
  const { addTask, updateTask } = useLeadDiscoveryActions()

  const industries = [
    'Technology', 'Healthcare', 'Finance', 'Manufacturing', 'Retail', 'Education',
    'Real Estate', 'Media', 'Consulting', 'Legal', 'Automotive', 'Energy', 'E-commerce',
    'SaaS', 'Fintech', 'Biotech', 'AI/ML', 'Cybersecurity', 'Digital Marketing'
  ]

  const locations = [
    'Mumbai', 'Bangalore', 'Delhi', 'Hyderabad', 'Pune', 'Chennai',
    'Kolkata', 'Ahmedabad', 'Gurgaon', 'Noida', 'Kochi', 'Chandigarh',
    'Jaipur', 'Indore', 'Lucknow', 'Coimbatore', 'Visakhapatnam', 'Vadodara'
  ]

  const companySizes = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1000+']

  const jobTitles = [
    'HR Manager', 'Talent Acquisition Manager', 'Recruitment Head', 'VP HR', 'CHRO',
    'People Operations Manager', 'Head of Talent', 'HR Business Partner', 'Recruiting Director',
    'Talent Acquisition Specialist', 'HR Generalist', 'People & Culture Manager'
  ]

  const technologies = [
    'React', 'Node.js', 'Python', 'Java', 'Angular', 'Vue.js', 'Docker', 'Kubernetes',
    'AWS', 'Azure', 'MongoDB', 'PostgreSQL', 'TypeScript', 'PHP', 'Ruby',
    'Go', 'Rust', 'Machine Learning', 'AI', 'DevOps', 'Microservices', 'GraphQL'
  ]

  const searchTemplates = [
    {
      name: "Tech Startups",
      description: "Fast-growing technology companies",
      icon: Code,
      preview: ["Technology", "11-50", "Mumbai"],
      criteria: {
        industries: ["Technology", "SaaS", "Fintech"],
        locations: ["Mumbai", "Bangalore", "Delhi"],
        companySizes: ["11-50", "51-200"],
        keywords: ["startup", "technology", "innovation"],
        jobTitles: ["HR Manager", "Talent Acquisition Manager"],
        technologies: ["React", "Node.js", "Python"]
      }
    },
    {
      name: "Healthcare Companies",
      description: "Medical and healthcare organizations",
      icon: Building,
      preview: ["Healthcare", "201-500", "All India"],
      criteria: {
        industries: ["Healthcare", "Biotech"],
        locations: ["Mumbai", "Delhi", "Bangalore", "Chennai"],
        companySizes: ["201-500", "501-1000"],
        keywords: ["healthcare", "medical", "hospital"],
        jobTitles: ["HR Manager", "Recruitment Head"],
        technologies: []
      }
    },
    {
      name: "Financial Services",
      description: "Banks, insurance, and financial institutions",
      icon: TrendingUp,
      preview: ["Finance", "501-1000", "Major Cities"],
      criteria: {
        industries: ["Finance", "Fintech"],
        locations: ["Mumbai", "Delhi", "Bangalore", "Pune"],
        companySizes: ["501-1000", "1000+"],
        keywords: ["finance", "banking", "insurance"],
        jobTitles: ["HR Manager", "VP HR", "CHRO"],
        technologies: ["Java", "Python", "AWS"]
      }
    },
    {
      name: "E-commerce Giants",
      description: "Large online retail and marketplace companies",
      icon: Globe,
      preview: ["E-commerce", "1000+", "Tier 1 Cities"],
      criteria: {
        industries: ["E-commerce", "Retail"],
        locations: ["Mumbai", "Bangalore", "Delhi", "Hyderabad"],
        companySizes: ["1000+"],
        keywords: ["ecommerce", "retail", "online", "marketplace"],
        jobTitles: ["HR Manager", "Talent Acquisition Manager", "Head of Talent"],
        technologies: ["React", "Node.js", "AWS", "Microservices"]
      }
    },
    {
      name: "Manufacturing Sector",
      description: "Traditional manufacturing and industrial companies",
      icon: Users,
      preview: ["Manufacturing", "501-1000", "Industrial Hubs"],
      criteria: {
        industries: ["Manufacturing", "Automotive"],
        locations: ["Mumbai", "Pune", "Chennai", "Ahmedabad"],
        companySizes: ["501-1000", "1000+"],
        keywords: ["manufacturing", "industrial", "production"],
        jobTitles: ["HR Manager", "HR Business Partner"],
        technologies: []
      }
    },
    {
      name: "AI/ML Companies",
      description: "Artificial intelligence and machine learning focused",
      icon: Sparkles,
      preview: ["AI/ML", "51-200", "Tech Hubs"],
      criteria: {
        industries: ["AI/ML", "Technology"],
        locations: ["Bangalore", "Mumbai", "Hyderabad", "Pune"],
        companySizes: ["51-200", "201-500"],
        keywords: ["artificial intelligence", "machine learning", "AI", "ML", "data science"],
        jobTitles: ["HR Manager", "People Operations Manager"],
        technologies: ["Python", "Machine Learning", "AI", "TensorFlow", "PyTorch"]
      }
    }
  ]

  const sourceInfo = {
    custom_crawler: {
      name: 'Custom Web Crawler',
      icon: Bot,
      description: 'Advanced web crawling with real company data',
      reliability: 90,
      speed: 'Medium',
      cost: 'Free'
    },
    jobspy: {
      name: 'JobSpy',
      icon: Briefcase,
      description: 'Job site scraping (LinkedIn, Indeed, Naukri)',
      reliability: 90,
      speed: 'Fast',
      cost: 'Free'
    },
    crawl4ai: {
      name: 'Crawl4AI',
      icon: Globe,
      description: 'Advanced web crawling and data extraction',
      reliability: 85,
      speed: 'Medium',
      cost: 'Free'
    },
    ai_search: {
      name: 'AI Search',
      icon: Sparkles,
      description: 'Intelligent search using Google Gemini',
      reliability: 80,
      speed: 'Fast',
      cost: 'Tokens'
    }
  }

  const handleCriteriaChange = (field: keyof ComprehensiveLeadCriteria, value: string) => {
    if (value && !configuration.criteria[field].includes(value)) {
      setConfiguration(prev => ({
        ...prev,
        criteria: {
          ...prev.criteria,
          [field]: [...prev.criteria[field], value]
        }
      }))
    }
  }

  const removeCriteriaItem = (field: keyof ComprehensiveLeadCriteria, value: string) => {
    setConfiguration(prev => ({
      ...prev,
      criteria: {
        ...prev.criteria,
        [field]: prev.criteria[field].filter(item => item !== value)
      }
    }))
  }

  const applyTemplate = (template: typeof searchTemplates[0]) => {
    setConfiguration(prev => ({
      ...prev,
      criteria: template.criteria
    }))
    toast.success(`Applied "${template.name}" template`)
  }

  const handleSourceToggle = (source: keyof DiscoveryConfiguration['sources']) => {
    setConfiguration(prev => ({
      ...prev,
      sources: {
        ...prev.sources,
        [source]: !prev.sources[source]
      }
    }))
  }

  const startDiscovery = async () => {
    // Validate configuration
    const hasAnyCriteria = Object.values(configuration.criteria).some(arr => arr.length > 0)
    if (!hasAnyCriteria) {
      toast.error('Please add at least one search criteria')
      return
    }

    const enabledSources = Object.entries(configuration.sources)
      .filter(([_, enabled]) => enabled)
      .map(([source, _]) => source)

    if (enabledSources.length === 0) {
      toast.error('Please enable at least one discovery source')
      return
    }

    setIsDiscovering(true)
    setDiscoveredLeads([])
    setDiscoveryResults(null)

    try {
      // Create task for tracking
      const taskId = `discovery_${Date.now()}`
      addTask({
        id: taskId,
        type: 'ai_search',
        status: 'pending',
        progress: 0,
        message: 'Initializing enhanced lead discovery...',
        searchCriteria: configuration.criteria,
        results: []
      })

      const response = await fetch('/api/leads/discover-companies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          searchCriteria: configuration.criteria,
          sources: configuration.sources,
          limits: configuration.limits,
          enrichment: configuration.enrichment
        })
      })

      const data = await response.json()

      if (response.ok && data.success) {
        setDiscoveredLeads(data.companies || [])
        setDiscoveryResults(data)
        updateTask(taskId, {
          status: 'completed',
          progress: 100,
          message: `Discovery completed! Found ${data.companies?.length || 0} companies`,
          results: data.companies || []
        })
        toast.success(`Successfully discovered ${data.companies?.length || 0} companies!`)
      } else {
        updateTask(taskId, {
          status: 'failed',
          progress: 0,
          message: 'Discovery failed: ' + (data.error || 'Unknown error'),
          results: []
        })
        toast.error(data.error || 'Discovery failed')
      }
    } catch (error) {
      console.error('Discovery error:', error)
      toast.error('Discovery failed. Please try again.')
    } finally {
      setIsDiscovering(false)
    }
  }

  const exportLeads = () => {
    if (discoveredLeads.length === 0) {
      toast.error('No leads to export')
      return
    }

    const csvData = discoveredLeads.map(lead => ({
      'Company Name': lead.companyName,
      'Website': lead.website || '',
      'Industry': lead.industry || '',
      'Location': lead.location || '',
      'Company Size': lead.companySize || '',
      'Active Job Postings': lead.activeJobPostings?.length || 0,
      'Primary Contact': lead.contacts[0]?.name || lead.hiringManager?.name || '',
      'Contact Title': lead.contacts[0]?.title || lead.hiringManager?.title || '',
      'Contact Email': lead.contacts[0]?.email || lead.hiringManager?.email || '',
      'Contact Phone': lead.contacts[0]?.phone || '',
      'LinkedIn': lead.contacts[0]?.linkedin || '',
      'Quality Score': lead.quality.score,
      'Confidence': lead.quality.confidence,
      'Recent Job Postings': lead.hiringSignals.recentJobPostings,
      'Total Job Postings': lead.hiringSignals.totalJobPostings,
      'Technologies': lead.intelligence.technologies.join(', '),
      'Primary Source': lead.sources.primary,
      'Secondary Sources': lead.sources.secondary.join(', ')
    }))

    const csv = [
      Object.keys(csvData[0]).join(','),
      ...csvData.map(row => Object.values(row).map(val => `"${val}"`).join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads_${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    toast.success('Leads exported successfully!')
  }

  const viewLeadDetails = (lead: EnhancedLead) => {
    setSelectedLead(lead)
    setShowLeadDetail(true)
  }

  const getQualityColor = (score: number) => {
    if (score >= 80) return 'text-green-600 dark:text-green-400'
    if (score >= 60) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  const getQualityBadgeVariant = (score: number) => {
    if (score >= 80) return 'default'
    if (score >= 60) return 'secondary'
    return 'destructive'
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Enhanced Lead Discovery</h1>
            <p className="text-muted-foreground mt-2">
              Multi-source lead generation with AI-powered insights and real-time tracking
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={exportLeads}
              variant="outline"
              disabled={discoveredLeads.length === 0}
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Export CSV ({discoveredLeads.length})
            </Button>
            <Button
              onClick={startDiscovery}
              disabled={isDiscovering || hasActiveTasks}
              className="flex items-center gap-2"
            >
              {isDiscovering ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Discovering...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Discovery
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Search Templates */}
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-foreground flex items-center gap-2">
              <Target className="h-5 w-5" />
              Quick Search Templates
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Click on a template to quickly fill the search criteria
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchTemplates.map((template, index) => (
                <div
                  key={index}
                  className="p-4 border border-border rounded-lg cursor-pointer hover:border-primary hover:bg-primary/5 transition-all group"
                  onClick={() => applyTemplate(template)}
                >
                  <div className="flex items-start gap-3">
                    <template.icon className="h-5 w-5 text-primary mt-0.5 group-hover:scale-110 transition-transform" />
                    <div className="flex-1">
                      <h4 className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {template.name}
                      </h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        {template.description}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {template.preview.map((item, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {item}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Configuration Panel */}
          <div className="lg:col-span-2 space-y-6">
            <Tabs defaultValue="criteria" className="space-y-4">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="criteria">Search Criteria</TabsTrigger>
                <TabsTrigger value="sources">Sources</TabsTrigger>
                <TabsTrigger value="limits">Limits</TabsTrigger>
                <TabsTrigger value="enrichment">Enrichment</TabsTrigger>
              </TabsList>

              {/* Search Criteria Tab */}
              <TabsContent value="criteria" className="space-y-4">
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground">Search Criteria</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Define the characteristics of companies you want to discover
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Industries */}
                    <div>
                      <Label className="text-sm font-medium text-foreground">Industries</Label>
                      <div className="flex flex-wrap gap-2 mt-2 mb-3">
                        {configuration.criteria.industries.map(industry => (
                          <Badge
                            key={industry}
                            variant="secondary"
                            className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => removeCriteriaItem('industries', industry)}
                          >
                            {industry} ×
                          </Badge>
                        ))}
                      </div>
                      <Select onValueChange={(value) => handleCriteriaChange('industries', value)}>
                        <SelectTrigger className="border-border">
                          <SelectValue placeholder="Add industry" />
                        </SelectTrigger>
                        <SelectContent>
                          {industries.map(industry => (
                            <SelectItem key={industry} value={industry}>{industry}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Locations */}
                    <div>
                      <Label className="text-sm font-medium text-foreground">Locations</Label>
                      <div className="flex flex-wrap gap-2 mt-2 mb-3">
                        {configuration.criteria.locations.map(location => (
                          <Badge
                            key={location}
                            variant="secondary"
                            className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => removeCriteriaItem('locations', location)}
                          >
                            {location} ×
                          </Badge>
                        ))}
                      </div>
                      <Select onValueChange={(value) => handleCriteriaChange('locations', value)}>
                        <SelectTrigger className="border-border">
                          <SelectValue placeholder="Add location" />
                        </SelectTrigger>
                        <SelectContent>
                          {locations.map(location => (
                            <SelectItem key={location} value={location}>{location}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Company Sizes */}
                    <div>
                      <Label className="text-sm font-medium text-foreground">Company Sizes</Label>
                      <div className="flex flex-wrap gap-2 mt-2 mb-3">
                        {configuration.criteria.companySizes.map(size => (
                          <Badge
                            key={size}
                            variant="secondary"
                            className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => removeCriteriaItem('companySizes', size)}
                          >
                            {size} employees ×
                          </Badge>
                        ))}
                      </div>
                      <Select onValueChange={(value) => handleCriteriaChange('companySizes', value)}>
                        <SelectTrigger className="border-border">
                          <SelectValue placeholder="Add company size" />
                        </SelectTrigger>
                        <SelectContent>
                          {companySizes.map(size => (
                            <SelectItem key={size} value={size}>{size} employees</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Job Titles */}
                    <div>
                      <Label className="text-sm font-medium text-foreground">Target Job Titles</Label>
                      <div className="flex flex-wrap gap-2 mt-2 mb-3">
                        {configuration.criteria.jobTitles.map(title => (
                          <Badge
                            key={title}
                            variant="secondary"
                            className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => removeCriteriaItem('jobTitles', title)}
                          >
                            {title} ×
                          </Badge>
                        ))}
                      </div>
                      <Select onValueChange={(value) => handleCriteriaChange('jobTitles', value)}>
                        <SelectTrigger className="border-border">
                          <SelectValue placeholder="Add job title" />
                        </SelectTrigger>
                        <SelectContent>
                          {jobTitles.map(title => (
                            <SelectItem key={title} value={title}>{title}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Technologies */}
                    <div>
                      <Label className="text-sm font-medium text-foreground">Technologies</Label>
                      <div className="flex flex-wrap gap-2 mt-2 mb-3">
                        {configuration.criteria.technologies.map(tech => (
                          <Badge
                            key={tech}
                            variant="secondary"
                            className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                            onClick={() => removeCriteriaItem('technologies', tech)}
                          >
                            {tech} ×
                          </Badge>
                        ))}
                      </div>
                      <Select onValueChange={(value) => handleCriteriaChange('technologies', value)}>
                        <SelectTrigger className="border-border">
                          <SelectValue placeholder="Add technology" />
                        </SelectTrigger>
                        <SelectContent>
                          {technologies.map(tech => (
                            <SelectItem key={tech} value={tech}>{tech}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Keywords */}
                    <div>
                      <Label className="text-sm font-medium text-foreground">Keywords</Label>
                      <Textarea
                        placeholder="Enter keywords separated by commas (e.g., hiring, recruitment, scaling team)"
                        value={configuration.criteria.keywords.join(', ')}
                        onChange={(e) => {
                          const keywords = e.target.value.split(',').map(k => k.trim()).filter(k => k)
                          setConfiguration(prev => ({
                            ...prev,
                            criteria: { ...prev.criteria, keywords }
                          }))
                        }}
                        className="border-border bg-background text-foreground"
                        rows={3}
                      />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Sources Tab */}
              <TabsContent value="sources" className="space-y-4">
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground">Discovery Sources</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Select which data sources to use for lead discovery
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {Object.entries(sourceInfo).map(([sourceKey, info]) => {
                      const IconComponent = info.icon
                      const isEnabled = configuration.sources[sourceKey as keyof typeof configuration.sources]

                      return (
                        <div
                          key={sourceKey}
                          className={`p-4 rounded-lg border-2 transition-all cursor-pointer ${
                            isEnabled
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:border-primary/50'
                          }`}
                          onClick={() => handleSourceToggle(sourceKey as keyof typeof configuration.sources)}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-lg ${isEnabled ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                              <IconComponent className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <h3 className="font-semibold text-foreground">{info.name}</h3>
                                <Switch
                                  checked={isEnabled}
                                  onCheckedChange={() => handleSourceToggle(sourceKey as keyof typeof configuration.sources)}
                                />
                              </div>
                              <p className="text-sm text-muted-foreground mt-1">{info.description}</p>
                              <div className="flex gap-4 mt-2">
                                <span className="text-xs text-muted-foreground">
                                  Reliability: {info.reliability}%
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  Speed: {info.speed}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  Cost: {info.cost}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Limits Tab */}
              <TabsContent value="limits" className="space-y-4">
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground">Discovery Limits</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Set constraints on discovery process
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label className="text-sm font-medium text-foreground">Maximum Results</Label>
                      <Select
                        value={configuration.limits.maxResults.toString()}
                        onValueChange={(value) => setConfiguration(prev => ({
                          ...prev,
                          limits: { ...prev.limits, maxResults: parseInt(value) }
                        }))}
                      >
                        <SelectTrigger className="border-border">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="50">50 leads</SelectItem>
                          <SelectItem value="100">100 leads</SelectItem>
                          <SelectItem value="200">200 leads</SelectItem>
                          <SelectItem value="500">500 leads</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="text-sm font-medium text-foreground">Maximum Time (minutes)</Label>
                      <Select
                        value={configuration.limits.maxTimeMinutes.toString()}
                        onValueChange={(value) => setConfiguration(prev => ({
                          ...prev,
                          limits: { ...prev.limits, maxTimeMinutes: parseInt(value) }
                        }))}
                      >
                        <SelectTrigger className="border-border">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10 minutes</SelectItem>
                          <SelectItem value="20">20 minutes</SelectItem>
                          <SelectItem value="30">30 minutes</SelectItem>
                          <SelectItem value="60">60 minutes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Enrichment Tab */}
              <TabsContent value="enrichment" className="space-y-4">
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground">Data Enrichment</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Enhance discovered leads with additional data and intelligence
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-sm font-medium text-foreground">Contact Enrichment</Label>
                          <p className="text-xs text-muted-foreground">Find and verify email addresses and phone numbers</p>
                        </div>
                        <Switch
                          checked={configuration.enrichment.contactEnrichment}
                          onCheckedChange={(checked) => setConfiguration(prev => ({
                            ...prev,
                            enrichment: { ...prev.enrichment, contactEnrichment: checked }
                          }))}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-sm font-medium text-foreground">Company Intelligence</Label>
                          <p className="text-xs text-muted-foreground">Gather company data, news, and market insights</p>
                        </div>
                        <Switch
                          checked={configuration.enrichment.companyIntelligence}
                          onCheckedChange={(checked) => setConfiguration(prev => ({
                            ...prev,
                            enrichment: { ...prev.enrichment, companyIntelligence: checked }
                          }))}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-sm font-medium text-foreground">Hiring Signals Analysis</Label>
                          <p className="text-xs text-muted-foreground">Analyze job postings and growth indicators</p>
                        </div>
                        <Switch
                          checked={configuration.enrichment.hiringSignalsAnalysis}
                          onCheckedChange={(checked) => setConfiguration(prev => ({
                            ...prev,
                            enrichment: { ...prev.enrichment, hiringSignalsAnalysis: checked }
                          }))}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="text-sm font-medium text-foreground">Competitor Research</Label>
                          <p className="text-xs text-muted-foreground">Identify competitors and market positioning</p>
                        </div>
                        <Switch
                          checked={configuration.enrichment.competitorResearch}
                          onCheckedChange={(checked) => setConfiguration(prev => ({
                            ...prev,
                            enrichment: { ...prev.enrichment, competitorResearch: checked }
                          }))}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Results Panel */}
          <div className="space-y-6">
            {/* Discovery Status */}
            {discoveryResults && (
              <Card className="border-border">
                <CardHeader>
                  <CardTitle className="text-foreground flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Discovery Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Total Leads</p>
                      <p className="font-semibold text-foreground">{discoveryResults.summary?.totalLeads || 0}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Avg Confidence</p>
                      <p className="font-semibold text-foreground">{discoveryResults.summary?.avgConfidence || 0}%</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">High Quality</p>
                      <p className="font-semibold text-foreground">{discoveryResults.summary?.highQualityLeads || 0}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Enriched</p>
                      <p className="font-semibold text-foreground">{discoveryResults.summary?.enrichedLeads || 0}</p>
                    </div>
                  </div>
                  <Separator />
                  <div className="text-xs text-muted-foreground">
                    <p>Processing Time: {Math.round((discoveryResults.processingTime || 0) / 1000)}s</p>
                    <p>Tokens Used: {discoveryResults.tokensUsed || 0}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Discovered Leads */}
            <Card className="border-border">
              <CardHeader>
                <CardTitle className="text-foreground flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Discovered Leads ({discoveredLeads.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {discoveredLeads.length === 0 ? (
                  <div className="text-center py-8">
                    <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No leads discovered yet</p>
                    <p className="text-sm text-muted-foreground">Configure your search and start discovery</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {discoveredLeads.map((lead, index) => (
                      <div
                        key={lead.id || index}
                        className="p-3 border border-border rounded-lg hover:border-primary/50 transition-colors cursor-pointer"
                        onClick={() => viewLeadDetails(lead)}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1">
                            <h4 className="font-medium text-sm text-foreground">{lead.companyName}</h4>
                            <p className="text-xs text-muted-foreground">
                              {lead.industry} • {lead.location} • {lead.companySize}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={getQualityBadgeVariant(lead.quality.score)} className="text-xs">
                              {lead.quality.score}
                            </Badge>
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                              <Eye className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>

                        {lead.contacts[0] && (
                          <div className="text-xs mb-2">
                            <p className="font-medium text-foreground">{lead.contacts[0].name}</p>
                            <p className="text-muted-foreground">{lead.contacts[0].title}</p>
                          </div>
                        )}

                        <div className="flex justify-between items-center">
                          <Badge variant="outline" className="text-xs">
                            {lead.sources.primary}
                          </Badge>
                          <div className="flex gap-1">
                            {lead.hiringSignals.recentJobPostings > 0 && (
                              <Badge variant="secondary" className="text-xs">
                                {lead.hiringSignals.recentJobPostings} jobs
                              </Badge>
                            )}
                            {lead.contacts[0]?.email && (
                              <Mail className="h-3 w-3 text-green-600 dark:text-green-400" />
                            )}
                            {lead.website && (
                              <ExternalLink className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Lead Detail Modal */}
        <Dialog open={showLeadDetail} onOpenChange={setShowLeadDetail}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-foreground">Lead Details</DialogTitle>
            </DialogHeader>
            {selectedLead && (
              <div className="space-y-6">
                {/* Company Overview */}
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground flex items-center gap-2">
                      <Building className="h-5 w-5" />
                      {selectedLead.companyName}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Industry</p>
                        <p className="font-medium text-foreground">{selectedLead.industry || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Location</p>
                        <p className="font-medium text-foreground">{selectedLead.location || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Company Size</p>
                        <p className="font-medium text-foreground">{selectedLead.companySize || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Employee Count</p>
                        <p className="font-medium text-foreground">{selectedLead.employeeCount || 'N/A'}</p>
                      </div>
                    </div>
                    {selectedLead.website && (
                      <div>
                        <p className="text-muted-foreground">Website</p>
                        <a
                          href={selectedLead.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center gap-1"
                        >
                          {selectedLead.website}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Contacts */}
                {selectedLead.contacts && selectedLead.contacts.length > 0 && (
                  <Card className="border-border">
                    <CardHeader>
                      <CardTitle className="text-foreground flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Contacts ({selectedLead.contacts?.length || 0})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {selectedLead.contacts.map((contact, index) => (
                          <div key={index} className="p-3 border border-border rounded-lg">
                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div>
                                <p className="text-muted-foreground">Name</p>
                                <p className="font-medium text-foreground">{contact.name || 'N/A'}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Title</p>
                                <p className="font-medium text-foreground">{contact.title || 'N/A'}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Email</p>
                                <p className="font-medium text-foreground">{contact.email || 'N/A'}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Phone</p>
                                <p className="font-medium text-foreground">{contact.phone || 'N/A'}</p>
                              </div>
                            </div>
                            {contact.linkedin && (
                              <div className="mt-2">
                                <a
                                  href={contact.linkedin}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:underline flex items-center gap-1 text-sm"
                                >
                                  LinkedIn Profile
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Active Job Postings */}
                {selectedLead.activeJobPostings && selectedLead.activeJobPostings.length > 0 && (
                  <Card className="border-border">
                    <CardHeader>
                      <CardTitle className="text-foreground flex items-center gap-2">
                        <Briefcase className="h-5 w-5" />
                        Active Job Postings ({selectedLead.activeJobPostings.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {selectedLead.activeJobPostings.slice(0, 5).map((job, index) => (
                          <div key={index} className="p-4 border border-border rounded-lg">
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-medium text-foreground">{job.title}</h4>
                              <Badge variant={job.remote ? "secondary" : "outline"} className="text-xs">
                                {job.remote ? 'Remote' : job.location}
                              </Badge>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-sm mb-3">
                              <div>
                                <p className="text-muted-foreground">Job Type</p>
                                <p className="font-medium text-foreground">{job.jobType || 'Full-time'}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Experience Level</p>
                                <p className="font-medium text-foreground">{job.experienceLevel || 'Mid-level'}</p>
                              </div>
                              {job.salaryMin && (
                                <div>
                                  <p className="text-muted-foreground">Salary Range</p>
                                  <p className="font-medium text-foreground">
                                    ₹{job.salaryMin?.toLocaleString()} - ₹{job.salaryMax?.toLocaleString()}
                                  </p>
                                </div>
                              )}
                              <div>
                                <p className="text-muted-foreground">Posted Date</p>
                                <p className="font-medium text-foreground">
                                  {new Date(job.datePosted).toLocaleDateString()}
                                </p>
                              </div>
                            </div>

                            {job.skills && job.skills.length > 0 && (
                              <div className="mb-3">
                                <p className="text-muted-foreground text-sm mb-2">Required Skills</p>
                                <div className="flex flex-wrap gap-1">
                                  {job.skills.slice(0, 6).map((skill, skillIndex) => (
                                    <Badge key={skillIndex} variant="outline" className="text-xs">
                                      {skill}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}

                            {job.description && (
                              <div className="mb-3">
                                <p className="text-muted-foreground text-sm mb-1">Description</p>
                                <p className="text-sm text-foreground line-clamp-3">
                                  {job.description.substring(0, 200)}...
                                </p>
                              </div>
                            )}

                            {job.jobUrl && (
                              <div className="flex justify-end">
                                <a
                                  href={job.jobUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:underline flex items-center gap-1 text-sm"
                                >
                                  View Job Posting
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                          </div>
                        ))}

                        {selectedLead.activeJobPostings.length > 5 && (
                          <div className="text-center">
                            <Badge variant="outline" className="text-xs">
                              +{selectedLead.activeJobPostings.length - 5} more job postings
                            </Badge>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Hiring Manager */}
                {selectedLead.hiringManager && (
                  <Card className="border-border">
                    <CardHeader>
                      <CardTitle className="text-foreground flex items-center gap-2">
                        <User className="h-5 w-5" />
                        Hiring Manager
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div>
                            <p className="text-muted-foreground">Name</p>
                            <p className="font-medium text-foreground">{selectedLead.hiringManager.name}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Title</p>
                            <p className="font-medium text-foreground">{selectedLead.hiringManager.title}</p>
                          </div>
                        </div>

                        <div>
                          <p className="text-muted-foreground text-sm">Email</p>
                          <p className="font-medium text-foreground">{selectedLead.hiringManager.email}</p>
                        </div>

                        {selectedLead.hiringManager.likely_contacts && selectedLead.hiringManager.likely_contacts.length > 0 && (
                          <div>
                            <p className="text-muted-foreground text-sm mb-2">Likely Additional Contacts</p>
                            <div className="flex flex-wrap gap-1">
                              {selectedLead.hiringManager.likely_contacts.map((contact, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {contact}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Hiring Signals */}
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground flex items-center gap-2">
                      <TrendingUp className="h-5 w-5" />
                      Hiring Signals
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                      <div>
                        <p className="text-muted-foreground">Total Job Postings</p>
                        <p className="font-medium text-foreground">{selectedLead.hiringSignals?.totalJobPostings || 0}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Recent Postings</p>
                        <p className="font-medium text-foreground">{selectedLead.hiringSignals?.recentJobPostings || 0}</p>
                      </div>
                    </div>

                    {selectedLead.hiringSignals?.urgentPositions && selectedLead.hiringSignals.urgentPositions.length > 0 && (
                      <div className="mb-3">
                        <p className="text-muted-foreground text-sm mb-2">Urgent Positions</p>
                        <div className="flex flex-wrap gap-1">
                          {selectedLead.hiringSignals.urgentPositions.map((position, index) => (
                            <Badge key={index} variant="destructive" className="text-xs">
                              {position}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedLead.hiringSignals?.technicalRoles && selectedLead.hiringSignals.technicalRoles.length > 0 && (
                      <div>
                        <p className="text-muted-foreground text-sm mb-2">Technical Roles</p>
                        <div className="flex flex-wrap gap-1">
                          {selectedLead.hiringSignals.technicalRoles.map((role, index) => (
                            <Badge key={index} variant="secondary" className="text-xs">
                              {role}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Quality Metrics */}
                <Card className="border-border">
                  <CardHeader>
                    <CardTitle className="text-foreground flex items-center gap-2">
                      <Star className="h-5 w-5" />
                      Quality Metrics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Overall Score</span>
                          <span className={`font-medium ${getQualityColor(selectedLead.quality.score)}`}>
                            {selectedLead.quality.score}/100
                          </span>
                        </div>
                        <Progress value={selectedLead.quality.score} className="h-2 mt-1" />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Confidence</span>
                          <span className="font-medium text-foreground">
                            {Math.round(selectedLead.quality.confidence * 100)}%
                          </span>
                        </div>
                        <Progress value={selectedLead.quality.confidence * 100} className="h-2 mt-1" />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Completeness</span>
                          <span className="font-medium text-foreground">
                            {Math.round(selectedLead.quality.completeness * 100)}%
                          </span>
                        </div>
                        <Progress value={selectedLead.quality.completeness * 100} className="h-2 mt-1" />
                      </div>
                      <div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Freshness</span>
                          <span className="font-medium text-foreground">
                            {Math.round(selectedLead.quality.freshness * 100)}%
                          </span>
                        </div>
                        <Progress value={selectedLead.quality.freshness * 100} className="h-2 mt-1" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}