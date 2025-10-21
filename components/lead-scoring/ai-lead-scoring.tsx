'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Brain,
  Target,
  TrendingUp,
  Users,
  DollarSign,
  Clock,
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Loader2
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface Lead {
  id: string
  company_name: string
  contact_name?: string
  contact_title?: string
  industry?: string
  company_size?: string
  location?: string
}

interface LeadScoringCriteria {
  industryMatch: number
  companySizePreference: number
  locationPreference: number
  technicalFitWeight: number
  budgetWeight: number
  urgencyWeight: number
  platformPreference: number
  engagementWeight: number
  confidenceWeight: number
  hiringSignalsWeight: number
}

interface LeadScoringResult {
  leadId: string
  qualityScore: number
  matchScore: number
  hiringLikelihood: number
  decisionMakerConfidence: number
  budgetEstimate: string
  priorityLevel: 'low' | 'medium' | 'high' | 'urgent'
  aiAnalysis: {
    strengths: string[]
    concerns: string[]
    recommendations: string[]
    nextBestActions: string[]
    qualityReasons: string[]
    marketInsights: string[]
  }
}

interface AILeadScoringProps {
  selectedLeads: Lead[]
  onScoringComplete?: (results: LeadScoringResult[]) => void
}

const defaultCriteria: LeadScoringCriteria = {
  industryMatch: 20,
  companySizePreference: 15,
  locationPreference: 10,
  technicalFitWeight: 20,
  budgetWeight: 15,
  urgencyWeight: 10,
  platformPreference: 5,
  engagementWeight: 5,
  confidenceWeight: 5,
  hiringSignalsWeight: 10
}

