"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { User, Mail, Phone, MapPin, Briefcase, Calendar, FileText, Award, Plus, Trash2, Edit, Brain, Target, TrendingUp, Clock, Building2, DollarSign, Users, ExternalLink, Sparkles } from "lucide-react"
import { toast } from "sonner"
import { Progress } from "@/components/ui/progress"

interface CandidateProfile {
  id?: string
  name?: string | null
  email?: string | null
  phone?: string | null
  location?: string | null
  experience?: number | string | null
  skills?: any
  resumeUrl?: string | null
  resumeFileId?: string | null
  linkedinUrl?: string | null
  githubUrl?: string | null
  portfolioUrl?: string | null
  createdAt?: string | null
  updatedAt?: string | null
  aiAnalysis?: any
  analysisGeneratedAt?: string | null
}

interface JobMatch {
  id: string
  title: string
  companyName?: string
  location?: string
  type?: string
  salary?: any
  description?: string
  department?: string
  createdAt: string
  matchScore?: number
  matchingSkills?: string[]
  applicationId?: string
  applicationStatus?: string
}

interface AIInsights {
  resumeStrength: {
    score: number
    strengths: string[]
    improvements: string[]
  }
  skillGaps: Array<{
    skill: string
    demand: string
    priority: string
  }>
  marketPosition: {
    salaryRange: string
    demandLevel: string
    competitiveness: string
    topLocations: string[]
  }
  careerRecommendations: string[]
}

