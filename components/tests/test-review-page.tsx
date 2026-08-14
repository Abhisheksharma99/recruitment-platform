"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle
} from "@/components/ui/responsive-modal"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/ui/status-badge"
import Link from "next/link"
import { Eye, CheckCircle, Sparkles, Loader2 } from "lucide-react"
import { toast } from "sonner"

interface Submission {
  submissionId: string
  testId: string
  candidateId: string
  candidateName: string
  candidateEmail: string
  testType: string
  difficulty: string
  role: string
  answers: { questionId: string; answer: any }[]
  submittedAt: string
  score: number | null
  status: string
  timeSpent: number
  totalQuestions: number
}

interface Question {
  id: string
  type: "mcq" | "coding"
  question: string
  options?: string[]
  correctAnswer?: number
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function TestReviewPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [score, setScore] = useState("")
  const [remarks, setRemarks] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isReviewing, setIsReviewing] = useState(false)
  const [useAIReview, setUseAIReview] = useState(false)
  const [isGeneratingAIReview, setIsGeneratingAIReview] = useState(false)
  const [aiReview, setAIReview] = useState<any>(null)

  useEffect(() => {
    fetchSubmissions()
  }, [])

  const fetchSubmissions = async () => {
    try {
      const response = await fetch("/api/tests/review")
      if (response.ok) {
        const data = await response.json()
        setSubmissions(data.submissions)
      }
    } catch (error) {
      toast.error("Error loading submissions")
    } finally {
      setIsLoading(false)
    }
  }

  const fetchTestDetails = async (testId: string) => {
    try {
      const response = await fetch(`/api/tests/${testId}`)
      if (response.ok) {
        const data = await response.json()
        // Parse questions if they're stored as string
        const questions = typeof data.questions === 'string' 
          ? JSON.parse(data.questions) 
          : (Array.isArray(data.questions) ? data.questions : [])
        setQuestions(questions)
        console.log('Loaded questions:', questions)
      }
    } catch (error) {
      toast.error("Error loading test details")
    }
  }

  const handleReview = async (submission: Submission) => {
    // Parse answers if they're stored as string
    const parsedSubmission = {
      ...submission,
      answers: typeof submission.answers === 'string' 
        ? JSON.parse(submission.answers) 
        : submission.answers
    }
    setSelectedSubmission(parsedSubmission)
    await fetchTestDetails(submission.testId)
    setScore(submission.score?.toString() || "")
    setRemarks("")
    setAIReview(null)
    setUseAIReview(false)
  }

  const generateAIReview = async () => {
    if (!selectedSubmission || questions.length === 0) {
      toast.error("Missing submission or questions data")
      return
    }

    setIsGeneratingAIReview(true)
    try {
      const response = await fetch("/api/tests/ai-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission: selectedSubmission,
          questions,
          role: selectedSubmission.role
        }),
      })

      if (response.ok) {
        const { review, tokensUsed } = await response.json()
        setAIReview(review)
        setScore(review.suggestedScore.toString())
        setRemarks(review.detailedFeedback)
        toast.success(`AI review generated successfully! (${tokensUsed} tokens used)`)
      } else {
        const errorData = await response.json()
        if (response.status === 402) {
          toast.error(`Token limit reached: ${errorData.error}`)
        } else {
          toast.error(errorData.error || "Failed to generate AI review")
        }
      }
    } catch (error) {
      toast.error("Error generating AI review")
    } finally {
      setIsGeneratingAIReview(false)
    }
  }

  const submitReview = async () => {
    if (!selectedSubmission || !score) {
      toast.error("Please enter a score")
      return
    }

    setIsReviewing(true)
    try {
      const response = await fetch("/api/tests/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testId: selectedSubmission.testId,
          candidateId: selectedSubmission.candidateId,
          submissionId: selectedSubmission.submissionId,
          score: Number.parseInt(score),
          remarks,
        }),
      })

      if (response.ok) {
        toast.success("Review submitted successfully!")
        setSelectedSubmission(null)
        fetchSubmissions() // Refresh the list
      } else {
        toast.error("Failed to submit review")
      }
    } catch (error) {
      toast.error("Error submitting review")
    } finally {
      setIsReviewing(false)
    }
  }

  if (isLoading) {
    return (
 <div className="container mx-auto py-6 space-y-6">
        <div>
 <Skeleton className="h-5 w-40" />
 <Skeleton className="mt-2 h-4 w-64" />
        </div>
 <div className="rounded-lg border bg-card overflow-hidden">
 <div className="bg-surface-subtle px-4 py-2">
 <Skeleton className="h-3 w-24" />
          </div>
 <div className="divide-y divide-border-subtle">
            {Array.from({ length: 5 }).map((_, i) => (
 <div key={i} className="flex items-center gap-3 px-4 py-2.5">
 <Skeleton className="h-7 w-7 rounded-full" />
 <div className="flex-1 space-y-1.5">
 <Skeleton className="h-3.5 w-40" />
 <Skeleton className="h-3 w-56" />
                </div>
 <Skeleton className="h-8 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
 <div className="container mx-auto py-6 space-y-6">
 <div className="flex items-center justify-between">
        <div>
 <h1 className="page-title">Test reviews</h1>
 <p className="mt-0.5 text-[12.5px] text-muted-foreground">Review and score candidate test submissions</p>
        </div>
      </div>

 <Tabs defaultValue="pending" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pending">Pending Review</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="all">All Submissions</TabsTrigger>
        </TabsList>

 <TabsContent value="pending" className="space-y-4">
          <SubmissionTable
            submissions={submissions.filter((s) => s.status === "submitted")}
            onReview={handleReview}
            emptyTitle="No pending reviews"
            emptyWhy="New submissions appear here as soon as candidates complete their assigned tests."
          />
        </TabsContent>

 <TabsContent value="completed" className="space-y-4">
          <SubmissionTable
            submissions={submissions.filter((s) => s.status === "reviewed")}
            onReview={handleReview}
            emptyTitle="No completed reviews"
            emptyWhy="Submissions you have scored will appear here."
          />
        </TabsContent>

 <TabsContent value="all" className="space-y-4">
          <SubmissionTable
            submissions={submissions}
            onReview={handleReview}
            emptyTitle="No submissions yet"
            emptyWhy="Assigned tests appear here once candidates submit their answers."
          />
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <ResponsiveModal open={!!selectedSubmission} onOpenChange={() => setSelectedSubmission(null)}>
 <ResponsiveModalContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <ResponsiveModalHeader>
            <ResponsiveModalTitle>Review Submission</ResponsiveModalTitle>
            <ResponsiveModalDescription>Review and score the candidate's test submission</ResponsiveModalDescription>
          </ResponsiveModalHeader>

          {selectedSubmission && (
 <div className="space-y-6">
              {/* Candidate Info */}
              <Card>
                <CardHeader>
 <CardTitle className="text-lg">Candidate Information</CardTitle>
                </CardHeader>
 <CardContent className="grid grid-cols-2 gap-4">
                  <div>
 <Label className="text-sm font-medium">Name</Label>
                    <p>{selectedSubmission.candidateName}</p>
                  </div>
                  <div>
 <Label className="text-sm font-medium">Email</Label>
                    <p>{selectedSubmission.candidateEmail}</p>
                  </div>
                  <div>
 <Label className="text-sm font-medium">Role</Label>
                    <p>{selectedSubmission.role}</p>
                  </div>
                  <div>
 <Label className="text-sm font-medium">Time Spent</Label>
                    <p>{Math.round(selectedSubmission.timeSpent / 60)} minutes</p>
                  </div>
                </CardContent>
              </Card>

              {/* Answers Review */}
              <Card>
                <CardHeader>
 <CardTitle className="text-lg">Answers</CardTitle>
                </CardHeader>
 <CardContent className="space-y-4">
                  {questions.map((question, index) => {
                    const answer = selectedSubmission.answers?.[question.id]
                    return (
 <div key={question.id} className="border rounded-lg p-4">
 <div className="flex items-center gap-2 mb-2">
                          <Badge variant={question.type === "mcq" ? "default" : "secondary"}>
                            {question.type.toUpperCase()}
                          </Badge>
 <span className="text-sm text-muted-foreground">Question {index + 1}</span>
                        </div>

 <div className="mb-3">
 <Label className="text-sm font-medium">Question:</Label>
 <p className="mt-1">{question.question}</p>
                        </div>

                        {question.type === "mcq" && question.options && (
 <div className="space-y-2">
 <Label className="text-sm font-medium">Options & Answer:</Label>
                            {question.options.map((option, optionIndex) => (
                              <div
                                key={optionIndex}
 className={`p-2 rounded border bg-dark ${
                                  answer === optionIndex
                                    ? "bg-blue-50 border-blue-200 dark:bg-blue-900/30 dark:border-blue-600"
                                    : question.correctAnswer === optionIndex
                                      ? "bg-green-50 border-green-200 dark:bg-green-900/30 dark:border-green-600"
                                      : ""
                                }`}
                              >
 <div className="flex items-center justify-between">
                                  <span>{option}</span>
 <div className="flex gap-2">
                                    {answer === optionIndex && (
 <Badge variant="outline" className="text-xs">
                                        Selected
                                      </Badge>
                                    )}
                                    {question.correctAnswer === optionIndex && (
 <Badge variant="outline" className="text-xs bg-green-100 text-green-800">
                                        Correct
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {question.type === "coding" && (
                          <div>
 <Label className="text-sm font-medium">Candidate's Code:</Label>
 <pre className="mt-2 p-3 bg-muted rounded-lg text-sm overflow-x-auto">
                              {answer || "No answer provided"}
                            </pre>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </CardContent>
              </Card>

              {/* Scoring */}
              <Card>
                <CardHeader>
 <CardTitle className="text-lg">Score & Feedback</CardTitle>
                </CardHeader>
 <CardContent className="space-y-4">
 <div className="flex items-center justify-between p-4 bg-secondary/20 rounded-lg">
 <div className="flex items-center space-x-2">
 <Label htmlFor="useAIReview" className="text-sm font-medium">AI-Assisted Review</Label>
 <Sparkles className="w-4 h-4 text-primary" />
                    </div>
                    <Switch
                      id="useAIReview"
                      checked={useAIReview}
                      onCheckedChange={setUseAIReview}
                    />
                  </div>

                  {useAIReview && (
 <div className="space-y-4">
                      <Button 
                        onClick={generateAIReview} 
                        disabled={isGeneratingAIReview} 
 className="w-full" 
                        variant="outline"
                      >
                        {isGeneratingAIReview ? (
                          <>
 <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Generating AI Review...
                          </>
                        ) : (
                          <>
 <Sparkles className="w-4 h-4 mr-2" />
                            Generate AI Review
                          </>
                        )}
                      </Button>

                      {aiReview && (
 <div className="space-y-3 p-4 bg-muted rounded-lg">
 <div className="grid grid-cols-2 gap-4">
                            <div>
 <Label className="text-xs font-semibold text-muted-foreground">AI SUGGESTED SCORE</Label>
 <div className="text-2xl font-bold text-primary">{aiReview.suggestedScore}/100</div>
                            </div>
                            <div>
 <Label className="text-xs font-semibold text-muted-foreground">ASSESSMENT</Label>
 <div className="text-sm">{aiReview.overallAssessment}</div>
                            </div>
                          </div>
                          
 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
 <Label className="text-xs font-semibold text-muted-foreground">STRENGTHS</Label>
 <ul className="text-sm space-y-1 mt-1">
                                {aiReview.strengths?.map((strength: string, index: number) => (
 <li key={index} className="flex items-start">
 <span className="text-green-600 mr-1">•</span>
                                    {strength}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
 <Label className="text-xs font-semibold text-muted-foreground">AREAS FOR IMPROVEMENT</Label>
 <ul className="text-sm space-y-1 mt-1">
                                {aiReview.areasForImprovement?.map((area: string, index: number) => (
 <li key={index} className="flex items-start">
 <span className="text-orange-600 mr-1">•</span>
                                    {area}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div>
 <Label className="text-xs font-semibold text-muted-foreground">INTERVIEW FOCUS</Label>
 <div className="flex flex-wrap gap-1 mt-1">
                              {aiReview.interviewRecommendations?.map((rec: string, index: number) => (
 <Badge key={index} variant="secondary" className="text-xs">
                                  {rec}
                                </Badge>
                              ))}
                            </div>
                          </div>

                          <div>
 <Label className="text-xs font-semibold text-muted-foreground">NEXT STEPS</Label>
 <p className="text-sm mt-1">{aiReview.nextSteps}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

 <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="score">Score (out of 100)</Label>
                      <Input
                        id="score"
                        type="number"
                        min="0"
                        max="100"
                        value={score}
                        onChange={(e) => setScore(e.target.value)}
                        placeholder="Enter score"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="remarks">
                      Remarks {aiReview ? "(AI-generated, editable)" : "(Optional)"}
                    </Label>
                    <Textarea
                      id="remarks"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Add your feedback and remarks..."
                      rows={aiReview ? 6 : 3}
                    />
                  </div>

 <Button onClick={submitReview} disabled={isReviewing} className="w-full">
                    {isReviewing ? "Submitting..." : "Submit Review"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </ResponsiveModalContent>
      </ResponsiveModal>
    </div>
  )
}

function SubmissionTable({
  submissions,
  onReview,
  emptyTitle,
  emptyWhy,
}: {
  submissions: Submission[]
  onReview: (submission: Submission) => void
  emptyTitle: string
  emptyWhy: string
}) {
  if (submissions.length === 0) {
    return (
      <Card>
        <CardContent className="px-4 py-10 text-center">
          <CheckCircle className="mx-auto h-5 w-5 text-success mb-2" />
          <p className="text-[13px] font-medium">{emptyTitle}</p>
          <p className="text-meta text-muted-foreground mt-0.5">{emptyWhy}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="py-0 gap-0 overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-surface-subtle border-b">
                <th className="table-header-micro text-faint text-left px-4 py-2">Candidate</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Test</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Score</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Duration</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Submitted</th>
                <th className="table-header-micro text-faint text-left px-4 py-2">Status</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {submissions.map((submission) => (
                <tr key={submission.submissionId} className="hover:bg-surface-subtle transition-colors duration-150">
                  <td className="px-4 py-2.5">
                    <div className="text-[13px] font-medium">{submission.candidateName}</div>
                    <div className="text-meta text-muted-foreground">{submission.candidateEmail}</div>
                  </td>
                  <td className="px-4 py-2.5 text-[12.5px] text-muted-foreground whitespace-nowrap">
                    {submission.role} · {submission.difficulty} · {submission.testType.toUpperCase()}
                  </td>
                  <td className="px-4 py-2.5">
                    {submission.score !== null ? (
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] font-medium tabular-nums">{submission.score}/100</span>
                        <div className="h-1.5 w-14 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full ${submission.score >= 70 ? "bg-success" : submission.score >= 40 ? "bg-warning" : "bg-destructive"}`}
                            style={{ width: `${Math.min(100, submission.score)}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="text-meta text-faint">Not scored</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-[12.5px] text-muted-foreground font-mono tabular-nums whitespace-nowrap">
                    {Math.round(submission.timeSpent / 60)} min
                  </td>
                  <td className="px-4 py-2.5 text-[12.5px] text-muted-foreground whitespace-nowrap">
                    {formatDate(submission.submittedAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge
                      tone={submission.status === "reviewed" ? "success" : "warning"}
                      label={submission.status === "reviewed" ? "Reviewed" : "Awaiting review"}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button onClick={() => onReview(submission)} variant="outline" size="sm" className="h-7 px-2.5 text-[12px]">
                      <Eye className="w-3.5 h-3.5 mr-1.5" />
                      {submission.status === "reviewed" ? "View" : "Review"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