export function AILeadScoring({ selectedLeads, onScoringComplete }: AILeadScoringProps) {
  const [isScoring, setIsScoring] = useState(false)
  const [scoringResults, setScoringResults] = useState<LeadScoringResult[]>([])
  const [criteria, setCriteria] = useState<LeadScoringCriteria>(defaultCriteria)
  const [analysisType, setAnalysisType] = useState<'quick' | 'comprehensive'>('quick')

  const handleScoring = async () => {
    if (selectedLeads.length === 0) return

    setIsScoring(true)
    try {
      const response = await fetch('/api/leads/ai-scoring', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          leadIds: selectedLeads.map(lead => lead.id),
          analysisType,
          criteria
        })
      })

      if (!response.ok) {
        throw new Error('Failed to score leads')
      }

      const data = await response.json()

      if (data.success) {
        setScoringResults(data.results)
        onScoringComplete?.(data.results)
      } else {
        throw new Error(data.error || 'Scoring failed')
      }
    } catch (error) {
      console.error('Error scoring leads:', error)
      alert('Failed to score leads. Please try again.')
    } finally {
      setIsScoring(false)
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent': return 'bg-destructive text-destructive-foreground'
      case 'high': return 'bg-chart-1 text-white'
      case 'medium': return 'bg-chart-3 text-white'
      case 'low': return 'bg-muted text-muted-foreground'
      default: return 'bg-muted text-muted-foreground'
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-chart-2'
    if (score >= 60) return 'text-chart-3'
    if (score >= 40) return 'text-chart-1'
    return 'text-muted-foreground'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary p-2 rounded-lg">
              <Brain className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <CardTitle className="text-foreground">AI Lead Scoring</CardTitle>
              <CardDescription className="text-muted-foreground">
                Analyze and score {selectedLeads.length} selected leads using AI
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Analysis Type */}
          <div className="flex gap-2">
            <Button
              variant={analysisType === 'quick' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setAnalysisType('quick')}
            >
              Quick Analysis
            </Button>
            <Button
              variant={analysisType === 'comprehensive' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setAnalysisType('comprehensive')}
            >
              Comprehensive Analysis
            </Button>
          </div>

          {/* Action Button */}
          <Button
            onClick={handleScoring}
            disabled={isScoring || selectedLeads.length === 0}
            className="w-full"
          >
            {isScoring ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing {selectedLeads.length} leads...
              </>
            ) : (
              <>
                <Brain className="w-4 h-4 mr-2" />
                Score {selectedLeads.length} Leads
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {scoringResults.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-foreground">Scoring Results</h3>

          {scoringResults.map((result) => {
            const lead = selectedLeads.find(l => l.id === result.leadId)
            if (!lead) return null

            return (
              <Card key={result.leadId} className="bg-card border-border">
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg text-foreground">{lead.company_name}</CardTitle>
                      <CardDescription className="text-muted-foreground">
                        {lead.contact_name} • {lead.contact_title} • {lead.location}
                      </CardDescription>
                    </div>
                    <Badge className={getPriorityColor(result.priorityLevel)}>
                      {result.priorityLevel.toUpperCase()}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-6">
                  {/* Key Metrics */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-chart-1" />
                        <span className="text-sm font-medium text-foreground">Quality Score</span>
                      </div>
                      <div className="text-2xl font-bold">
                        <span className={getScoreColor(result.qualityScore)}>{result.qualityScore}</span>
                        <span className="text-sm text-muted-foreground">/100</span>
                      </div>
                      <Progress value={result.qualityScore} className="h-2" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-chart-2" />
                        <span className="text-sm font-medium text-foreground">Match Score</span>
                      </div>
                      <div className="text-2xl font-bold">
                        <span className={getScoreColor(result.matchScore)}>{result.matchScore}</span>
                        <span className="text-sm text-muted-foreground">/100</span>
                      </div>
                      <Progress value={result.matchScore} className="h-2" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-chart-3" />
                        <span className="text-sm font-medium text-foreground">Hiring Likelihood</span>
                      </div>
                      <div className="text-2xl font-bold">
                        <span className={getScoreColor(result.hiringLikelihood * 100)}>
                          {Math.round(result.hiringLikelihood * 100)}%
                        </span>
                      </div>
                      <Progress value={result.hiringLikelihood * 100} className="h-2" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-chart-4" />
                        <span className="text-sm font-medium text-foreground">Budget Est.</span>
                      </div>
                      <div className="text-lg font-semibold text-foreground">
                        {result.budgetEstimate}
                      </div>
                    </div>
                  </div>

                  {/* AI Analysis */}
                  <div className="grid md:grid-cols-2 gap-6">
                    {/* Strengths */}
                    <div>
                      <h4 className="flex items-center gap-2 font-semibold text-foreground mb-3">
                        <CheckCircle2 className="h-4 w-4 text-chart-2" />
                        Strengths
                      </h4>
                      <ul className="space-y-1">
                        {result.aiAnalysis.strengths.map((strength, index) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-chart-2 mt-1">•</span>
                            {strength}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Concerns */}
                    <div>
                      <h4 className="flex items-center gap-2 font-semibold text-foreground mb-3">
                        <AlertTriangle className="h-4 w-4 text-chart-1" />
                        Concerns
                      </h4>
                      <ul className="space-y-1">
                        {result.aiAnalysis.concerns.map((concern, index) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-chart-1 mt-1">•</span>
                            {concern}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Recommendations */}
                    <div>
                      <h4 className="flex items-center gap-2 font-semibold text-foreground mb-3">
                        <Lightbulb className="h-4 w-4 text-chart-3" />
                        Recommendations
                      </h4>
                      <ul className="space-y-1">
                        {result.aiAnalysis.recommendations.map((rec, index) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-chart-3 mt-1">•</span>
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Next Actions */}
                    <div>
                      <h4 className="flex items-center gap-2 font-semibold text-foreground mb-3">
                        <ArrowRight className="h-4 w-4 text-chart-4" />
                        Next Best Actions
                      </h4>
                      <ul className="space-y-1">
                        {result.aiAnalysis.nextBestActions.map((action, index) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-chart-4 mt-1">•</span>
                            {action}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}