export function CandidateProfilePage() {
  const [profile, setProfile] = useState<CandidateProfile | null>(null)
  const [profileCompletion, setProfileCompletion] = useState(0)
  const [stats, setStats] = useState({
    totalApplications: 0,
    pendingTests: 0,
    completedTests: 0,
    availableJobs: 0
  })
  const [isEditing, setIsEditing] = useState(false)
  const [availableJobs, setAvailableJobs] = useState<JobMatch[]>([])
  const [aiInsights, setAiInsights] = useState<AIInsights | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingJobs, setLoadingJobs] = useState(false)
  const [loadingInsights, setLoadingInsights] = useState(false)
  const [insightsNextAvailable, setInsightsNextAvailable] = useState<string | null>(null)
  const [insightsDaysUntilNext, setInsightsDaysUntilNext] = useState<number | null>(null)
  const [newSkill, setNewSkill] = useState('')

  useEffect(() => {
    fetchProfile()
    fetchAvailableJobs()
  }, [])

  const fetchProfile = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/candidate/profile')
      if (response.ok) {
        const data = await response.json()
        const profileData = data.profile || null
        setProfile(profileData)
        setProfileCompletion(data.profileCompletion || 0)
        setStats(data.stats || {
          totalApplications: 0,
          pendingTests: 0,
          completedTests: 0,
          availableJobs: 0
        })

        // Load existing AI insights if available
        if (profileData?.aiAnalysis) {
          try {
            const insights = typeof profileData.aiAnalysis === 'string'
              ? JSON.parse(profileData.aiAnalysis)
              : profileData.aiAnalysis
            setAiInsights(insights)
          } catch (e) {
            console.error('Failed to parse AI insights:', e)
          }
        }

        // Calculate next available date for insights
        if (profileData?.analysisGeneratedAt) {
          const lastGenerated = new Date(profileData.analysisGeneratedAt)
          const nextAvailable = new Date(lastGenerated.getTime() + 30 * 24 * 60 * 60 * 1000)
          const now = new Date()
          const daysUntil = Math.max(0, Math.ceil((nextAvailable.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
          setInsightsNextAvailable(nextAvailable.toISOString())
          setInsightsDaysUntilNext(daysUntil)
        }
      } else {
        toast.error('Failed to load profile')
      }
    } catch (error) {
      console.error('Error fetching profile:', error)
      toast.error('Error loading profile')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveProfile = async () => {
    if (!profile) {
      toast.error('No profile to save')
      return
    }

    try {
      const response = await fetch('/api/candidate/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: profile.name || '',
          phone: profile.phone || '',
          location: profile.location || '',
          experience: profile.experience || '',
          skills: typeof profile.skills === 'string' ? profile.skills : JSON.stringify(profile.skills || [])
        })
      })

      if (response.ok) {
        toast.success("Profile updated successfully")
        setIsEditing(false)
        fetchProfile()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to update profile")
      }
    } catch (error) {
      console.error('Error saving profile:', error)
      toast.error("Error updating profile")
    }
  }

  const handleResumeUpload = async (file: File) => {
    try {
      const formData = new FormData()
      formData.append('resume', file)
      formData.append('action', profile?.resumeUrl ? 'replace' : 'upload')

      const response = await fetch('/api/candidate/profile', {
        method: 'POST',
        body: formData
      })

      if (response.ok) {
        toast.success("Resume uploaded successfully!")
        fetchProfile()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to upload resume")
      }
    } catch (error) {
      console.error('Error uploading resume:', error)
      toast.error("Error uploading resume")
    }
  }

  const handleResumeDelete = async () => {
    if (!confirm('Are you sure you want to delete your resume?')) {
      return
    }

    try {
      const response = await fetch('/api/candidate/profile', {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success("Resume deleted successfully")
        fetchProfile()
      } else {
        const error = await response.json()
        toast.error(error.error || "Failed to delete resume")
      }
    } catch (error) {
      console.error('Error deleting resume:', error)
      toast.error("Error deleting resume")
    }
  }

  const fetchAvailableJobs = async () => {
    try {
      setLoadingJobs(true)
      const response = await fetch('/api/candidate/jobs?type=suggested')
      const data = await response.json()
      if (data.jobs) {
        setAvailableJobs(data.jobs.slice(0, 10))
        if (data.jobs.length === 0 && data.candidateSkills && data.candidateSkills.length === 0) {
          toast.info('No matching jobs found. Try adding skills to your profile.')
        }
      }
    } catch (error) {
      console.error('Error fetching jobs:', error)
      toast.error('Failed to fetch available jobs')
    } finally {
      setLoadingJobs(false)
    }
  }

  const generateAIInsights = async () => {
    try {
      setLoadingInsights(true)

      const response = await fetch('/api/candidate/ai-insights', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (response.ok) {
        const data = await response.json()
        console.log('AI insights received:', data)
        setAiInsights(data.insights)

        // Calculate next available date
        if (data.generatedAt) {
          const generated = new Date(data.generatedAt)
          const nextAvailable = new Date(generated.getTime() + 30 * 24 * 60 * 60 * 1000)
          const now = new Date()
          const daysUntil = Math.max(0, Math.ceil((nextAvailable.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
          setInsightsNextAvailable(nextAvailable.toISOString())
          setInsightsDaysUntilNext(daysUntil)
        }

        toast.success('AI insights generated successfully')
      } else if (response.status === 429) {
        const error = await response.json()
        setInsightsDaysUntilNext(error.daysUntilNext || null)
        setInsightsNextAvailable(error.nextAvailableDate || null)
        toast.error(error.message || 'Monthly limit reached')
      } else {
        const error = await response.json()
        toast.error(error.error || 'Failed to generate AI insights')
      }
    } catch (error) {
      console.error('Error generating AI insights:', error)
      toast.error('Failed to generate AI insights')
    } finally {
      setLoadingInsights(false)
    }
  }

  const applyToJob = async (jobId: string, jobTitle: string) => {
    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          jobId,
          status: 'applied'
        })
      })

      if (response.ok) {
        toast.success(`Successfully applied to ${jobTitle}`)
        fetchAvailableJobs()
      } else {
        const errorData = await response.json()
        toast.error(errorData.error || 'Failed to apply to job')
      }
    } catch (error) {
      console.error('Error applying to job:', error)
      toast.error('Failed to apply to job')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading profile...</p>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card className="p-8 text-center">
          <CardContent>
            <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">Error Loading Profile</h3>
            <p className="text-muted-foreground">There was an error loading your profile. Please try refreshing the page.</p>
            <Button onClick={fetchProfile} className="mt-4">Retry</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const parsedSkills = (() => {
    try {
      if (typeof profile.skills === 'string') {
        return JSON.parse(profile.skills || '[]')
      } else if (Array.isArray(profile.skills)) {
        return profile.skills
      }
      return []
    } catch (e) {
      return []
    }
  })()

  const handleAddSkill = () => {
    if (!newSkill.trim()) {
      toast.error('Please enter a skill')
      return
    }

    // Split input by commas/semicolons/newlines, trim and remove empties
    const inputs = newSkill
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)

    if (inputs.length === 0) {
      toast.error('Please enter a skill')
      return
    }

    // Normalize existing skills to simple string array
    const currentSkills = parsedSkills.map((s: any) =>
      typeof s === 'string' ? s : s?.name ?? String(s)
    )

    const existingLower = new Set(currentSkills.map((s: string) => s.toLowerCase()))
    const toAdd: string[] = []
    const addedLower = new Set<string>()

    for (const raw of inputs) {
      const trimmed = raw.trim()
      const lower = trimmed.toLowerCase()
      if (!trimmed) continue
      if (existingLower.has(lower) || addedLower.has(lower)) continue
      toAdd.push(trimmed)
      addedLower.add(lower)
    }

    if (toAdd.length === 0) {
      toast.error('No new skills to add')
      setNewSkill('')
      return
    }

    const updatedSkills = [...currentSkills, ...toAdd]
    setProfile({ ...profile!, skills: updatedSkills })
    setNewSkill('')
    toast.success(`${toAdd.length} skill${toAdd.length > 1 ? 's' : ''} added`)
  }

  const handleRemoveSkill = (skillToRemove: string) => {
    const currentSkills = parsedSkills
    const updatedSkills = currentSkills.filter((s: string) => s !== skillToRemove)
    setProfile({ ...profile!, skills: updatedSkills })
  }

  return (
    <div className="space-y-6">
      {/* Profile Completion Card */}
      <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 border-blue-200 dark:border-blue-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Profile Completion</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">Complete your profile to increase your visibility</p>
            </div>
            <div className="text-right">
              <div className="text-2xl sm:text-3xl font-bold text-blue-600 dark:text-blue-400">{profileCompletion}%</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Complete</div>
            </div>
          </div>
          <Progress value={profileCompletion} className="h-3" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.totalApplications}</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Applications</div>
            </div>
            <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.pendingTests}</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Pending Tests</div>
            </div>
            <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.completedTests}</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Completed Tests</div>
            </div>
            <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.availableJobs}</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Available Jobs</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">My Profile</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your professional profile and resume</p>
        </div>
        <div className="flex space-x-3">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveProfile}>Save Changes</Button>
            </>
          ) : (
            <Button onClick={() => setIsEditing(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="resume">Resume</TabsTrigger>
          <TabsTrigger value="jobs">Job Opportunities</TabsTrigger>
          <TabsTrigger value="insights">AI Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>Your personal and contact information</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex flex-col items-center space-y-4">
                  <Avatar className="h-32 w-32">
                    <AvatarImage src="/placeholder.svg" />
                    <AvatarFallback>{profile.name?.charAt(0)?.toUpperCase() || 'U'}</AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <Button variant="outline" size="sm">
                      Change Photo
                    </Button>
                  )}
                </div>
                <div className="flex-1 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium dark:text-gray-300">Full Name</label>
                      {isEditing ? (
                        <Input
                          value={profile.name || ''}
                          onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <User className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                          <span className="dark:text-gray-200">{profile.name || 'Not provided'}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium dark:text-gray-300">Email</label>
                      <div className="flex items-center mt-1">
                        <Mail className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                        <span className="dark:text-gray-200">{profile.email || 'Not provided'}</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium dark:text-gray-300">Phone</label>
                      {isEditing ? (
                        <Input
                          value={profile.phone || ''}
                          onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <Phone className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                          <span className="dark:text-gray-200">{profile.phone || 'Not provided'}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium dark:text-gray-300">Location</label>
                      {isEditing ? (
                        <Input
                          value={profile.location || ''}
                          onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <MapPin className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                          <span className="dark:text-gray-200">{profile.location || 'Not provided'}</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="text-sm font-medium dark:text-gray-300">Experience</label>
                      {isEditing ? (
                        <Input
                          value={profile.experience || ''}
                          onChange={(e) => setProfile({ ...profile, experience: e.target.value })}
                          placeholder="e.g., 5 years"
                        />
                      ) : (
                        <div className="flex items-center mt-1">
                          <Briefcase className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                          <span className="dark:text-gray-200">{profile.experience ? `${profile.experience} years` : 'Not provided'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Skills</CardTitle>
              <CardDescription>Your professional skills and expertise</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {isEditing && (
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add a skill (e.g., React, Python, Marketing)"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAddSkill()
                        }
                      }}
                    />
                    <Button onClick={handleAddSkill} type="button">
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {parsedSkills.length > 0 ? (
                    parsedSkills.map((skill: any, index: number) => {
                      const skillName = typeof skill === 'string' ? skill : skill.name || skill
                      return (
                        <Badge key={index} variant="secondary" className="dark:bg-gray-700 dark:text-gray-200">
                          {skillName}
                          {isEditing && (
                            <button
                              onClick={() => handleRemoveSkill(skillName)}
                              className="ml-2 hover:text-red-600"
                              type="button"
                            >
                              ×
                            </button>
                          )}
                        </Badge>
                      )
                    })
                  ) : (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {isEditing ? 'Add your first skill above' : 'No skills added yet'}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="resume" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Resume Management</CardTitle>
              <CardDescription>Upload and manage your resume documents</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {profile.resumeUrl ? (
                  <div className="flex items-center justify-between p-4 border dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800">
                    <div className="flex items-center">
                      <FileText className="h-8 w-8 text-blue-600 dark:text-blue-400 mr-4" />
                      <div>
                        <h3 className="font-medium dark:text-white">Current Resume</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Uploaded {profile.updatedAt ? new Date(profile.updatedAt).toLocaleDateString() : 'recently'}
                        </p>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <a href={profile.resumeUrl} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">
                          <ExternalLink className="h-4 w-4 mr-2" />
                          View
                        </Button>
                      </a>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleResumeDelete}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 border-2 border-dashed dark:border-gray-700 rounded-lg">
                    <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                      No Resume Uploaded
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 mb-4">
                      Upload your latest resume to apply for jobs
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium mb-2 dark:text-gray-300">
                    {profile.resumeUrl ? 'Replace Resume' : 'Upload Resume'}
                  </label>
                  <div className="border-2 border-dashed dark:border-gray-700 rounded-lg p-6 text-center">
                    <input
                      type="file"
                      id="resume-upload"
                      accept=".pdf,.doc,.docx,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          handleResumeUpload(file)
                        }
                      }}
                    />
                    <label htmlFor="resume-upload" className="cursor-pointer">
                      <div className="flex flex-col items-center">
                        <FileText className="h-12 w-12 text-gray-400 mb-4" />
                        <Button type="button" onClick={() => document.getElementById('resume-upload')?.click()}>
                          Choose File
                        </Button>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                          PDF, DOC, DOCX, TXT (Max 5MB)
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="jobs" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Available Job Opportunities</CardTitle>
                  <CardDescription>Find and apply to jobs that match your profile</CardDescription>
                </div>
                <Button onClick={fetchAvailableJobs} disabled={loadingJobs}>
                  {loadingJobs ? 'Loading...' : 'Refresh Jobs'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loadingJobs ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                    <p className="mt-4 text-muted-foreground">Loading jobs...</p>
                  </div>
                </div>
              ) : availableJobs.length === 0 ? (
                <div className="text-center py-8">
                  <Building2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">No jobs available. Jobs are shown based on your skills. Add skills to your profile to see matched opportunities.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {availableJobs.map((job) => (
                    <div key={job.id} className="border dark:border-gray-700 rounded-lg p-6 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg text-gray-900 dark:text-white">{job.title}</h3>
                          <div className="flex items-center text-gray-600 dark:text-gray-400 mt-1 flex-wrap gap-3">
                            {job.companyName && (
                              <span className="flex items-center">
                                <Building2 className="h-4 w-4 mr-1" />
                                {job.companyName}
                              </span>
                            )}
                            {job.location && (
                              <span className="flex items-center">
                                <MapPin className="h-4 w-4 mr-1" />
                                {job.location}
                              </span>
                            )}
                            {job.department && (
                              <Badge variant="outline">{job.department}</Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          {job.matchScore && job.matchScore > 0 && (
                            <div className="text-right">
                              <Badge variant="secondary" className="bg-green-50 text-green-700 dark:bg-green-900 dark:text-green-200">
                                <Sparkles className="h-3 w-3 mr-1" />
                                {job.matchScore} skill match{job.matchScore !== 1 ? 'es' : ''}
                              </Badge>
                            </div>
                          )}
                          <Button
                            onClick={() => applyToJob(job.id, job.title)}
                            className="shrink-0"
                            disabled={!!job.applicationId}
                          >
                            {job.applicationId ? 'Applied' : 'Apply Now'}
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <p className="text-gray-600 dark:text-gray-300 text-sm line-clamp-2">{job.description || 'No description available'}</p>
                        </div>

                        {job.matchingSkills && job.matchingSkills.length > 0 && (
                          <div>
                            <h4 className="font-medium text-gray-900 dark:text-white text-sm mb-2">Matching Skills:</h4>
                            <div className="flex flex-wrap gap-1">
                              {job.matchingSkills.map((skill, idx) => (
                                <Badge key={idx} variant="secondary" className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-1" />
                            <span>Posted {new Date(job.createdAt).toLocaleDateString()}</span>
                          </div>
                          {job.applicationId && (
                            <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                              {job.applicationStatus || 'Applied'}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <CardTitle className="flex items-center">
                    <Brain className="h-5 w-5 mr-2 text-blue-600 dark:text-blue-400" />
                    AI Career Insights
                  </CardTitle>
                  <CardDescription>Get AI-powered analysis of your profile and market position</CardDescription>
                  {insightsDaysUntilNext !== null && insightsDaysUntilNext > 0 && (
                    <div className="mt-2 text-sm text-orange-600 dark:text-orange-400">
                      ⏰ Next refresh available in {insightsDaysUntilNext} day{insightsDaysUntilNext !== 1 ? 's' : ''} (once per month limit)
                    </div>
                  )}
                </div>
                <Button
                  onClick={generateAIInsights}
                  disabled={loadingInsights || (insightsDaysUntilNext !== null && insightsDaysUntilNext > 0)}
                >
                  {loadingInsights ? 'Analyzing...' : insightsDaysUntilNext && insightsDaysUntilNext > 0 ? 'Limit Reached' : aiInsights ? 'Regenerate Insights' : 'Generate Insights'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {!aiInsights ? (
                <div className="text-center py-8">
                  <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">Click "Generate Insights" to get AI-powered career analysis.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="border dark:border-gray-700 rounded-lg p-6 dark:bg-gray-800">
                    <h3 className="font-semibold text-lg mb-4 flex items-center dark:text-white">
                      <FileText className="h-5 w-5 mr-2 text-green-600 dark:text-green-400" />
                      Resume Strength Analysis
                    </h3>
                    <div className="mb-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium dark:text-gray-200">Overall Score</span>
                        <span className="text-2xl font-bold text-green-600 dark:text-green-400">{aiInsights.resumeStrength.score}/100</span>
                      </div>
                      <Progress value={aiInsights.resumeStrength.score} className="h-3" />
                    </div>

                    <div className="grid md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-medium text-green-600 dark:text-green-400 mb-2">Strengths</h4>
                        <ul className="space-y-1">
                          {aiInsights.resumeStrength.strengths.map((strength, index) => (
                            <li key={index} className="text-sm text-gray-600 dark:text-gray-300 flex items-start">
                              <span className="text-green-500 dark:text-green-400 mr-2">✓</span>
                              {strength}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-medium text-orange-600 dark:text-orange-400 mb-2">Areas for Improvement</h4>
                        <ul className="space-y-1">
                          {aiInsights.resumeStrength.improvements.map((improvement, index) => (
                            <li key={index} className="text-sm text-gray-600 dark:text-gray-300 flex items-start">
                              <span className="text-orange-500 dark:text-orange-400 mr-2">→</span>
                              {improvement}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="border dark:border-gray-700 rounded-lg p-6 dark:bg-gray-800">
                    <h3 className="font-semibold text-lg mb-4 flex items-center dark:text-white">
                      <Target className="h-5 w-5 mr-2 text-blue-600 dark:text-blue-400" />
                      Skill Gap Analysis
                    </h3>
                    <div className="space-y-3">
                      {aiInsights.skillGaps.map((gap, index) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                          <div>
                            <span className="font-medium dark:text-gray-200">{gap.skill}</span>
                            <div className="text-sm text-gray-600 dark:text-gray-400">
                              Market Demand: <span className="font-medium">{gap.demand}</span>
                            </div>
                          </div>
                          <Badge className={gap.priority === 'High' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'}>
                            {gap.priority} Priority
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border dark:border-gray-700 rounded-lg p-6 dark:bg-gray-800">
                    <h3 className="font-semibold text-lg mb-4 flex items-center dark:text-white">
                      <TrendingUp className="h-5 w-5 mr-2 text-purple-600 dark:text-purple-400" />
                      Market Position
                    </h3>
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Salary Range:</span>
                          <span className="font-medium dark:text-gray-200">{aiInsights.marketPosition.salaryRange}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Market Demand:</span>
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">{aiInsights.marketPosition.demandLevel}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Competitiveness:</span>
                          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">{aiInsights.marketPosition.competitiveness}</Badge>
                        </div>
                      </div>
                      <div>
                        <h4 className="font-medium mb-2 dark:text-gray-200">Top Markets</h4>
                        <div className="space-y-1">
                          {aiInsights.marketPosition.topLocations.map((location, index) => (
                            <div key={index} className="text-sm text-gray-600 dark:text-gray-400">
                              {index + 1}. {location}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border dark:border-gray-700 rounded-lg p-6 dark:bg-gray-800">
                    <h3 className="font-semibold text-lg mb-4 flex items-center dark:text-white">
                      <Award className="h-5 w-5 mr-2 text-yellow-600 dark:text-yellow-400" />
                      Career Recommendations
                    </h3>
                    <div className="space-y-2">
                      {aiInsights.careerRecommendations.map((recommendation, index) => (
                        <div key={index} className="flex items-start">
                          <span className="text-yellow-500 dark:text-yellow-400 mr-2 mt-1">★</span>
                          <span className="text-gray-600 dark:text-gray-300">{recommendation}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
