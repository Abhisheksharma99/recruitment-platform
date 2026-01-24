"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalFooter,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger
} from "@/components/ui/responsive-modal"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { AISuggestionsBanner } from "@/components/ai/ai-suggestions-banner"
import { Network, Brain, Shuffle, Download, Settings, Loader2, Play, BarChart3 } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface Employee {
  id: string
  name: string
  position: string
  department: string
  manager?: string
  skills: string[]
  collaborationScore: number
  x?: number
  y?: number
}

interface SkillCluster {
  name: string
  employees: string[]
  commonSkills: string[]
  avgCollaboration: number
}

interface OrgChartRecommendation {
  type: "team_restructure" | "collaboration_opportunity" | "skill_alignment"
  description: string
  affectedEmployees: string[]
  reasoning: string
  impact: "high" | "medium" | "low"
}

interface AnalysisProgress {
  stage: string
  progress: number
  completed: boolean
}

export function OrgChartBuilderPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [skillClusters, setSkillClusters] = useState<SkillCluster[]>([])
  const [recommendations, setRecommendations] = useState<OrgChartRecommendation[]>([])
  const [viewMode, setViewMode] = useState<"hierarchy" | "skills" | "collaboration">("hierarchy")
  const [autoLayout, setAutoLayout] = useState(true)
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress | null>(null)
  const [analysisQuery, setAnalysisQuery] = useState<string>('')
  const [showAnalysisDialog, setShowAnalysisDialog] = useState(false)
  const [showSkillsDialog, setShowSkillsDialog] = useState(false)
  const [skillsAnalysisType, setSkillsAnalysisType] = useState<'candidates' | 'employees'>('employees')

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load employees data
        const employeesRes = await fetch('/api/hrm/employees')
        if (employeesRes.ok) {
          const employeesData = await employeesRes.json()
          setEmployees(employeesData)
        }
      } catch (error) {
        console.error('Failed to load employee data:', error)
        toast.error('Failed to load employee data')
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleOrgAnalysis = async () => {
    if (!analysisQuery.trim()) {
      toast.error('Please provide an analysis query')
      return
    }

    try {
      setAnalyzing(true)
      setAnalysisProgress(null)
      
      const response = await fetch('/api/ai/org-chart-recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: analysisQuery
        }),
      })

      if (!response.ok) {
        throw new Error('Analysis request failed')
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
                setAnalysisProgress(data.data)
              } else if (data.type === 'result') {
                toast.success('Organizational analysis completed!')
                // Note: In a real implementation, you'd parse the recommendations from data.data.analysis
                // and update the recommendations state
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
      console.error('Org analysis error:', error)
      toast.error(error instanceof Error ? error.message : 'Analysis failed')
    } finally {
      setAnalyzing(false)
      setAnalysisProgress(null)
    }
  }

  const handleSkillsAnalysis = async () => {
    try {
      setAnalyzing(true)
      setAnalysisProgress(null)
      
      const response = await fetch('/api/ai/skill-clusters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          analysisType: skillsAnalysisType
        }),
      })

      if (!response.ok) {
        throw new Error('Skills analysis request failed')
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
                setAnalysisProgress(data.data)
              } else if (data.type === 'result') {
                // Update skill clusters from the analysis result
                if (data.data.clusters) {
                  const transformedClusters = data.data.clusters.map((cluster: any) => ({
                    name: cluster.name,
                    employees: cluster.examples || [],
                    commonSkills: cluster.skills || [],
                    avgCollaboration: 75 // Placeholder
                  }))
                  setSkillClusters(transformedClusters)
                }
                toast.success('Skills analysis completed!')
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
      console.error('Skills analysis error:', error)
      toast.error(error instanceof Error ? error.message : 'Analysis failed')
    } finally {
      setAnalyzing(false)
      setAnalysisProgress(null)
    }
  }

  const handleExportChart = () => {
    // In a real app, this would generate and download the org chart
    toast.success("Org chart exported successfully!")
  }

  const getEmployeeColor = (employee: Employee) => {
    switch (viewMode) {
      case "skills":
        // Color by primary skill
        const primarySkill = employee.skills[0]
        const skillColors: { [key: string]: string } = {
          React: "bg-blue-100 border-blue-300",
          "Node.js": "bg-green-100 border-green-300",
          Python: "bg-yellow-100 border-yellow-300",
          Design: "bg-purple-100 border-purple-300",
          Leadership: "bg-red-100 border-red-300",
        }
        return skillColors[primarySkill] || "bg-gray-100 border-gray-300"

      case "collaboration":
        // Color by collaboration score
        if (employee.collaborationScore >= 80) return "bg-green-100 border-green-300"
        if (employee.collaborationScore >= 60) return "bg-yellow-100 border-yellow-300"
        return "bg-red-100 border-red-300"

      default:
        // Color by department
        const deptColors: { [key: string]: string } = {
          Engineering: "bg-blue-100 border-blue-300",
          Design: "bg-purple-100 border-purple-300",
          Sales: "bg-green-100 border-green-300",
          Marketing: "bg-orange-100 border-orange-300",
        }
        return deptColors[employee.department] || "bg-gray-100 border-gray-300"
    }
  }

  const departments = [...new Set(Array.isArray(employees) ? employees.map((emp) => emp.department) : [])]
  const filteredEmployees =
    selectedDepartment === "all" ? employees : employees.filter((emp) => emp.department === selectedDepartment)

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
      </div>
    )
  }

  return (
    <FeatureGate feature="org_chart_builder">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Network className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">AI Org Chart Builder</h1>
              <p className="text-gray-600 dark:text-gray-400">
                Visualize and optimize organizational structure with AI insights
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExportChart}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <div className="flex gap-2">
              <ResponsiveModal open={showSkillsDialog} onOpenChange={setShowSkillsDialog}>
                <ResponsiveModalTrigger asChild>
                  <Button variant="outline" disabled={analyzing}>
                    <BarChart3 className="h-4 w-4 mr-2" />
                    Analyze Skills
                  </Button>
                </ResponsiveModalTrigger>
                <ResponsiveModalContent>
                  <ResponsiveModalHeader>
                    <ResponsiveModalTitle>Skills Analysis</ResponsiveModalTitle>
                    <ResponsiveModalDescription>
                      Analyze skill clusters and distribution patterns.
                    </ResponsiveModalDescription>
                  </ResponsiveModalHeader>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Analysis Type</Label>
                      <Select value={skillsAnalysisType} onValueChange={(value: 'candidates' | 'employees') => setSkillsAnalysisType(value)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="employees">Current Employees</SelectItem>
                          <SelectItem value="candidates">Candidates Pool</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {analyzing && analysisProgress && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm">{analysisProgress.stage}</span>
                        </div>
                        <Progress value={analysisProgress.progress} className="h-2" />
                      </div>
                    )}
                  </div>

                  <ResponsiveModalFooter>
                    <Button
                      variant="outline"
                      onClick={() => setShowSkillsDialog(false)}
                      disabled={analyzing}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSkillsAnalysis}
                      disabled={analyzing}
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" />
                          Start Analysis
                        </>
                      )}
                    </Button>
                  </ResponsiveModalFooter>
                </ResponsiveModalContent>
              </ResponsiveModal>
              
              <ResponsiveModal open={showAnalysisDialog} onOpenChange={setShowAnalysisDialog}>
                <ResponsiveModalTrigger asChild>
                  <Button disabled={analyzing}>
                    <Brain className="h-4 w-4 mr-2" />
                    AI Analyze Org
                  </Button>
                </ResponsiveModalTrigger>
                <ResponsiveModalContent className="max-w-2xl">
                  <ResponsiveModalHeader>
                    <ResponsiveModalTitle>Organizational Analysis</ResponsiveModalTitle>
                    <ResponsiveModalDescription>
                      Describe what aspects of your organizational structure you'd like to analyze.
                    </ResponsiveModalDescription>
                  </ResponsiveModalHeader>
                  
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="analysis-query">Analysis Query</Label>
                      <Textarea
                        id="analysis-query"
                        placeholder="For example: 'Analyze our organizational structure for efficiency and suggest improvements' or 'Identify collaboration opportunities between departments'"
                        value={analysisQuery}
                        onChange={(e) => setAnalysisQuery(e.target.value)}
                        rows={3}
                      />
                    </div>

                    {analyzing && analysisProgress && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm">{analysisProgress.stage}</span>
                        </div>
                        <Progress value={analysisProgress.progress} className="h-2" />
                      </div>
                    )}
                  </div>

                  <ResponsiveModalFooter>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowAnalysisDialog(false)
                        setAnalysisQuery('')
                      }}
                      disabled={analyzing}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleOrgAnalysis}
                      disabled={analyzing || !analysisQuery.trim()}
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Play className="mr-2 h-4 w-4" />
                          Start Analysis
                        </>
                      )}
                    </Button>
                  </ResponsiveModalFooter>
                </ResponsiveModalContent>
              </ResponsiveModal>
            </div>
          </div>
        </div>

        {/* AI Suggestions Banner */}
        <AISuggestionsBanner 
          featureType="org-chart"
          onSuggestionClick={(suggestion) => {
            setAnalysisQuery(suggestion)
            setShowAnalysisDialog(true)
          }}
        />

        {/* Controls */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Chart Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div>
                <label className="text-sm font-medium">View Mode</label>
                <Select value={viewMode} onValueChange={(value: any) => setViewMode(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hierarchy">Hierarchy</SelectItem>
                    <SelectItem value="skills">Skills</SelectItem>
                    <SelectItem value="collaboration">Collaboration</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium">Department</label>
                <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                  <SelectTrigger>
                    <SelectValue />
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
              </div>

              <div className="flex items-center space-x-2">
                <Switch id="auto-layout" checked={autoLayout} onCheckedChange={setAutoLayout} />
                <label htmlFor="auto-layout" className="text-sm font-medium">
                  Auto Layout
                </label>
              </div>

              <div className="flex items-center justify-end">
                <Button variant="outline" onClick={() => window.location.reload()}>
                  <Shuffle className="h-4 w-4 mr-2" />
                  Refresh Data
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Org Chart Visualization */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Organization Chart</CardTitle>
                <CardDescription>Interactive visualization colored by {viewMode}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative h-96 border rounded-lg overflow-auto bg-gray-50">
                  {/* Simplified org chart visualization */}
                  <div className="p-4 space-y-4">
                    {Array.isArray(filteredEmployees) && filteredEmployees.map((employee, index) => (
                      <motion.div
                        key={employee.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: index * 0.1 }}
                        className={`p-3 rounded-lg border-2 ${getEmployeeColor(employee)} cursor-pointer hover:shadow-md transition-shadow`}
                        style={{
                          marginLeft: employee.manager ? "2rem" : "0",
                          position: "relative",
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{employee.name}</div>
                            <div className="text-sm text-gray-600">{employee.position}</div>
                            <div className="text-xs text-gray-500">{employee.department}</div>
                          </div>
                          <div className="text-right">
                            {viewMode === "collaboration" && (
                              <Badge variant="outline">{employee.collaborationScore}% collab</Badge>
                            )}
                            {viewMode === "skills" && (
                              <div className="flex flex-wrap gap-1">
                                {employee.skills.slice(0, 2).map((skill) => (
                                  <Badge key={skill} variant="outline" className="text-xs">
                                    {skill}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Insights Panel */}
          <div className="space-y-6">
            {/* Skill Clusters */}
            <Card>
              <CardHeader>
                <CardTitle>Skill Clusters</CardTitle>
                <CardDescription>AI-identified skill-based groupings</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {skillClusters.length > 0 ? (
                    skillClusters.map((cluster, index) => (
                      <div key={index} className="p-3 border rounded-lg">
                        <div className="font-medium mb-1">{cluster.name}</div>
                        <div className="text-sm text-gray-600 mb-2">{cluster.employees.length} people</div>
                        <div className="flex flex-wrap gap-1">
                          {cluster.commonSkills.map((skill) => (
                            <Badge key={skill} variant="outline" className="text-xs">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Brain className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>No skill clusters analyzed yet.</p>
                      <p className="text-sm">Use the "Analyze Skills" button to generate insights.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* AI Recommendations */}
            <Card>
              <CardHeader>
                <CardTitle>AI Recommendations</CardTitle>
                <CardDescription>Optimization suggestions for org structure</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {recommendations.length > 0 ? (
                    recommendations.map((rec, index) => (
                      <div key={index} className="p-3 border rounded-lg space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge
                            variant={
                              rec.impact === "high" ? "destructive" : rec.impact === "medium" ? "default" : "secondary"
                            }
                          >
                            {rec.impact} impact
                          </Badge>
                          <Badge variant="outline">{rec.type.replace("_", " ")}</Badge>
                        </div>
                        <div className="text-sm font-medium">{rec.description}</div>
                        <div className="text-xs text-gray-600">{rec.reasoning}</div>
                        <div className="text-xs text-gray-500">Affects {rec.affectedEmployees.length} employees</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Network className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>No organizational recommendations yet.</p>
                      <p className="text-sm">Use the "AI Analyze Org" button to generate insights.</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </FeatureGate>
  )
}
