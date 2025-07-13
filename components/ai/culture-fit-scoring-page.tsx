"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FeatureGate } from "@/components/subscription/feature-gate"
import { Brain, Users, Target, TrendingUp, Heart, Lightbulb } from "lucide-react"

interface CultureFitScore {
  candidateId: string
  candidateName: string
  overallScore: number
  dimensions: {
    collaboration: number
    innovation: number
    leadership: number
    adaptability: number
    integrity: number
    growth: number
  }
  insights: string[]
  recommendations: string[]
}

export function CultureFitScoringPage() {
  const [scores, setScores] = useState<CultureFitScore[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCandidate, setSelectedCandidate] = useState<CultureFitScore | null>(null)

  useEffect(() => {
    // Simulate loading culture fit scores
    setTimeout(() => {
      setScores([
        {
          candidateId: "1",
          candidateName: "Sarah Johnson",
          overallScore: 87,
          dimensions: {
            collaboration: 92,
            innovation: 85,
            leadership: 78,
            adaptability: 90,
            integrity: 95,
            growth: 82,
          },
          insights: [
            "Strong collaborative mindset with excellent team communication",
            "Demonstrates innovative thinking in problem-solving scenarios",
            "Shows high adaptability to changing work environments",
          ],
          recommendations: [
            "Consider for team lead positions",
            "Pair with mentorship opportunities for leadership development",
            "Ideal fit for cross-functional projects",
          ],
        },
        {
          candidateId: "2",
          candidateName: "Michael Chen",
          overallScore: 73,
          dimensions: {
            collaboration: 68,
            innovation: 88,
            leadership: 70,
            adaptability: 75,
            integrity: 85,
            growth: 92,
          },
          insights: [
            "Highly innovative with strong technical problem-solving skills",
            "Shows excellent growth mindset and learning agility",
            "May benefit from team collaboration coaching",
          ],
          recommendations: [
            "Great fit for R&D or innovation-focused roles",
            "Provide team collaboration training",
            "Consider for individual contributor positions initially",
          ],
        },
      ])
      setLoading(false)
    }, 1000)
  }, [])

  const getDimensionIcon = (dimension: string) => {
    switch (dimension) {
      case "collaboration":
        return <Users className="h-4 w-4" />
      case "innovation":
        return <Lightbulb className="h-4 w-4" />
      case "leadership":
        return <Target className="h-4 w-4" />
      case "adaptability":
        return <TrendingUp className="h-4 w-4" />
      case "integrity":
        return <Heart className="h-4 w-4" />
      case "growth":
        return <Brain className="h-4 w-4" />
      default:
        return <Brain className="h-4 w-4" />
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600"
    if (score >= 60) return "text-yellow-600"
    return "text-red-600"
  }

  return (
    <FeatureGate feature="culture_fit_scoring">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Culture Fit Scoring</h1>
            <p className="text-muted-foreground">AI-powered analysis of candidate alignment with company culture</p>
          </div>
          <Button>
            <Brain className="mr-2 h-4 w-4" />
            Analyze New Candidate
          </Button>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2">
            {[1, 2].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="h-3 bg-muted rounded"></div>
                    <div className="h-3 bg-muted rounded w-5/6"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="detailed">Detailed Analysis</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                {scores.map((score) => (
                  <Card
                    key={score.candidateId}
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => setSelectedCandidate(score)}
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">{score.candidateName}</CardTitle>
                        <Badge
                          variant={
                            score.overallScore >= 80
                              ? "default"
                              : score.overallScore >= 60
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {score.overallScore}% Match
                        </Badge>
                      </div>
                      <CardDescription>Overall Culture Fit Score</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <Progress value={score.overallScore} className="h-2" />
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {Object.entries(score.dimensions)
                            .slice(0, 4)
                            .map(([key, value]) => (
                              <div key={key} className="flex items-center justify-between">
                                <span className="capitalize flex items-center gap-1">
                                  {getDimensionIcon(key)}
                                  {key}
                                </span>
                                <span className={getScoreColor(value)}>{value}%</span>
                              </div>
                            ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="detailed" className="space-y-6">
              {selectedCandidate ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      {selectedCandidate.candidateName}
                      <Badge variant="outline" className="text-lg px-3 py-1">
                        {selectedCandidate.overallScore}% Overall Match
                      </Badge>
                    </CardTitle>
                    <CardDescription>Detailed Culture Fit Analysis</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div>
                      <h3 className="font-semibold mb-4">Culture Dimensions</h3>
                      <div className="grid gap-4 md:grid-cols-2">
                        {Object.entries(selectedCandidate.dimensions).map(([key, value]) => (
                          <div key={key} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="capitalize flex items-center gap-2">
                                {getDimensionIcon(key)}
                                {key}
                              </span>
                              <span className={`font-semibold ${getScoreColor(value)}`}>{value}%</span>
                            </div>
                            <Progress value={value} className="h-2" />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-3">Key Insights</h3>
                      <ul className="space-y-2">
                        {selectedCandidate.insights.map((insight, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <Brain className="h-4 w-4 mt-0.5 text-blue-500" />
                            <span className="text-sm">{insight}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold mb-3">Recommendations</h3>
                      <ul className="space-y-2">
                        {selectedCandidate.recommendations.map((rec, index) => (
                          <li key={index} className="flex items-start gap-2">
                            <Target className="h-4 w-4 mt-0.5 text-green-500" />
                            <span className="text-sm">{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <Brain className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">
                        Select a candidate from the overview to see detailed analysis
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </FeatureGate>
  )
}
