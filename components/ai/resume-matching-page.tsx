"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { FileUpload } from "@/components/ui/file-upload"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Brain, Upload, FileText, CheckCircle, XCircle, AlertCircle } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"

interface MatchResult {
  matchScore: number
  strengths: string[]
  gaps: string[]
  recommendation: string
  keywordMatches: Array<{
    keyword: string
    found: boolean
    importance: "high" | "medium" | "low"
  }>
}

export function ResumeMatchingPage() {
  const [resumeText, setResumeText] = useState("")
  const [jobDescription, setJobDescription] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<MatchResult | null>(null)

  const handleAnalyze = async () => {
    if (!resumeText || !jobDescription) {
      toast.error("Please provide both resume and job description")
      return
    }

    setAnalyzing(true)
    try {
      const response = await fetch("/api/ai/resume-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription }),
      })

      if (response.ok) {
        const data = await response.json()
        setResult(data)
        toast.success("Analysis complete!")
      } else {
        toast.error("Analysis failed")
      }
    } catch (error) {
      toast.error("Error during analysis")
    } finally {
      setAnalyzing(false)
    }
  }

  const handleFileUpload = (file: File) => {
    // In a real app, you'd extract text from the PDF/DOC file
    // For demo, we'll simulate this
    const mockResumeText = `
John Doe
Senior Software Engineer

Experience:
- 5+ years of React development
- Node.js backend development
- TypeScript expertise
- Team leadership experience
- Agile methodologies

Education:
- BS Computer Science

Skills:
React, Node.js, TypeScript, JavaScript, Python, Git, AWS
    `.trim()

    setResumeText(mockResumeText)
    toast.success("Resume uploaded and processed!")
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Brain className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">AI Resume Matching</h1>
          <p className="text-gray-600 dark:text-gray-400">Analyze how well a resume matches a job description</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Section */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Resume Input
              </CardTitle>
              <CardDescription>Upload a resume file or paste the text content</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FileUpload onUpload={handleFileUpload} accept=".pdf,.doc,.docx,.txt" maxSize={5 * 1024 * 1024}>
                <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center hover:border-primary transition-colors cursor-pointer">
                  <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-600 dark:text-gray-400">Click to upload resume or drag and drop</p>
                  <p className="text-xs text-gray-500 mt-1">PDF, DOC, DOCX, TXT up to 5MB</p>
                </div>
              </FileUpload>

              <div className="text-center text-sm text-gray-500">or</div>

              <Textarea
                placeholder="Paste resume text here..."
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                rows={8}
                className="resize-none"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Job Description</CardTitle>
              <CardDescription>Paste the job description to match against</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Paste job description here..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                rows={8}
                className="resize-none"
              />
            </CardContent>
          </Card>

          <Button
            onClick={handleAnalyze}
            disabled={analyzing || !resumeText || !jobDescription}
            className="w-full"
            size="lg"
          >
            {analyzing ? (
              <>
                <Brain className="h-4 w-4 mr-2 animate-pulse" />
                Analyzing...
              </>
            ) : (
              <>
                <Brain className="h-4 w-4 mr-2" />
                Analyze Match
              </>
            )}
          </Button>
        </div>

        {/* Results Section */}
        <div className="space-y-6">
          <AnimatePresence>
            {result && (
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                {/* Match Score */}
                <Card>
                  <CardHeader>
                    <CardTitle>Match Score</CardTitle>
                    <CardDescription>Overall compatibility between resume and job</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center mb-4">
                      <div className="text-4xl font-bold text-primary mb-2">{result.matchScore}%</div>
                      <Progress value={result.matchScore} className="w-full" />
                    </div>
                    <div className="text-sm text-gray-600 dark:text-gray-400 text-center">{result.recommendation}</div>
                  </CardContent>
                </Card>

                {/* Strengths */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-green-600">
                      <CheckCircle className="h-5 w-5" />
                      Strengths
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {result.strengths.map((strength, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                          <span className="text-sm">{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                {/* Gaps */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-orange-600">
                      <AlertCircle className="h-5 w-5" />
                      Areas for Improvement
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {result.gaps.map((gap, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-orange-500 mt-0.5 flex-shrink-0" />
                          <span className="text-sm">{gap}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                {/* Keyword Analysis */}
                <Card>
                  <CardHeader>
                    <CardTitle>Keyword Analysis</CardTitle>
                    <CardDescription>Key terms from the job description</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {result.keywordMatches.map((keyword, index) => (
                        <div key={index} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {keyword.found ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-500" />
                            )}
                            <span className="text-sm font-medium">{keyword.keyword}</span>
                          </div>
                          <Badge
                            variant={
                              keyword.importance === "high"
                                ? "destructive"
                                : keyword.importance === "medium"
                                  ? "default"
                                  : "secondary"
                            }
                          >
                            {keyword.importance}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {!result && (
            <Card className="border-dashed">
              <CardContent className="flex items-center justify-center h-64">
                <div className="text-center">
                  <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Ready to Analyze</h3>
                  <p className="text-gray-600 dark:text-gray-400">Upload a resume and job description to get started</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
