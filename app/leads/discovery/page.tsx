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
  Loader2,
  MessageSquare,
  Github,
  Linkedin,
  Brain,
  Zap,
  Shield,
  Rss,
  Twitter,
  Home,
  ChartBar,
  Rocket,
  Network,
  Coffee,
  Monitor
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
  timeFrame: 'today' | 'week' | 'month' | 'all'
  sources: {
    // Global Job Platforms
    reddit_jobs: boolean
    github_jobs: boolean
    linkedin_jobs: boolean
    stackoverflow_jobs: boolean
    indeed_jobs: boolean
    glassdoor_jobs: boolean
    angellist_jobs: boolean
    remote_ok: boolean
    we_work_remotely: boolean

    // Indian Job Platforms
    naukri_jobs: boolean
    instahyre_jobs: boolean
    hirist_jobs: boolean
    foundit_jobs: boolean
    apna_jobs: boolean

    // Tech & Startup Sources
    hackernews_hiring: boolean
    ycombinator_jobs: boolean
    startup_jobs: boolean
    dice_jobs: boolean
    cyberseek_jobs: boolean

    // Social & Other Sources
    twitter_hiring: boolean
    crunchbase_hiring: boolean
    rss_feeds: boolean

    // AI & Advanced Sources
    custom_crawler: boolean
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
  timeFrame: 'week',
  sources: {
    // Global Job Platforms (enabled by default for best results)
    reddit_jobs: true,
    github_jobs: true,
    linkedin_jobs: true,
    stackoverflow_jobs: true,
    indeed_jobs: true,
    glassdoor_jobs: true,
    angellist_jobs: true,
    remote_ok: true,
    we_work_remotely: true,

    // Indian Job Platforms (enabled by default for Indian market)
    naukri_jobs: true,
    instahyre_jobs: true,
    hirist_jobs: true,
    foundit_jobs: true,
    apna_jobs: false, // disabled by default (blue-collar focus)

    // Tech & Startup Sources
    hackernews_hiring: true,
    ycombinator_jobs: true,
    startup_jobs: true,
    dice_jobs: false, // disabled by default (specific tech roles)
    cyberseek_jobs: false, // disabled by default (cybersecurity focus)

    // Social & Other Sources
    twitter_hiring: true,
    crunchbase_hiring: true,
    rss_feeds: true,

    // AI & Advanced Sources
    custom_crawler: true,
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
  const [availableSources, setAvailableSources] = useState<any[]>([])
  const [loadingSources, setLoadingSources] = useState(true)

  const { hasActiveTasks } = useLeadDiscoveryQueue()
  const { addTask, updateTask } = useLeadDiscoveryActions()

  // Fetch available sources from database
  useEffect(() => {
    const fetchSources = async () => {
      try {
        setLoadingSources(true)
        const response = await fetch('/api/leads/sources')
        if (response.ok) {
          const data = await response.json()
          setAvailableSources(data.sources || [])
        }
      } catch (error) {
        console.error('Error fetching sources:', error)
      } finally {
        setLoadingSources(false)
      }
    }
    fetchSources()
  }, [])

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
    // Global Job Platforms
    reddit_jobs: {
      name: 'Reddit Jobs',
      icon: MessageSquare,
      description: 'r/forhire, r/hiring, and job-related subreddits',
      reliability: 85,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },
    github_jobs: {
      name: 'GitHub Jobs',
      icon: Github,
      description: 'Developer jobs from GitHub community',
      reliability: 90,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },
    linkedin_jobs: {
      name: 'LinkedIn Jobs',
      icon: Linkedin,
      description: 'Professional network job postings',
      reliability: 95,
      speed: 'Medium',
      cost: 'Free',
      category: 'Global'
    },
    stackoverflow_jobs: {
      name: 'Stack Overflow Jobs',
      icon: Code,
      description: 'Developer-focused job board',
      reliability: 88,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },
    indeed_jobs: {
      name: 'Indeed',
      icon: Briefcase,
      description: 'World\'s largest job search engine',
      reliability: 95,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },
    glassdoor_jobs: {
      name: 'Glassdoor',
      icon: Building,
      description: 'Company reviews and job listings',
      reliability: 85,
      speed: 'Medium',
      cost: 'Free',
      category: 'Global'
    },
    angellist_jobs: {
      name: 'AngelList',
      icon: Rocket,
      description: 'Startup and tech company jobs',
      reliability: 82,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },
    remote_ok: {
      name: 'Remote OK',
      icon: Globe,
      description: 'Remote work opportunities worldwide',
      reliability: 80,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },
    we_work_remotely: {
      name: 'We Work Remotely',
      icon: Home,
      description: 'Remote-first job board',
      reliability: 78,
      speed: 'Fast',
      cost: 'Free',
      category: 'Global'
    },

    // Indian Job Platforms
    naukri_jobs: {
      name: 'Naukri.com',
      icon: Users,
      description: 'India\'s #1 job portal',
      reliability: 95,
      speed: 'Fast',
      cost: 'Free',
      category: 'Indian'
    },
    instahyre_jobs: {
      name: 'Instahyre',
      icon: Zap,
      description: 'Tech jobs for Indian professionals',
      reliability: 88,
      speed: 'Fast',
      cost: 'Free',
      category: 'Indian'
    },
    hirist_jobs: {
      name: 'Hirist',
      icon: Monitor,
      description: 'IT jobs and tech talent in India',
      reliability: 85,
      speed: 'Fast',
      cost: 'Free',
      category: 'Indian'
    },
    foundit_jobs: {
      name: 'Foundit',
      icon: Search,
      description: 'Professional jobs (formerly Monster India)',
      reliability: 82,
      speed: 'Medium',
      cost: 'Free',
      category: 'Indian'
    },
    apna_jobs: {
      name: 'Apna',
      icon: Coffee,
      description: 'Local and blue-collar jobs in India',
      reliability: 75,
      speed: 'Fast',
      cost: 'Free',
      category: 'Indian'
    },

    // Tech & Startup Sources
    hackernews_hiring: {
      name: 'Hacker News Hiring',
      icon: Brain,
      description: 'Monthly "Who\'s Hiring" threads',
      reliability: 85,
      speed: 'Medium',
      cost: 'Free',
      category: 'Tech'
    },
    ycombinator_jobs: {
      name: 'Y Combinator Jobs',
      icon: Target,
      description: 'YC startup job opportunities',
      reliability: 90,
      speed: 'Fast',
      cost: 'Free',
      category: 'Tech'
    },
    startup_jobs: {
      name: 'Startup Jobs',
      icon: TrendingUp,
      description: 'Early-stage startup opportunities',
      reliability: 80,
      speed: 'Fast',
      cost: 'Free',
      category: 'Tech'
    },
    dice_jobs: {
      name: 'Dice',
      icon: Database,
      description: 'Technology professionals job board',
      reliability: 85,
      speed: 'Medium',
      cost: 'Free',
      category: 'Tech'
    },
    cyberseek_jobs: {
      name: 'CyberSeek',
      icon: Shield,
      description: 'Cybersecurity job market data',
      reliability: 82,
      speed: 'Medium',
      cost: 'Free',
      category: 'Tech'
    },

    // Social & Other Sources
    twitter_hiring: {
      name: 'Twitter Hiring',
      icon: Twitter,
      description: 'Job posts from Twitter/X',
      reliability: 70,
      speed: 'Fast',
      cost: 'Free',
      category: 'Social'
    },
    crunchbase_hiring: {
      name: 'Crunchbase',
      icon: ChartBar,
      description: 'Startup and funding data',
      reliability: 88,
      speed: 'Medium',
      cost: 'Free',
      category: 'Social'
    },
    rss_feeds: {
      name: 'RSS Job Feeds',
      icon: Rss,
      description: 'Aggregated job feeds from multiple sources',
      reliability: 85,
      speed: 'Fast',
      cost: 'Free',
      category: 'Social'
    },

    // AI & Advanced Sources
    custom_crawler: {
      name: 'Custom Web Crawler',
      icon: Bot,
      description: 'Advanced web crawling with real company data',
      reliability: 90,
      speed: 'Medium',
      cost: 'Free',
      category: 'Advanced'
    },
    ai_search: {
      name: 'AI Search',
      icon: Sparkles,
      description: 'Intelligent search using Google Gemini',
      reliability: 80,
      speed: 'Fast',
      cost: 'Tokens',
      category: 'Advanced'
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

      // Try the enhanced Python API first, fallback to original API
      let response
      let data

      try {
        // Use the new enhanced Python API endpoints
        const pythonApiUrl = 'http://localhost:5001/search-all-sources'

        const pythonResponse = await fetch(pythonApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            criteria: {
              keywords: [...configuration.criteria.keywords, ...configuration.criteria.jobTitles],
              locations: configuration.criteria.locations,
              industries: configuration.criteria.industries,
              technologies: configuration.criteria.technologies,
              companySizes: configuration.criteria.companySizes,
              time_filter: configuration.timeFrame
            },
            enabled_sources: enabledSources,
            limits: configuration.limits,
            enrichment: configuration.enrichment
          })
        })

        if (pythonResponse.ok) {
          const pythonData = await pythonResponse.json()

          // Handle both successful results and 0 results with errors
          if (pythonData.leads && pythonData.leads.length > 0) {
            // Transform Python API response to match UI format
            const transformedLeads = pythonData.leads.map((lead: any) => ({
              id: lead.lead_id || lead.id || `lead_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              companyName: lead.company_name || lead.companyName,
              industry: lead.industry || 'Technology',
              location: lead.location || 'Remote',
              companySize: lead.company_size || '51-200',
              website: lead.company_website || lead.website || '',
              companyWebsite: lead.company_website || lead.website || '',
              companyDomain: lead.company_domain || lead.domain || '',
              activeJobPostings: lead.hiring_posts?.map((post: any) => ({
                title: post.post_title || 'Open Position',
                location: post.location || lead.location,
                jobUrl: post.post_url || '',
                datePosted: post.posted_date || new Date().toISOString(),
                jobType: 'Full-time',
                remote: post.location?.toLowerCase().includes('remote') || false,
                skills: post.tech_stack || [],
                experienceLevel: 'Mid-level',
                description: post.post_content || ''
              })) || [],
              contacts: lead.contacts?.map((contact: any) => ({
                email: contact.value || contact.email,
                type: contact.type || 'email',
                name: contact.name || '',
                title: contact.title || '',
                linkedin: contact.linkedin || ''
              })) || [],
              hiringManager: {
                name: lead.contacts?.[0]?.name || 'Hiring Manager',
                title: lead.contacts?.[0]?.title || 'HR Manager',
                email: lead.contacts?.[0]?.value || lead.contacts?.[0]?.email || '',
                likely_contacts: []
              },
              hiringSignals: {
                totalJobPostings: lead.hiring_signals?.total_posts || lead.hiring_posts?.length || 0,
                recentJobPostings: lead.hiring_signals?.total_posts || lead.hiring_posts?.length || 0,
                urgentPositions: lead.hiring_signals?.urgency === 'high' ? ['Multiple Openings'] : [],
                growthIndicators: [],
                technicalRoles: lead.tech_stack || []
              },
              intelligence: {
                technologies: lead.tech_stack || [],
                competitors: [],
                recentNews: [],
                socialPresence: {},
                keyPeople: []
              },
              quality: {
                score: Math.round((lead.lead_score || lead.confidence_score || 0.75) * 100),
                confidence: lead.confidence_score || lead.lead_score || 0.75,
                completeness: 0.8,
                freshness: 0.9,
                relevance: 0.8
              },
              sources: {
                primary: lead.data_sources?.[0] || 'python_api',
                secondary: lead.data_sources?.slice(1) || [],
                lastUpdated: {},
                verificationStatus: 'verified' as const
              },
              metadata: {
                createdAt: lead.created_at || new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                processedBy: lead.data_sources || ['python_api'],
                errors: []
              }
            }))

            setDiscoveredLeads(transformedLeads)
            setDiscoveryResults({
              success: true,
              summary: {
                totalLeads: transformedLeads.length,
                avgConfidence: Math.round((transformedLeads.reduce((sum: number, lead: any) => sum + lead.quality.score, 0) / transformedLeads.length) || 0),
                highQualityLeads: transformedLeads.filter((lead: any) => lead.quality.score >= 80).length,
                enrichedLeads: transformedLeads.filter((lead: any) => lead.contacts.length > 0).length
              },
              processingTime: 5000,
              tokensUsed: 0,
              companies: transformedLeads,
              sources_used: pythonData.sources_used || ['Python API'],
              message: pythonData.message || `Found ${transformedLeads.length} companies`
            })

            updateTask(taskId, {
              status: 'completed',
              progress: 100,
              message: `Discovery completed! Found ${transformedLeads.length} companies from Python API`,
              results: transformedLeads
            })

            toast.success(`Successfully discovered ${transformedLeads.length} companies using enhanced API!`)
            return
          } else {
            // Handle 0 results case - show errors if available
            const errorMessage = pythonData.errors && pythonData.errors.length > 0
              ? `No leads found. Sources attempted: ${pythonData.sources_attempted?.join(', ') || 'Unknown'}. Errors: ${pythonData.errors.slice(0, 3).join('; ')}`
              : pythonData.message || 'No leads found from Python API'

            setDiscoveredLeads([])
            setDiscoveryResults({
              success: false,
              summary: {
                totalLeads: 0,
                avgConfidence: 0,
                highQualityLeads: 0,
                enrichedLeads: 0
              },
              processingTime: 3000,
              tokensUsed: 0,
              companies: [],
              sources_used: pythonData.sources_attempted || [],
              message: errorMessage,
              errors: pythonData.errors || []
            })

            updateTask(taskId, {
              status: 'completed',
              progress: 100,
              message: errorMessage,
              results: []
            })

            toast.error(`${errorMessage}`)
            return
          }
        }
      } catch (pythonError) {
        console.log('Python API not available, falling back to original API:', pythonError)
      }

      // Fallback to original API
      response = await fetch('/api/leads/discover-companies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          searchCriteria: configuration.criteria,
          timeFrame: configuration.timeFrame,
          sources: configuration.sources,
          limits: configuration.limits,
          enrichment: configuration.enrichment
        })
      })

      data = await response.json()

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

  const quickTrendingSearch = async () => {
    setIsDiscovering(true)
    setDiscoveredLeads([])
    setDiscoveryResults(null)

    try {
      // Try Python API trending endpoint first
      try {
        const response = await fetch('http://localhost:5001/get-trending-companies')

        if (response.ok) {
          const data = await response.json()

          if (data.success && data.trending_companies) {
            // Transform trending companies to lead format
            const transformedLeads = data.trending_companies.map((lead: any) => ({
              id: lead.lead_id || `trend_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              companyName: lead.company_name || lead.companyName,
              industry: lead.industry || 'Technology',
              location: lead.location || 'Remote',
              companySize: lead.company_size || '51-200',
              website: lead.company_website || lead.website || '',
              companyWebsite: lead.company_website || lead.website || '',
              companyDomain: lead.company_domain || lead.domain || '',
              activeJobPostings: lead.hiring_posts?.map((post: any) => ({
                title: post.post_title || 'Open Position',
                location: post.location || lead.location,
                jobUrl: post.post_url || '',
                datePosted: post.posted_date || new Date().toISOString(),
                jobType: 'Full-time',
                remote: post.location?.toLowerCase().includes('remote') || false,
                skills: post.tech_stack || [],
                experienceLevel: 'Mid-level',
                description: post.post_content || ''
              })) || [],
              contacts: lead.contacts?.map((contact: any) => ({
                email: contact.value || contact.email,
                type: contact.type || 'email',
                name: contact.name || '',
                title: contact.title || '',
                linkedin: contact.linkedin || ''
              })) || [],
              hiringManager: {
                name: lead.contacts?.[0]?.name || 'Hiring Manager',
                title: lead.contacts?.[0]?.title || 'HR Manager',
                email: lead.contacts?.[0]?.value || lead.contacts?.[0]?.email || '',
                likely_contacts: []
              },
              hiringSignals: {
                totalJobPostings: lead.hiring_signals?.total_posts || lead.hiring_posts?.length || 0,
                recentJobPostings: lead.hiring_signals?.total_posts || lead.hiring_posts?.length || 0,
                urgentPositions: lead.hiring_signals?.urgency === 'high' ? ['Multiple Openings'] : [],
                growthIndicators: ['Trending'],
                technicalRoles: lead.tech_stack || []
              },
              intelligence: {
                technologies: lead.tech_stack || [],
                competitors: [],
                recentNews: [],
                socialPresence: {},
                keyPeople: []
              },
              quality: {
                score: Math.round((lead.lead_score || lead.confidence_score || 0.75) * 100),
                confidence: lead.confidence_score || lead.lead_score || 0.75,
                completeness: 0.8,
                freshness: 0.9,
                relevance: 0.8
              },
              sources: {
                primary: 'trending_api',
                secondary: lead.data_sources?.slice(1) || [],
                lastUpdated: {},
                verificationStatus: 'verified' as const
              },
              metadata: {
                createdAt: lead.created_at || new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                processedBy: ['trending_api'],
                errors: []
              }
            }))

            setDiscoveredLeads(transformedLeads)
            setDiscoveryResults({
              success: true,
              summary: {
                totalLeads: transformedLeads.length,
                avgConfidence: Math.round((transformedLeads.reduce((sum: number, lead: any) => sum + lead.quality.score, 0) / transformedLeads.length) || 0),
                highQualityLeads: transformedLeads.filter((lead: any) => lead.quality.score >= 80).length,
                enrichedLeads: transformedLeads.filter((lead: any) => lead.contacts.length > 0).length
              },
              processingTime: 3000,
              tokensUsed: 0,
              companies: transformedLeads,
              sources_used: data.sources || ['Trending API'],
              message: `Found ${transformedLeads.length} trending companies`
            })

            toast.success(`Found ${transformedLeads.length} trending companies!`)
            return
          }
        }
      } catch (error) {
        console.log('Trending API not available:', error)
        toast.error('Trending companies API is not available')
      }

      // No fallback - return empty results with proper message
      setDiscoveredLeads([])
      setDiscoveryResults({
        success: false,
        summary: {
          totalLeads: 0,
          avgConfidence: 0,
          highQualityLeads: 0,
          enrichedLeads: 0
        },
        processingTime: 1000,
        tokensUsed: 0,
        companies: [],
        sources_used: [],
        message: 'No trending companies available - API service offline'
      })

      toast.error('No trending companies available - API service offline')

    } catch (error) {
      console.error('Trending search error:', error)
      toast.error('Failed to load trending companies')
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
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Enhanced Lead Discovery</h1>
            <p className="text-muted-foreground mt-2">
              Multi-source lead generation with AI-powered insights and real-time tracking
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={() => quickTrendingSearch()}
              variant="secondary"
              disabled={isDiscovering}
              className="flex items-center gap-2"
            >
              <TrendingUp className="h-4 w-4" />
              Trending Companies
            </Button>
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
                    <CardTitle className="text-foreground flex items-center gap-2">
                      <Network className="h-5 w-5" />
                      Discovery Sources ({loadingSources ? '...' : availableSources.length} Available)
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Select which job platforms and sources to crawl for leads. {loadingSources ? 'Loading sources...' : `${availableSources.filter(s => s.status === 'active').length} active sources available`}
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const allEnabled = Object.keys(sourceInfo).reduce((acc, key) => ({
                            ...acc,
                            [key]: true
                          }), {} as any)
                          setConfiguration(prev => ({ ...prev, sources: { ...prev.sources, ...allEnabled } }))
                        }}
                      >
                        Enable All
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const allDisabled = Object.keys(sourceInfo).reduce((acc, key) => ({
                            ...acc,
                            [key]: false
                          }), {} as any)
                          setConfiguration(prev => ({ ...prev, sources: { ...prev.sources, ...allDisabled } }))
                        }}
                      >
                        Disable All
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {loadingSources ? (
                      <div className="text-center py-8 text-muted-foreground">Loading sources...</div>
                    ) : availableSources.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-muted-foreground">No sources available</p>
                        <Button variant="link" onClick={() => window.location.href = '/leads/sources'}>
                          Go to Sources Management
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {availableSources.filter(source => source.status === 'active').map((source) => {
                            const isEnabled = configuration.sources[source.type as keyof typeof configuration.sources] || false

                            return (
                              <div
                                key={source.id}
                                className={`p-3 rounded-lg border-2 transition-all cursor-pointer ${
                                  isEnabled
                                    ? 'border-primary bg-primary/5'
                                    : 'border-border hover:border-primary/50'
                                }`}
                                onClick={() => handleSourceToggle(source.type as keyof typeof configuration.sources)}
                              >
                                <div className="flex items-start gap-3">
                                  <div className={`p-2 rounded-lg ${isEnabled ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                                    <Globe className="h-4 w-4" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                      <h4 className="font-medium text-foreground text-sm truncate">{source.name}</h4>
                                      <Switch
                                        checked={isEnabled}
                                        onCheckedChange={() => handleSourceToggle(source.type as keyof typeof configuration.sources)}
                                        className="ml-2 flex-shrink-0"
                                      />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">{source.configuration?.description || source.type}</p>
                                    <div className="flex gap-2 mt-2 text-xs text-muted-foreground">
                                      <span>Type: {source.type}</span>
                                      {source.totalLeadsCollected > 0 && (
                                        <span className="text-green-600">• {source.totalLeadsCollected} leads</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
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
                      <Label className="text-sm font-medium text-foreground flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        Time Frame
                      </Label>
                      <p className="text-xs text-muted-foreground mb-2">
                        Filter job postings by how recently they were posted
                      </p>
                      <Select
                        value={configuration.timeFrame}
                        onValueChange={(value: 'today' | 'week' | 'month' | 'all') => setConfiguration(prev => ({
                          ...prev,
                          timeFrame: value
                        }))}
                      >
                        <SelectTrigger className="border-border">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="today">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4" />
                              Today (Last 24 hours)
                            </div>
                          </SelectItem>
                          <SelectItem value="week">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4" />
                              This Week (Last 7 days)
                            </div>
                          </SelectItem>
                          <SelectItem value="month">
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4" />
                              This Month (Last 30 days)
                            </div>
                          </SelectItem>
                          <SelectItem value="all">
                            <div className="flex items-center gap-2">
                              <Globe className="h-4 w-4" />
                              All Time (No filter)
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <Separator />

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

            {/* Source Performance Statistics */}
            {discoveryResults && (
              <Card className="border-border">
                <CardHeader>
                  <CardTitle className="text-foreground flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Source Performance
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Detailed breakdown of leads discovered from each source
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Summary Stats */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                      <div className="text-sm text-green-600 dark:text-green-400">Sources Used</div>
                      <div className="text-xl font-bold text-green-700 dark:text-green-300">
                        {discoveryResults.sources_used?.length || 0}
                      </div>
                    </div>
                    <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                      <div className="text-sm text-blue-600 dark:text-blue-400">Sources Attempted</div>
                      <div className="text-xl font-bold text-blue-700 dark:text-blue-300">
                        {discoveryResults.sources_attempted?.length || 0}
                      </div>
                    </div>
                    <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                      <div className="text-sm text-purple-600 dark:text-purple-400">Total Leads</div>
                      <div className="text-xl font-bold text-purple-700 dark:text-purple-300">
                        {discoveryResults.total_companies || discoveredLeads.length}
                      </div>
                    </div>
                    <div className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                      <div className="text-sm text-orange-600 dark:text-orange-400">Total Posts</div>
                      <div className="text-xl font-bold text-orange-700 dark:text-orange-300">
                        {discoveryResults.total_posts_found || 0}
                      </div>
                    </div>
                  </div>

                  {/* Successful Sources */}
                  {discoveryResults.sources_used && discoveryResults.sources_used.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        Successful Sources ({discoveryResults.sources_used.length})
                      </h4>
                      <div className="grid gap-2">
                        {discoveryResults.sources_used.map((source: string) => {
                          const sourceDetails = sourceInfo[source as keyof typeof sourceInfo]
                          const IconComponent = sourceDetails?.icon || Briefcase
                          return (
                            <div key={source} className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                              <div className="p-2 bg-green-100 dark:bg-green-800 rounded-lg">
                                <IconComponent className="h-4 w-4 text-green-600 dark:text-green-400" />
                              </div>
                              <div className="flex-1">
                                <div className="font-medium text-green-700 dark:text-green-300">
                                  {sourceDetails?.name || source}
                                </div>
                                <div className="text-sm text-green-600 dark:text-green-400">
                                  Successfully returned leads
                                </div>
                              </div>
                              <Badge variant="secondary" className="bg-green-100 dark:bg-green-800 text-green-700 dark:text-green-300">
                                ✓ Active
                              </Badge>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Failed Sources */}
                  {discoveryResults.errors && discoveryResults.errors.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                        <RefreshCw className="h-4 w-4 text-orange-500" />
                        No Results ({discoveryResults.errors.length})
                      </h4>
                      <div className="grid gap-2">
                        {discoveryResults.errors.map((error: string, index: number) => {
                          const sourceName = error.split(':')[0]
                          const sourceDetails = sourceInfo[sourceName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z_]/g, '') as keyof typeof sourceInfo]
                          const IconComponent = sourceDetails?.icon || RefreshCw
                          return (
                            <div key={index} className="flex items-center gap-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
                              <div className="p-2 bg-orange-100 dark:bg-orange-800 rounded-lg">
                                <IconComponent className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                              </div>
                              <div className="flex-1">
                                <div className="font-medium text-orange-700 dark:text-orange-300">
                                  {sourceName}
                                </div>
                                <div className="text-sm text-orange-600 dark:text-orange-400">
                                  {error.split(':').slice(1).join(':').trim() || 'No results found'}
                                </div>
                              </div>
                              <Badge variant="outline" className="border-orange-300 dark:border-orange-700 text-orange-600 dark:text-orange-400">
                                No Results
                              </Badge>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Message */}
                  {discoveryResults.message && (
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                      <div className="flex items-start gap-3">
                        <Sparkles className="h-5 w-5 text-blue-500 mt-0.5" />
                        <div>
                          <div className="font-medium text-blue-700 dark:text-blue-300">Discovery Summary</div>
                          <div className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                            {discoveryResults.message}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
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