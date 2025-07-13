"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { Network, Brain, Shuffle, Download, Settings } from "lucide-react"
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

export function OrgChartBuilderPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [skillClusters, setSkillClusters] = useState<SkillCluster[]>([])
  const [recommendations, setRecommendations] = useState<OrgChartRecommendation[]>([])
  const [viewMode, setViewMode] = useState<"hierarchy" | "skills" | "collaboration">("hierarchy")
  const [autoLayout, setAutoLayout] = useState(true)
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [employeesRes, clustersRes, recommendationsRes] = await Promise.all([
          fetch("/api/hrm/employees"),
          fetch("/api/ai/skill-clusters"),
          fetch("/api/ai/org-chart-recommendations"),
        ])

        if (employeesRes.ok) setEmployees(await employeesRes.json())
        if (clustersRes.ok) setSkillClusters(await clustersRes.json())
        if (recommendationsRes.ok) setRecommendations(await recommendationsRes.json())
      } catch (error) {
        console.error("Failed to load org chart data:", error)
        toast.error("Failed to load data")
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleGenerateLayout = async () => {
    try {
      const response = await fetch("/api/ai/org-chart/generate-layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          viewMode,
          department: selectedDepartment,
          autoOptimize: autoLayout,
        }),
      })

      if (response.ok) {
        const updatedEmployees = await response.json()
        setEmployees(updatedEmployees)
        toast.success("Org chart layout generated!")
      } else {
        toast.error("Failed to generate layout")
      }
    } catch (error) {
      toast.error("Error generating layout")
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

  const departments = [...new Set(employees.map((emp) => emp.department))]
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
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">AI Org Chart Builder</h1>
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
            <Button onClick={handleGenerateLayout}>
              <Brain className="h-4 w-4 mr-2" />
              AI Generate
            </Button>
          </div>
        </div>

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
                <Button variant="outline" onClick={handleGenerateLayout}>
                  <Shuffle className="h-4 w-4 mr-2" />
                  Regenerate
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
                    {filteredEmployees.map((employee, index) => (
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
                  {skillClusters.map((cluster, index) => (
                    <div key={index} className="p-3 border rounded-lg">
                      <div className="font-medium mb-1">{cluster.name}</div>
                      <div className="text-sm text-gray-600 mb-2">{cluster.employees.length} employees</div>
                      <div className="flex flex-wrap gap-1">
                        {cluster.commonSkills.map((skill) => (
                          <Badge key={skill} variant="outline" className="text-xs">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ))}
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
                  {recommendations.map((rec, index) => (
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
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </FeatureGate>
  )
}
