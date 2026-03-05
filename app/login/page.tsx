"use client"

import React from "react"
import Link from "next/link"
import Image from "next/image"
import { LoginForm } from "@/components/auth/login-form"
import { CheckCircle, Users, Zap, Shield, BarChart3 } from "lucide-react"

export default function LoginPage() {
  return (
 <div className="min-h-screen bg-background relative">
      {/* Subtle background effect */}
 <div className="fixed inset-0 pointer-events-none">
 <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/3 rounded-full blur-3xl -translate-y-1/3" />
 <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-chart-4/3 rounded-full blur-3xl translate-y-1/3" />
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
            Welcome back! Sign in to your account
          </p>
        </div>

 <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Side - Benefits */}
 <div className="space-y-8 hidden lg:block">
            <div>
 <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-4 tracking-tight">
                Welcome Back
              </h1>
 <p className="text-lg text-muted-foreground">
                Access your AI-powered recruitment platform and continue transforming your hiring process.
              </p>
            </div>

            {/* Key Features */}
 <div className="space-y-5">
              {[
                { icon: Zap, color: "text-primary", bg: "bg-primary/10", title: "AI-Powered Matching", desc: "Smart algorithms that match candidates to positions with unprecedented accuracy." },
                { icon: Users, color: "text-chart-3", bg: "bg-chart-3/10", title: "Lead Management", desc: "Comprehensive lead tracking, analytics, and automated workflows for maximum efficiency." },
                { icon: BarChart3, color: "text-chart-4", bg: "bg-chart-4/10", title: "Advanced Analytics", desc: "Data-driven insights to optimize your recruitment strategy and improve outcomes." },
                { icon: Shield, color: "text-chart-2", bg: "bg-chart-2/10", title: "Enterprise Security", desc: "Bank-grade security with multi-tenant isolation and comprehensive access controls." },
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

            {/* Trust Indicators */}
 <div className="pt-6 border-t border-border">
 <div className="flex items-center gap-6 text-sm text-muted-foreground">
 <div className="flex items-center gap-2">
 <CheckCircle className="w-4 h-4 text-chart-3" />
                  <span>SOC 2 Compliant</span>
                </div>
 <div className="flex items-center gap-2">
 <Shield className="w-4 h-4 text-primary" />
                  <span>99.9% Uptime</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side - Login Form */}
 <div className="flex justify-center lg:justify-end">
 <div className="w-full max-w-md">
              <LoginForm />
 <div className="mt-6 text-center">
 <p className="text-sm text-muted-foreground">
                  Don't have an account?{" "}
                  <Link
                    href="/register"
 className="font-medium text-primary hover:text-primary/80 transition-colors"
                  >
                    Sign up for free
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
 <div className="mt-16 text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} NCHRecruitPro. All rights reserved.</p>
 <div className="mt-2 space-x-4">
 <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
 <Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
