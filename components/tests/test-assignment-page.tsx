"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Plus, Trash2, Wand2, Send } from "lucide-react"
import { toast } from "sonner"

interface Question {
  id: string
  type: "mcq" | "coding"
  question: string
  options?: string[]
  correctAnswer?: number
  testCases?: { input: string; output: string }[]
}

export function TestAssignmentPage() {
  const [selectedCandidate, setSelectedCandidate] = useState("")
  const [testType, setTestType] = useState<"mcq" | "coding" | "both">("mcq")
  const [difficulty, setDifficulty] = useState("")
  const [role, setRole] = useState("")
  const [duration, setDuration] = useState("60")
  const [questions, setQuestions] = useState<Question[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [isAssigning, setIsAssigning] = useState(false)

  // Mock candidates data
  const candidates = [
    { id: "cand_123", name: "John Doe", email: "john.doe@example.com" },
    { id: "cand_124", name: "Jane Smith", email: "jane.smith@example.com" },
    { id: "cand_125", name: "Mike Johnson", email: "mike.johnson@example.com" },
  ]

  const addMCQQuestion = () => {
    const newQuestion: Question = {
      id: `q_${Date.now()}`,
      type: "mcq",
      question: "",
      options: ["", "", "", ""],
      correctAnswer: 0,
    }
    setQuestions([...questions, newQuestion])
  }

  const addCodingQuestion = () => {
    const newQuestion: Question = {
      id: `q_${Date.now()}`,
      type: "coding",
      question: "",
      testCases: [{ input: "", output: "" }],
    }
    setQuestions([...questions, newQuestion])
  }

  const updateQuestion = (id: string, updates: Partial<Question>) => {
    setQuestions(questions.map((q) => (q.id === id ? { ...q, ...updates } : q)))
  }

  const removeQuestion = (id: string) => {
    setQuestions(questions.filter((q) => q.id !== id))
  }

  const generateAIQuestions = async () => {
    if (!role || !difficulty) {
      toast.error("Please select role and difficulty level first")
      return
    }

    setIsGenerating(true)
    try {
      const response = await fetch("/api/tests/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          difficulty,
          type: testType,
          count: 5,
        }),
      })

      if (response.ok) {
        const { questions: aiQuestions } = await response.json()
        setQuestions([...questions, ...aiQuestions])
        toast.success("AI questions generated successfully!")
      } else {
        toast.error("Failed to generate questions")
      }
    } catch (error) {
      toast.error("Error generating questions")
    } finally {
      setIsGenerating(false)
    }
  }

  const assignTest = async () => {
    if (!selectedCandidate || questions.length === 0) {
      toast.error("Please select a candidate and add questions")
      return
    }

    setIsAssigning(true)
    try {
      const response = await fetch("/api/tests/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: selectedCandidate,
          type: testType,
          difficulty,
          role,
          questions,
          duration: Number.parseInt(duration),
        }),
      })

      if (response.ok) {
        toast.success("Test assigned successfully!")
        // Reset form
        setSelectedCandidate("")
        setQuestions([])
        setRole("")
        setDifficulty("")
      } else {
        toast.error("Failed to assign test")
      }
    } catch (error) {
      toast.error("Error assigning test")
    } finally {
      setIsAssigning(false)
    }
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assign Test</h1>
          <p className="text-muted-foreground">Create and assign assessments to candidates</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Test Configuration */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Test Configuration</CardTitle>
              <CardDescription>Configure test settings and parameters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="candidate">Select Candidate</Label>
                <Select value={selectedCandidate} onValueChange={setSelectedCandidate}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose candidate" />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((candidate) => (
                      <SelectItem key={candidate.id} value={candidate.id}>
                        {candidate.name} ({candidate.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Input
                  id="role"
                  placeholder="e.g., Frontend Developer"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="testType">Test Type</Label>
                <Select value={testType} onValueChange={(value: "mcq" | "coding" | "both") => setTestType(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mcq">Multiple Choice</SelectItem>
                    <SelectItem value="coding">Coding Challenge</SelectItem>
                    <SelectItem value="both">Both</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="difficulty">Difficulty Level</Label>
                <Select value={difficulty} onValueChange={setDifficulty}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select difficulty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="junior">Junior (0-2 years)</SelectItem>
                    <SelectItem value="mid">Mid-level (2-5 years)</SelectItem>
                    <SelectItem value="senior">Senior (5+ years)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="duration">Duration (minutes)</Label>
                <Input id="duration" type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>

              <Button onClick={generateAIQuestions} disabled={isGenerating || !role || !difficulty} className="w-full">
                <Wand2 className="w-4 h-4 mr-2" />
                {isGenerating ? "Generating..." : "Generate AI Questions"}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Questions Management */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Questions ({questions.length})
                <div className="flex gap-2">
                  <Button onClick={addMCQQuestion} size="sm" variant="outline">
                    <Plus className="w-4 h-4 mr-2" />
                    Add MCQ
                  </Button>
                  <Button onClick={addCodingQuestion} size="sm" variant="outline">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Coding
                  </Button>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {questions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No questions added yet. Add questions manually or generate with AI.
                </div>
              ) : (
                <div className="space-y-4">
                  {questions.map((question, index) => (
                    <Card key={question.id}>
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant={question.type === "mcq" ? "default" : "secondary"}>
                              {question.type.toUpperCase()}
                            </Badge>
                            <span className="text-sm text-muted-foreground">Question {index + 1}</span>
                          </div>
                          <Button onClick={() => removeQuestion(question.id)} size="sm" variant="ghost">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div>
                          <Label>Question</Label>
                          <Textarea
                            value={question.question}
                            onChange={(e) => updateQuestion(question.id, { question: e.target.value })}
                            placeholder="Enter your question here..."
                          />
                        </div>

                        {question.type === "mcq" && (
                          <div className="space-y-2">
                            <Label>Options</Label>
                            {question.options?.map((option, optionIndex) => (
                              <div key={optionIndex} className="flex items-center gap-2">
                                <Input
                                  value={option}
                                  onChange={(e) => {
                                    const newOptions = [...(question.options || [])]
                                    newOptions[optionIndex] = e.target.value
                                    updateQuestion(question.id, { options: newOptions })
                                  }}
                                  placeholder={`Option ${optionIndex + 1}`}
                                />
                                <Button
                                  size="sm"
                                  variant={question.correctAnswer === optionIndex ? "default" : "outline"}
                                  onClick={() => updateQuestion(question.id, { correctAnswer: optionIndex })}
                                >
                                  {question.correctAnswer === optionIndex ? "Correct" : "Mark Correct"}
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}

                        {question.type === "coding" && (
                          <div className="space-y-2">
                            <Label>Test Cases</Label>
                            {question.testCases?.map((testCase, testIndex) => (
                              <div key={testIndex} className="grid grid-cols-2 gap-2">
                                <div>
                                  <Label className="text-xs">Input</Label>
                                  <Textarea
                                    value={testCase.input}
                                    onChange={(e) => {
                                      const newTestCases = [...(question.testCases || [])]
                                      newTestCases[testIndex].input = e.target.value
                                      updateQuestion(question.id, { testCases: newTestCases })
                                    }}
                                    placeholder="Input"
                                    rows={2}
                                  />
                                </div>
                                <div>
                                  <Label className="text-xs">Expected Output</Label>
                                  <Textarea
                                    value={testCase.output}
                                    onChange={(e) => {
                                      const newTestCases = [...(question.testCases || [])]
                                      newTestCases[testIndex].output = e.target.value
                                      updateQuestion(question.id, { testCases: newTestCases })
                                    }}
                                    placeholder="Expected output"
                                    rows={2}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {questions.length > 0 && (
            <div className="mt-6">
              <Button onClick={assignTest} disabled={isAssigning} className="w-full" size="lg">
                <Send className="w-4 h-4 mr-2" />
                {isAssigning ? "Assigning Test..." : "Assign Test to Candidate"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
