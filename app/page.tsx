"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/providers/auth-provider"
import { Button } from "@/components/ui/button"

// Landing Components
import { LandingNav } from "@/components/landing/landing-nav"
import { HeroSection } from "@/components/landing/hero-section"
import { StatsSection } from "@/components/landing/stats-section"
import { FeaturesSection } from "@/components/landing/features-section"
import { AboutSection } from "@/components/landing/about-section"
import { PricingSection } from "@/components/landing/pricing-section"
import { TestimonialsSection } from "@/components/landing/testimonials-section"
import { CTASection } from "@/components/landing/cta-section"
import { FAQSection } from "@/components/landing/faq-section"
import { LandingFooter } from "@/components/landing/landing-footer"

// Modal Components
import { LoginModal } from "@/components/landing/modals/login-modal"
import { DemoModal } from "@/components/landing/modals/demo-modal"
import { ContactModal } from "@/components/landing/modals/contact-modal"
import { ScheduleDemoModal } from "@/components/landing/modals/schedule-demo-modal"
import { PrivacyModal } from "@/components/landing/modals/privacy-modal"
import { TermsModal } from "@/components/landing/modals/terms-modal"
import { toast } from "sonner"

export default function HomePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [countdown, setCountdown] = useState(3)

  // Modal states
  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [demoModalOpen, setDemoModalOpen] = useState(false)
  const [scheduleDemoModalOpen, setScheduleDemoModalOpen] = useState(false)
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false)
  const [termsModalOpen, setTermsModalOpen] = useState(false)

  // Demo states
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

  const [candidateStages, setCandidateStages] = useState({
    Applied: [{ id: 1, name: "John Smith", score: 85, skills: ["React", "Node.js", "TypeScript"], experience: "5 years" }, { id: 2, name: "Sarah Wilson", score: 92, skills: ["Python", "Django", "AWS"], experience: "7 years" }],
    Screening: [{ id: 3, name: "Mike Johnson", score: 78, skills: ["Java", "Spring", "MySQL"], experience: "4 years" }],
    Interview: [{ id: 4, name: "Lisa Chen", score: 95, skills: ["React", "GraphQL", "MongoDB"], experience: "6 years" }],
    Offer: [],
  })
  const pipelineMetrics = [{ stage: "Applied", count: 2, color: "bg-blue-500" }, { stage: "Screening", count: 1, color: "bg-yellow-500" }, { stage: "Interview", count: 1, color: "bg-purple-500" }, { stage: "Offer", count: 0, color: "bg-green-500" }]
  const demoSteps = [
    { title: "AI-Powered Resume Processing", description: "Watch as our AI analyzes resumes in real-time, extracting skills, experience, and generating compatibility scores." },
    { title: "Interactive Candidate Pipeline", description: "Drag and drop candidates between hiring stages with real-time updates and automated notifications." },
    { title: "Live Analytics & Insights", description: "Get instant insights into your hiring performance with AI-powered recommendations and predictive analytics." },
    { title: "AI Interview Assistant", description: "Smart scheduling and interview preparation with personalized questions and candidate insights." },
  ]

  const startDemo = () => {
    setIsPlaying(true)
    setDemoStep(1)
    setTimeout(() => {
      const interval = setInterval(() => {
        setApiProgress((prev) => (prev >= 100 ? (clearInterval(interval), 100) : prev + 10))
      }, 200)
    }, 1000)
  }
  const nextDemoStep = () => { if (demoStep < 4) setDemoStep(demoStep + 1) }
  const prevDemoStep = () => { if (demoStep > 1) setDemoStep(demoStep - 1) }

  const handleDragStart = (e: any, candidate: any) => setDraggedCandidate(candidate)
  const handleDragOver = (e: any) => e.preventDefault()
  const handleDrop = (e: any, targetStage: string) => {
    e.preventDefault()
    if (draggedCandidate) {
      const newStages = { ...candidateStages }
      Object.keys(newStages).forEach((stage) => {
        newStages[stage] = newStages[stage].filter((c: any) => c.id !== (draggedCandidate as any).id)
      })
      newStages[targetStage].push(draggedCandidate)
      setCandidateStages(newStages)
      setDraggedCandidate(null)
    }
  }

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

  useEffect(() => {
    if (countdown === 0 && user) {
      const dashboardUrl = getDashboardUrl(user.role)
      router.push(dashboardUrl)
    }
  }, [countdown, user, router])

  const getDashboardUrl = (role: string): string => {
    const urls: Record<string, string> = {
      admin: "/dashboard/admin",
      recruiter: "/dashboard/recruiter",
      candidate: "/dashboard/candidate",
      super_admin: "/super-admin",
      superadmin: "/super-admin"
    }
    return urls[role] || "/dashboard"
  }
  const handleManualRedirect = () => { if (user) router.push(getDashboardUrl(user.role)) }
  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    toast.success("Message sent successfully!", {
      description: "Our sales team will contact you within 24 hours."
    })
    setContactForm({ name: "", email: "", company: "", message: "" })
    setContactModalOpen(false)
  }

  const handleScheduleDemoSubmit = (data: any) => {
    toast.success("Demo scheduled successfully!", {
      description: `We'll send you a confirmation email at ${data.email} within 2 hours.`
    })
    setScheduleDemoModalOpen(false)
  }
  const handleDemoClose = () => {
    setDemoModalOpen(false)
    setIsPlaying(false)
    setDemoStep(1)
    setApiProgress(0)
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400"></div></div>

  if (user) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-950">
      <div className="text-center bg-white dark:bg-gray-800 p-8 rounded-lg shadow-lg max-w-md border border-gray-200 dark:border-gray-700">
        <div className="relative mb-6">
          <div className="w-16 h-16 mx-auto bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{countdown}</div>
          </div>
          <div className="w-16 h-16 mx-auto absolute top-0 left-1/2 transform -translate-x-1/2">
            <div className="w-full h-full border-4 border-blue-200 dark:border-blue-900 rounded-full animate-spin border-t-blue-600 dark:border-t-blue-400"></div>
          </div>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Redirecting to your dashboard...</h2>
        <p className="text-gray-600 dark:text-gray-300 mb-1">Welcome back, {user.name}!</p>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Role: {user.role}</p>
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">Redirecting in {countdown} second{countdown !== 1 ? "s" : ""}...</p>
        <Button onClick={handleManualRedirect} className="w-full bg-transparent dark:bg-transparent" variant="outline">Go Now</Button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 relative overflow-hidden">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-100 via-transparent to-transparent dark:from-blue-950/20 dark:via-transparent"></div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-purple-100 via-transparent to-transparent dark:from-purple-950/20 dark:via-transparent"></div>
        <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-gradient-to-bl from-blue-50 to-transparent dark:from-blue-950/10 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-1/2 h-1/2 bg-gradient-to-tr from-purple-50 to-transparent dark:from-purple-950/10 blur-3xl"></div>
      </div>
      <LandingNav onLoginClick={() => setLoginModalOpen(true)} />
      <HeroSection onDemoClick={() => setDemoModalOpen(true)} />
      <StatsSection />
      <FeaturesSection />
      <AboutSection />
      <TestimonialsSection />
      <PricingSection onContactClick={() => setContactModalOpen(true)} />
      <CTASection onDemoClick={() => setScheduleDemoModalOpen(true)} />
      <FAQSection onContactClick={() => setContactModalOpen(true)} onDemoClick={() => setScheduleDemoModalOpen(true)} />
      <LandingFooter onPrivacyClick={() => setPrivacyModalOpen(true)} onTermsClick={() => setTermsModalOpen(true)} onContactClick={() => setContactModalOpen(true)} />

      <LoginModal isOpen={loginModalOpen} onClose={() => setLoginModalOpen(false)} />
      <DemoModal isOpen={demoModalOpen} onClose={handleDemoClose} demoStep={demoStep} setDemoStep={setDemoStep} isPlaying={isPlaying} setIsPlaying={setIsPlaying} apiProgress={apiProgress} setApiProgress={setApiProgress} candidateStages={candidateStages} setCandidateStages={setCandidateStages} draggedCandidate={draggedCandidate} setDraggedCandidate={setDraggedCandidate} handleDragStart={handleDragStart} handleDragOver={handleDragOver} handleDrop={handleDrop} startDemo={startDemo} nextDemoStep={nextDemoStep} prevDemoStep={prevDemoStep} pipelineMetrics={pipelineMetrics} demoSteps={demoSteps} />
      <ScheduleDemoModal isOpen={scheduleDemoModalOpen} onClose={() => setScheduleDemoModalOpen(false)} onSubmit={handleScheduleDemoSubmit} />
      <ContactModal isOpen={contactModalOpen} onClose={() => setContactModalOpen(false)} contactForm={contactForm} setContactForm={setContactForm} handleContactSubmit={handleContactSubmit} />
      <PrivacyModal isOpen={privacyModalOpen} onClose={() => setPrivacyModalOpen(false)} />
      <TermsModal isOpen={termsModalOpen} onClose={() => setTermsModalOpen(false)} />
    </div>
  )
}
