"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/providers/auth-provider"
import { LoginForm } from "@/components/auth/login-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Building2,
  Users,
  Briefcase,
  Shield,
  Brain,
  Clock,
  BarChart3,
  CheckCircle,
  ArrowRight,
  Star,
  Zap,
  Globe,
  Lock,
  TrendingUp,
  MessageSquare,
  Calendar,
  Menu,
  X,
  Play,
  Award,
  Target,
  Lightbulb,
  Mail,
  Phone,
  FileText,
  HelpCircle,
  Sparkles,
  Send,
  DollarSign,
} from "lucide-react"

export default function HomePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [countdown, setCountdown] = useState(3)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [scrollY, setScrollY] = useState(0)

  // Modal states
  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [demoModalOpen, setDemoModalOpen] = useState(false)
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [trialModalOpen, setTrialModalOpen] = useState(false)
  const [featuresModalOpen, setFeaturesModalOpen] = useState(false)
  const [pricingModalOpen, setPricingModalOpen] = useState(false)
  const [aboutModalOpen, setAboutModalOpen] = useState(false)
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false)
  const [termsModalOpen, setTermsModalOpen] = useState(false)
  const [helpModalOpen, setHelpModalOpen] = useState(false)

  const [demoStep, setDemoStep] = useState(1)
  const [isPlaying, setIsPlaying] = useState(false)
  const [apiProgress, setApiProgress] = useState(0)
  const [draggedCandidate, setDraggedCandidate] = useState(null)

  // Form states
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    company: "",
    message: "",
  })

  const [trialForm, setTrialForm] = useState({
    name: "",
    email: "",
    company: "",
    teamSize: "",
  })

  useEffect(() => {
    const handleScroll = () => setScrollY(window.scrollY)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const [candidateStages, setCandidateStages] = useState({
    Applied: [
      { id: 1, name: "John Smith", score: 85, skills: ["React", "Node.js", "TypeScript"], experience: "5 years" },
      { id: 2, name: "Sarah Wilson", score: 92, skills: ["Python", "Django", "AWS"], experience: "7 years" },
    ],
    Screening: [{ id: 3, name: "Mike Johnson", score: 78, skills: ["Java", "Spring", "MySQL"], experience: "4 years" }],
    Interview: [
      { id: 4, name: "Lisa Chen", score: 95, skills: ["React", "GraphQL", "MongoDB"], experience: "6 years" },
    ],
    Offer: [],
  })

  const pipelineMetrics = [
    { stage: "Applied", count: 2, color: "bg-blue-500" },
    { stage: "Screening", count: 1, color: "bg-yellow-500" },
    { stage: "Interview", count: 1, color: "bg-purple-500" },
    { stage: "Offer", count: 0, color: "bg-green-500" },
  ]

  const demoSteps = [
    {
      title: "AI-Powered Resume Processing",
      description:
        "Watch as our AI analyzes resumes in real-time, extracting skills, experience, and generating compatibility scores.",
    },
    {
      title: "Interactive Candidate Pipeline",
      description: "Drag and drop candidates between hiring stages with real-time updates and automated notifications.",
    },
    {
      title: "Live Analytics & Insights",
      description:
        "Get instant insights into your hiring performance with AI-powered recommendations and predictive analytics.",
    },
    {
      title: "AI Interview Assistant",
      description: "Smart scheduling and interview preparation with personalized questions and candidate insights.",
    },
  ]

  const startDemo = () => {
    setIsPlaying(true)
    setDemoStep(1)
    // Simulate API processing
    setTimeout(() => {
      const interval = setInterval(() => {
        setApiProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval)
            return 100
          }
          return prev + 10
        })
      }, 200)
    }, 1000)
  }

  const nextDemoStep = () => {
    if (demoStep < 4) {
      setDemoStep(demoStep + 1)
    }
  }

  const prevDemoStep = () => {
    if (demoStep > 1) {
      setDemoStep(demoStep - 1)
    }
  }

  const handleDragStart = (e, candidate) => {
    setDraggedCandidate(candidate)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  const handleDrop = (e, targetStage) => {
    e.preventDefault()
    if (draggedCandidate) {
      // Remove from current stage
      const newStages = { ...candidateStages }
      Object.keys(newStages).forEach((stage) => {
        newStages[stage] = newStages[stage].filter((c) => c.id !== draggedCandidate.id)
      })
      // Add to target stage
      newStages[targetStage].push(draggedCandidate)
      setCandidateStages(newStages)
      setDraggedCandidate(null)
    }
  }

  // ✅ Auto-redirect authenticated users with countdown
  useEffect(() => {
    if (user && !loading) {
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval)
            return 0
          }
          return prev - 1
        })
      }, 1000)

      return () => clearInterval(interval)
    }
  }, [user, loading])

  // ✅ Separate effect to handle redirect when countdown reaches 0
  useEffect(() => {
    if (countdown === 0 && user) {
      const dashboardUrl = getDashboardUrl(user.role)
      router.push(dashboardUrl)
    }
  }, [countdown, user, router])

  const getDashboardUrl = (role: string): string => {
    switch (role) {
      case "admin":
        return "/dashboard/admin"
      case "recruiter":
        return "/dashboard/recruiter"
      case "candidate":
        return "/dashboard/candidate"
      case "super_admin":
      case "superadmin":
        return "/super-admin"
      default:
        return "/dashboard"
    }
  }

  const handleManualRedirect = () => {
    if (user) {
      const dashboardUrl = getDashboardUrl(user.role)
      router.push(dashboardUrl)
    }
  }

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Simulate form submission
    alert("Thank you for your interest! Our team will contact you within 24 hours.")
    setContactForm({ name: "", email: "", company: "", message: "" })
    setContactModalOpen(false)
  }

  const handleTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Simulate trial signup
    alert("Your 14-day free trial has been activated! Check your email for setup instructions.")
    setTrialForm({ name: "", email: "", company: "", teamSize: "" })
    setTrialModalOpen(false)
  }

  const closeAllModals = () => {
    setLoginModalOpen(false)
    setDemoModalOpen(false)
    setContactModalOpen(false)
    setTrialModalOpen(false)
    setFeaturesModalOpen(false)
    setPricingModalOpen(false)
    setAboutModalOpen(false)
    setPrivacyModalOpen(false)
    setTermsModalOpen(false)
    setHelpModalOpen(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // ✅ Show countdown redirect screen for authenticated users
  if (user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center bg-white p-8 rounded-lg shadow-lg max-w-md">
          <div className="relative mb-6">
            <div className="w-16 h-16 mx-auto bg-blue-100 rounded-full flex items-center justify-center mb-4">
              <div className="text-2xl font-bold text-blue-600">{countdown}</div>
            </div>
            <div className="w-16 h-16 mx-auto absolute top-0 left-1/2 transform -translate-x-1/2">
              <div className="w-full h-full border-4 border-blue-200 rounded-full animate-spin border-t-blue-600"></div>
            </div>
          </div>

          <h2 className="text-xl font-semibold text-gray-900 mb-2">Redirecting to your dashboard...</h2>
          <p className="text-gray-600 mb-1">Welcome back, {user.name}!</p>
          <p className="text-sm text-gray-500 mb-4">Role: {user.role}</p>

          <p className="text-sm text-gray-600 mb-6">
            Redirecting in {countdown} second{countdown !== 1 ? "s" : ""}...
          </p>

          <Button onClick={handleManualRedirect} className="w-full bg-transparent" variant="outline">
            Go Now
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none">
        {/* Animated gradient mesh */}
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: `radial-gradient(circle at ${20 + scrollY * 0.1}% ${30 + scrollY * 0.05}%, rgba(59, 130, 246, 0.1) 0%, transparent 50%), 
                        radial-gradient(circle at ${80 - scrollY * 0.08}% ${70 - scrollY * 0.03}%, rgba(147, 51, 234, 0.1) 0%, transparent 50%),
                        radial-gradient(circle at ${50 + scrollY * 0.06}% ${20 + scrollY * 0.04}%, rgba(16, 185, 129, 0.1) 0%, transparent 50%)`,
          }}
        />

        {/* Floating orbs */}
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-gradient-to-r from-blue-400/20 to-purple-400/20 animate-float"
            style={{
              width: `${60 + i * 20}px`,
              height: `${60 + i * 20}px`,
              left: `${10 + i * 15}%`,
              top: `${20 + i * 10}%`,
              animationDelay: `${i * 0.5}s`,
              transform: `translateY(${scrollY * (0.1 + i * 0.02)}px)`,
            }}
          />
        ))}

        {/* Floating HR icons */}
        <div className="absolute inset-0">
          <Users
            className="absolute text-blue-400/20 w-8 h-8 animate-float"
            style={{ left: "10%", top: "20%", animationDelay: "0s" }}
          />
          <Briefcase
            className="absolute text-purple-400/20 w-6 h-6 animate-float"
            style={{ right: "15%", top: "30%", animationDelay: "1s" }}
          />
          <Target
            className="absolute text-green-400/20 w-7 h-7 animate-float"
            style={{ left: "80%", top: "60%", animationDelay: "2s" }}
          />
          <Award
            className="absolute text-orange-400/20 w-5 h-5 animate-float"
            style={{ left: "20%", top: "70%", animationDelay: "1.5s" }}
          />
        </div>
      </div>

      {/* Navigation Header */}
      <nav className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-md shadow-sm border-b border-gray-200/50 dark:border-gray-700/50 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Building2 className="h-8 w-8 text-blue-600 mr-2" />
              <span className="text-2xl font-bold text-gray-900 dark:text-white">NCHRecruitPro</span>
            </div>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-8">
              <button
                onClick={() => setFeaturesModalOpen(true)}
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition-colors"
              >
                Features
              </button>
              <button
                onClick={() => setPricingModalOpen(true)}
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition-colors"
              >
                Pricing
              </button>
              <a
                href="#testimonials"
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition-colors"
              >
                Reviews
              </a>
              <button
                onClick={() => setAboutModalOpen(true)}
                className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white transition-colors"
              >
                About
              </button>
              <Button
                variant="outline"
                onClick={() => setLoginModalOpen(true)}
                className="hover:scale-105 transition-transform"
              >
                Sign In
              </Button>
              <Button onClick={() => setTrialModalOpen(true)} className="hover:scale-105 transition-transform">
                Get Started
              </Button>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden">
              <Button variant="ghost" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md">
            <div className="px-2 pt-2 pb-3 space-y-1">
              <button
                onClick={() => {
                  setFeaturesModalOpen(true)
                  setMobileMenuOpen(false)
                }}
                className="block px-3 py-2 text-gray-600 dark:text-gray-300 w-full text-left"
              >
                Features
              </button>
              <button
                onClick={() => {
                  setPricingModalOpen(true)
                  setMobileMenuOpen(false)
                }}
                className="block px-3 py-2 text-gray-600 dark:text-gray-300 w-full text-left"
              >
                Pricing
              </button>
              <a
                href="#testimonials"
                className="block px-3 py-2 text-gray-600 dark:text-gray-300"
                onClick={() => setMobileMenuOpen(false)}
              >
                Reviews
              </a>
              <button
                onClick={() => {
                  setAboutModalOpen(true)
                  setMobileMenuOpen(false)
                }}
                className="block px-3 py-2 text-gray-600 dark:text-gray-300 w-full text-left"
              >
                About
              </button>
              <div className="px-3 py-2 space-y-2">
                <Button
                  variant="outline"
                  className="w-full bg-transparent"
                  onClick={() => {
                    setLoginModalOpen(true)
                    setMobileMenuOpen(false)
                  }}
                >
                  Sign In
                </Button>
                <Button
                  className="w-full"
                  onClick={() => {
                    setTrialModalOpen(true)
                    setMobileMenuOpen(false)
                  }}
                >
                  Get Started
                </Button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative py-20 lg:py-28 overflow-hidden">
        <div
          className="absolute inset-0 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-800 dark:via-gray-850 dark:to-gray-900"
          style={{ transform: `translateY(${scrollY * 0.5}px)` }}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center">
            <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-200 inline-flex items-center animate-fade-in">
              <Zap className="w-3 h-3 mr-1" />
              AI-Powered Recruitment Platform
            </Badge>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-gray-900 dark:text-white leading-tight mb-6 animate-slide-up">
              Transform Your
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">
                {" "}
                Hiring Process
              </span>
            </h1>
            <p
              className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 mb-8 max-w-4xl mx-auto leading-relaxed animate-slide-up"
              style={{ animationDelay: "0.2s" }}
            >
              NCHRecruitPro is the next-generation recruitment platform that combines AI intelligence with human insight
              to streamline your entire hiring workflow.
            </p>

            <div
              className="flex flex-col sm:flex-row gap-4 justify-center mb-12 animate-slide-up"
              style={{ animationDelay: "0.4s" }}
            >
              <Button
                size="lg"
                className="text-lg px-8 py-3 hover:scale-105 transition-transform"
                onClick={() => setTrialModalOpen(true)}
              >
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-lg px-8 py-3 hover:scale-105 transition-transform bg-transparent"
                onClick={() => setDemoModalOpen(true)}
              >
                <Play className="mr-2 h-5 w-5" />
                Watch Demo
              </Button>
            </div>

            {/* Trust Indicators */}
            <div
              className="flex flex-col sm:flex-row items-center justify-center gap-8 text-sm text-gray-600 dark:text-gray-400 animate-fade-in"
              style={{ animationDelay: "0.6s" }}
            >
              <div className="flex items-center">
                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                Free 14-day trial
              </div>
              <div className="flex items-center">
                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                No credit card required
              </div>
              <div className="flex items-center">
                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                Cancel anytime
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white dark:bg-gray-900 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white mb-4 animate-slide-up">
              Why Choose NCHRecruitPro?
            </h2>
            <p
              className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto animate-slide-up"
              style={{ animationDelay: "0.2s" }}
            >
              Our comprehensive platform combines cutting-edge AI technology with intuitive design to revolutionize how
              you recruit, manage, and retain talent.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-20">
            {/* AI-Powered Matching */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group">
              <CardHeader>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Brain className="w-6 h-6 text-blue-600" />
                </div>
                <CardTitle className="text-xl">AI-Powered Resume Matching</CardTitle>
                <CardDescription>
                  Advanced machine learning algorithms analyze resumes and match candidates with job requirements
                  automatically, saving hours of manual screening.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Smart Scheduling */}
            <Card
              className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group"
              style={{ animationDelay: "0.1s" }}
            >
              <CardHeader>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Calendar className="w-6 h-6 text-green-600" />
                </div>
                <CardTitle className="text-xl">Smart Interview Scheduling</CardTitle>
                <CardDescription>
                  Automated scheduling system that coordinates between candidates, recruiters, and hiring managers
                  seamlessly across time zones and availability.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Advanced Analytics */}
            <Card
              className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group"
              style={{ animationDelay: "0.2s" }}
            >
              <CardHeader>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <BarChart3 className="w-6 h-6 text-purple-600" />
                </div>
                <CardTitle className="text-xl">Advanced Analytics</CardTitle>
                <CardDescription>
                  Comprehensive reporting and analytics dashboard to track hiring metrics, performance, ROI, and
                  identify bottlenecks in your recruitment process.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Multi-Tenant Architecture */}
            <Card
              className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group"
              style={{ animationDelay: "0.3s" }}
            >
              <CardHeader>
                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Building2 className="w-6 h-6 text-orange-600" />
                </div>
                <CardTitle className="text-xl">Enterprise Multi-Tenant</CardTitle>
                <CardDescription>
                  Secure, scalable architecture supporting multiple organizations with isolated data, custom branding,
                  and flexible permission structures.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Role-Based Access */}
            <Card
              className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group"
              style={{ animationDelay: "0.4s" }}
            >
              <CardHeader>
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Shield className="w-6 h-6 text-red-600" />
                </div>
                <CardTitle className="text-xl">Advanced Security</CardTitle>
                <CardDescription>
                  Granular permission system with role-based access controls, end-to-end encryption, and
                  enterprise-grade security compliance.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Collaboration Tools */}
            <Card
              className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group"
              style={{ animationDelay: "0.5s" }}
            >
              <CardHeader>
                <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <MessageSquare className="w-6 h-6 text-teal-600" />
                </div>
                <CardTitle className="text-xl">Team Collaboration</CardTitle>
                <CardDescription>
                  Built-in messaging, notes, feedback systems, and workflow automation to keep your entire hiring team
                  aligned and productive.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>

          {/* Benefits Section */}
          <div className="bg-gradient-to-r from-gray-50 to-blue-50 dark:from-gray-800 dark:to-blue-900/20 rounded-2xl p-12 backdrop-blur-sm">
            <h3 className="text-2xl md:text-3xl font-bold text-center text-gray-900 dark:text-white mb-8 animate-slide-up">
              Experience Better Recruitment
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              <div className="animate-slide-up" style={{ animationDelay: "0.1s" }}>
                <div className="text-3xl md:text-4xl font-bold text-blue-600 mb-2 animate-counter">75%</div>
                <div className="text-gray-600 dark:text-gray-400">Faster Hiring</div>
              </div>
              <div className="animate-slide-up" style={{ animationDelay: "0.2s" }}>
                <div className="text-3xl md:text-4xl font-bold text-green-600 mb-2 animate-counter">90%</div>
                <div className="text-gray-600 dark:text-gray-400">Better Matches</div>
              </div>
              <div className="animate-slide-up" style={{ animationDelay: "0.3s" }}>
                <div className="text-3xl md:text-4xl font-bold text-purple-600 mb-2 animate-counter">60%</div>
                <div className="text-gray-600 dark:text-gray-400">Lower Costs</div>
              </div>
              <div className="animate-slide-up" style={{ animationDelay: "0.4s" }}>
                <div className="text-3xl md:text-4xl font-bold text-orange-600 mb-2 animate-counter">95%</div>
                <div className="text-gray-600 dark:text-gray-400">Satisfaction</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="py-20 bg-gray-50 dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              What Our Early Users Say
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              See how NCHRecruitPro is transforming recruitment processes
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <Card className="border-0 shadow-lg dark:bg-gray-900 dark:shadow-gray-700/25">
              <CardHeader>
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                  ))}
                </div>
                <CardDescription className="text-lg">
                  "The platform completely transformed our hiring workflow. We're finding better candidates much faster
                  than before."
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mr-4">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">Sarah Chen</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">HR Director</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg dark:bg-gray-900 dark:shadow-gray-700/25">
              <CardHeader>
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                  ))}
                </div>
                <CardDescription className="text-lg">
                  "The AI matching feature is incredible. It saves us hours of manual resume screening and finds
                  excellent candidates."
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mr-4">
                    <Building2 className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">Michael Rodriguez</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">Talent Acquisition Lead</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg dark:bg-gray-900 dark:shadow-gray-700/25">
              <CardHeader>
                <div className="flex items-center mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                  ))}
                </div>
                <CardDescription className="text-lg">
                  "Best recruitment platform we've tested. The analytics help us make better decisions and improve our
                  hiring strategy."
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mr-4">
                    <Award className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">Emily Watson</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">VP People Operations</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-white dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Simple, Transparent Pricing
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Choose the perfect plan for your team size and needs
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Starter Plan */}
            <Card className="border-2 border-gray-200 dark:border-gray-600 dark:bg-gray-800 shadow-lg">
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">Starter</CardTitle>
                <div className="text-4xl font-bold text-gray-900 dark:text-white mt-4">
                  $49<span className="text-lg font-normal text-gray-600 dark:text-gray-400">/month</span>
                </div>
                <CardDescription>Perfect for small teams</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Up to 10 active jobs</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>AI resume matching</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Basic analytics</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Email support</span>
                </div>
                <Button className="w-full mt-6" onClick={() => setTrialModalOpen(true)}>
                  Start Free Trial
                </Button>
              </CardContent>
            </Card>

            {/* Pro Plan */}
            <Card className="border-2 border-blue-500 dark:bg-gray-800 shadow-xl relative">
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-blue-500 text-white">Most Popular</Badge>
              </div>
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">Pro</CardTitle>
                <div className="text-4xl font-bold text-gray-900 dark:text-white mt-4">
                  $149<span className="text-lg font-normal text-gray-600 dark:text-gray-400">/month</span>
                </div>
                <CardDescription>For growing companies</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Unlimited jobs</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Advanced AI features</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Complete analytics suite</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Priority support</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Custom integrations</span>
                </div>
                <Button className="w-full mt-6" onClick={() => setTrialModalOpen(true)}>
                  Start Free Trial
                </Button>
              </CardContent>
            </Card>

            {/* Enterprise Plan */}
            <Card className="border-2 border-gray-200 dark:border-gray-600 dark:bg-gray-800 shadow-lg">
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">Enterprise</CardTitle>
                <div className="text-4xl font-bold text-gray-900 dark:text-white mt-4">
                  Custom<span className="text-lg font-normal text-gray-600 dark:text-gray-400"> pricing</span>
                </div>
                <CardDescription>For large organizations</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Everything in Pro</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Multi-tenant setup</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Advanced security</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Dedicated support</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                  <span>Custom onboarding</span>
                </div>
                <Button
                  variant="outline"
                  className="w-full mt-6 bg-transparent"
                  onClick={() => setContactModalOpen(true)}
                >
                  Contact Sales
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 bg-gradient-to-r from-blue-600 to-purple-600">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">Ready to Transform Your Recruitment?</h2>
          <p className="text-xl text-blue-100 dark:text-blue-200 mb-8">
            Join forward-thinking companies already using NCHRecruitPro to hire better, faster, and smarter.
          </p>
          <div className="space-y-4 sm:space-y-0 sm:space-x-4 sm:flex sm:justify-center">
            <Button
              size="lg"
              variant="secondary"
              className="bg-white text-blue-600 hover:bg-gray-100"
              onClick={() => setTrialModalOpen(true)}
            >
              Start Free Trial
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-white text-white hover:bg-white hover:text-blue-600 bg-transparent"
              onClick={() => setDemoModalOpen(true)}
            >
              Schedule Demo
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-12">
            <div>
              <div className="flex items-center mb-4">
                <Building2 className="h-8 w-8 text-blue-400 mr-2" />
                <span className="text-xl font-bold">NCHRecruitPro</span>
              </div>
              <p className="text-gray-400 dark:text-gray-300 mb-6">
                Next-generation recruitment platform powered by AI and designed for modern hiring teams.
              </p>
              <div className="flex space-x-4">
                <button className="w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700">
                  <span className="text-sm">tw</span>
                </button>
                <button className="w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700">
                  <span className="text-sm">in</span>
                </button>
                <button className="w-8 h-8 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700">
                  <span className="text-sm">fb</span>
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4 text-white">Product</h3>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300">
                <li>
                  <button
                    onClick={() => setFeaturesModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Features
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setPricingModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Pricing
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Integrations
                  </button>
                </li>
                <li>
                  <button onClick={() => setHelpModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">
                    API Documentation
                  </button>
                </li>
                <li>
                  <button onClick={() => setAboutModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">
                    Security
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4 text-white">Company</h3>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300">
                <li>
                  <button onClick={() => setAboutModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">
                    About Us
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Careers
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Press
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Blog
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4 text-white">Support</h3>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300">
                <li>
                  <button onClick={() => setHelpModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">
                    Help Center
                  </button>
                </li>
                <li>
                  <button onClick={() => setHelpModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">
                    Documentation
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Community
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Status Page
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => setContactModalOpen(true)}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Contact Support
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8">
            <div className="md:flex md:items-center md:justify-between">
              <div className="text-gray-400 dark:text-gray-300 text-sm">
                © 2024 NCHRecruitPro. All rights reserved. Built with cutting-edge technology for modern recruitment.
              </div>
              <div className="mt-4 md:mt-0">
                <ul className="flex space-x-6 text-sm text-gray-400 dark:text-gray-300">
                  <li>
                    <button
                      onClick={() => setPrivacyModalOpen(true)}
                      className="hover:text-white dark:hover:text-gray-100"
                    >
                      Privacy Policy
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => setTermsModalOpen(true)}
                      className="hover:text-white dark:hover:text-gray-100"
                    >
                      Terms of Service
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => setPrivacyModalOpen(true)}
                      className="hover:text-white dark:hover:text-gray-100"
                    >
                      Cookie Policy
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Login Modal - Fixed and Properly Sized */}
      {loginModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-lg mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Sign In</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Access your NCHRecruitPro account</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setLoginModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="w-full">
                <LoginForm />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Watch Demo Modal */}
      {demoModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-lg w-full max-w-6xl mx-auto max-h-[95vh] overflow-y-auto border border-white/20">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Interactive HRM Demo</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Experience the power of AI-driven recruitment</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDemoModalOpen(false)
                    setIsPlaying(false)
                    setDemoStep(1)
                    setApiProgress(0)
                  }}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {!isPlaying ? (
                <div className="text-center py-12">
                  <div
                    className="w-24 h-24 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 hover:scale-110 transition-transform cursor-pointer"
                    onClick={startDemo}
                  >
                    <Play className="h-12 w-12 text-white ml-1" />
                  </div>
                  <h4 className="text-xl font-semibold mb-4">Ready to see HRM in action?</h4>
                  <p className="text-gray-600 dark:text-gray-300 mb-6">
                    Experience our AI-powered recruitment platform with interactive demos showcasing real-time candidate
                    processing, drag-and-drop pipeline management, and intelligent analytics.
                  </p>
                  <Button
                    onClick={startDemo}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                  >
                    Start Interactive Demo
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Demo Navigation */}
                  <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 p-4 rounded-lg">
                    <Button variant="outline" onClick={prevDemoStep} disabled={demoStep === 1}>
                      Previous
                    </Button>
                    <div className="flex space-x-2">
                      {demoSteps.map((_, i) => (
                        <div
                          key={i}
                          className={`w-3 h-3 rounded-full transition-colors ${
                            i + 1 === demoStep ? "bg-blue-600" : "bg-gray-300"
                          }`}
                        />
                      ))}
                    </div>
                    <Button variant="outline" onClick={nextDemoStep} disabled={demoStep === 4}>
                      Next
                    </Button>
                  </div>

                  {/* Demo Content */}
                  <div className="min-h-[500px] bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
                    {/* AI Analysis Demo */}
                    {demoStep === 1 && (
                      <div className="space-y-6 animate-fade-in">
                        <div className="text-center">
                          <h4 className="text-xl font-semibold mb-4 flex items-center justify-center">
                            <Brain className="h-6 w-6 mr-2 text-blue-600" />
                            AI Resume Analysis in Progress
                          </h4>

                          {/* Progress Bar */}
                          <div className="w-full bg-gray-200 rounded-full h-4 mb-6 overflow-hidden">
                            <div
                              className="h-4 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full transition-all duration-500 animate-progress"
                              style={{ width: `${apiProgress}%` }}
                            />
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-8">
                            Processing: {apiProgress}% Complete
                          </p>
                        </div>

                        {apiProgress === 100 && (
                          <div className="grid md:grid-cols-2 gap-6 animate-slide-up">
                            {/* Candidate Profile */}
                            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border">
                              <h5 className="font-semibold text-lg mb-4 flex items-center">
                                <Users className="h-5 w-5 mr-2 text-green-600" />
                                Analyzed Candidate Profile
                              </h5>
                              <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                  <span className="font-medium">Sarah Johnson</span>
                                  <Badge className="bg-green-100 text-green-800">95% Match</Badge>
                                </div>
                                <div className="space-y-2">
                                  <div>
                                    <strong>Experience:</strong> 7 years in Full-Stack Development
                                  </div>
                                  <div>
                                    <strong>Skills:</strong> React, Node.js, TypeScript, AWS, MongoDB
                                  </div>
                                  <div>
                                    <strong>Education:</strong> MS Computer Science, Stanford
                                  </div>
                                  <div>
                                    <strong>Location:</strong> San Francisco, CA
                                  </div>
                                </div>
                                <div className="pt-4 border-t">
                                  <h6 className="font-medium mb-2">AI Recommendations:</h6>
                                  <ul className="text-sm space-y-1 text-gray-600 dark:text-gray-400">
                                    <li>• Excellent technical skills alignment</li>
                                    <li>• Strong leadership experience</li>
                                    <li>• Cultural fit score: 92%</li>
                                    <li>• Recommended for senior role</li>
                                  </ul>
                                </div>
                              </div>
                            </div>

                            {/* Skills Analysis */}
                            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border">
                              <h5 className="font-semibold text-lg mb-4 flex items-center">
                                <Target className="h-5 w-5 mr-2 text-purple-600" />
                                Skills Analysis
                              </h5>
                              <div className="space-y-4">
                                {[
                                  { skill: "React/Frontend", match: 95, color: "bg-green-500" },
                                  { skill: "Node.js/Backend", match: 88, color: "bg-blue-500" },
                                  { skill: "TypeScript", match: 92, color: "bg-purple-500" },
                                  { skill: "AWS/Cloud", match: 85, color: "bg-orange-500" },
                                  { skill: "Team Leadership", match: 90, color: "bg-teal-500" },
                                ].map((item, i) => (
                                  <div
                                    key={i}
                                    className="animate-slide-right"
                                    style={{ animationDelay: `${i * 0.1}s` }}
                                  >
                                    <div className="flex justify-between mb-1">
                                      <span className="text-sm font-medium">{item.skill}</span>
                                      <span className="text-sm font-bold">{item.match}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                      <div
                                        className={`h-2 ${item.color} rounded-full transition-all duration-1000`}
                                        style={{ width: `${item.match}%` }}
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Interactive Pipeline Demo */}
                    {demoStep === 2 && (
                      <div className="animate-fade-in">
                        <h4 className="text-xl font-semibold mb-6 flex items-center">
                          <Users className="h-6 w-6 mr-2 text-blue-600" />
                          Interactive Candidate Pipeline
                        </h4>

                        <div className="grid grid-cols-4 gap-4 mb-6">
                          {Object.keys(candidateStages).map((stage) => (
                            <div
                              key={stage}
                              className="space-y-3"
                              onDragOver={handleDragOver}
                              onDrop={(e) => handleDrop(e, stage)}
                            >
                              <div className="flex items-center justify-between">
                                <h5 className="font-semibold text-sm">{stage}</h5>
                                <Badge variant="secondary">{candidateStages[stage].length}</Badge>
                              </div>

                              <div className="min-h-[300px] bg-white dark:bg-gray-800 rounded-lg p-3 border-2 border-dashed border-gray-300 dark:border-gray-600 space-y-2 transition-all duration-300 hover:border-blue-400">
                                {candidateStages[stage].map((candidate, i) => (
                                  <div
                                    key={candidate.id}
                                    className="p-3 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg border cursor-move hover:shadow-lg hover:scale-105 transition-all duration-200 animate-slide-up"
                                    style={{ animationDelay: `${i * 0.1}s` }}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, candidate)}
                                  >
                                    <div className="flex items-center justify-between mb-2">
                                      <div className="text-sm font-medium">{candidate.name}</div>
                                      <Badge className="bg-green-100 text-green-800">{candidate.score}%</Badge>
                                    </div>
                                    <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
                                      <div>
                                        <strong>Skills:</strong> {candidate.skills.slice(0, 2).join(", ")}
                                      </div>
                                      <div>
                                        <strong>Exp:</strong> {candidate.experience}
                                      </div>
                                    </div>
                                  </div>
                                ))}

                                {candidateStages[stage].length === 0 && (
                                  <div className="text-center text-gray-400 text-sm py-12 border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-lg">
                                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                    <p>Drop candidates here</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Pipeline Metrics */}
                        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border">
                          <h5 className="font-semibold text-lg flex items-center mb-4">
                            <BarChart3 className="h-5 w-5 mr-2 text-purple-600" />
                            Live Pipeline Metrics
                          </h5>
                          <div className="grid grid-cols-4 gap-4">
                            {pipelineMetrics.map((stage, i) => (
                              <div
                                key={i}
                                className="text-center animate-slide-up"
                                style={{ animationDelay: `${i * 0.1}s` }}
                              >
                                <div className="text-2xl font-bold text-gray-900 dark:text-white">{stage.count}</div>
                                <div className="text-sm text-gray-600 dark:text-gray-400">{stage.stage}</div>
                                <div className={`w-full h-2 ${stage.color} rounded-full mt-2`} />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Live Analytics Demo */}
                    {demoStep === 3 && (
                      <div className="animate-fade-in">
                        <h4 className="text-xl font-semibold mb-6 flex items-center">
                          <BarChart3 className="h-6 w-6 mr-2 text-green-600" />
                          Live Analytics Dashboard
                        </h4>

                        <div className="grid md:grid-cols-2 gap-6">
                          {/* Charts */}
                          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border">
                            <h5 className="font-semibold mb-4">Hiring Trends</h5>
                            <div className="space-y-3">
                              {[
                                { month: "Jan", hires: 12, color: "bg-blue-500" },
                                { month: "Feb", hires: 18, color: "bg-green-500" },
                                { month: "Mar", hires: 15, color: "bg-purple-500" },
                                { month: "Apr", hires: 22, color: "bg-orange-500" },
                              ].map((data, i) => (
                                <div
                                  key={i}
                                  className="flex items-center space-x-3 animate-slide-right"
                                  style={{ animationDelay: `${i * 0.2}s` }}
                                >
                                  <span className="text-sm w-8">{data.month}</span>
                                  <div className="flex-1 bg-gray-200 rounded-full h-4">
                                    <div
                                      className={`h-4 ${data.color} rounded-full transition-all duration-1000`}
                                      style={{ width: `${(data.hires / 25) * 100}%` }}
                                    />
                                  </div>
                                  <span className="text-sm font-bold w-8">{data.hires}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Key Metrics */}
                          <div className="grid grid-cols-2 gap-4">
                            {[
                              {
                                label: "Time to Hire",
                                value: "12 days",
                                change: "-3",
                                icon: Clock,
                                color: "text-blue-600",
                              },
                              {
                                label: "Success Rate",
                                value: "87%",
                                change: "+5%",
                                icon: Target,
                                color: "text-green-600",
                              },
                              {
                                label: "Cost per Hire",
                                value: "$2,340",
                                change: "-$420",
                                icon: DollarSign,
                                color: "text-purple-600",
                              },
                              {
                                label: "Quality Score",
                                value: "9.2/10",
                                change: "+0.8",
                                icon: Award,
                                color: "text-orange-600",
                              },
                            ].map((metric, i) => (
                              <div
                                key={i}
                                className="bg-white dark:bg-gray-800 rounded-lg p-4 border animate-scale-up"
                                style={{ animationDelay: `${i * 0.1}s` }}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <metric.icon className={`h-5 w-5 ${metric.color}`} />
                                  <span className="text-xs text-green-600 font-medium">{metric.change}</span>
                                </div>
                                <div className="text-lg font-bold">{metric.value}</div>
                                <div className="text-xs text-gray-600 dark:text-gray-400">{metric.label}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* AI Assistant Demo */}
                    {demoStep === 4 && (
                      <div className="animate-fade-in">
                        <h4 className="text-xl font-semibold mb-6 flex items-center">
                          <MessageSquare className="h-6 w-6 mr-2 text-purple-600" />
                          AI Interview Assistant
                        </h4>

                        <div className="grid md:grid-cols-2 gap-6">
                          {/* Chat Interface */}
                          <div className="bg-white dark:bg-gray-800 rounded-lg border h-[400px] flex flex-col">
                            <div className="p-4 border-b bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-t-lg">
                              <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full flex items-center justify-center">
                                  <Sparkles className="h-5 w-5 text-white" />
                                </div>
                                <div>
                                  <div className="font-medium">AI Assistant</div>
                                  <div className="text-xs text-green-600 flex items-center">
                                    <div className="w-2 h-2 bg-green-500 rounded-full mr-1 animate-pulse"></div>
                                    Online & Ready
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                              {[
                                {
                                  type: "ai",
                                  message:
                                    "I've analyzed Sarah Johnson's profile. She's an excellent match for the Senior Developer role with 95% compatibility.",
                                  time: "2:34 PM",
                                },
                                {
                                  type: "ai",
                                  message:
                                    "Key strengths: 5+ years React experience, strong problem-solving skills, excellent communication. Recommended interview questions prepared.",
                                  time: "2:34 PM",
                                },
                                { type: "user", message: "Schedule an interview for this week", time: "2:35 PM" },
                                {
                                  type: "ai",
                                  message:
                                    "Perfect! I found 3 available slots that work for both you and Sarah. Sending calendar invites now with personalized interview guide.",
                                  time: "2:35 PM",
                                },
                              ].map((msg, i) => (
                                <div
                                  key={i}
                                  className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"} animate-slide-up`}
                                  style={{ animationDelay: `${i * 0.5}s` }}
                                >
                                  <div
                                    className={`max-w-[80%] p-3 rounded-lg text-sm ${msg.type === "user" ? "bg-blue-500 text-white" : "bg-gray-100 dark:bg-gray-700"}`}
                                  >
                                    <div>{msg.message}</div>
                                    <div
                                      className={`text-xs mt-1 ${msg.type === "user" ? "text-blue-100" : "text-gray-500"}`}
                                    >
                                      {msg.time}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="p-4 border-t">
                              <div className="flex items-center space-x-2">
                                <input
                                  type="text"
                                  placeholder="Ask AI assistant..."
                                  className="flex-1 px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                                <button className="p-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors">
                                  <Send className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Smart Scheduling */}
                          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border">
                            <h5 className="font-semibold mb-4 flex items-center">
                              <Calendar className="h-5 w-5 mr-2 text-blue-600" />
                              Smart Scheduling
                            </h5>
                            <div className="space-y-4">
                              <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                                <div className="flex items-center justify-between mb-2">
                                  <span className="font-medium text-green-800 dark:text-green-200">
                                    Tomorrow, 2:00 PM
                                  </span>
                                  <Badge className="bg-green-100 text-green-800">Confirmed</Badge>
                                </div>
                                <div className="text-sm text-green-700 dark:text-green-300">
                                  Sarah Johnson - Senior Developer Interview
                                </div>
                              </div>

                              <div className="space-y-2">
                                <h6 className="font-medium text-sm">AI-Generated Interview Questions:</h6>
                                <ul className="text-sm space-y-1 text-gray-600 dark:text-gray-400">
                                  <li>• "Tell me about your experience with React hooks and state management"</li>
                                  <li>• "How do you approach code reviews and team collaboration?"</li>
                                  <li>• "Describe a challenging technical problem you solved recently"</li>
                                </ul>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Demo Description */}
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-lg border">
                    <h5 className="font-semibold text-lg mb-2 flex items-center">
                      <Sparkles className="h-5 w-5 mr-2 text-blue-600" />
                      {demoSteps[demoStep - 1].title}
                    </h5>
                    <p className="text-gray-600 dark:text-gray-300">{demoSteps[demoStep - 1].description}</p>
                  </div>

                  {/* CTA */}
                  <div className="flex items-center justify-between pt-4 border-t bg-gradient-to-r from-gray-50 to-blue-50 dark:from-gray-800 dark:to-blue-900/20 p-4 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        Ready to revolutionize your hiring?
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        Join 500+ companies using AI-powered recruitment
                      </p>
                    </div>
                    <Button
                      onClick={() => {
                        setDemoModalOpen(false)
                        setTrialModalOpen(true)
                      }}
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                    >
                      Start Free Trial
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Start Trial Modal */}
      {trialModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-md mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Start Free Trial</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Get started with 14 days free</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setTrialModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <form onSubmit={handleTrialSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="trial-name">Full Name</Label>
                  <Input
                    id="trial-name"
                    value={trialForm.name}
                    onChange={(e) => setTrialForm({ ...trialForm, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="trial-email">Email</Label>
                  <Input
                    id="trial-email"
                    type="email"
                    value={trialForm.email}
                    onChange={(e) => setTrialForm({ ...trialForm, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="trial-company">Company</Label>
                  <Input
                    id="trial-company"
                    value={trialForm.company}
                    onChange={(e) => setTrialForm({ ...trialForm, company: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="trial-team-size">Team Size</Label>
                  <select
                    id="trial-team-size"
                    value={trialForm.teamSize}
                    onChange={(e) => setTrialForm({ ...trialForm, teamSize: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="">Select team size</option>
                    <option value="1-10">1-10 employees</option>
                    <option value="11-50">11-50 employees</option>
                    <option value="51-200">51-200 employees</option>
                    <option value="200+">200+ employees</option>
                  </select>
                </div>
                <Button type="submit" className="w-full">
                  Start 14-Day Free Trial
                </Button>
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                  No credit card required. Cancel anytime.
                </p>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Contact Sales Modal */}
      {contactModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-md mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Contact Sales</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Let's discuss your requirements</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setContactModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="contact-name">Full Name</Label>
                  <Input
                    id="contact-name"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="contact-email">Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="contact-company">Company</Label>
                  <Input
                    id="contact-company"
                    value={contactForm.company}
                    onChange={(e) => setContactForm({ ...contactForm, company: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    placeholder="Tell us about your requirements..."
                    required
                  />
                </div>
                <Button type="submit" className="w-full">
                  Send Message
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Features Modal */}
      {featuresModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-4xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Platform Features</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Comprehensive recruitment capabilities</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setFeaturesModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg text-gray-900 dark:text-white">Core Features</h4>
                  <ul className="space-y-2">
                    <li className="flex items-center">
                      <Brain className="w-4 h-4 mr-2 text-blue-600" />
                      AI Resume Matching
                    </li>
                    <li className="flex items-center">
                      <Calendar className="w-4 h-4 mr-2 text-green-600" />
                      Smart Scheduling
                    </li>
                    <li className="flex items-center">
                      <BarChart3 className="w-4 h-4 mr-2 text-purple-600" />
                      Advanced Analytics
                    </li>
                    <li className="flex items-center">
                      <Shield className="w-4 h-4 mr-2 text-red-600" />
                      Security & Compliance
                    </li>
                    <li className="flex items-center">
                      <MessageSquare className="w-4 h-4 mr-2 text-teal-600" />
                      Team Collaboration
                    </li>
                  </ul>
                </div>
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg text-gray-900 dark:text-white">Enterprise Features</h4>
                  <ul className="space-y-2">
                    <li className="flex items-center">
                      <Building2 className="w-4 h-4 mr-2 text-orange-600" />
                      Multi-Tenant Architecture
                    </li>
                    <li className="flex items-center">
                      <Users className="w-4 h-4 mr-2 text-blue-600" />
                      Role-Based Access
                    </li>
                    <li className="flex items-center">
                      <Lock className="w-4 h-4 mr-2 text-red-600" />
                      Data Encryption
                    </li>
                    <li className="flex items-center">
                      <Globe className="w-4 h-4 mr-2 text-green-600" />
                      Global Scalability
                    </li>
                    <li className="flex items-center">
                      <TrendingUp className="w-4 h-4 mr-2 text-purple-600" />
                      Custom Integrations
                    </li>
                  </ul>
                </div>
              </div>
              <div className="mt-8 text-center">
                <Button
                  onClick={() => {
                    setFeaturesModalOpen(false)
                    setTrialModalOpen(true)
                  }}
                >
                  Try All Features Free
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pricing Modal */}
      {pricingModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-4xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Pricing Plans</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Choose the right plan for your team</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setPricingModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid md:grid-cols-3 gap-6">
                <Card className="border-2">
                  <CardHeader className="text-center">
                    <CardTitle>Starter</CardTitle>
                    <div className="text-3xl font-bold">
                      $49<span className="text-sm font-normal">/mo</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Up to 10 jobs
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        AI matching
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Basic analytics
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Email support
                      </li>
                    </ul>
                  </CardContent>
                </Card>
                <Card className="border-2 border-blue-500">
                  <CardHeader className="text-center">
                    <Badge className="mb-2">Most Popular</Badge>
                    <CardTitle>Pro</CardTitle>
                    <div className="text-3xl font-bold">
                      $149<span className="text-sm font-normal">/mo</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Unlimited jobs
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Advanced AI
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Full analytics
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Priority support
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Integrations
                      </li>
                    </ul>
                  </CardContent>
                </Card>
                <Card className="border-2">
                  <CardHeader className="text-center">
                    <CardTitle>Enterprise</CardTitle>
                    <div className="text-3xl font-bold">Custom</div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Everything in Pro
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Multi-tenant
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Advanced security
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Dedicated support
                      </li>
                      <li className="flex items-center">
                        <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                        Custom features
                      </li>
                    </ul>
                  </CardContent>
                </Card>
              </div>
              <div className="mt-8 text-center space-x-4">
                <Button
                  onClick={() => {
                    setPricingModalOpen(false)
                    setTrialModalOpen(true)
                  }}
                >
                  Start Free Trial
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setPricingModalOpen(false)
                    setContactModalOpen(true)
                  }}
                >
                  Contact Sales
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* About Modal */}
      {aboutModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-3xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">About NCHRecruitPro</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Building the future of recruitment</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setAboutModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6">
                <div>
                  <h4 className="font-semibold text-lg mb-3 text-gray-900 dark:text-white">Our Mission</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    To democratize access to advanced recruitment technology, making it possible for companies of all
                    sizes to compete for top talent using AI-powered tools.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-lg mb-3 text-gray-900 dark:text-white">Our Values</h4>
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="text-center p-4">
                      <Target className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <h5 className="font-medium text-gray-900 dark:text-white">Excellence</h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Delivering the best recruitment experience
                      </p>
                    </div>
                    <div className="text-center p-4">
                      <Lightbulb className="w-8 h-8 text-green-600 mx-auto mb-2" />
                      <h5 className="font-medium text-gray-900 dark:text-white">Innovation</h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Leveraging AI to solve challenges</p>
                    </div>
                    <div className="text-center p-4">
                      <Users className="w-8 h-8 text-purple-600 mx-auto mb-2" />
                      <h5 className="font-medium text-gray-900 dark:text-white">Diversity</h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Promoting fair hiring practices</p>
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-lg mb-3 text-gray-900 dark:text-white">Technology</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    Built with modern technologies including AI/ML algorithms, cloud-native architecture, and
                    enterprise-grade security to provide a reliable, scalable recruitment solution.
                  </p>
                </div>
              </div>
              <div className="mt-8 text-center">
                <Button
                  onClick={() => {
                    setAboutModalOpen(false)
                    setContactModalOpen(true)
                  }}
                >
                  Get in Touch
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {helpModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-2xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Help & Support</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Get the help you need</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setHelpModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <Card className="p-4 dark:bg-gray-700">
                    <div className="flex items-center mb-3">
                      <FileText className="w-5 h-5 text-blue-600 mr-2" />
                      <h4 className="font-medium text-gray-900 dark:text-white">Documentation</h4>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Comprehensive guides and API documentation
                    </p>
                  </Card>
                  <Card className="p-4 dark:bg-gray-700">
                    <div className="flex items-center mb-3">
                      <HelpCircle className="w-5 h-5 text-green-600 mr-2" />
                      <h4 className="font-medium text-gray-900 dark:text-white">FAQ</h4>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Frequently asked questions and answers</p>
                  </Card>
                  <Card className="p-4 dark:bg-gray-700">
                    <div className="flex items-center mb-3">
                      <MessageSquare className="w-5 h-5 text-purple-600 mr-2" />
                      <h4 className="font-medium text-gray-900 dark:text-white">Community</h4>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Connect with other users and experts</p>
                  </Card>
                  <Card className="p-4 dark:bg-gray-700">
                    <div className="flex items-center mb-3">
                      <Mail className="w-5 h-5 text-orange-600 mr-2" />
                      <h4 className="font-medium text-gray-900 dark:text-white">Email Support</h4>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Direct support from our team</p>
                  </Card>
                </div>
                <div className="border-t pt-6">
                  <h4 className="font-medium mb-3 text-gray-900 dark:text-white">Contact Information</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center">
                      <Mail className="w-4 h-4 mr-2 text-gray-500" />
                      <span className="text-gray-900 dark:text-white">support@nchrecruitpro.com</span>
                    </div>
                    <div className="flex items-center">
                      <Phone className="w-4 h-4 mr-2 text-gray-500" />
                      <span className="text-gray-900 dark:text-white">Available during business hours</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-8 text-center">
                <Button
                  onClick={() => {
                    setHelpModalOpen(false)
                    setContactModalOpen(true)
                  }}
                >
                  Contact Support
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {privacyModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-3xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Privacy Policy</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">How we protect your data</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setPrivacyModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6 text-sm">
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Data Collection</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    We collect only the information necessary to provide our recruitment services, including contact
                    information, resume data, and usage analytics.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Data Protection</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    All data is encrypted in transit and at rest. We implement industry-standard security measures to
                    protect your information.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Data Usage</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    Your data is used solely for providing recruitment services and improving our platform. We never
                    sell or share personal data with third parties.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Your Rights</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    You have the right to access, modify, or delete your data at any time. Contact our support team for
                    assistance with data requests.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Terms of Service Modal */}
      {termsModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-3xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Terms of Service</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">Terms and conditions of use</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setTermsModalOpen(false)} className="h-10 w-10 p-0">
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6 text-sm">
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Service Usage</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    By using NCHRecruitPro, you agree to use the service responsibly and in accordance with applicable
                    laws and regulations.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Account Responsibility</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    You are responsible for maintaining the security of your account and all activities that occur under
                    your account.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Service Availability</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    We strive to maintain high service availability but cannot guarantee uninterrupted service at all
                    times.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Modifications</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    We reserve the right to modify these terms at any time. Users will be notified of significant
                    changes to the terms of service.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
