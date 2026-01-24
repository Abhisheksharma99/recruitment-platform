"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { AISuggestionsBanner } from "@/components/ai/ai-suggestions-banner"
import { Brain, FileText, Loader2, Sparkles, Briefcase, Copy, Download, Check } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"

interface GenerationProgress {
  stage: string
  progress: number
  completed: boolean
}

interface JobDescriptionResult {
  jobDescription: string
  requirements: string[]
  responsibilities: string[]
  preferredQualifications: string[]
}

interface TokenInfo {
  remainingTokens: number
  usedThisMonth: number
  monthlyLimit: number
}

export function JobDescriptionGeneratorPage() {
  const [formData, setFormData] = useState({
    title: '',
    department: '',
    location: '',
    type: 'Full-time',
    salary: '',
    companyInfo: '',
    additionalRequirements: ''
  })
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState<GenerationProgress | null>(null)
  const [result, setResult] = useState<JobDescriptionResult | null>(null)
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null)
  const [processingTime, setProcessingTime] = useState<number>(0)
  const [tokensUsed, setTokensUsed] = useState<number>(0)
  const [copied, setCopied] = useState(false)

  const handleGenerate = async () => {
    if (!formData.title.trim() || !formData.department.trim()) {
      toast.error('Please provide at least a job title and department')
      return
    }

    try {
      setGenerating(true)
      setProgress(null)
      setResult(null)
      
      const response = await fetch('/api/ai/job-description', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        throw new Error('Generation request failed')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No response stream available')
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              
              if (data.type === 'progress') {
                setProgress(data.data)
              } else if (data.type === 'result') {
                const resultData = data.data
                setResult(resultData.data)
                setTokenInfo(resultData.tokenInfo)
                setProcessingTime(resultData.processingTime)
                setTokensUsed(resultData.tokensUsed)
                toast.success('Job description generated successfully!')
              } else if (data.type === 'error') {
                throw new Error(data.message)
              }
            } catch (parseError) {
              // Ignore parsing errors for malformed chunks
            }
          }
        }
      }
    } catch (error) {
      console.error('Job description generation error:', error)
      toast.error(error instanceof Error ? error.message : 'Generation failed')
    } finally {
      setGenerating(false)
      setProgress(null)
    }
  }

  const handleCopy = async () => {
    if (!result) return

    const fullJobDescription = `
# ${formData.title}

## Job Description
${result.jobDescription}

## Key Responsibilities
${result.responsibilities.map(item => `• ${item}`).join('\n')}

## Requirements
${result.requirements.map(item => `• ${item}`).join('\n')}

## Preferred Qualifications
${result.preferredQualifications.map(item => `• ${item}`).join('\n')}

**Department:** ${formData.department}
**Location:** ${formData.location || 'Not specified'}
**Employment Type:** ${formData.type}
${formData.salary ? `**Salary:** ${formData.salary}` : ''}
`.trim()

    try {
      await navigator.clipboard.writeText(fullJobDescription)
      setCopied(true)
      toast.success('Job description copied to clipboard!')
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      toast.error('Failed to copy to clipboard')
    }
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const sampleJobs = [
    { title: "Senior Full-Stack Developer", department: "Engineering" },
    { title: "Product Marketing Manager", department: "Marketing" },
    { title: "UX/UI Designer", department: "Design" },
    { title: "Data Scientist", department: "Analytics" },
    { title: "Customer Success Manager", department: "Customer Success" }
  ]

  const fillSampleJob = (job: { title: string, department: string }) => {
    setFormData(prev => ({ 
      ...prev, 
      title: job.title, 
      department: job.department 
    }))
  }

  return (
    <FeatureGate feature="job_description_generation">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-3">
              <Brain className="h-8 w-8 text-blue-600" />
              AI Job Description Generator
            </h1>
            <p className="text-muted-foreground">
              Generate comprehensive, professional job descriptions using AI
            </p>
          </div>
          {tokenInfo && (
            <Badge variant={tokenInfo.remainingTokens > 1000 ? "default" : "destructive"}>
              {tokenInfo.remainingTokens.toLocaleString()} tokens remaining
            </Badge>
          )}
        </div>

        {/* AI Suggestions Banner */}
        <AISuggestionsBanner 
          featureType="job-description"
          onSuggestionClick={(suggestion) => {
            // Parse suggestion and fill form fields
            if (suggestion.includes('Senior Product Manager')) {
              fillSampleJob({ title: 'Senior Product Manager', department: 'Product' })
            } else if (suggestion.includes('Full-Stack Developer')) {
              fillSampleJob({ title: 'Full-Stack Developer', department: 'Engineering' })
            }
            toast.success('Suggestion applied to form')
          }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Input Form */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Job Information
              </CardTitle>
              <CardDescription>
                Provide basic job details to generate a comprehensive description
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Job Title *</Label>
                  <Input
                    id="title"
                    placeholder="e.g., Senior Software Engineer"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Department *</Label>
                  <Input
                    id="department"
                    placeholder="e.g., Engineering"
                    value={formData.department}
                    onChange={(e) => handleInputChange('department', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    placeholder="e.g., San Francisco, CA"
                    value={formData.location}
                    onChange={(e) => handleInputChange('location', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type">Employment Type</Label>
                  <Select value={formData.type} onValueChange={(value) => handleInputChange('type', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Full-time">Full-time</SelectItem>
                      <SelectItem value="Part-time">Part-time</SelectItem>
                      <SelectItem value="Contract">Contract</SelectItem>
                      <SelectItem value="Remote">Remote</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="salary">Salary Range</Label>
                <Input
                  id="salary"
                  placeholder="e.g., $120,000 - $150,000"
                  value={formData.salary}
                  onChange={(e) => handleInputChange('salary', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="companyInfo">Company Information</Label>
                <Textarea
                  id="companyInfo"
                  placeholder="Brief description of your company, culture, and values..."
                  rows={3}
                  value={formData.companyInfo}
                  onChange={(e) => handleInputChange('companyInfo', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="additionalRequirements">Additional Requirements</Label>
                <Textarea
                  id="additionalRequirements"
                  placeholder="Any specific skills, certifications, or experience requirements..."
                  rows={2}
                  value={formData.additionalRequirements}
                  onChange={(e) => handleInputChange('additionalRequirements', e.target.value)}
                />
              </div>

              {/* Quick fill samples */}
              <div className="space-y-2">
                <Label>Quick Fill Examples</Label>
                <div className="flex flex-wrap gap-2">
                  {sampleJobs.map((job, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      onClick={() => fillSampleJob(job)}
                      className="text-xs"
                    >
                      <Sparkles className="h-3 w-3 mr-1" />
                      {job.title}
                    </Button>
                  ))}
                </div>
              </div>

              {generating && progress && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">{progress.stage}</span>
                  </div>
                  <Progress value={progress.progress} className="h-2" />
                </div>
              )}

              <Button
                onClick={handleGenerate}
                disabled={generating || !formData.title.trim() || !formData.department.trim()}
                className="w-full"
                size="lg"
              >
                {generating ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Brain className="mr-2 h-5 w-5" />
                    Generate Job Description
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Generated Result */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Generated Job Description
                {result && (
                  <div className="flex gap-2 ml-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopy}
                      className="text-xs"
                    >
                      {copied ? (
                        <Check className="h-3 w-3 mr-1 text-green-600" />
                      ) : (
                        <Copy className="h-3 w-3 mr-1" />
                      )}
                      {copied ? 'Copied!' : 'Copy'}
                    </Button>
                  </div>
                )}
              </CardTitle>
              <CardDescription>
                AI-generated professional job description ready to post
              </CardDescription>
            </CardHeader>
            <CardContent>
              {result ? (
                <AnimatePresence>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                  >
                    <div>
                      <h3 className="font-semibold text-lg mb-2">{formData.title}</h3>
                      <p className="text-muted-foreground whitespace-pre-line">
                        {result.jobDescription}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">Key Responsibilities</h4>
                      <ul className="space-y-1">
                        {result.responsibilities.map((item, index) => (
                          <li key={index} className="flex items-start gap-2 text-sm">
                            <span className="text-blue-600 mt-1">•</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-semibold mb-2">Requirements</h4>
                      <ul className="space-y-1">
                        {result.requirements.map((item, index) => (
                          <li key={index} className="flex items-start gap-2 text-sm">
                            <span className="text-green-600 mt-1">•</span>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {result.preferredQualifications.length > 0 && (
                      <div>
                        <h4 className="font-semibold mb-2">Preferred Qualifications</h4>
                        <ul className="space-y-1">
                          {result.preferredQualifications.map((item, index) => (
                            <li key={index} className="flex items-start gap-2 text-sm">
                              <span className="text-amber-600 mt-1">•</span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Metadata */}
                    <div className="border-t pt-4">
                      <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
                        <div>
                          <span className="font-medium">Processing Time:</span> {(processingTime / 1000).toFixed(1)}s
                        </div>
                        <div>
                          <span className="font-medium">Tokens Used:</span> {tokensUsed}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="flex items-center justify-center py-12 text-center">
                  <div>
                    <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Ready to Generate</h3>
                    <p className="text-muted-foreground">
                      Fill in the job details and click "Generate Job Description" to create a professional job posting
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </FeatureGate>
  )
}