"use client"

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
  Search,
  UserCheck,
  Database,
  Menu,
  X,
  Play,
  Award,
  Target,
  Lightbulb,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
  FileText,
  HelpCircle
} from "lucide-react"

export default function HomePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [countdown, setCountdown] = useState(3)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  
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

  // Form states
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    company: '',
    message: ''
  })

  const [trialForm, setTrialForm] = useState({
    name: '',
    email: '',
    company: '',
    teamSize: ''
  })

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
    alert('Thank you for your interest! Our team will contact you within 24 hours.')
    setContactForm({ name: '', email: '', company: '', message: '' })
    setContactModalOpen(false)
  }

  const handleTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Simulate trial signup
    alert('Your 14-day free trial has been activated! Check your email for setup instructions.')
    setTrialForm({ name: '', email: '', company: '', teamSize: '' })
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
          
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Redirecting to your dashboard...
          </h2>
          <p className="text-gray-600 mb-1">Welcome back, {user.name}!</p>
          <p className="text-sm text-gray-500 mb-4">Role: {user.role}</p>
          
          <p className="text-sm text-gray-600 mb-6">
            Redirecting in {countdown} second{countdown !== 1 ? 's' : ''}...
          </p>
          
          <Button 
            onClick={handleManualRedirect}
            className="w-full"
            variant="outline"
          >
            Go Now
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Navigation Header */}
      <nav className="bg-white dark:bg-gray-900 shadow-sm border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Building2 className="h-8 w-8 text-blue-600 mr-2" />
              <span className="text-2xl font-bold text-gray-900 dark:text-white">NCHRecruitPro</span>
            </div>
            
            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-8">
              <button onClick={() => setFeaturesModalOpen(true)} className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">Features</button>
              <button onClick={() => setPricingModalOpen(true)} className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">Pricing</button>
              <a href="#testimonials" className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">Reviews</a>
              <button onClick={() => setAboutModalOpen(true)} className="text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">About</button>
              <Button variant="outline" onClick={() => setLoginModalOpen(true)}>
                Sign In
              </Button>
              <Button onClick={() => setTrialModalOpen(true)}>Get Started</Button>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden">
              <Button
                variant="ghost"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
            <div className="px-2 pt-2 pb-3 space-y-1">
              <button onClick={() => {setFeaturesModalOpen(true); setMobileMenuOpen(false)}} className="block px-3 py-2 text-gray-600 dark:text-gray-300 w-full text-left">Features</button>
              <button onClick={() => {setPricingModalOpen(true); setMobileMenuOpen(false)}} className="block px-3 py-2 text-gray-600 dark:text-gray-300 w-full text-left">Pricing</button>
              <a href="#testimonials" className="block px-3 py-2 text-gray-600 dark:text-gray-300" onClick={() => setMobileMenuOpen(false)}>Reviews</a>
              <button onClick={() => {setAboutModalOpen(true); setMobileMenuOpen(false)}} className="block px-3 py-2 text-gray-600 dark:text-gray-300 w-full text-left">About</button>
              <div className="px-3 py-2 space-y-2">
                <Button variant="outline" className="w-full" onClick={() => {setLoginModalOpen(true); setMobileMenuOpen(false)}}>
                  Sign In
                </Button>
                <Button className="w-full" onClick={() => {setTrialModalOpen(true); setMobileMenuOpen(false)}}>Get Started</Button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-800 dark:via-gray-850 dark:to-gray-900 py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-200 inline-flex items-center">
              <Zap className="w-3 h-3 mr-1" />
              AI-Powered Recruitment Platform
            </Badge>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-gray-900 dark:text-white leading-tight mb-6">
              Transform Your
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">
                {" "}Hiring Process
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 mb-8 max-w-4xl mx-auto leading-relaxed">
              NCHRecruitPro is the next-generation recruitment platform that combines AI intelligence 
              with human insight to streamline your entire hiring workflow.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
              <Button size="lg" className="text-lg px-8 py-3" onClick={() => setTrialModalOpen(true)}>
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button size="lg" variant="outline" className="text-lg px-8 py-3" onClick={() => setDemoModalOpen(true)}>
                <Play className="mr-2 h-5 w-5" />
                Watch Demo
              </Button>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-8 text-sm text-gray-600 dark:text-gray-400">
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
      <section id="features" className="py-20 bg-white dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 dark:text-white mb-4">
              Why Choose NCHRecruitPro?
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
              Our comprehensive platform combines cutting-edge AI technology with intuitive design 
              to revolutionize how you recruit, manage, and retain talent.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-20">
            {/* AI-Powered Matching */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-1">
              <CardHeader>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <Brain className="w-6 h-6 text-blue-600" />
                </div>
                <CardTitle className="text-xl">AI-Powered Resume Matching</CardTitle>
                <CardDescription>
                  Advanced machine learning algorithms analyze resumes and match candidates 
                  with job requirements automatically, saving hours of manual screening.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Smart Scheduling */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-1">
              <CardHeader>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                  <Calendar className="w-6 h-6 text-green-600" />
                </div>
                <CardTitle className="text-xl">Smart Interview Scheduling</CardTitle>
                <CardDescription>
                  Automated scheduling system that coordinates between candidates, recruiters, 
                  and hiring managers seamlessly across time zones and availability.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Advanced Analytics */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-1">
              <CardHeader>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                  <BarChart3 className="w-6 h-6 text-purple-600" />
                </div>
                <CardTitle className="text-xl">Advanced Analytics</CardTitle>
                <CardDescription>
                  Comprehensive reporting and analytics dashboard to track hiring metrics, 
                  performance, ROI, and identify bottlenecks in your recruitment process.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Multi-Tenant Architecture */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-1">
              <CardHeader>
                <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
                  <Building2 className="w-6 h-6 text-orange-600" />
                </div>
                <CardTitle className="text-xl">Enterprise Multi-Tenant</CardTitle>
                <CardDescription>
                  Secure, scalable architecture supporting multiple organizations with 
                  isolated data, custom branding, and flexible permission structures.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Role-Based Access */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-1">
              <CardHeader>
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                  <Shield className="w-6 h-6 text-red-600" />
                </div>
                <CardTitle className="text-xl">Advanced Security</CardTitle>
                <CardDescription>
                  Granular permission system with role-based access controls, end-to-end 
                  encryption, and enterprise-grade security compliance.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Collaboration Tools */}
            <Card className="border-0 shadow-lg hover:shadow-xl dark:bg-gray-800 dark:shadow-gray-700/25 transition-all duration-300 hover:-translate-y-1">
              <CardHeader>
                <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center mb-4">
                  <MessageSquare className="w-6 h-6 text-teal-600" />
                </div>
                <CardTitle className="text-xl">Team Collaboration</CardTitle>
                <CardDescription>
                  Built-in messaging, notes, feedback systems, and workflow automation 
                  to keep your entire hiring team aligned and productive.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>

          {/* Benefits Section */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-2xl p-12">
            <h3 className="text-2xl md:text-3xl font-bold text-center text-gray-900 dark:text-white mb-8">
              Experience Better Recruitment
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
              <div>
                <div className="text-3xl md:text-4xl font-bold text-blue-600 mb-2">Faster</div>
                <div className="text-gray-600 dark:text-gray-400">Hiring Process</div>
              </div>
              <div>
                <div className="text-3xl md:text-4xl font-bold text-green-600 mb-2">Better</div>
                <div className="text-gray-600 dark:text-gray-400">Match Quality</div>
              </div>
              <div>
                <div className="text-3xl md:text-4xl font-bold text-purple-600 mb-2">Lower</div>
                <div className="text-gray-600 dark:text-gray-400">Hiring Costs</div>
              </div>
              <div>
                <div className="text-3xl md:text-4xl font-bold text-orange-600 mb-2">Higher</div>
                <div className="text-gray-600 dark:text-gray-400">Reliability</div>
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
                  "The platform completely transformed our hiring workflow. We're finding 
                  better candidates much faster than before."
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
                  "The AI matching feature is incredible. It saves us hours of manual resume 
                  screening and finds excellent candidates."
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
                  "Best recruitment platform we've tested. The analytics help us make better 
                  decisions and improve our hiring strategy."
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
                <Button className="w-full mt-6" onClick={() => setTrialModalOpen(true)}>Start Free Trial</Button>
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
                <Button className="w-full mt-6" onClick={() => setTrialModalOpen(true)}>Start Free Trial</Button>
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
                <Button variant="outline" className="w-full mt-6" onClick={() => setContactModalOpen(true)}>Contact Sales</Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 bg-gradient-to-r from-blue-600 to-purple-600">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Ready to Transform Your Recruitment?
          </h2>
          <p className="text-xl text-blue-100 dark:text-blue-200 mb-8">
            Join forward-thinking companies already using NCHRecruitPro to hire better, faster, and smarter.
          </p>
          <div className="space-y-4 sm:space-y-0 sm:space-x-4 sm:flex sm:justify-center">
            <Button size="lg" variant="secondary" className="bg-white text-blue-600 hover:bg-gray-100" onClick={() => setTrialModalOpen(true)}>
              Start Free Trial
            </Button>
            <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600" onClick={() => setDemoModalOpen(true)}>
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
                <li><button onClick={() => setFeaturesModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Features</button></li>
                <li><button onClick={() => setPricingModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Pricing</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Integrations</button></li>
                <li><button onClick={() => setHelpModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">API Documentation</button></li>
                <li><button onClick={() => setAboutModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Security</button></li>
              </ul>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold mb-4 text-white">Company</h3>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300">
                <li><button onClick={() => setAboutModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">About Us</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Careers</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Press</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Blog</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Contact</button></li>
              </ul>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold mb-4 text-white">Support</h3>
              <ul className="space-y-2 text-gray-400 dark:text-gray-300">
                <li><button onClick={() => setHelpModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Help Center</button></li>
                <li><button onClick={() => setHelpModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Documentation</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Community</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Status Page</button></li>
                <li><button onClick={() => setContactModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Contact Support</button></li>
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
                  <li><button onClick={() => setPrivacyModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Privacy Policy</button></li>
                  <li><button onClick={() => setTermsModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Terms of Service</button></li>
                  <li><button onClick={() => setPrivacyModalOpen(true)} className="hover:text-white dark:hover:text-gray-100">Cookie Policy</button></li>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLoginModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-2xl mx-auto max-h-[95vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Watch Demo</h3>
                  <p className="text-gray-600 dark:text-gray-300 mt-1">See NCHRecruitPro in action</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDemoModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="aspect-video bg-gray-100 rounded-lg flex items-center justify-center mb-6">
                <div className="text-center">
                  <Play className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-300">Demo video will be available soon</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">Get early access by starting your free trial</p>
                </div>
              </div>
              <Button className="w-full" onClick={() => {setDemoModalOpen(false); setTrialModalOpen(true)}}>
                Start Free Trial Instead
              </Button>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTrialModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <form onSubmit={handleTrialSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="trial-name">Full Name</Label>
                  <Input
                    id="trial-name"
                    value={trialForm.name}
                    onChange={(e) => setTrialForm({...trialForm, name: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="trial-email">Email</Label>
                  <Input
                    id="trial-email"
                    type="email"
                    value={trialForm.email}
                    onChange={(e) => setTrialForm({...trialForm, email: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="trial-company">Company</Label>
                  <Input
                    id="trial-company"
                    value={trialForm.company}
                    onChange={(e) => setTrialForm({...trialForm, company: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="trial-team-size">Team Size</Label>
                  <select
                    id="trial-team-size"
                    value={trialForm.teamSize}
                    onChange={(e) => setTrialForm({...trialForm, teamSize: e.target.value})}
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setContactModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="contact-name">Full Name</Label>
                  <Input
                    id="contact-name"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({...contactForm, name: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="contact-email">Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    value={contactForm.email}
                    onChange={(e) => setContactForm({...contactForm, email: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="contact-company">Company</Label>
                  <Input
                    id="contact-company"
                    value={contactForm.company}
                    onChange={(e) => setContactForm({...contactForm, company: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    value={contactForm.message}
                    onChange={(e) => setContactForm({...contactForm, message: e.target.value})}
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFeaturesModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg text-gray-900 dark:text-white">Core Features</h4>
                  <ul className="space-y-2">
                    <li className="flex items-center"><Brain className="w-4 h-4 mr-2 text-blue-600" />AI Resume Matching</li>
                    <li className="flex items-center"><Calendar className="w-4 h-4 mr-2 text-green-600" />Smart Scheduling</li>
                    <li className="flex items-center"><BarChart3 className="w-4 h-4 mr-2 text-purple-600" />Advanced Analytics</li>
                    <li className="flex items-center"><Shield className="w-4 h-4 mr-2 text-red-600" />Security & Compliance</li>
                    <li className="flex items-center"><MessageSquare className="w-4 h-4 mr-2 text-teal-600" />Team Collaboration</li>
                  </ul>
                </div>
                <div className="space-y-4">
                  <h4 className="font-semibold text-lg text-gray-900 dark:text-white">Enterprise Features</h4>
                  <ul className="space-y-2">
                    <li className="flex items-center"><Building2 className="w-4 h-4 mr-2 text-orange-600" />Multi-Tenant Architecture</li>
                    <li className="flex items-center"><Users className="w-4 h-4 mr-2 text-blue-600" />Role-Based Access</li>
                    <li className="flex items-center"><Lock className="w-4 h-4 mr-2 text-red-600" />Data Encryption</li>
                    <li className="flex items-center"><Globe className="w-4 h-4 mr-2 text-green-600" />Global Scalability</li>
                    <li className="flex items-center"><TrendingUp className="w-4 h-4 mr-2 text-purple-600" />Custom Integrations</li>
                  </ul>
                </div>
              </div>
              <div className="mt-8 text-center">
                <Button onClick={() => {setFeaturesModalOpen(false); setTrialModalOpen(true)}}>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPricingModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid md:grid-cols-3 gap-6">
                <Card className="border-2">
                  <CardHeader className="text-center">
                    <CardTitle>Starter</CardTitle>
                    <div className="text-3xl font-bold">$49<span className="text-sm font-normal">/mo</span></div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Up to 10 jobs</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />AI matching</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Basic analytics</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Email support</li>
                    </ul>
                  </CardContent>
                </Card>
                <Card className="border-2 border-blue-500">
                  <CardHeader className="text-center">
                    <Badge className="mb-2">Most Popular</Badge>
                    <CardTitle>Pro</CardTitle>
                    <div className="text-3xl font-bold">$149<span className="text-sm font-normal">/mo</span></div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Unlimited jobs</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Advanced AI</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Full analytics</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Priority support</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Integrations</li>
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
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Everything in Pro</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Multi-tenant</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Advanced security</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Dedicated support</li>
                      <li className="flex items-center"><CheckCircle className="w-4 h-4 mr-2 text-green-500" />Custom features</li>
                    </ul>
                  </CardContent>
                </Card>
              </div>
              <div className="mt-8 text-center space-x-4">
                <Button onClick={() => {setPricingModalOpen(false); setTrialModalOpen(true)}}>
                  Start Free Trial
                </Button>
                <Button variant="outline" onClick={() => {setPricingModalOpen(false); setContactModalOpen(true)}}>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setAboutModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6">
                <div>
                  <h4 className="font-semibold text-lg mb-3 text-gray-900 dark:text-white">Our Mission</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    To democratize access to advanced recruitment technology, making it possible 
                    for companies of all sizes to compete for top talent using AI-powered tools.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-lg mb-3 text-gray-900 dark:text-white">Our Values</h4>
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="text-center p-4">
                      <Target className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                      <h5 className="font-medium text-gray-900 dark:text-white">Excellence</h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Delivering the best recruitment experience</p>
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
                    Built with modern technologies including AI/ML algorithms, cloud-native 
                    architecture, and enterprise-grade security to provide a reliable, 
                    scalable recruitment solution.
                  </p>
                </div>
              </div>
              <div className="mt-8 text-center">
                <Button onClick={() => {setAboutModalOpen(false); setContactModalOpen(true)}}>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setHelpModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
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
                    <p className="text-sm text-gray-600 dark:text-gray-400">Comprehensive guides and API documentation</p>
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
                <Button onClick={() => {setHelpModalOpen(false); setContactModalOpen(true)}}>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPrivacyModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6 text-sm">
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Data Collection</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    We collect only the information necessary to provide our recruitment services, 
                    including contact information, resume data, and usage analytics.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Data Protection</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    All data is encrypted in transit and at rest. We implement industry-standard 
                    security measures to protect your information.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Data Usage</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    Your data is used solely for providing recruitment services and improving our 
                    platform. We never sell or share personal data with third parties.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Your Rights</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    You have the right to access, modify, or delete your data at any time. 
                    Contact our support team for assistance with data requests.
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTermsModalOpen(false)}
                  className="h-10 w-10 p-0"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="space-y-6 text-sm">
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Service Usage</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    By using NCHRecruitPro, you agree to use the service responsibly and in 
                    accordance with applicable laws and regulations.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Account Responsibility</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    You are responsible for maintaining the security of your account and all 
                    activities that occur under your account.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Service Availability</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    We strive to maintain high service availability but cannot guarantee 
                    uninterrupted service at all times.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-base mb-2 text-gray-900 dark:text-white">Modifications</h4>
                  <p className="text-gray-600 dark:text-gray-300">
                    We reserve the right to modify these terms at any time. Users will be 
                    notified of significant changes to the terms of service.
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