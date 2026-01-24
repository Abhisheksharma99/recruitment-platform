"use client"

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, Brain, Shield, CheckCircle } from "lucide-react"

export function AboutSection() {
  const stats = [
    { value: "500+", label: "Companies Trust Us", color: "text-blue-600" },
    { value: "50K+", label: "Successful Hires", color: "text-green-600" },
    { value: "24/7", label: "AI-Powered Support", color: "text-purple-600" },
    { value: "99.9%", label: "Platform Uptime", color: "text-orange-600" },
  ]

  const reasons = [
    {
      title: "AI-First Approach",
      description: "Advanced machine learning algorithms power every aspect of our platform",
    },
    {
      title: "Enterprise Security",
      description: "SOC 2 Type II compliant with bank-level encryption and security",
    },
    {
      title: "Global Scale",
      description: "Supporting companies from startups to Fortune 500 across 50+ countries",
    },
    {
      title: "Continuous Innovation",
      description: "Regular updates and new features based on customer feedback and market trends",
    },
  ]

  const team = [
    {
      icon: Users,
      title: "HR Technology Experts",
      description: "15+ years of experience in building recruitment and HR management solutions for enterprise clients",
      color: "from-blue-500 to-blue-600",
      shadow: "shadow-blue-500/30",
    },
    {
      icon: Brain,
      title: "AI & Machine Learning",
      description: "PhD-level data scientists and ML engineers from top tech companies building intelligent automation",
      color: "from-green-500 to-green-600",
      shadow: "shadow-green-500/30",
    },
    {
      icon: Shield,
      title: "Security & Compliance",
      description: "Former cybersecurity professionals ensuring enterprise-grade security and global compliance standards",
      color: "from-purple-500 to-purple-600",
      shadow: "shadow-purple-500/30",
    },
  ]

  return (
    <section id="about" className="py-20 bg-gradient-to-b from-white to-gray-50 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-2xl sm:text-3xl md:text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
            About NCHRecruitPro
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Leading the future of recruitment technology with AI-powered solutions that transform how organizations hire and manage talent
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-16 items-center mb-20">
          <div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
              Our Mission
            </h3>
            <p className="text-lg text-gray-600 dark:text-gray-300 mb-6">
              To revolutionize recruitment and human resource management through cutting-edge AI technology,
              making talent acquisition more efficient, fair, and data-driven for organizations worldwide.
            </p>
            <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
              We believe that the right technology can eliminate bias, reduce time-to-hire, and help companies
              build diverse, high-performing teams that drive business success.
            </p>

            <div className="grid grid-cols-2 gap-6">
              {stats.map((stat, index) => (
                <div key={index} className="text-center">
                  <div className={`text-3xl font-bold ${stat.color} mb-2`}>{stat.value}</div>
                  <div className="text-gray-600 dark:text-gray-300">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 rounded-2xl p-8 backdrop-blur-sm border border-blue-100 dark:border-blue-700/50">
            <h4 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Why Choose Us?</h4>
            <div className="space-y-4">
              {reasons.map((reason, index) => (
                <div key={index} className="flex items-start">
                  <CheckCircle className="w-6 h-6 text-green-500 mr-3 mt-1 flex-shrink-0" />
                  <div>
                    <h5 className="font-semibold text-gray-900 dark:text-white">{reason.title}</h5>
                    <p className="text-gray-600 dark:text-gray-300">{reason.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Team Section */}
        <div className="text-center mb-12">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Built by Experts
          </h3>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            Our team combines decades of experience in HR technology, artificial intelligence, and enterprise software development
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {team.map((member, index) => (
            <Card key={index} className="border border-blue-100 dark:border-blue-700/50 shadow-xl hover:shadow-2xl bg-white dark:bg-gray-800 backdrop-blur-sm hover:border-blue-300 dark:hover:border-blue-700 transition-all duration-300 text-center group">
              <CardHeader>
                <div className={`w-20 h-20 bg-gradient-to-br ${member.color} rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg ${member.shadow} group-hover:scale-110 transition-transform`}>
                  <member.icon className="w-10 h-10 text-white" />
                </div>
                <CardTitle className="text-xl font-bold">{member.title}</CardTitle>
                <CardDescription className="text-base">{member.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
