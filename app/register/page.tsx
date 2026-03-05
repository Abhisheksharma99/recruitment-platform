"use client"

import React from "react"
import Link from "next/link"
import Image from "next/image"
import { RegistrationForm } from "@/components/auth/registration-form"
import { CheckCircle, Users, Zap, Shield, BarChart3 } from "lucide-react"

export default function RegisterPage() {
  return (
 <div className="min-h-screen bg-background relative">
      {/* Subtle background effect */}
 <div className="fixed inset-0 pointer-events-none">
 <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-primary/3 rounded-full blur-3xl -translate-y-1/3 -translate-x-1/4" />
 <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-chart-3/3 rounded-full blur-3xl translate-y-1/3 translate-x-1/4" />
      </div>

 <div className="container relative mx-auto px-4 py-8">
        {/* Header */}
 <div className="text-center mb-8">
 <Link href="/" className="inline-flex items-center gap-3 hover:opacity-80 transition-opacity">
 <div className="relative w-9 h-9 rounded-xl overflow-hidden shadow-md shadow-primary/20">
              <Image
                src="/assets/nch_logo.png"
                alt="NCHRecruitPro"
                width={36}
                height={36}
 className="object-cover"
              />
            </div>
 <span className="text-xl font-bold text-foreground tracking-tight">NCHRecruitPro</span>
          </Link>
 <p className="text-muted-foreground mt-2 text-sm">
            Join thousands of companies revolutionizing their hiring process
          </p>
        </div>

 <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-start">
          {/* Left Side - Benefits */}
 <div className="space-y-8 hidden lg:block">
            <div>
 <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 tracking-tight">
                Start Your Free Trial Today
              </h1>
 <p className="text-lg text-muted-foreground">
                Transform your recruitment process with AI-powered tools designed for modern hiring teams.
              </p>
            </div>

            {/* Key Benefits */}
 <div className="space-y-5">
              {[
                { icon: Zap, color: "text-primary", bg: "bg-primary/10", title: "AI-Powered Matching", desc: "Our advanced AI analyzes resumes and automatically matches candidates with job requirements, saving hours of manual screening." },
                { icon: Users, color: "text-chart-3", bg: "bg-chart-3/10", title: "Team Collaboration", desc: "Built-in messaging, notes, and feedback systems keep your entire hiring team aligned and productive." },
                { icon: BarChart3, color: "text-chart-4", bg: "bg-chart-4/10", title: "Advanced Analytics", desc: "Track hiring metrics, performance, ROI, and identify bottlenecks with our comprehensive analytics dashboard." },
                { icon: Shield, color: "text-chart-2", bg: "bg-chart-2/10", title: "Enterprise Security", desc: "SOC 2 Type II compliant with bank-level encryption, GDPR compliance, and enterprise-grade security standards." },
              ].map((feature) => (
 <div key={feature.title} className="flex items-start gap-4 group">
 <div className={`w-11 h-11 ${feature.bg} rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform`}>
 <feature.icon className={`w-5 h-5 ${feature.color}`} />
                  </div>
                  <div>
 <h3 className="text-base font-semibold text-foreground">{feature.title}</h3>
 <p className="text-sm text-muted-foreground mt-0.5">{feature.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Trust Card */}
 <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
 <h3 className="font-semibold text-foreground mb-4">
                Trusted by 500+ Companies
              </h3>
 <div className="grid grid-cols-2 gap-3 text-sm">
                {["Free trial", "No credit card required", "Cancel anytime", "24/7 support"].map((item) => (
 <div key={item} className="flex items-center gap-2 text-muted-foreground">
 <CheckCircle className="w-4 h-4 text-chart-3 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Social Proof */}
            <div>
 <div className="flex items-center gap-4 mb-3">
 <div className="flex -space-x-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
 className="w-8 h-8 bg-gradient-to-br from-primary to-chart-4 rounded-full border-2 border-background flex items-center justify-center text-xs font-semibold text-white"
                    >
                      {String.fromCharCode(64 + i)}
                    </div>
                  ))}
                </div>
 <div className="text-sm text-muted-foreground">
 <div className="flex items-center gap-0.5 text-amber-500">
                    {[1, 2, 3, 4, 5].map((i) => (
 <span key={i} className="text-sm">&#9733;</span>
                    ))}
                  </div>
                  <span>Rated 4.9/5 by our users</span>
                </div>
              </div>
 <p className="text-sm text-muted-foreground italic">
                "NCHRecruitPro has transformed how we hire. The AI matching saves us
                hours every week."
              </p>
 <p className="text-sm font-medium text-foreground/70 mt-1">
                — Sarah Chen, HR Director at TechStart Inc.
              </p>
            </div>
          </div>

          {/* Right Side - Registration Form */}
 <div className="lg:sticky lg:top-8">
            <RegistrationForm />
          </div>
        </div>

        {/* Footer */}
 <div className="text-center mt-12 pt-8 border-t border-border">
 <p className="text-sm text-muted-foreground mb-4">
            Already have an account?{" "}
 <Link href="/login" className="text-primary hover:text-primary/80 font-medium transition-colors">
              Sign in here
            </Link>
          </p>
 <div className="flex justify-center gap-6 text-xs text-muted-foreground">
 <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
 <Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
