"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { TrendingUp, TrendingDown, Target, Users, BookOpen, AlertTriangle } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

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
  position: string
  skills: Array<{
    skill: string
    level: number
    yearsExperience: number
  }>
}

export function SkillGapAnalysisPage() {
  const [skillGaps, setSkillGaps] = useState<SkillGap[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadData = async () => {
      try {
        const [gapsRes, employeesRes] = await Promise.all([fetch("/api/hrm/skill-gaps"), fetch("/api/hrm/employees")])

        if (gapsRes.ok) setSkillGaps(await gapsRes.json())
        if (employeesRes.ok) setEmployees(await employeesRes.json())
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
      const response = await fetch("/api/hrm/skill-gaps/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ department: selectedDepartment }),
      })

      if (response.ok) {
        const newGaps = await response.json()
        setSkillGaps(newGaps)
        toast.success("Skill gap analysis generated!")
      } else {
        toast.error("Failed to generate analysis")
      }
    } catch (error) {
      toast.error("Error generating analysis")
    }
  }

  const departments = [...new Set(employees.map((emp) => emp.department))]
  const criticalGaps = skillGaps.filter((gap) => gap.gaps.some((g) => g.priority === "high"))

  const skillDistribution = employees.reduce(
    (acc, emp) => {
      emp.skills.forEach((skill) => {
        if (!acc[skill.skill]) acc[skill.skill] = []
        acc[skill.skill].push(skill.level)
      })
      return acc
    },
    {} as Record<string, number[]>,
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <FeatureGate feature="skill_gap_analysis">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Skill Gap Analysis</h1>
            <p className="text-gray-600 dark:text-gray-400">Identify and address skill gaps across your organization</p>
          </div>
          <div className="flex gap-2">
            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
              <SelectTrigger className="w-48">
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
            <Button onClick={handleGenerateAnalysis}>
              <Target className="h-4 w-4 mr-2" />
              Generate Analysis
            </Button>
          </div>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Total Skill Gaps",
              value: skillGaps.length,
              icon: AlertTriangle,
              color: "text-orange-600",
              change: "+12%",
            },
            {
              title: "Critical Gaps",
              value: criticalGaps.length,
              icon: TrendingDown,
              color: "text-red-600",
              change: "+5%",
            },
            {
              title: "Employees Analyzed",
              value: employees.length,
              icon: Users,
              color: "text-blue-600",
              change: "100%",
            },
            {
              title: "Training Recommendations",
              value: skillGaps.reduce((acc, gap) => acc + gap.recommendations.length, 0),
              icon: BookOpen,
              color: "text-green-600",
              change: "+8%",
            },
          ].map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                  <div className="flex items-center text-xs text-muted-foreground">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    {stat.change} from last month
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <Tabs defaultValue="gaps" className="space-y-6">
          <TabsList>
            <TabsTrigger value="gaps">Skill Gaps</TabsTrigger>
            <TabsTrigger value="distribution">Skill Distribution</TabsTrigger>
            <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
          </TabsList>

          <TabsContent value="gaps" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Individual Skill Gaps</CardTitle>
                <CardDescription>Detailed breakdown of skill gaps by employee and role requirements</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {skillGaps.map((gap, index) => (
                    <motion.div
                      key={gap.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="border rounded-lg p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold">{gap.employeeName}</h3>
                          <p className="text-sm text-gray-600">{gap.jobTitle}</p>
                        </div>
                        <Badge variant={criticalGaps.includes(gap) ? "destructive" : "secondary"}>
                          {criticalGaps.includes(gap) ? "Critical" : "Standard"}
                        </Badge>
                      </div>

                      <div className="space-y-3">
                        {gap.gaps.map((skillGap, skillIndex) => (
                          <div key={skillIndex} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium">{skillGap.skill}</span>
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant={
                                    skillGap.priority === "high"
                                      ? "destructive"
                                      : skillGap.priority === "medium"
                                        ? "default"
                                        : "secondary"
                                  }
                                  className="text-xs"
                                >
                                  {skillGap.priority}
                                </Badge>
                                <span className="text-xs text-gray-500">
                                  {skillGap.currentLevel}/{skillGap.requiredLevel}
                                </span>
                              </div>
                            </div>
                            <Progress value={(skillGap.currentLevel / skillGap.requiredLevel) * 100} className="h-2" />
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="distribution" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Skill Level Distribution</CardTitle>
                <CardDescription>Overview of skill levels across the organization</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {Object.entries(skillDistribution).map(([skill, levels]) => {
                    const avgLevel = levels.reduce((a, b) => a + b, 0) / levels.length
                    const maxLevel = Math.max(...levels)
                    const minLevel = Math.min(...levels)

                    return (
                      <div key={skill} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{skill}</span>
                          <div className="text-sm text-gray-600">
                            Avg: {avgLevel.toFixed(1)} | Range: {minLevel}-{maxLevel}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((level) => {
                            const count = levels.filter((l) => l === level).length
                            const percentage = (count / levels.length) * 100
                            return (
                              <div key={level} className="flex-1 bg-gray-200 rounded-sm overflow-hidden">
                                <div
                                  className="bg-primary h-6 flex items-center justify-center text-xs text-white font-medium"
                                  style={{ height: `${Math.max(percentage, 10)}%` }}
                                >
                                  {count > 0 && count}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                        <div className="flex justify-between text-xs text-gray-500">
                          <span>Beginner</span>
                          <span>Expert</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="recommendations" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Training Recommendations</CardTitle>
                <CardDescription>AI-generated recommendations to address skill gaps</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {skillGaps.map((gap) => (
                    <div key={gap.id} className="border rounded-lg p-4">
                      <h3 className="font-semibold mb-2">{gap.employeeName}</h3>
                      <ul className="space-y-2">
                        {gap.recommendations.map((rec, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <BookOpen className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                            <span className="text-sm">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </FeatureGate>
  )
}
