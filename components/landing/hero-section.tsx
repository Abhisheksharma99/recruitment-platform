"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowRight, Play, CheckCircle, Brain, Users, BarChart3, Shield, Zap, Clock } from "lucide-react"
import { motion } from "framer-motion"

interface HeroSectionProps {
  onDemoClick: () => void
}

export function HeroSection({ onDemoClick }: HeroSectionProps) {
  const router = useRouter()

  return (
 <section className="relative pt-28 pb-20 lg:pt-36 lg:pb-32 overflow-hidden mt-16">
      {/* Subtle background grid */}
 <div className="absolute inset-0 bg-grid opacity-40 pointer-events-none" />

 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
 <div className="text-center max-w-4xl mx-auto">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
 className="inline-flex items-center gap-2 px-4 py-2 mb-8 rounded-full bg-primary/5 border border-primary/15 backdrop-blur-sm"
          >
 <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10">
 <Zap className="w-3 h-3 text-primary" />
            </div>
 <span className="text-sm font-semibold text-primary">
              AI-Powered Recruitment Platform
            </span>
          </motion.div>

          {/* Main Heading */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold mb-6 leading-[1.08] tracking-tight text-balance"
          >
 <span className="text-foreground">Transform Your</span>
            <br />
 <span className="text-gradient animate-gradient bg-[length:200%_auto]">
              Hiring Process
            </span>
          </motion.h1>

          {/* Subheading */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
 className="text-lg sm:text-xl lg:text-2xl text-muted-foreground mb-10 leading-relaxed max-w-3xl mx-auto text-pretty"
          >
            The next-generation recruitment platform that combines AI intelligence with human insight
            to streamline your entire hiring workflow.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
 className="flex flex-col sm:flex-row gap-4 justify-center mb-12"
          >
            <Button
              size="lg"
 className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-xl shadow-primary/20 text-base sm:text-lg px-8 py-6 h-auto hover:scale-[1.02] transition-all duration-300 group rounded-xl btn-glow"
              onClick={() => router.push('/register')}
            >
              Start Free Trial
 <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </Button>
            <Button
              size="lg"
              variant="outline"
 className="bg-background/60 backdrop-blur-sm border-2 border-border hover:bg-muted text-foreground text-base sm:text-lg px-8 py-6 h-auto hover:scale-[1.02] transition-all duration-300 group rounded-xl"
              onClick={onDemoClick}
            >
 <Play className="mr-2 h-5 w-5 group-hover:scale-110 transition-transform text-primary" />
              Watch Demo
            </Button>
          </motion.div>

          {/* Trust Indicators */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
 className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-sm text-muted-foreground"
          >
 <div className="flex items-center gap-2 bg-emerald-500/10 px-4 py-2 rounded-full border border-emerald-500/20">
 <Zap className="h-4 w-4 text-emerald-500" />
 <span className="font-semibold text-emerald-600 dark:text-emerald-400">50,000 Free Tokens Monthly</span>
            </div>
 <div className="flex items-center gap-2">
 <CheckCircle className="h-4 w-4 text-emerald-500" />
              <span>No credit card required</span>
            </div>
 <div className="flex items-center gap-2">
 <CheckCircle className="h-4 w-4 text-emerald-500" />
              <span>Pay-as-you-go available</span>
            </div>
          </motion.div>
        </div>

        {/* Hero Visual - Feature Grid */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
 className="mt-16 lg:mt-20 relative"
        >
 <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent z-10 pointer-events-none h-full"></div>
 <div className="relative rounded-2xl overflow-hidden border border-border shadow-2xl shadow-foreground/5 bg-card p-6 sm:p-8">
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Column 1 */}
 <div className="space-y-4">
 <div className="bg-gradient-to-br from-primary to-primary/70 rounded-xl p-5 text-primary-foreground shadow-lg shadow-primary/20 card-hover">
 <div className="flex items-center gap-2 mb-2">
 <Brain className="h-4 w-4 opacity-80" />
 <span className="text-xs font-semibold opacity-90">AI Resume Match</span>
                  </div>
 <div className="text-3xl font-bold">95%</div>
 <div className="text-xs opacity-80 mt-1">Accuracy Score</div>
                </div>
 <div className="bg-card rounded-xl p-4 border border-border card-hover">
 <div className="flex items-center gap-2 mb-2">
 <Users className="h-4 w-4 text-primary" />
 <span className="text-xs font-semibold text-muted-foreground">Active Candidates</span>
                  </div>
 <div className="text-2xl font-bold">247</div>
                </div>
 <div className="bg-card rounded-xl p-4 border border-border card-hover">
 <div className="text-xs font-semibold text-muted-foreground mb-2">Screening Progress</div>
 <div className="w-full bg-muted rounded-full h-2.5">
 <div className="bg-gradient-to-r from-primary to-primary/70 h-2.5 rounded-full transition-all duration-1000" style={{width: '75%'}}></div>
                  </div>
 <div className="text-xs text-muted-foreground mt-1.5">75% Complete</div>
                </div>
              </div>

              {/* Column 2 */}
 <div className="space-y-4">
 <div className="bg-card rounded-xl p-4 border border-border card-hover">
 <div className="flex items-center gap-2 mb-2">
 <Clock className="h-4 w-4 text-chart-4" />
 <span className="text-xs font-semibold text-muted-foreground">Interviews Scheduled</span>
                  </div>
 <div className="flex items-center justify-between">
 <span className="text-2xl font-bold">12</span>
 <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-1 rounded-full">+3 Today</span>
                  </div>
                </div>
 <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl p-5 text-white shadow-lg shadow-emerald-500/20 card-hover">
 <div className="flex items-center gap-2 mb-2">
 <Zap className="h-4 w-4 opacity-90" />
 <span className="text-xs font-semibold opacity-90">Free Tier</span>
                  </div>
 <div className="text-3xl font-bold">50,000</div>
 <div className="text-xs opacity-80 mt-1">Tokens/Month</div>
 <div className="text-xs opacity-60 mt-3 pt-3 border-t border-white/20">Resets Monthly</div>
                </div>
 <div className="bg-card rounded-xl p-4 border border-border card-hover">
 <div className="text-xs font-semibold text-muted-foreground mb-1">Time Saved</div>
 <div className="text-2xl font-bold">32 hrs</div>
 <div className="text-xs text-muted-foreground">This Week</div>
                </div>
              </div>

              {/* Column 3 */}
 <div className="space-y-4 sm:col-span-2 lg:col-span-1">
 <div className="bg-card rounded-xl p-4 border border-border card-hover">
 <div className="flex items-center gap-2 mb-2">
 <BarChart3 className="h-4 w-4 text-chart-2" />
 <span className="text-xs font-semibold text-muted-foreground">Offer Acceptance</span>
                  </div>
 <div className="text-2xl font-bold">89%</div>
                </div>
 <div className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl p-5 text-white shadow-lg shadow-amber-500/20 card-hover">
 <div className="flex items-center gap-2 mb-2">
 <Shield className="h-4 w-4 opacity-90" />
 <span className="text-xs font-semibold opacity-90">Pay As You Go</span>
                  </div>
 <div className="text-2xl font-bold">$0.002</div>
 <div className="text-xs opacity-80 mt-1">Per Token</div>
 <div className="text-xs opacity-60 mt-3 pt-3 border-t border-white/20">No Commitments</div>
                </div>
 <div className="bg-card rounded-xl p-4 border border-border card-hover">
 <div className="flex items-center gap-2 mb-2">
 <Clock className="h-4 w-4 text-chart-3" />
 <span className="text-xs font-semibold text-muted-foreground">Avg. Time to Hire</span>
                  </div>
 <div className="text-2xl font-bold">14 days</div>
 <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">50% Faster</div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
