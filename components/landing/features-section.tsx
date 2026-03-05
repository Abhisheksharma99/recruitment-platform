"use client"

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
} from "lucide-react"
import { motion } from "framer-motion"

const atsFeatures = [
  {
    icon: Brain,
    title: "AI-Powered Resume Matching",
    description: "Advanced ML algorithms analyze resumes and match candidates with job requirements automatically, saving hours of manual screening.",
    gradient: "from-blue-500 to-indigo-600",
  },
  {
    icon: Calendar,
    title: "Smart Interview Scheduling",
    description: "Automated scheduling system that coordinates between candidates, recruiters, and hiring managers seamlessly across time zones.",
    gradient: "from-emerald-500 to-green-600",
  },
  {
    icon: BarChart3,
    title: "Advanced Analytics",
    description: "Comprehensive reporting dashboard to track hiring metrics, performance, ROI, and identify bottlenecks in your recruitment process.",
    gradient: "from-purple-500 to-violet-600",
  },
  {
    icon: Briefcase,
    title: "Pipeline Management",
    description: "Visual candidate pipeline with drag-and-drop, automated workflows, and customizable hiring stages to track progress efficiently.",
    gradient: "from-blue-500 to-cyan-600",
  },
  {
    icon: FileText,
    title: "Bulk Candidate Upload",
    description: "Import hundreds of candidates at once with intelligent data parsing, duplicate detection, and automatic profile creation.",
    gradient: "from-orange-500 to-amber-600",
  },
  {
    icon: MessageSquare,
    title: "Team Collaboration",
    description: "Built-in messaging, notes, feedback systems, and workflow automation to keep your entire hiring team aligned and productive.",
    gradient: "from-rose-500 to-pink-600",
  },
]

const hrmFeatures = [
  {
    icon: Users,
    title: "Employee Management",
    description: "Complete employee lifecycle management from onboarding to offboarding with digital records and automated workflows.",
    gradient: "from-blue-500 to-indigo-600",
  },
  {
    icon: Clock,
    title: "Time & Attendance",
    description: "Advanced time tracking, attendance monitoring, leave management, and automated payroll integration with mobile check-in.",
    gradient: "from-emerald-500 to-teal-600",
  },
  {
    icon: DollarSign,
    title: "Payroll Management",
    description: "Automated payroll processing, tax calculations, benefits administration, and compliance reporting with multi-currency support.",
    gradient: "from-amber-500 to-yellow-600",
  },
  {
    icon: TrendingUp,
    title: "Performance Management",
    description: "Goal setting, performance reviews, 360-degree feedback, skill assessment, and career development planning with AI insights.",
    gradient: "from-violet-500 to-purple-600",
  },
  {
    icon: Building2,
    title: "Organizational Structure",
    description: "Department management, hierarchy visualization, role definitions, and organizational chart builder with reporting relationships.",
    gradient: "from-sky-500 to-blue-600",
  },
  {
    icon: Shield,
    title: "Compliance & Security",
    description: "GDPR compliance, audit trails, role-based access controls, data encryption, and regulatory reporting for enterprise-grade security.",
    gradient: "from-slate-500 to-gray-600",
  },
]

const aiFeatures = [
  {
    icon: Brain,
    title: "Resume Matching",
    description: "AI analyzes resumes and matches candidates with job requirements automatically",
    gradient: "from-blue-500 to-indigo-600",
  },
  {
    icon: Target,
    title: "Culture Fit Scoring",
    description: "Evaluate candidates' cultural alignment with your organization's values",
    gradient: "from-emerald-500 to-green-600",
  },
  {
    icon: Lightbulb,
    title: "Job Description Generator",
    description: "Generate compelling job descriptions optimized for attracting top talent",
    gradient: "from-purple-500 to-violet-600",
  },
  {
    icon: Users,
    title: "Org Chart Builder",
    description: "AI-powered organizational structure recommendations and planning",
    gradient: "from-orange-500 to-red-600",
  },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } }
}

function FeatureCard({ feature, index }: { feature: typeof atsFeatures[0]; index: number }) {
  const Icon = feature.icon
  return (
    <motion.div variants={itemVariants}>
 <Card className="group relative overflow-hidden border border-border bg-card hover:shadow-xl transition-all duration-300 hover:-translate-y-1 h-full">
 <div className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-[0.03] transition-opacity duration-300`} />
 <CardHeader className="relative">
 <div className={`w-12 h-12 bg-gradient-to-br ${feature.gradient} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 shadow-lg`}>
 <Icon className="w-6 h-6 text-white" />
          </div>
 <CardTitle className="text-lg font-bold text-foreground">{feature.title}</CardTitle>
 <CardDescription className="text-muted-foreground leading-relaxed">{feature.description}</CardDescription>
        </CardHeader>
      </Card>
    </motion.div>
  )
}

export function FeaturesSection() {
  return (
    <>
      {/* Main Features Section */}
 <section id="features" className="py-20 lg:py-28 bg-gradient-to-b from-background to-muted/30 relative">
 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.6 }}
 className="text-center mb-16"
          >
 <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-primary/5 border border-primary/15">
 <span className="text-sm font-semibold text-primary">Platform Features</span>
            </div>
 <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6">
              Why Choose NCHRecruitPro?
            </h2>
 <p className="text-lg lg:text-xl text-muted-foreground max-w-3xl mx-auto">
              Our comprehensive platform combines cutting-edge AI technology with intuitive design to revolutionize how
              you recruit, manage, and retain talent.
            </p>
          </motion.div>

          {/* ATS Features */}
 <div className="mb-20">
            <motion.h3
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
 className="text-xl sm:text-2xl font-bold text-center text-foreground mb-10"
            >
              Applicant Tracking System (ATS)
            </motion.h3>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
 className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {atsFeatures.map((feature, index) => (
                <FeatureCard key={index} feature={feature} index={index} />
              ))}
            </motion.div>
          </div>

          {/* HRM Features */}
          <div>
            <motion.h3
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
 className="text-xl sm:text-2xl font-bold text-center text-foreground mb-10"
            >
              Human Resource Management (HRM)
            </motion.h3>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-50px" }}
 className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {hrmFeatures.map((feature, index) => (
                <FeatureCard key={index} feature={feature} index={index} />
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* AI Features Showcase Section */}
 <section id="ai-features" className="py-20 lg:py-28 bg-gradient-to-b from-muted/30 to-background">
 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
 className="text-center mb-16"
          >
 <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full bg-chart-4/10 border border-chart-4/20">
 <Brain className="w-4 h-4 text-chart-4" />
 <span className="text-sm font-semibold text-chart-4">AI Intelligence</span>
            </div>
 <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-6">
              AI-Powered Recruitment Intelligence
            </h2>
 <p className="text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto">
              Experience the future of hiring with our advanced AI capabilities
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-50px" }}
 className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {aiFeatures.map((feature, index) => (
              <FeatureCard key={index} feature={feature} index={index} />
            ))}
          </motion.div>
        </div>
      </section>
    </>
  )
}
