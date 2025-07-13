"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Clock, ChevronLeft, ChevronRight, Send } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/providers/auth-provider"

interface Question {
  id: string
  type: "mcq" | "coding"
  question: string
  options?: string[]
  testCases?: { input: string; output: string }[]
}

interface TestData {
  id: string
  candidateId: string
  type: string
  difficulty: string
  questions: Question[]
  duration: number
  status: string
  expiresAt: string
}

interface TestTakingPageProps {
  testId: string
}

export function TestTakingPage({ testId }: TestTakingPageProps) {
  const { user } = useAuth()
  const [testData, setTestData] = useState<TestData | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState(0)
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [timeLeft, setTimeLeft] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [testStarted, setTestStarted] = useState(false)

  useEffect(() => {
    fetchTestData()
  }, [testId])

  useEffect(() => {
    if (testStarted && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleSubmit()
            return 0
          }
          return prev - 1
        })
      }, 1000)
      return () => clearInterval(timer)
    }
  }, [testStarted, timeLeft])

  const fetchTestData = async () => {
    try {
      const response = await fetch(`/api/tests/${testId}`)
      if (response.ok) {
        const data = await response.json()
        setTestData(data)
        setTimeLeft(data.duration * 60) // Convert minutes to seconds
      } else {
        toast.error("Test not found or access denied")
      }
    } catch (error) {
      toast.error("Error loading test")
    }
  }

  const startTest = () => {
    setTestStarted(true)
    toast.success("Test started! Good luck!")
  }

  const handleAnswerChange = (questionId: string, answer: any) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: answer,
    }))
  }

  const handleSubmit = async () => {
    if (isSubmitting) return

    setIsSubmitting(true)
    try {
      const response = await fetch("/api/tests/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testId,
          candidateId: user?.id,
          answers: Object.entries(answers).map(([questionId, answer]) => ({
            questionId,
            answer,
          })),
          timeSpent: testData ? (testData.duration * 60 - timeLeft) / 60 : 0,
        }),
      })

      if (response.ok) {
        toast.success("Test submitted successfully!")
        window.location.href = "/dashboard/candidate"
      } else {
        toast.error("Failed to submit test")
      }
    } catch (error) {
      toast.error("Error submitting test")
    } finally {
      setIsSubmitting(false)
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  if (!testData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading test...</p>
        </div>
      </div>
    )
  }

  if (!testStarted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Ready to Start Your Test?</CardTitle>
            <CardDescription>Please read the instructions carefully before beginning</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">{testData.questions.length}</div>
                <div className="text-sm text-muted-foreground">Questions</div>
              </div>
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">{testData.duration}</div>
                <div className="text-sm text-muted-foreground">Minutes</div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-semibold">Instructions:</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• You have {testData.duration} minutes to complete this test</li>
                <li>• The test will auto-submit when time expires</li>
                <li>• You can navigate between questions using the navigation buttons</li>
                <li>• Your answers are saved automatically as you progress</li>
                <li>• Make sure you have a stable internet connection</li>
                <li>• Do not refresh or close the browser tab during the test</li>
              </ul>
            </div>

            <Button onClick={startTest} className="w-full" size="lg">
              Start Test
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const currentQ = testData.questions[currentQuestion]
  const progress = ((currentQuestion + 1) / testData.questions.length) * 100

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="text-sm">
                Question {currentQuestion + 1} of {testData.questions.length}
              </Badge>
              <Progress value={progress} className="w-32" />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4" />
                <span className={`font-mono ${timeLeft < 300 ? "text-red-500" : ""}`}>{formatTime(timeLeft)}</span>
              </div>
              <Button onClick={handleSubmit} disabled={isSubmitting}>
                <Send className="w-4 h-4 mr-2" />
                Submit Test
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Question Content */}
      <div className="container mx-auto px-4 py-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant={currentQ.type === "mcq" ? "default" : "secondary"}>{currentQ.type.toUpperCase()}</Badge>
            </div>
            <CardTitle className="text-lg leading-relaxed">{currentQ.question}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentQ.type === "mcq" && currentQ.options && (
              <RadioGroup
                value={answers[currentQ.id]?.toString() || ""}
                onValueChange={(value) => handleAnswerChange(currentQ.id, Number.parseInt(value))}
              >
                {currentQ.options.map((option, index) => (
                  <div key={index} className="flex items-center space-x-2 p-3 rounded-lg border hover:bg-muted/50">
                    <RadioGroupItem value={index.toString()} id={`option-${index}`} />
                    <Label htmlFor={`option-${index}`} className="flex-1 cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}

            {currentQ.type === "coding" && (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="code-answer" className="text-sm font-medium">
                    Your Solution:
                  </Label>
                  <Textarea
                    id="code-answer"
                    value={answers[currentQ.id] || ""}
                    onChange={(e) => handleAnswerChange(currentQ.id, e.target.value)}
                    placeholder="Write your code here..."
                    className="min-h-[200px] font-mono text-sm"
                  />
                </div>

                {currentQ.testCases && currentQ.testCases.length > 0 && (
                  <div>
                    <Label className="text-sm font-medium">Test Cases:</Label>
                    <div className="space-y-2 mt-2">
                      {currentQ.testCases.map((testCase, index) => (
                        <div key={index} className="grid grid-cols-2 gap-4 p-3 bg-muted rounded-lg">
                          <div>
                            <div className="text-xs font-medium text-muted-foreground mb-1">Input:</div>
                            <pre className="text-sm bg-background p-2 rounded border">{testCase.input}</pre>
                          </div>
                          <div>
                            <div className="text-xs font-medium text-muted-foreground mb-1">Expected Output:</div>
                            <pre className="text-sm bg-background p-2 rounded border">{testCase.output}</pre>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="flex justify-between mt-6">
          <Button
            onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
            disabled={currentQuestion === 0}
            variant="outline"
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Previous
          </Button>

          <div className="flex gap-2">
            {testData.questions.map((_, index) => (
              <Button
                key={index}
                onClick={() => setCurrentQuestion(index)}
                variant={index === currentQuestion ? "default" : "outline"}
                size="sm"
                className="w-10 h-10"
              >
                {index + 1}
              </Button>
            ))}
          </div>

          <Button
            onClick={() => setCurrentQuestion(Math.min(testData.questions.length - 1, currentQuestion + 1))}
            disabled={currentQuestion === testData.questions.length - 1}
            variant="outline"
          >
            Next
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  )
}
