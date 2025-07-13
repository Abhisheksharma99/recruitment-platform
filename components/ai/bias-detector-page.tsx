"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { AlertTriangle, CheckCircle, Eye, Lightbulb } from "lucide-react"
import { motion } from "framer-motion"
import { toast } from "sonner"

interface BiasDetection {
  type: "gender" | "age" | "race" | "education" | "experience" | "location"
  severity: "high" | "medium" | "low"
  text: string
  suggestion: string
  startIndex: number
  endIndex: number
}

export function BiasDetectorPage() {
  const [jobDescription, setJobDescription] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [detections, setDetections] = useState<BiasDetection[]>([])
  const [overallScore, setOverallScore] = useState<number | null>(null)

  const handleAnalyze = async () => {
    if (!jobDescription.trim()) {
      toast.error("Please enter a job description")
      return
    }

    setAnalyzing(true)
    try {
      const response = await fetch("/api/ai/bias-detection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription }),
      })

      if (response.ok) {
        const result = await response.json()
        setDetections(result.detections)
        setOverallScore(result.overallScore)
        toast.success("Bias analysis complete!")
      } else {
        toast.error("Analysis failed")
      }
    } catch (error) {
      toast.error("Error during analysis")
    } finally {
      setAnalyzing(false)
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "high":
        return "bg-red-100 text-red-800 border-red-200"
      case "medium":
        return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "low":
        return "bg-blue-100 text-blue-800 border-blue-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600"
    if (score >= 60) return "text-yellow-600"
    return "text-red-600"
  }

  const getScoreLabel = (score: number) => {
    if (score >= 80) return "Excellent"
    if (score >= 60) return "Good"
    if (score >= 40) return "Fair"
    return "Needs Improvement"
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Eye className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Bias Detector</h1>
          <p className="text-gray-600 dark:text-gray-400">
            AI-powered analysis to identify and eliminate bias in job descriptions
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Input Section */}
        <Card>
          <CardHeader>
            <CardTitle>Job Description Analysis</CardTitle>
            <CardDescription>Paste your job description to check for potential bias</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Enter your job description here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              rows={12}
              className="resize-none"
            />

            <Button onClick={handleAnalyze} disabled={analyzing || !jobDescription.trim()} className="w-full">
              {analyzing ? (
                <>
                  <Eye className="h-4 w-4 mr-2 animate-pulse" />
                  Analyzing for Bias...
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 mr-2" />
                  Analyze for Bias
                </>
              )}
            </Button>

            {overallScore !== null && (
              <div className="text-center p-4 border rounded-lg">
                <div className={`text-3xl font-bold ${getScoreColor(overallScore)}`}>{overallScore}/100</div>
                <div className="text-sm text-gray-600">Inclusivity Score - {getScoreLabel(overallScore)}</div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results Section */}
        <Card>
          <CardHeader>
            <CardTitle>Bias Detection Results</CardTitle>
            <CardDescription>Identified issues and improvement suggestions</CardDescription>
          </CardHeader>
          <CardContent>
            {detections.length > 0 ? (
              <div className="space-y-4">
                {detections.map((detection, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="border rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <Badge className={getSeverityColor(detection.severity)}>{detection.severity} severity</Badge>
                      <Badge variant="outline">{detection.type} bias</Badge>
                    </div>

                    <div className="space-y-2">
                      <div className="text-sm">
                        <strong>Flagged text:</strong>
                        <span className="bg-red-100 px-1 rounded ml-1">"{detection.text}"</span>
                      </div>
                      <div className="text-sm text-gray-600">
                        <Lightbulb className="h-4 w-4 inline mr-1" />
                        <strong>Suggestion:</strong> {detection.suggestion}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : overallScore !== null ? (
              <div className="text-center py-8">
                <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Great job!</h3>
                <p className="text-gray-600 dark:text-gray-400">No significant bias detected in your job description</p>
              </div>
            ) : (
              <div className="text-center py-8">
                <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Ready to analyze</h3>
                <p className="text-gray-600 dark:text-gray-400">Enter a job description to check for potential bias</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Best Practices */}
      <Card>
        <CardHeader>
          <CardTitle>Inclusive Language Best Practices</CardTitle>
          <CardDescription>Tips for writing bias-free job descriptions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-medium text-green-600">✓ Do Use</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• Gender-neutral pronouns (they/them)</li>
                <li>• "Team member" instead of "guys"</li>
                <li>• Skills-based requirements</li>
                <li>• Flexible work arrangements</li>
                <li>• "Competitive salary" vs. specific ranges</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-red-600">✗ Avoid</h4>
              <ul className="text-sm space-y-1 text-gray-600">
                <li>• Age-related terms ("young", "mature")</li>
                <li>• Cultural assumptions</li>
                <li>• Unnecessary physical requirements</li>
                <li>• Gendered job titles</li>
                <li>• "Native speaker" requirements</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
