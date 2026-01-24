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
import { Separator } from "@/components/ui/separator"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Checkbox } from "@/components/ui/checkbox"
import { 
  Plus, Trash2, Wand2, Send, Sparkles, X, Eye, Save, 
  Clock, Users, Target, Mail, Settings, Copy, FileText,
  Calendar, AlertCircle, CheckCircle, Info, Filter
} from "lucide-react"
import { toast } from "sonner"

interface Question {
  id: string
  type: "mcq" | "coding"
  question: string
  options?: string[]
  correctAnswer?: number
  testCases?: { input: string; output: string }[]
  points?: number
  timeLimit?: number
  difficulty?: "easy" | "medium" | "hard"
  tags?: string[]
}

interface Candidate {
  id: string
  name: string
  email: string
  location?: string
  experience?: number
  skills?: string[]
  status?: string
}

interface Job {
  id: string
  title: string
  department: string
  location?: string
  companyName: string
  requiredSkills?: string[]
  experienceLevel?: string
}

interface TestTemplate {
  id: string
  name: string
  description: string
  questions: Question[]
  duration: number
  difficulty: string
  type: string
  tags: string[]
}

export function EnhancedTestAssignmentPage() {
  // Form State
  const [selectedCandidates, setSelectedCandidates] = useState<string[]>([])
  const [selectedJob, setSelectedJob] = useState("none")
  const [testType, setTestType] = useState<"mcq" | "coding" | "both">("mcq")
  const [difficulty, setDifficulty] = useState("")
  const [role, setRole] = useState("")
  const [duration, setDuration] = useState("60")
  const [questions, setQuestions] = useState<Question[]>([])
  const [testTitle, setTestTitle] = useState("")
  const [testDescription, setTestDescription] = useState("")
  const [customInstructions, setCustomInstructions] = useState("")
  const [passingScore, setPassingScore] = useState("70")
  const [timePerQuestion, setTimePerQuestion] = useState(false)
  const [randomizeQuestions, setRandomizeQuestions] = useState(false)
  const [allowRetake, setAllowRetake] = useState(false)
  const [expiryDays, setExpiryDays] = useState("7")
  const [totalQuestions, setTotalQuestions] = useState("5")
  const [mcqCount, setMcqCount] = useState("3")
  const [codingCount, setCodingCount] = useState("2")
  
  // UI State
  const [currentStep, setCurrentStep] = useState(1)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isAssigning, setIsAssigning] = useState(false)
  const [previewMode, setPreviewMode] = useState(false)
  const [useTemplate, setUseTemplate] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState("")
  const [bulkMode, setBulkMode] = useState(false)
  
  // AI Features
  const [useAI, setUseAI] = useState(true)
  const [candidateLevel, setCandidateLevel] = useState("not-specified")
  const [specificSkills, setSpecificSkills] = useState<string[]>([])
  const [newSkill, setNewSkill] = useState("")
  const [aiComplexity, setAiComplexity] = useState("adaptive")
  const [includeProjectBased, setIncludeProjectBased] = useState(false)
  
  // Data
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [jobs, setJobs] = useState<Job[]>([])
  const [templates, setTemplates] = useState<TestTemplate[]>([])
  const [loadingCandidates, setLoadingCandidates] = useState(true)
  const [loadingJobs, setLoadingJobs] = useState(true)
  const [loadingTemplates, setLoadingTemplates] = useState(true)

  useEffect(() => {
    fetchCandidates()
    fetchJobs()
    fetchTemplates()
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

  const fetchTemplates = async () => {
    try {
      setLoadingTemplates(true)
      // Mock templates for now - you can implement API later
      const mockTemplates: TestTemplate[] = [
        {
          id: "1",
          name: "Frontend Developer Assessment",
          description: "React, JavaScript, CSS evaluation",
          questions: [],
          duration: 90,
          difficulty: "mid",
          type: "both",
          tags: ["react", "javascript", "css"]
        },
        {
          id: "2", 
          name: "Backend Developer Test",
          description: "Node.js, databases, APIs",
          questions: [],
          duration: 120,
          difficulty: "senior",
          type: "coding",
          tags: ["nodejs", "database", "api"]
        }
      ]
      setTemplates(mockTemplates)
    } catch (error) {
      console.error("Error fetching templates:", error)
      toast.error("Error loading templates")
    } finally {
      setLoadingTemplates(false)
    }
  }

  const toggleCandidateSelection = (candidateId: string) => {
    if (bulkMode) {
      setSelectedCandidates(prev => 
        prev.includes(candidateId) 
          ? prev.filter(id => id !== candidateId)
          : [...prev, candidateId]
      )
    } else {
      setSelectedCandidates([candidateId])
    }
  }

  const addMCQQuestion = () => {
    const newQuestion: Question = {
      id: `q_${Date.now()}`,
      type: "mcq",
      question: "",
      options: ["", "", "", ""],
      correctAnswer: 0,
      points: 10,
      difficulty: "medium",
      tags: []
    }
    setQuestions([...questions, newQuestion])
  }

  const addCodingQuestion = () => {
    const newQuestion: Question = {
      id: `q_${Date.now()}`,
      type: "coding",
      question: "",
      testCases: [{ input: "", output: "" }],
      points: 20,
      timeLimit: 30,
      difficulty: "medium",
      tags: []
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

  const generateAIQuestions = async () => {
    if (!role || !difficulty) {
      toast.error("Please select role and difficulty level first")
      return
    }

    // Use user-specified question counts
    let questionCount = parseInt(totalQuestions) || 5
    
    if (testType === "both") {
      // For mixed tests, validate that MCQ + Coding counts match total
      const mcq = parseInt(mcqCount) || 0
      const coding = parseInt(codingCount) || 0
      if (mcq + coding !== questionCount) {
        toast.error(`MCQ count (${mcq}) + Coding count (${coding}) must equal total questions (${questionCount})`)
        return
      }
    }

    setIsGenerating(true)
    try {
      console.log(`🎯 Generating ${questionCount} questions of type "${testType}" for ${role} at ${difficulty} level`)
      
      const response = await fetch("/api/tests/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          difficulty,
          type: testType,
          count: questionCount,
          mcqCount: testType === "both" ? parseInt(mcqCount) : (testType === "mcq" ? questionCount : 0),
          codingCount: testType === "both" ? parseInt(codingCount) : (testType === "coding" ? questionCount : 0),
          candidateLevel: candidateLevel === "not-specified" ? undefined : candidateLevel,
          specificSkills: specificSkills.length > 0 ? specificSkills : undefined,
          useAI,
          complexity: aiComplexity,
          includeProjectBased,
          duration: parseInt(duration), // Send duration for context
        }),
      })

      if (response.ok) {
        const { questions: aiQuestions, tokensUsed, aiGenerated } = await response.json()
        setQuestions([...questions, ...aiQuestions])
        
        // Count question types
        const mcqCount = aiQuestions.filter(q => q.type === 'mcq').length
        const codingCount = aiQuestions.filter(q => q.type === 'coding').length
        
        let typeBreakdown = ""
        if (testType === "both") {
          typeBreakdown = ` (${mcqCount} MCQ + ${codingCount} Coding)`
        } else {
          typeBreakdown = ` ${testType.toUpperCase()}`
        }
        
        if (aiGenerated) {
          toast.success(`🎉 ${aiQuestions.length}${typeBreakdown} questions generated for ${role}! (${tokensUsed} tokens used)`)
        } else {
          toast.success(`✨ ${aiQuestions.length}${typeBreakdown} template questions generated!`)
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

  const loadTemplate = (templateId: string) => {
    const template = templates.find(t => t.id === templateId)
    if (template) {
      setTestTitle(template.name)
      setTestDescription(template.description)
      setDuration(template.duration.toString())
      setDifficulty(template.difficulty)
      setTestType(template.type as "mcq" | "coding" | "both")
      setQuestions(template.questions)
      setSpecificSkills(template.tags)
      toast.success(`Template "${template.name}" loaded successfully!`)
    }
  }

  const handleJobSelection = (jobId: string) => {
    setSelectedJob(jobId)
    
    // Auto-populate fields based on selected job
    if (jobId !== "none") {
      const job = jobs.find(j => j.id === jobId)
      if (job) {
        // Auto-fill test title if empty
        if (!testTitle) {
          setTestTitle(`${job.title} Assessment`)
        }
        
        // Auto-fill role if empty
        if (!role) {
          setRole(job.title)
        }
        
        // Auto-populate skills from job requirements
        if (job.requiredSkills && job.requiredSkills.length > 0) {
          const newSkills = job.requiredSkills.filter(skill => !specificSkills.includes(skill))
          if (newSkills.length > 0) {
            setSpecificSkills([...specificSkills, ...newSkills])
            toast.success(`Added ${newSkills.length} skills from job requirements`)
          }
        }

        // Suggest difficulty based on job experience level
        if (!difficulty && job.experienceLevel) {
          if (job.experienceLevel.includes('Junior') || job.experienceLevel.includes('0-2')) {
            setDifficulty('junior')
          } else if (job.experienceLevel.includes('Senior') || job.experienceLevel.includes('5+')) {
            setDifficulty('senior')
          } else {
            setDifficulty('mid')
          }
        }
      }
    }
  }

  const saveAsTemplate = () => {
    if (!testTitle || questions.length === 0) {
      toast.error("Please provide a test title and add questions to save as template")
      return
    }
    
    const newTemplate: TestTemplate = {
      id: `template_${Date.now()}`,
      name: testTitle,
      description: testDescription || "Custom test template",
      questions,
      duration: parseInt(duration),
      difficulty,
      type: testType,
      tags: specificSkills
    }
    
    setTemplates([...templates, newTemplate])
    toast.success("Test saved as template successfully!")
  }

  const assignTest = async () => {
    if (selectedCandidates.length === 0) {
      toast.error("Please select at least one candidate")
      return
    }
    if (questions.length === 0) {
      toast.error("Please add at least one question")
      return
    }
    if (!testTitle) {
      toast.error("Please provide a test title")
      return
    }

    setIsAssigning(true)
    try {
      const assignments = selectedCandidates.map(candidateId => ({
        candidateId,
        jobId: selectedJob === "none" ? null : selectedJob,
        type: testType,
        difficulty,
        role,
        questions,
        duration: parseInt(duration),
        aiGenerated: useAI,
        skillsRequired: specificSkills,
        title: testTitle,
        description: testDescription,
        instructions: customInstructions,
        passingScore: parseInt(passingScore),
        settings: {
          timePerQuestion,
          randomizeQuestions,
          allowRetake,
          expiryDays: parseInt(expiryDays)
        }
      }))

      // For bulk mode, send multiple assignments
      if (bulkMode && selectedCandidates.length > 1) {
        const response = await fetch("/api/tests/assign/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignments })
        })

        if (response.ok) {
          const data = await response.json()
          toast.success(`Tests assigned successfully to ${selectedCandidates.length} candidates! ${data.emailsSent} emails sent.`)
        } else {
          toast.error("Failed to assign tests in bulk")
        }
      } else {
        // Single assignment
        const response = await fetch("/api/tests/assign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(assignments[0])
        })

        if (response.ok) {
          toast.success("Test assigned successfully! Email sent to candidate.")
        } else {
          toast.error("Failed to assign test")
        }
      }

      // Reset form
      setSelectedCandidates([])
      setSelectedJob("none")
      setQuestions([])
      setTestTitle("")
      setTestDescription("")
      setRole("")
      setDifficulty("")
      setSpecificSkills([])
      setCurrentStep(1)
    } catch (error) {
      toast.error("Error assigning test")
    } finally {
      setIsAssigning(false)
    }
  }
  console.log(questions)
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0)
  const averageTimePerQuestion = questions.length > 0 ? parseInt(duration) / questions.length : 0

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2">
            <Target className="h-8 w-8 text-primary" />
            Enhanced Test Assignment
          </h1>
          <p className="text-muted-foreground mt-1">
            Create, customize, and assign comprehensive assessments with advanced AI features
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="px-3 py-1">
            Step {currentStep}/4
          </Badge>
          <Button 
            variant="outline" 
            onClick={() => setPreviewMode(!previewMode)}
            disabled={questions.length === 0}
          >
            <Eye className="w-4 h-4 mr-2" />
            Preview
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <Progress value={(currentStep / 4) * 100} className="w-full" />

      <Tabs value={currentStep.toString()} onValueChange={(value) => setCurrentStep(parseInt(value))}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="1" className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Setup
          </TabsTrigger>
          <TabsTrigger value="2" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Content
          </TabsTrigger>
          <TabsTrigger value="3" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            Candidates
          </TabsTrigger>
          <TabsTrigger value="4" className="flex items-center gap-2">
            <Send className="w-4 h-4" />
            Review
          </TabsTrigger>
        </TabsList>

        {/* Step 1: Test Setup */}
        <TabsContent value="1" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Basic Configuration */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-5 h-5" />
                  Test Configuration
                </CardTitle>
                <CardDescription>
                  Define the basic parameters for your assessment
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="testTitle">Test Title *</Label>
                    <Input
                      id="testTitle"
                      placeholder="e.g., Senior Frontend Developer Assessment"
                      value={testTitle}
                      onChange={(e) => setTestTitle(e.target.value)}
                      className="font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Position Role *</Label>
                    <Input
                      id="role"
                      placeholder="e.g., Frontend Developer"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="testDescription">Description</Label>
                  <Textarea
                    id="testDescription"
                    placeholder="Describe what this test evaluates and its purpose..."
                    value={testDescription}
                    onChange={(e) => setTestDescription(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="testType">Test Type</Label>
                    <Select value={testType} onValueChange={(value: "mcq" | "coding" | "both") => setTestType(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mcq">Multiple Choice Only</SelectItem>
                        <SelectItem value="coding">Coding Challenges Only</SelectItem>
                        <SelectItem value="both">Mixed Assessment</SelectItem>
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
                    <Input 
                      id="duration" 
                      type="number" 
                      value={duration} 
                      onChange={(e) => setDuration(e.target.value)}
                      min="15"
                      max="180"
                    />
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <Label className="text-base font-medium">Question Configuration</Label>
                  
                  {testType === "mcq" && (
                    <div className="space-y-2">
                      <Label htmlFor="totalQuestions">Number of MCQ Questions</Label>
                      <Input 
                        id="totalQuestions" 
                        type="number" 
                        value={totalQuestions} 
                        onChange={(e) => setTotalQuestions(e.target.value)}
                        min="1"
                        max="20"
                      />
                    </div>
                  )}

                  {testType === "coding" && (
                    <div className="space-y-2">
                      <Label htmlFor="totalQuestions">Number of Coding Questions</Label>
                      <Input 
                        id="totalQuestions" 
                        type="number" 
                        value={totalQuestions} 
                        onChange={(e) => setTotalQuestions(e.target.value)}
                        min="1"
                        max="10"
                      />
                    </div>
                  )}

                  {testType === "both" && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="totalQuestions">Total Questions</Label>
                        <Input 
                          id="totalQuestions" 
                          type="number" 
                          value={totalQuestions} 
                          onChange={(e) => {
                            setTotalQuestions(e.target.value)
                            // Auto-distribute if possible
                            const total = parseInt(e.target.value) || 0
                            const mcq = Math.ceil(total / 2)
                            const coding = total - mcq
                            setMcqCount(mcq.toString())
                            setCodingCount(coding.toString())
                          }}
                          min="2"
                          max="20"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="mcqCount">MCQ Questions</Label>
                        <Input 
                          id="mcqCount" 
                          type="number" 
                          value={mcqCount} 
                          onChange={(e) => setMcqCount(e.target.value)}
                          min="0"
                          max="15"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="codingCount">Coding Questions</Label>
                        <Input 
                          id="codingCount" 
                          type="number" 
                          value={codingCount} 
                          onChange={(e) => setCodingCount(e.target.value)}
                          min="0"
                          max="10"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-medium">Test Settings</Label>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="timePerQuestion"
                        checked={timePerQuestion}
                        onCheckedChange={setTimePerQuestion}
                      />
                      <Label htmlFor="timePerQuestion" className="text-sm">
                        Time limit per question
                      </Label>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="randomizeQuestions"
                        checked={randomizeQuestions}
                        onCheckedChange={setRandomizeQuestions}
                      />
                      <Label htmlFor="randomizeQuestions" className="text-sm">
                        Randomize question order
                      </Label>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="allowRetake"
                        checked={allowRetake}
                        onCheckedChange={setAllowRetake}
                      />
                      <Label htmlFor="allowRetake" className="text-sm">
                        Allow test retake
                      </Label>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="passingScore" className="text-sm">
                        Passing Score (%)
                      </Label>
                      <Input
                        id="passingScore"
                        type="number"
                        value={passingScore}
                        onChange={(e) => setPassingScore(e.target.value)}
                        min="0"
                        max="100"
                        className="w-20"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="expiryDays">Test expires after (days)</Label>
                    <Select value={expiryDays} onValueChange={setExpiryDays}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 day</SelectItem>
                        <SelectItem value="3">3 days</SelectItem>
                        <SelectItem value="7">7 days</SelectItem>
                        <SelectItem value="14">14 days</SelectItem>
                        <SelectItem value="30">30 days</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Job Integration & Templates */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Job Integration</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="job">Link to Job Opening</Label>
                    <Select value={selectedJob} onValueChange={handleJobSelection} disabled={loadingJobs}>
                      <SelectTrigger>
                        <SelectValue 
                          placeholder={loadingJobs ? "Loading..." : "Choose job (optional)"} 
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No specific job</SelectItem>
                        {jobs.map((job) => (
                          <SelectItem key={job.id} value={job.id}>
                            <div className="flex flex-col">
                              <span className="font-medium">{job.title}</span>
                              <span className="text-sm text-muted-foreground">
                                {job.department} • {job.companyName}
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {selectedJob !== "none" && (
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription className="text-sm">
                        Job details will be included in candidate notifications
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Test Templates</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="useTemplate"
                      checked={useTemplate}
                      onCheckedChange={setUseTemplate}
                    />
                    <Label htmlFor="useTemplate">Use existing template</Label>
                  </div>
                  
                  {useTemplate && (
                    <div className="space-y-2">
                      <Select value={selectedTemplate} onValueChange={(value) => {
                        setSelectedTemplate(value)
                        if (value !== "none") loadTemplate(value)
                      }}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose template" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No template</SelectItem>
                          {templates.map((template) => (
                            <SelectItem key={template.id} value={template.id}>
                              <div className="flex flex-col">
                                <span className="font-medium">{template.name}</span>
                                <span className="text-sm text-muted-foreground">
                                  {template.description}
                                </span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    onClick={saveAsTemplate}
                    disabled={!testTitle || questions.length === 0}
                    className="w-full"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save as Template
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="flex justify-between">
            <Button 
              variant="outline" 
              onClick={() => {
                if (!testTitle) setTestTitle("Technical Assessment")
                if (!role) setRole("Software Developer")
                if (!difficulty) setDifficulty("mid")
                toast.success("Quick start values filled! You can now use AI generation.")
              }}
              className="flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Quick Start
            </Button>
            <Button onClick={() => setCurrentStep(2)} disabled={!testTitle || !role}>
              Next: Content Creation
            </Button>
          </div>
        </TabsContent>

        {/* Step 2: Content Creation */}
        <TabsContent value="2" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* AI Generation Panel */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-primary" />
                  AI Question Generator
                </CardTitle>
                <CardDescription>
                  Generate questions using advanced AI based on your requirements
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="useAI" className="text-sm font-medium">AI-Powered Generation</Label>
                  <Switch
                    id="useAI"
                    checked={useAI}
                    onCheckedChange={setUseAI}
                  />
                </div>
                
                {useAI && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Experience Level</Label>
                      <Select value={candidateLevel} onValueChange={setCandidateLevel}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="not-specified">Auto-detect</SelectItem>
                          <SelectItem value="0-1 years">Entry Level</SelectItem>
                          <SelectItem value="2-3 years">Junior</SelectItem>
                          <SelectItem value="3-5 years">Mid-level</SelectItem>
                          <SelectItem value="5-8 years">Senior</SelectItem>
                          <SelectItem value="8+ years">Expert</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>AI Complexity</Label>
                      <Select value={aiComplexity} onValueChange={setAiComplexity}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="basic">Basic Questions</SelectItem>
                          <SelectItem value="adaptive">Adaptive Difficulty</SelectItem>
                          <SelectItem value="advanced">Advanced Scenarios</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Required Skills</Label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Add skill..."
                          value={newSkill}
                          onChange={(e) => setNewSkill(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
                        />
                        <Button onClick={addSkill} size="sm" variant="outline">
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

                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="includeProjectBased"
                        checked={includeProjectBased}
                        onCheckedChange={setIncludeProjectBased}
                      />
                      <Label htmlFor="includeProjectBased" className="text-sm">
                        Include project-based questions
                      </Label>
                    </div>
                  </div>
                )}

                {(!role || !difficulty) && (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-sm">
                      Please fill out <strong>Position Role</strong> and <strong>Difficulty Level</strong> in Step 1 to enable AI generation.
                    </AlertDescription>
                  </Alert>
                )}

                <Button 
                  onClick={generateAIQuestions} 
                  disabled={isGenerating || !role || !difficulty} 
                  className="w-full"
                >
                  {useAI ? <Sparkles className="w-4 h-4 mr-2" /> : <Wand2 className="w-4 h-4 mr-2" />}
                  {isGenerating ? "Generating..." : useAI ? "Generate AI Questions" : "Generate Template Questions"}
                </Button>

                {(role && difficulty) && (
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">
                      Ready to generate questions for <strong>{role}</strong> at <strong>{difficulty}</strong> level
                    </div>
                    {(() => {
                      const testDuration = parseInt(duration)
                      let questionCount = 5
                      let breakdown = ""
                      
                      if (testType === "mcq") {
                        questionCount = Math.min(Math.max(Math.floor(testDuration / 2), 3), 15)
                        breakdown = `${questionCount} MCQ questions`
                      } else if (testType === "coding") {
                        questionCount = Math.min(Math.max(Math.floor(testDuration / 18), 1), 6)
                        breakdown = `${questionCount} Coding challenges`
                      } else if (testType === "both") {
                        const totalQuestions = Math.min(Math.max(Math.floor(testDuration / 8), 4), 12)
                        const mcqCount = Math.ceil(totalQuestions / 2)
                        const codingCount = Math.floor(totalQuestions / 2)
                        breakdown = `~${mcqCount} MCQ + ${codingCount} Coding questions`
                        questionCount = totalQuestions
                      }
                      
                      return (
                        <div className="text-xs text-blue-600 bg-blue-50 p-2 rounded">
                          📊 Will generate <strong>{breakdown}</strong> based on {duration}min duration
                        </div>
                      )
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Questions Panel */}
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Test Questions ({questions.length})</CardTitle>
                      <CardDescription>
                        Total Points: {totalPoints} | Avg. Time: {averageTimePerQuestion.toFixed(1)}min/question
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={addMCQQuestion} size="sm" variant="outline">
                        <Plus className="w-4 h-4 mr-2" />
                        MCQ
                      </Button>
                      <Button onClick={addCodingQuestion} size="sm" variant="outline">
                        <Plus className="w-4 h-4 mr-2" />
                        Coding
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {questions.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No questions added yet</p>
                      <p className="text-sm">Add questions manually or generate with AI</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {questions.map((question, index) => (
                        <Card key={question.id} className="border-l-4 border-l-primary">
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <Badge variant={question.type === "mcq" ? "default" : "secondary"}>
                                  {question.type.toUpperCase()}
                                </Badge>
                                <span className="font-medium">Question {index + 1}</span>
                                <Badge variant="outline" className="text-xs">
                                  {question.points || 10} pts
                                </Badge>
                                <Badge variant="outline" className="text-xs">
                                  {question.difficulty || "medium"}
                                </Badge>
                              </div>
                              <Button 
                                onClick={() => removeQuestion(question.id)} 
                                size="sm" 
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div>
                              <Label className="text-sm font-medium">Question</Label>
                              <Textarea
                                value={question.question}
                                onChange={(e) => updateQuestion(question.id, { question: e.target.value })}
                                placeholder="Enter your question here..."
                                className="mt-1"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label className="text-sm">Points</Label>
                                <Input
                                  type="number"
                                  value={question.points || 10}
                                  onChange={(e) => updateQuestion(question.id, { points: parseInt(e.target.value) || 10 })}
                                  min="1"
                                  max="100"
                                />
                              </div>
                              {question.type === "coding" && (
                                <div>
                                  <Label className="text-sm">Time Limit (min)</Label>
                                  <Input
                                    type="number"
                                    value={question.timeLimit || 30}
                                    onChange={(e) => updateQuestion(question.id, { timeLimit: parseInt(e.target.value) || 30 })}
                                    min="5"
                                    max="120"
                                  />
                                </div>
                              )}
                            </div>

                            {question.type === "mcq" && (
                              <div className="space-y-2">
                                <Label className="text-sm font-medium">Answer Options</Label>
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
                                      {question.correctAnswer === optionIndex ? "✓ Correct" : "Mark Correct"}
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {question.type === "coding" && (
                              <div className="space-y-2">
                                <Label className="text-sm font-medium">Test Cases</Label>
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
            </div>
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(1)}>
              Previous: Setup
            </Button>
            <Button onClick={() => setCurrentStep(3)} disabled={questions.length === 0}>
              Next: Select Candidates
            </Button>
          </div>
        </TabsContent>

        {/* Step 3: Candidate Selection */}
        <TabsContent value="3" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="text-lg">Selection Options</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="bulkMode"
                    checked={bulkMode}
                    onCheckedChange={setBulkMode}
                  />
                  <Label htmlFor="bulkMode">Bulk Assignment</Label>
                </div>
                
                {bulkMode && (
                  <Alert>
                    <Users className="h-4 w-4" />
                    <AlertDescription className="text-sm">
                      Select multiple candidates to assign the same test
                    </AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Selected: {selectedCandidates.length} candidate{selectedCandidates.length !== 1 ? 's' : ''}
                  </Label>
                  {selectedCandidates.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCandidates([])}
                      className="w-full"
                    >
                      Clear Selection
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>Available Candidates ({candidates.length})</CardTitle>
                <CardDescription>
                  {bulkMode ? "Select multiple candidates for bulk assignment" : "Choose a candidate for this test"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loadingCandidates ? (
                  <div className="text-center py-8">Loading candidates...</div>
                ) : candidates.length === 0 ? (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      No candidates found. Please add candidates to your organization first.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {candidates.map((candidate) => {
                      const isSelected = selectedCandidates.includes(candidate.id)
                      return (
                        <Card 
                          key={candidate.id}
                          className={`cursor-pointer transition-all ${
                            isSelected 
                              ? 'ring-2 ring-primary bg-primary/5' 
                              : 'hover:shadow-md'
                          }`}
                          onClick={() => toggleCandidateSelection(candidate.id)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h4 className="font-medium">{candidate.name}</h4>
                                <p className="text-sm text-muted-foreground">{candidate.email}</p>
                                {candidate.location && (
                                  <p className="text-xs text-muted-foreground mt-1">{candidate.location}</p>
                                )}
                                {candidate.experience && (
                                  <Badge variant="outline" className="text-xs mt-2">
                                    {candidate.experience} years exp
                                  </Badge>
                                )}
                              </div>
                              {isSelected && (
                                <CheckCircle className="w-5 h-5 text-primary" />
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(2)}>
              Previous: Content
            </Button>
            <Button 
              onClick={() => setCurrentStep(4)} 
              disabled={selectedCandidates.length === 0}
            >
              Next: Review & Send
            </Button>
          </div>
        </TabsContent>

        {/* Step 4: Review & Send */}
        <TabsContent value="4" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  Test Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Test Title</Label>
                    <p className="text-lg font-semibold">{testTitle}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Position</Label>
                    <p>{role}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Type</Label>
                    <Badge variant="secondary">{testType.toUpperCase()}</Badge>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Difficulty</Label>
                    <Badge variant="outline">{difficulty}</Badge>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Duration</Label>
                    <p className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {duration} minutes
                    </p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Questions</Label>
                    <p>{questions.length} questions ({totalPoints} points)</p>
                  </div>
                </div>

                <Separator />

                <div>
                  <Label className="text-sm font-medium">Selected Candidates</Label>
                  <div className="mt-2 space-y-2">
                    {selectedCandidates.map(candidateId => {
                      const candidate = candidates.find(c => c.id === candidateId)
                      return candidate ? (
                        <div key={candidate.id} className="flex items-center gap-2 p-2 bg-muted rounded">
                          <Mail className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{candidate.name}</span>
                          <span className="text-sm text-muted-foreground">({candidate.email})</span>
                        </div>
                      ) : null
                    })}
                  </div>
                </div>

                {selectedJob !== "none" && (
                  <div>
                    <Label className="text-sm font-medium">Linked Job</Label>
                    <div className="mt-2">
                      {(() => {
                        const job = jobs.find(j => j.id === selectedJob)
                        return job ? (
                          <div className="p-2 bg-muted rounded">
                            <p className="font-medium">{job.title}</p>
                            <p className="text-sm text-muted-foreground">{job.department} • {job.companyName}</p>
                          </div>
                        ) : null
                      })()}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="customInstructions">Custom Instructions (Optional)</Label>
                  <Textarea
                    id="customInstructions"
                    placeholder="Add any specific instructions for candidates..."
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Notification Preview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2">Email Subject:</h4>
                  <p className="text-sm">Assessment Invitation: {testTitle}</p>
                </div>
                
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-2">Email Content Preview:</h4>
                  <div className="text-sm space-y-2">
                    <p>Dear Candidate,</p>
                    <p>You have been invited to complete: <strong>{testTitle}</strong></p>
                    <p>Position: {role}</p>
                    <p>Duration: {duration} minutes</p>
                    <p>Questions: {questions.length}</p>
                    <p>Expires in: {expiryDays} days</p>
                    {selectedJob !== "none" && (
                      <p>Job: {jobs.find(j => j.id === selectedJob)?.title}</p>
                    )}
                    {customInstructions && (
                      <p>Instructions: {customInstructions}</p>
                    )}
                  </div>
                </div>

                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-sm">
                    Each candidate will receive a unique test link with UUID tracking
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setCurrentStep(3)}>
              Previous: Candidates
            </Button>
            <Button 
              onClick={assignTest} 
              disabled={isAssigning}
              className="bg-green-600 hover:bg-green-700"
              size="lg"
            >
              {isAssigning ? (
                <>
                  <span className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span>
                  Sending Tests...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send Test{selectedCandidates.length > 1 ? 's' : ''} ({selectedCandidates.length})
                </>
              )}
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}