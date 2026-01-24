"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowRight, Play, Sparkles, CheckCircle } from "lucide-react"

interface HeroSectionProps {
  onDemoClick: () => void
}

export function HeroSection({ onDemoClick }: HeroSectionProps) {
  const router = useRouter()

  return (
    <section className="relative pt-24 pb-20 lg:pt-32 lg:pb-32 overflow-hidden mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        <div className="text-center max-w-4xl mx-auto">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-8 rounded-full bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 border border-blue-200/50 dark:border-blue-800/50 backdrop-blur-sm">
            <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-medium bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent">
              AI-Powered Recruitment Platform
            </span>
          </div>

          {/* Main Heading */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
            <span className="text-slate-900 dark:text-white">Transform Your</span>
            <br />
            <span className="bg-gradient-to-r from-blue-600 via-purple-600 to-blue-600 dark:from-blue-400 dark:via-purple-400 dark:to-blue-400 bg-clip-text text-transparent animate-gradient">
              Hiring Process
            </span>
          </h1>

          {/* Subheading */}
          <p className="text-xl md:text-2xl text-slate-600 dark:text-slate-400 mb-10 leading-relaxed max-w-3xl mx-auto mb-4">
            The next-generation recruitment platform that combines AI intelligence with human insight
            to streamline your entire hiring workflow.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Button
              size="lg"
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-2xl shadow-blue-500/30 dark:shadow-blue-500/20 text-lg px-8 py-6 h-auto hover:scale-105 transition-all duration-300 group"
              onClick={() => router.push('/register')}
            >
              Start Free Trial
              <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm border-2 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-lg px-8 py-6 h-auto hover:scale-105 transition-all duration-300 group"
              onClick={onDemoClick}
            >
              <Play className="mr-2 h-5 w-5 group-hover:scale-110 transition-transform" />
              Watch Demo
            </Button>
          </div>

          {/* Trust Indicators */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 px-4 py-2 rounded-full border border-green-200 dark:border-green-800">
              <Sparkles className="h-5 w-5 text-green-500" />
              <span className="font-semibold text-green-700 dark:text-green-400">50,000 Free Tokens Monthly</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <span>No credit card required</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              <span>Pay-as-you-go available</span>
            </div>
          </div>
        </div>

        {/* Hero Image/Visual Element */}
        <div className="mt-16 relative">
          <div className="absolute inset-0 bg-gradient-to-t from-white dark:from-slate-950 to-transparent z-10 pointer-events-none"></div>
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-8">
            <div className="grid grid-cols-3 gap-4 hover:opacity-100 transition-opacity duration-500">
              {/* AI Resume Matching Card */}
              <div className="space-y-3">
                <div className="h-auto bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg p-4 text-white shadow-lg">
                  <div className="text-xs font-semibold mb-1">AI Resume Match</div>
                  <div className="text-2xl font-bold">95%</div>
                  <div className="text-xs opacity-90 mt-1">Accuracy Score</div>
                </div>
                <div className="h-24 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-lg p-3 flex flex-col justify-between">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Active Candidates</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">247</div>
                </div>
                <div className="h-16 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-lg p-3">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Screening</div>
                  <div className="w-full bg-slate-300 dark:bg-slate-600 rounded-full h-2">
                    <div className="bg-blue-500 h-2 rounded-full" style={{width: '75%'}}></div>
                  </div>
                </div>
              </div>

              {/* Token Usage Card */}
              <div className="space-y-3">
                <div className="h-20 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-lg p-3">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Interviews Scheduled</div>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold text-slate-900 dark:text-white">12</span>
                    <span className="text-xs text-green-600 dark:text-green-400 font-semibold">+3 Today</span>
                  </div>
                </div>
                <div className="h-auto bg-gradient-to-r from-green-500 to-emerald-500 rounded-lg p-4 text-white shadow-lg">
                  <div className="text-xs font-semibold mb-1">🎉 Free Tier</div>
                  <div className="text-2xl font-bold">50,000</div>
                  <div className="text-xs opacity-90 mt-1">Tokens/Month</div>
                  <div className="text-xs opacity-75 mt-2 pt-2 border-t border-white/30">Resets Monthly</div>
                </div>
                <div className="h-20 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-lg p-3">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Time Saved</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">32 hrs</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">This Week</div>
                </div>
              </div>

              {/* Analytics Card */}
              <div className="space-y-3">
                <div className="h-16 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-lg p-3">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Offer Acceptance</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">89%</div>
                </div>
                <div className="h-auto bg-gradient-to-r from-orange-500 to-red-500 rounded-lg p-4 text-white shadow-lg">
                  <div className="text-xs font-semibold mb-1">Pay As You Go</div>
                  <div className="text-lg font-bold">$0.002</div>
                  <div className="text-xs opacity-90 mt-1">Per Token</div>
                  <div className="text-xs opacity-75 mt-2 pt-2 border-t border-white/30">No Commitments</div>
                </div>
                <div className="h-24 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-600 rounded-lg p-3 flex flex-col justify-between">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Avg. Time to Hire</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white">14 days</div>
                  <div className="text-xs text-green-600 dark:text-green-400 font-semibold">↓ 50% Faster</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
