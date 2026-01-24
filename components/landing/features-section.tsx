"use client"

import { useEffect, useRef, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Brain,
  Calendar,
  BarChart3,
  Briefcase,
  FileText,
  MessageSquare,
  Users,
  Clock,
  DollarSign,
  TrendingUp,
  Building2,
  Shield,
  Target,
  Lightbulb,
  Zap,
  TrendingDown,
  Smile,
} from "lucide-react"

export function FeaturesSection() {
  const [isVisible, setIsVisible] = useState(false)
  const [counts, setCounts] = useState([0, 0, 0, 0])
  const [progress, setProgress] = useState(0)
  const sectionRef = useRef<HTMLDivElement>(null)

  const stats = [
    {
      value: 75,
      suffix: "%",
      label: "Faster Hiring",
      colorClass: "text-blue-600 dark:text-blue-400",
      iconType: "lightning",
      iconColor: "text-blue-500"
    },
    {
      value: 90,
      suffix: "%",
      label: "Better Matches",
      colorClass: "text-green-600 dark:text-green-400",
      iconType: "trending-up",
      iconColor: "text-green-500"
    },
    {
      value: 60,
      suffix: "%",
      label: "Lower Costs",
      colorClass: "text-purple-600 dark:text-purple-400",
      iconType: "trending-down",
      iconColor: "text-purple-500"
    },
    {
      value: 95,
      suffix: "%",
      label: "Satisfaction",
      colorClass: "text-orange-600 dark:text-orange-400",
      iconType: "smile",
      iconColor: "text-orange-500"
    },
  ]

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isVisible) {
          setIsVisible(true)
        }
      },
      { threshold: 0.3 }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => {
      if (sectionRef.current) {
        observer.unobserve(sectionRef.current)
      }
    }
  }, [isVisible])

  useEffect(() => {
    if (!isVisible) return

    const duration = 2000
    const steps = 60
    const interval = duration / steps

    let currentStep = 0

    const timer = setInterval(() => {
      currentStep++
      const progressValue = currentStep / steps

      setProgress(progressValue)
      setCounts(stats.map(stat => Math.floor(stat.value * progressValue)))

      if (currentStep >= steps) {
        setCounts(stats.map(stat => stat.value))
        setProgress(1)
        clearInterval(timer)
      }
    }, interval)

    return () => clearInterval(timer)
  }, [isVisible])

  const renderIcon = (iconType: string, iconColor: string, progressValue: number) => {
    const isComplete = progressValue >= 1

    switch (iconType) {
      case "lightning":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-8 h-8 md:w-10 md:h-10 ${iconColor}`}
            style={{
              filter: isComplete ? 'drop-shadow(0 0 8px currentColor)' : 'none'
            }}
          >
            <path
              d="M13 2L3 14h8l-1 8 10-12h-8l1-8z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="currentColor"
              style={{
                strokeDasharray: 60,
                strokeDashoffset: 60 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
          </svg>
        )

      case "trending-up":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-8 h-8 md:w-10 md:h-10 ${iconColor}`}
          >
            <polyline
              points="23 6 13.5 15.5 8.5 10.5 1 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 40,
                strokeDashoffset: 40 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
            <polyline
              points="17 6 23 6 23 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 20,
                strokeDashoffset: 20 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
          </svg>
        )

      case "trending-down":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-8 h-8 md:w-10 md:h-10 ${iconColor}`}
          >
            <polyline
              points="23 18 13.5 8.5 8.5 13.5 1 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 40,
                strokeDashoffset: 40 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
            <polyline
              points="17 18 23 18 23 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 20,
                strokeDashoffset: 20 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
          </svg>
        )

      case "smile":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-8 h-8 md:w-10 md:h-10 ${iconColor}`}
          >
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              style={{
                strokeDasharray: 63,
                strokeDashoffset: 63 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
            {progressValue > 0.4 && (
              <circle cx="9" cy="9" r="1" fill="currentColor" />
            )}
            {progressValue > 0.5 && (
              <circle cx="15" cy="9" r="1" fill="currentColor" />
            )}
            {progressValue > 0.6 && (
              <path
                d="M8 14s1.5 2 4 2 4-2 4-2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
                style={{
                  strokeDasharray: 10,
                  strokeDashoffset: 10 * (1 - Math.min(1, (progressValue - 0.6) / 0.4)),
                  transition: 'stroke-dashoffset 0.1s linear'
                }}
              />
            )}
          </svg>
        )

      default:
        return null
    }
  }

  const atsFeatures = [
    {
      icon: Brain,
      title: "AI-Powered Resume Matching",
      description: "Advanced machine learning algorithms analyze resumes and match candidates with job requirements automatically, saving hours of manual screening.",
      color: "from-blue-500 to-blue-600",
      shadow: "shadow-blue-500/30",
    },
    {
      icon: Calendar,
      title: "Smart Interview Scheduling",
      description: "Automated scheduling system that coordinates between candidates, recruiters, and hiring managers seamlessly across time zones and availability.",
      color: "from-green-500 to-green-600",
      shadow: "shadow-green-500/30",
    },
    {
      icon: BarChart3,
      title: "Advanced Analytics",
      description: "Comprehensive reporting and analytics dashboard to track hiring metrics, performance, ROI, and identify bottlenecks in your recruitment process.",
      color: "from-purple-500 to-purple-600",
      shadow: "shadow-purple-500/30",
    },
    {
      icon: Briefcase,
      title: "Pipeline Management",
      description: "Visual candidate pipeline with drag-and-drop functionality, automated workflows, and customizable hiring stages to track progress efficiently.",
      color: "from-blue-500 to-blue-600",
      shadow: "shadow-blue-500/30",
    },
    {
      icon: FileText,
      title: "Bulk Candidate Upload",
      description:
        "Import hundreds of candidates at once with intelligent data parsing, duplicate detection, and automatic profile creation from resumes and CVs.",
      color: "bg-orange-500",
      shadow: "shadow-orange-500/30",
    },
    {
      icon: MessageSquare,
      title: "Team Collaboration",
      description:
        "Built-in messaging, notes, feedback systems, and workflow automation to keep your entire hiring team aligned and productive throughout the process.",
      color: "from-blue-500 to-blue-700",
      shadow: "shadow-slate-500/30",
    },

  ]

  const hrmFeatures = [
    {
      icon: Users,
      title: "Employee Management",
      description: "Complete employee lifecycle management from onboarding to offboarding with digital records, documentation, and automated workflows.",
      color: "from-blue-400 to-blue-600",
      shadow: "shadow-pink-500/30",
    },
    {
      icon: Clock,
      title: "Time & Attendance",
      description: "Advanced time tracking, attendance monitoring, leave management, and automated payroll integration with mobile check-in capabilities.",
      color: "from-green-500 to-green-600",
      shadow: "shadow-green-500/30",
    },
    {
      icon: DollarSign,
      title: "Payroll Management",
      description: "Automated payroll processing, tax calculations, benefits administration, and compliance reporting with multi-currency and multi-location support.",
      color: "from-purple-500 to-purple-600",
      shadow: "shadow-yellow-500/30",
    },
    {
      icon: TrendingUp,
      title: "Performance Management",
      description: "Goal setting, performance reviews, 360-degree feedback, skill assessment, and career development planning with AI-powered insights.",
      color: "from-blue-500 to-blue-600",
      shadow: "shadow-blue-500/30",
    },
    {
      icon: Building2,
      title: "Organizational Structure",
      description: "Department management, hierarchy visualization, role definitions, and organizational chart builder with reporting relationships.",
      color: "from-purple-500 to-purple-600",
      shadow: "shadow-purple-500/30",
    },
    {
      icon: Shield,
      title: "Compliance & Security",
      description: "GDPR compliance, audit trails, role-based access controls, data encryption, and regulatory reporting for enterprise-grade security.",
      color: "from-orange-500 to-orange-600",
      shadow: "shadow-orange-500/30",
    },
  ]

  const aiFeatures = [
    {
      icon: Brain,
      title: "Resume Matching",
      description: "AI analyzes resumes and matches candidates with job requirements automatically",
      color: "from-blue-500 to-blue-600",
      shadow: "shadow-blue-500/30",
    },
    {
      icon: Target,
      title: "Culture Fit Scoring",
      description: "Evaluate candidates' cultural alignment with your organization's values",
      color: "from-green-500 to-green-600",
      shadow: "shadow-green-500/30",
    },
    {
      icon: Lightbulb,
      title: "Job Description Generator",
      description: "Generate compelling job descriptions optimized for attracting top talent",
      color: "from-purple-500 to-purple-600",
      shadow: "shadow-purple-500/30",
    },
    {
      icon: Users,
      title: "Org Chart Builder",
      description: "AI-powered organizational structure recommendations and planning",
      color: "from-orange-500 to-orange-600",
      shadow: "shadow-orange-500/30",
    },
  ]

  return (
    <>
      {/* Main Features Section */}
      <section id="features" className="py-20 dark:bg-gray-900 bg-gradient-to-b from-white to-blue-50 dark:from-gray-900 dark:to-gray-800 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-20">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl md:text-3xl sm:text-4xl lg:text-5xl lg:text-6xl font-bold text-gray-900 dark:text-white mb-6 animate-slide-up">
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

          {/* ATS Features */}
          <div className="mb-16">
            <h3 className="text-2xl font-bold text-center text-gray-900 dark:text-white mb-12">
              Applicant Tracking System (ATS)
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {atsFeatures.map((feature, index) => (
                <Card key={index} className="border border-blue-100 dark:border-blue-700/50 shadow-xl hover:shadow-2xl bg-white dark:bg-gray-800 backdrop-blur-sm hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group">
                  <CardHeader>
                    <div className={`w-14 h-14 ${feature.color.startsWith('bg-') ? feature.color : `bg-gradient-to-br ${feature.color}`} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg ${feature.shadow}`}>
                      <feature.icon className="w-7 h-7 text-white" />
                    </div>
                    <CardTitle className="text-xl font-bold">{feature.title}</CardTitle>
                    <CardDescription>{feature.description}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>

          {/* HRM Features */}
          <div className="mb-16">
            <h3 className="text-2xl font-bold text-center text-gray-900 dark:text-white mb-12">
              Human Resource Management (HRM)
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {hrmFeatures.map((feature, index) => (
                <Card key={index} className="border border-blue-100 dark:border-blue-700/50 shadow-xl hover:shadow-2xl bg-white dark:bg-gray-800 backdrop-blur-sm hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-300 hover:-translate-y-2 hover:scale-105 animate-slide-up group">
                  <CardHeader>
                    <div className={`w-14 h-14 ${feature.color.startsWith('bg-') ? feature.color : `bg-gradient-to-br ${feature.color}`} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg ${feature.shadow}`}>
                      <feature.icon className="w-7 h-7 text-white" />
                    </div>
                    <CardTitle className="text-xl font-bold">{feature.title}</CardTitle>
                    <CardDescription>{feature.description}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>

          {/* Benefits Section with Animated Stats */}
          <div ref={sectionRef} className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 rounded-2xl p-12 backdrop-blur-sm border border-blue-100 dark:border-blue-700/50 shadow-xl">
            <h3 className="text-2xl md:text-2xl sm:text-3xl font-bold text-center text-gray-900 dark:text-white mb-8">
              Experience Better Recruitment
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {stats.map((stat, i) => {
                const isComplete = counts[i] === stat.value

                return (
                  <div key={i} className="text-center group hover:scale-105 transition-transform duration-300">
                    <div className="flex items-center justify-center mb-3">
                      {renderIcon(stat.iconType, stat.iconColor, progress)}
                    </div>
                    <div className={`text-3xl md:text-4xl font-bold mb-2 ${stat.colorClass} transition-all duration-300`}>
                      {counts[i]}{stat.suffix}
                    </div>
                    <div className="text-gray-600 dark:text-gray-400 font-medium">{stat.label}</div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* AI Features Showcase Section */}
      <section id="ai-features" className="py-20 dark:bg-gray-900 bg-gradient-to-b from-gray-50 to-white dark:from-gray-800 dark:to-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 dark:bg-gray-900">
          <div className="text-center mb-16">
            <h2 className="text-2xl sm:text-3xl md:text-2xl sm:text-3xl lg:text-4xl font-bold dark:bg-gray-900 text-gray-900 dark:text-white mb-4">
              AI-Powered Recruitment Intelligence
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300">
              Experience the future of hiring with our advanced AI capabilities
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
            {aiFeatures.map((feature, index) => (
              <Card key={index} className="border border-blue-100 dark:border-blue-700/50 shadow-xl hover:shadow-2xl bg-white dark:bg-gray-800 backdrop-blur-sm hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-300 hover:-translate-y-2 hover:scale-105 group">
                <CardHeader>
                  <div className={`w-14 h-14 ${feature.color.startsWith('bg-') ? feature.color : `bg-gradient-to-br ${feature.color}`} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg ${feature.shadow}`}>
                    <feature.icon className="w-7 h-7 text-white" />
                  </div>
                  <CardTitle className="text-lg font-bold">{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
