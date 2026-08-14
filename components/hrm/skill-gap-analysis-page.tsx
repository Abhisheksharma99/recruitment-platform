"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { TrendingUp, Target, Users, BookOpen, Brain, Sparkles, Settings, BarChart3, Lightbulb, TrendingUp as Growth, Building2, Clock, Search } from "lucide-react"
import { toast } from "sonner"
import { AIInsightsMarkdown } from "@/components/ui/markdown-renderer"

interface SkillGap {
  id: string
  employeeId: string
  employeeName: string
  jobId: string
  jobTitle: string
  gaps: Array<{
    skill: string
    currentLevel: number
    requiredLevel: number
    priority: "high" | "medium" | "low"
  }>
  recommendations: string[]
  createdAt: string
}

interface Employee {
  id: string
  name: string
  department: string
  displayDepartment?: string
  position?: string
  title?: string
  displayTitle?: string
  employeeProfile?: {
    skills: Array<{
      skill?: string
      name?: string
      level?: number
      proficiency?: number
      yearsExperience?: number
    }> | string[]
  }
}

export function SkillGapAnalysisPage() {
  const [skillGaps, setSkillGaps] = useState<SkillGap[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [analysisType, setAnalysisType] = useState<string>("comprehensive")
  const [customPrompt, setCustomPrompt] = useState<string>("")
  const [focusAreas, setFocusAreas] = useState<string[]>([])
  const [timeHorizon, setTimeHorizon] = useState<string>("6months")
  const [analysisHistory, setAnalysisHistory] = useState<Array<{
    id: string
    type: string
    prompt: string
    result: string
    timestamp: string
    department: string
  }>>([])
  const [showAdvancedOptions, setShowAdvancedOptions] = useState(false)
  const [activeTab, setActiveTab] = useState("gaps")

  useEffect(() => {
    const loadData = async () => {
      try {
        const [gapsRes, employeesRes] = await Promise.all([fetch("/api/hrm/skill-gaps"), fetch("/api/hrm/employees")])

        if (gapsRes.ok) setSkillGaps(await gapsRes.json())
        if (employeesRes.ok) {
          const employeesData = await employeesRes.json()
          setEmployees(employeesData.employees || employeesData)
        }
      } catch (error) {
        console.error("Failed to load skill gap data:", error)
        toast.error("Failed to load data")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleGenerateAnalysis = async () => {
    try {
      setAiLoading(true)

      // Build the analysis request based on user selections
      const analysisRequest = {
        department: selectedDepartment,
        analysisType,
        customPrompt: customPrompt.trim(),
        focusAreas,
        timeHorizon,
        specificQuestions: buildSpecificQuestions()
      }

      const response = await fetch("/api/hrm/skill-gaps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(analysisRequest),
      })

      if (response.ok) {
        const result = await response.json()

        if (result.analysis) {
          setAiAnalysis(result.analysis)

          // Add to analysis history
          const historyEntry = {
            id: Date.now().toString(),
            type: analysisType,
            prompt: customPrompt || getAnalysisTypeDescription(analysisType),
            result: result.analysis,
            timestamp: new Date().toISOString(),
            department: selectedDepartment
          }
          setAnalysisHistory(prev => [historyEntry, ...prev.slice(0, 4)]) // Keep last 5

          // Automatically navigate to AI insights tab
          setActiveTab("ai-insights")
        }

        toast.success(`${getAnalysisTypeDescription(analysisType)} generated successfully!`)
      } else {
        const errorData = await response.json()
        toast.error(errorData.error || "Failed to generate analysis")
      }
    } catch (error) {
      console.error("Error generating analysis:", error)
      toast.error("Error generating analysis")
    } finally {
      setAiLoading(false)
    }
  }

  const buildSpecificQuestions = () => {
    const questions = []

    if (analysisType === "trends") {
      questions.push("What are the emerging skill trends?", "Which skills are becoming obsolete?")
    } else if (analysisType === "strategic") {
      questions.push("What strategic workforce decisions should we make?", "How do skill gaps affect business objectives?")
    } else if (analysisType === "training") {
      questions.push("What training programs would be most effective?", "How should we prioritize skill development?")
    } else if (analysisType === "hiring") {
      questions.push("What roles should we prioritize for hiring?", "Which skills are critical to acquire externally?")
    }

    if (customPrompt) {
      questions.push(customPrompt)
    }

    return questions
  }

  const getAnalysisTypeDescription = (type: string) => {
    const descriptions = {
      comprehensive: "Comprehensive Analysis",
      trends: "Skills Trend Analysis",
      strategic: "Strategic Workforce Analysis",
      training: "Training Recommendations",
      hiring: "Hiring Strategy Analysis",
      performance: "Performance Impact Analysis",
      custom: "Custom Analysis"
    }
    return descriptions[type as keyof typeof descriptions] || "Analysis"
  }

  const toggleFocusArea = (area: string) => {
    setFocusAreas(prev =>
      prev.includes(area)
        ? prev.filter(a => a !== area)
        : [...prev, area]
    )
  }

  const departments = [...new Set(employees.map((emp) => emp.displayDepartment || emp.department || 'Unknown'))]
  const criticalGaps = skillGaps.filter((gap) => gap.gaps.some((g) => g.priority === "high"))

  const skillDistribution = employees.reduce(
    (acc, emp) => {
      // Handle skills from employee profile
      const skills = emp.employeeProfile?.skills || []
      skills.forEach((skill: any) => {
        const skillName = typeof skill === 'string' ? skill : (skill.skill || skill.name)
        const skillLevel = typeof skill === 'object' ? (skill.level || skill.proficiency || 1) : 1

        if (skillName) {
          if (!acc[skillName]) acc[skillName] = []
          acc[skillName].push(skillLevel)
        }
      })
      return acc
    },
    {} as Record<string, number[]>,
  )

  if (loading) {
    return (
 <div className="space-y-6">
 <Skeleton className="h-8 w-64" />
 <Skeleton className="h-24 w-full rounded-lg" />
 <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }

  return (
    <FeatureGate feature="skill_gap_analysis">
 <div className="space-y-6">
 <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
 <h1 className="page-title">Skill Gap Analysis</h1>
 <p className="text-meta text-muted-foreground mt-0.5">Identify and address skill gaps across your organization</p>
          </div>
 <div className="flex flex-wrap gap-2">
            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
 <SelectTrigger className="w-48 h-8 text-[12.5px]">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept} value={dept}>
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
 <Button onClick={handleGenerateAnalysis} size="sm" className="h-8 text-[12.5px]">
 <Target className="h-3.5 w-3.5 mr-1.5" />
              Generate Analysis
            </Button>
          </div>
        </div>

        {/* KPI strip */}
 <div className="rounded-lg border bg-card grid grid-cols-2 md:grid-cols-4 divide-x divide-border-subtle">
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Total skill gaps</p>
 <p className="text-xl font-semibold mt-1">{skillGaps.length}</p>
 <p className="text-meta text-muted-foreground">identified across roles</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Critical gaps</p>
 <p className={`text-xl font-semibold mt-1 ${criticalGaps.length > 0 ? 'text-destructive' : ''}`}>{criticalGaps.length}</p>
 <p className="text-meta text-muted-foreground">high-priority skills</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Employees analyzed</p>
 <p className="text-xl font-semibold mt-1">{employees.length}</p>
 <p className="text-meta text-muted-foreground">with skills on file</p>
          </div>
 <div className="px-4 py-3">
 <p className="table-header-micro text-faint">Training recs</p>
 <p className="text-xl font-semibold mt-1">{skillGaps.reduce((acc, gap) => acc + gap.recommendations.length, 0)}</p>
 <p className="text-meta text-muted-foreground">suggested actions</p>
          </div>
        </div>

 <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList>
            <TabsTrigger value="gaps">Skill Gaps</TabsTrigger>
            <TabsTrigger value="distribution">Skill Distribution</TabsTrigger>
            <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
            <TabsTrigger value="ai-insights">
 <div className="flex items-center gap-2">
 <Brain className="h-4 w-4" />
                AI Insights
                {aiAnalysis && activeTab !== "ai-insights" && (
                  <StatusBadge tone="success" label="New" className="px-1.5 py-0" />
                )}
              </div>
            </TabsTrigger>
          </TabsList>

 <TabsContent value="gaps" className="space-y-6">
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">
                Individual skill gaps
 <span className="text-meta text-muted-foreground font-normal ml-2">coverage vs target by employee and role</span>
              </div>
 <CardContent className="p-0">
                {skillGaps.length === 0 ? (
 <div className="text-center py-10 px-4">
 <Target className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No skill gaps identified yet</p>
 <p className="text-meta text-muted-foreground mt-1 mb-4">
                      Run an analysis to compare employee skills against role requirements.
                    </p>
 <Button variant="outline" size="sm" className="h-8 text-[12.5px]" onClick={handleGenerateAnalysis}>
 <Target className="h-3.5 w-3.5 mr-1.5" />
                      Generate Analysis
                    </Button>
                  </div>
                ) : (
 <div className="divide-y divide-border-subtle">
                    {skillGaps.map((gap) => (
 <div key={gap.id} className="px-4 py-4 space-y-3 hover:bg-surface-subtle transition-colors duration-150">
 <div className="flex items-center justify-between gap-3">
                          <div>
 <h3 className="text-[13.5px] font-semibold">{gap.employeeName}</h3>
 <p className="text-meta text-muted-foreground">{gap.jobTitle}</p>
                          </div>
                          <StatusBadge
                            tone={criticalGaps.includes(gap) ? "danger" : "neutral"}
                            label={criticalGaps.includes(gap) ? "Critical" : "Standard"}
                          />
                        </div>

 <div className="space-y-2.5">
                          {gap.gaps.map((skillGap, skillIndex) => {
                            const delta = skillGap.currentLevel - skillGap.requiredLevel
                            const coverage = Math.min(100, (skillGap.currentLevel / Math.max(1, skillGap.requiredLevel)) * 100)
                            return (
 <div key={skillIndex} className="space-y-1">
 <div className="flex items-center justify-between gap-2">
 <span className="text-[12.5px] font-medium">{skillGap.skill}</span>
 <div className="flex items-center gap-2">
                                    <span
 className={`inline-flex items-center rounded-[5px] border px-1.5 py-px text-[11px] font-medium tabular-nums ${
                                        delta < 0
                                          ? skillGap.priority === "high"
                                            ? "bg-destructive-soft text-destructive border-destructive/20"
                                            : "bg-warning-soft text-warning border-warning/20"
                                          : "bg-success-soft text-success border-success/20"
                                      }`}
                                    >
                                      {delta > 0 ? `+${delta}` : delta}
                                    </span>
                                    <StatusBadge
                                      tone={skillGap.priority === "high" ? "danger" : skillGap.priority === "medium" ? "warning" : "neutral"}
                                      label={skillGap.priority}
                                    />
 <span className="text-meta text-muted-foreground tabular-nums">
                                      {skillGap.currentLevel}/{skillGap.requiredLevel}
                                    </span>
                                  </div>
                                </div>
                                {/* Coverage vs target bar */}
 <div className="relative h-2 rounded-full bg-surface-subtle overflow-hidden">
                                  <div
 className={`h-full rounded-full ${delta < 0 ? (skillGap.priority === "high" ? "bg-destructive" : "bg-warning") : "bg-success"}`}
                                    style={{ width: `${coverage}%` }}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

 <TabsContent value="distribution" className="space-y-6">
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
                Skill level distribution
 <span className="text-meta text-muted-foreground font-normal ml-2">levels across the organization</span>
              </div>
 <CardContent className="pt-4">
                {Object.keys(skillDistribution).length === 0 ? (
 <div className="text-center py-8">
 <BarChart3 className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No skill data available</p>
 <p className="text-meta text-muted-foreground mt-1">
                      Skill levels appear once employee profiles include skills.
                    </p>
                  </div>
                ) : (
 <div className="space-y-5">
                    {Object.entries(skillDistribution).map(([skill, levels]) => {
                      const avgLevel = levels.reduce((a, b) => a + b, 0) / levels.length
                      const maxLevel = Math.max(...levels)
                      const minLevel = Math.min(...levels)

                      return (
 <div key={skill} className="space-y-1.5">
 <div className="flex items-center justify-between">
 <span className="text-[12.5px] font-medium">{skill}</span>
 <span className="text-meta text-muted-foreground tabular-nums">
                              Avg: {avgLevel.toFixed(1)} · Range: {minLevel}–{maxLevel}
                            </span>
                          </div>
 <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((level) => {
                              const count = levels.filter((l) => l === level).length
                              const share = count / levels.length
                              return (
                                <div
                                  key={level}
 className={`flex-1 h-6 rounded-[5px] flex items-center justify-center text-[11px] font-medium tabular-nums ${
                                    count > 0 ? 'bg-primary-soft text-primary border border-primary-soft-border' : 'bg-surface-subtle text-faint'
                                  }`}
 title={`Level ${level}: ${count} (${Math.round(share * 100)}%)`}
                                >
                                  {count > 0 && count}
                                </div>
                              )
                            })}
                          </div>
 <div className="flex justify-between text-meta text-faint">
                            <span>Beginner</span>
                            <span>Expert</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

 <TabsContent value="recommendations" className="space-y-6">
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5">
                Training recommendations
 <span className="text-meta text-muted-foreground font-normal ml-2">AI-suggested actions to close gaps</span>
              </div>
 <CardContent className="p-0">
                {skillGaps.length === 0 ? (
 <div className="text-center py-10 px-4">
 <BookOpen className="h-8 w-8 mx-auto mb-3 text-faint" />
 <p className="text-sm font-medium">No recommendations yet</p>
 <p className="text-meta text-muted-foreground mt-1">
                      Recommendations are generated alongside a skill gap analysis.
                    </p>
                  </div>
                ) : (
 <div className="divide-y divide-border-subtle">
                    {skillGaps.map((gap) => (
 <div key={gap.id} className="px-4 py-3.5 hover:bg-surface-subtle transition-colors duration-150">
 <h3 className="text-[13.5px] font-semibold mb-2">{gap.employeeName}</h3>
 <ul className="space-y-1.5">
                          {gap.recommendations.map((rec, index) => (
 <li key={index} className="flex items-start gap-2">
 <BookOpen className="h-3.5 w-3.5 text-primary mt-0.5 flex-shrink-0" />
 <span className="text-[12.5px]">{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

 <TabsContent value="ai-insights" className="space-y-6">
            {/* AI Analysis Configuration */}
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5 flex items-center gap-2">
 <Settings className="h-4 w-4 text-violet" />
                AI analysis configuration
 <span className="text-meta text-muted-foreground font-normal">customize your analysis for targeted insights</span>
              </div>
 <CardContent className="space-y-5 pt-4">
                {/* Analysis Type Selection */}
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Analysis Type</label>
                    <Select value={analysisType} onValueChange={setAnalysisType}>
 <SelectTrigger className="h-8 text-[12.5px]">
                        <SelectValue placeholder="Select analysis type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="comprehensive">
 <div className="flex items-center gap-2">
 <BarChart3 className="h-4 w-4" />
                            Comprehensive Overview
                          </div>
                        </SelectItem>
                        <SelectItem value="trends">
 <div className="flex items-center gap-2">
 <Growth className="h-4 w-4" />
                            Skills Trend Analysis
                          </div>
                        </SelectItem>
                        <SelectItem value="strategic">
 <div className="flex items-center gap-2">
 <Target className="h-4 w-4" />
                            Strategic Planning
                          </div>
                        </SelectItem>
                        <SelectItem value="training">
 <div className="flex items-center gap-2">
 <BookOpen className="h-4 w-4" />
                            Training Recommendations
                          </div>
                        </SelectItem>
                        <SelectItem value="hiring">
 <div className="flex items-center gap-2">
 <Users className="h-4 w-4" />
                            Hiring Strategy
                          </div>
                        </SelectItem>
                        <SelectItem value="performance">
 <div className="flex items-center gap-2">
 <TrendingUp className="h-4 w-4" />
                            Performance Impact
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Time Horizon</label>
                    <Select value={timeHorizon} onValueChange={setTimeHorizon}>
 <SelectTrigger className="h-8 text-[12.5px]">
                        <SelectValue placeholder="Select time frame" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3months">Next 3 Months</SelectItem>
                        <SelectItem value="6months">Next 6 Months</SelectItem>
                        <SelectItem value="1year">Next Year</SelectItem>
                        <SelectItem value="2years">Next 2 Years</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Department</label>
                    <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
 <SelectTrigger className="h-8 text-[12.5px]">
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Departments</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept} value={dept}>
 <div className="flex items-center gap-2">
 <Building2 className="h-4 w-4" />
                              {dept}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Focus Areas */}
                <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Focus Areas</label>
 <div className="flex flex-wrap gap-2">
                    {["Critical Skills", "Emerging Technologies", "Leadership", "Technical Skills", "Soft Skills", "Compliance", "Innovation", "Team Collaboration"].map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => toggleFocusArea(area)}
 className={`h-7 rounded-[14px] border px-3 text-[12px] font-medium transition-colors duration-150 ${
                          focusAreas.includes(area)
                            ? "bg-accent text-accent-foreground border-primary-soft-border"
                            : "bg-card text-muted-foreground border-border hover:bg-surface-subtle"
                        }`}
                      >
                        {area}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Prompt */}
                <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Specific Questions or Focus (Optional)</label>
                  <Input
                    placeholder="e.g., 'How can we prepare for digital transformation?' or 'What training budget should we allocate?'"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
 className="w-full h-8 text-[12.5px] rounded-md"
                  />
                </div>

                {/* Advanced Options Toggle */}
 <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
 className="h-8 text-[12.5px]"
                    onClick={() => setShowAdvancedOptions(!showAdvancedOptions)}
                  >
 <Settings className="h-3.5 w-3.5 mr-1.5" />
                    Advanced Options
                  </Button>
                </div>

                {showAdvancedOptions && (
 <div className="space-y-4 p-4 border rounded-lg bg-surface-subtle">
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Analysis Depth</label>
                        <Select defaultValue="detailed">
 <SelectTrigger className="h-8 text-[12.5px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="overview">High-Level Overview</SelectItem>
                            <SelectItem value="detailed">Detailed Analysis</SelectItem>
                            <SelectItem value="deep">Deep Dive</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
 <label className="text-[12.5px] font-medium mb-1.5 block">Include Benchmarks</label>
                        <Select defaultValue="yes">
 <SelectTrigger className="h-8 text-[12.5px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="yes">Yes, include industry benchmarks</SelectItem>
                            <SelectItem value="no">No benchmarks</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Generate Button */}
 <div className="flex justify-center pt-2">
                  <Button
                    onClick={handleGenerateAnalysis}
                    disabled={aiLoading}
                    size="sm"
 className="h-8 text-[12.5px] px-6"
                  >
                    {aiLoading ? (
                      <>
 <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-current mr-2"></div>
                        Generating {getAnalysisTypeDescription(analysisType)}...
                      </>
                    ) : (
                      <>
 <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                        Generate {getAnalysisTypeDescription(analysisType)}
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Analysis Results */}
            {aiAnalysis && (
 <Card className="rounded-lg">
 <div className="section-header border-b px-4 py-2.5">
 <div className="flex flex-wrap justify-between items-center gap-2">
 <div className="flex items-center gap-2">
 <Lightbulb className="h-4 w-4 text-warning" />
                      Analysis results
 <span className="text-meta text-muted-foreground font-normal">
                        {getAnalysisTypeDescription(analysisType)} · {selectedDepartment === 'all' ? 'All Departments' : selectedDepartment} · {timeHorizon}
                      </span>
                    </div>
 <div className="flex gap-2 items-center">
                      <StatusBadge tone="success" label="Just Generated" />
                      <Button
                        onClick={handleGenerateAnalysis}
                        variant="outline"
                        size="sm"
 className="h-7 text-[12px]"
                        disabled={aiLoading}
                      >
 <Search className="h-3.5 w-3.5 mr-1.5" />
                        Regenerate
                      </Button>
                    </div>
                  </div>
                </div>
 <CardContent className="pt-4">
                  <AIInsightsMarkdown content={aiAnalysis} />
                </CardContent>
              </Card>
            )}

            {/* Analysis History */}
            {analysisHistory.length > 0 && (
 <Card className="rounded-lg overflow-hidden">
 <div className="section-header border-b px-4 py-2.5 flex items-center gap-2">
 <Clock className="h-4 w-4 text-muted-foreground" />
                  Recent analysis history
 <span className="text-meta text-muted-foreground font-normal">previous results for quick reference</span>
                </div>
 <CardContent className="p-0">
 <div className="divide-y divide-border-subtle">
                    {analysisHistory.map((item) => (
                      <div
                        key={item.id}
 className="flex items-center justify-between px-4 py-2.5 hover:bg-surface-subtle transition-colors duration-150 cursor-pointer"
                        onClick={() => setAiAnalysis(item.result)}
                      >
 <div className="flex-1 min-w-0">
 <div className="flex items-center gap-2 mb-0.5">
 <Badge variant="outline" className="rounded-[5px] text-[11px]">
                              {item.type}
                            </Badge>
 <span className="text-meta text-muted-foreground">{item.department}</span>
                          </div>
 <p className="text-[12.5px] font-medium truncate">
                            {item.prompt || getAnalysisTypeDescription(item.type)}
                          </p>
                        </div>
 <div className="text-meta text-muted-foreground ml-3 shrink-0">
                          {new Date(item.timestamp).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </FeatureGate>
  )
}
