"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Plus, Trash2, Wand2, Send, Sparkles, X } from "lucide-react"
import { toast } from "sonner"

interface Question {
  id: string
  type: "mcq" | "coding"
  question: string
  options?: string[]
  correctAnswer?: number
  testCases?: { input: string; output: string }[]
}

interface Candidate {
  id: string
  name: string
  email: string
  location?: string
  experience?: number
}

interface Job {
  id: string
  title: string
  department: string
  location?: string
  companyName: string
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
  const [useAI, setUseAI] = useState(true)
  const [candidateLevel, setCandidateLevel] = useState("not-specified")
  const [specificSkills, setSpecificSkills] = useState<string[]>([])
  const [newSkill, setNewSkill] = useState("")
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loadingCandidates, setLoadingCandidates] = useState(true)
  const [selectedJob, setSelectedJob] = useState("none")
  const [jobs, setJobs] = useState<Job[]>([])
  const [loadingJobs, setLoadingJobs] = useState(true)

  useEffect(() => {
    fetchCandidates()
    fetchJobs()
  }, [])

  const fetchCandidates = async () => {
    try {
      setLoadingCandidates(true)
      const response = await fetch("/api/candidates/simple")
      
      if (response.ok) {
        const data = await response.json()
        setCandidates(data.candidates || [])
      } else {
        toast.error("Failed to load candidates")
        setCandidates([])
      }
    } catch (error) {
      console.error("Error fetching candidates:", error)
      toast.error("Error loading candidates")
      setCandidates([])
    } finally {
      setLoadingCandidates(false)
    }
  }

  const fetchJobs = async () => {
    try {
      setLoadingJobs(true)
      const response = await fetch("/api/jobs")
      
      if (response.ok) {
        const data = await response.json()
        setJobs(data.jobs || [])
      } else {
        toast.error("Failed to load jobs")
        setJobs([])
      }
    } catch (error) {
      console.error("Error fetching jobs:", error)
      toast.error("Error loading jobs")
      setJobs([])
    } finally {
      setLoadingJobs(false)
    }
  }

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

  const addSkill = () => {
    if (newSkill.trim() && !specificSkills.includes(newSkill.trim())) {
      setSpecificSkills([...specificSkills, newSkill.trim()])
      setNewSkill("")
    }
  }

  const removeSkill = (skill: string) => {
    setSpecificSkills(specificSkills.filter(s => s !== skill))
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addSkill()
    }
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
          candidateLevel: candidateLevel === "not-specified" ? undefined : candidateLevel,
          specificSkills: specificSkills.length > 0 ? specificSkills : undefined,
          useAI,
        }),
      })

      if (response.ok) {
        const { questions: aiQuestions, tokensUsed, aiGenerated } = await response.json()
        setQuestions([...questions, ...aiQuestions])
        if (aiGenerated) {
          toast.success(`${aiQuestions.length} AI questions generated successfully! (${tokensUsed} tokens used)`)
        } else {
          toast.success(`${aiQuestions.length} template questions generated successfully!`)
        }
      } else {
        const errorData = await response.json()
        if (response.status === 402) {
          toast.error(`Token limit reached: ${errorData.error}`)
        } else {
          toast.error(errorData.error || "Failed to generate questions")
        }
      }
    } catch (error) {
      toast.error("Error generating questions")
    } finally {
      setIsGenerating(false)
    }
  }

  const assignTest = async () => {
    if (!selectedCandidate) {
      toast.error("Please select a candidate")
      return
    }
    if (questions.length === 0) {
      toast.error("Please add at least one question")
      return
    }
    if (candidates.length === 0) {
      toast.error("No candidates available to assign tests")
      return
    }

    setIsAssigning(true)
    try {
      const response = await fetch("/api/tests/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: selectedCandidate,
          jobId: selectedJob === "none" ? null : selectedJob,
          type: testType,
          difficulty,
          role,
          questions,
          duration: Number.parseInt(duration),
          aiGenerated: useAI,
          skillsRequired: specificSkills,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast.success(`Test assigned successfully! Email sent to candidate.`)
        // Reset form
        setSelectedCandidate("")
        setSelectedJob("none")
        setQuestions([])
        setRole("")
        setDifficulty("")
        setSpecificSkills([])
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
          <h1 className="text-2xl sm:text-3xl font-bold">Assign Test</h1>
          <p className="text-muted-foreground">Create and assign assessments to candidates with AI-powered generation and automatic email notifications</p>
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
                <Select value={selectedCandidate} onValueChange={setSelectedCandidate} disabled={loadingCandidates}>
                  <SelectTrigger>
                    <SelectValue 
                      placeholder={loadingCandidates ? "Loading candidates..." : candidates.length === 0 ? "No candidates available" : "Choose candidate"} 
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.length === 0 && !loadingCandidates ? (
                      <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                        No candidates found. Add candidates to assign tests.
                      </div>
                    ) : (
                      candidates.map((candidate) => (
                        <SelectItem key={candidate.id} value={candidate.id}>
                          <div className="flex flex-col">
                            <span className="font-medium">{candidate.name}</span>
                            <span className="text-sm text-muted-foreground">{candidate.email}</span>
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                {!loadingCandidates && candidates.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No candidates found in your organization. Please add candidates first.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="job">Select Job (Optional)</Label>
                <Select value={selectedJob} onValueChange={setSelectedJob} disabled={loadingJobs}>
                  <SelectTrigger>
                    <SelectValue 
                      placeholder={loadingJobs ? "Loading jobs..." : jobs.length === 0 ? "No jobs available" : "Choose job (optional)"} 
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No specific job</SelectItem>
                    {jobs.length === 0 && !loadingJobs ? (
                      <div className="px-2 py-4 text-sm text-muted-foreground text-center">
                        No jobs found. Tests can be assigned without selecting a job.
                      </div>
                    ) : (
                      jobs.map((job) => (
                        <SelectItem key={job.id} value={job.id}>
                          <div className="flex flex-col">
                            <span className="font-medium">{job.title}</span>
                            <span className="text-sm text-muted-foreground">{job.department} • {job.companyName}</span>
                            {job.location && <span className="text-xs text-muted-foreground">{job.location}</span>}
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Selecting a job will include job details in the test assignment email.
                </p>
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

              <div className="space-y-4 pt-4 border-t">
                <div className="flex items-center justify-between">
                  <Label htmlFor="useAI" className="text-sm font-medium">AI-Powered Generation</Label>
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="useAI"
                      checked={useAI}
                      onCheckedChange={setUseAI}
                    />
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                </div>
                
                {useAI && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="candidateLevel">Experience Level (Optional)</Label>
                      <Select value={candidateLevel} onValueChange={setCandidateLevel}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select experience level" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="not-specified">Not specified</SelectItem>
                          <SelectItem value="0-1 years">Entry Level (0-1 years)</SelectItem>
                          <SelectItem value="2-3 years">Junior (2-3 years)</SelectItem>
                          <SelectItem value="3-5 years">Mid-level (3-5 years)</SelectItem>
                          <SelectItem value="5-8 years">Senior (5-8 years)</SelectItem>
                          <SelectItem value="8+ years">Expert (8+ years)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="skills">Specific Skills (Optional)</Label>
                      <div className="flex gap-2">
                        <Input
                          id="skills"
                          placeholder="e.g., React, Node.js, TypeScript"
                          value={newSkill}
                          onChange={(e) => setNewSkill(e.target.value)}
                          onKeyPress={handleKeyPress}
                        />
                        <Button onClick={addSkill} size="sm" variant="outline" type="button">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      {specificSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {specificSkills.map((skill) => (
                            <Badge key={skill} variant="secondary" className="text-xs">
                              {skill}
                              <button
                                onClick={() => removeSkill(skill)}
                                className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <Button onClick={generateAIQuestions} disabled={isGenerating || !role || !difficulty} className="w-full">
                {useAI ? <Sparkles className="w-4 h-4 mr-2" /> : <Wand2 className="w-4 h-4 mr-2" />}
                {isGenerating ? "Generating..." : useAI ? "Generate AI Questions" : "Generate Template Questions"}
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
              <Button 
                onClick={assignTest} 
                disabled={isAssigning || !selectedCandidate || candidates.length === 0} 
                className="w-full" 
                size="lg"
              >
                <Send className="w-4 h-4 mr-2" />
                {isAssigning 
                  ? "Assigning Test..." 
                  : candidates.length === 0 
                    ? "No Candidates Available" 
                    : !selectedCandidate
                      ? "Select a Candidate"
                      : "Assign Test to Candidate"
                }
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
