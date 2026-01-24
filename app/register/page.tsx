"use client"

import React from "react"
import Link from "next/link"
import Image from "next/image"
import { RegistrationForm } from "@/components/auth/registration-form"
import { Building2, CheckCircle, Users, Zap, Shield, BarChart3 } from "lucide-react"

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-850 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 text-2xl font-bold text-gray-900 dark:text-white hover:opacity-80 transition-opacity">
            <Image
              src="/assets/nch_logo.png"
              alt="NCHRecruitPro Logo"
              width={32}
              height={32}
              className="rounded-md"
            />
            NCHRecruitPro
          </Link>
          <p className="text-gray-600 dark:text-gray-300 mt-2">
            Join thousands of companies revolutionizing their hiring process
          </p>
        </div>

        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-start">
          {/* Left Side - Benefits */}
          <div className="space-y-8">
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                Start Your Free Trial Today
              </h1>
              <p className="text-xl text-gray-600 dark:text-gray-300">
                Transform your recruitment process with AI-powered tools designed for modern hiring teams.
              </p>
            </div>

            {/* Key Benefits */}
            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Zap className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">AI-Powered Matching</h3>
                  <p className="text-gray-600 dark:text-gray-300">
                    Our advanced AI analyzes resumes and automatically matches candidates with job requirements, 
                    saving you hours of manual screening.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Users className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Team Collaboration</h3>
                  <p className="text-gray-600 dark:text-gray-300">
                    Built-in messaging, notes, and feedback systems keep your entire hiring team 
                    aligned and productive throughout the process.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <BarChart3 className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Advanced Analytics</h3>
                  <p className="text-gray-600 dark:text-gray-300">
                    Track hiring metrics, performance, ROI, and identify bottlenecks 
                    with our comprehensive analytics dashboard.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Shield className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Enterprise Security</h3>
                  <p className="text-gray-600 dark:text-gray-300">
                    SOC 2 Type II compliant with bank-level encryption, GDPR compliance, 
                    and enterprise-grade security standards.
                  </p>
                </div>
              </div>
            </div>

            {/* Trust Indicators */}
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-lg">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                Trusted by 500+ Companies
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Free trial</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>No credit card required</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>Cancel anytime</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span>24/7 support</span>
                </div>
              </div>
            </div>

            {/* Social Proof */}
            <div className="text-center lg:text-left">
              <div className="flex items-center justify-center lg:justify-start gap-4 mb-4">
                <div className="flex -space-x-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="w-8 h-8 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full border-2 border-white dark:border-gray-800 flex items-center justify-center text-xs font-semibold text-white"
                    >
                      {String.fromCharCode(64 + i)}
                    </div>
                  ))}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-300">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div key={i} className="w-4 h-4 text-yellow-400">★</div>
                    ))}
                  </div>
                  <span>Rated 4.9/5 by our users</span>
                </div>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                "NCHRecruitPro has transformed how we hire. The AI matching saves us 
                hours every week, and the analytics help us make better decisions."
              </p>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300 mt-1">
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
        <div className="text-center mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Already have an account?{" "}
            <Link href="/login" className="text-blue-600 hover:text-blue-700 font-medium">
              Sign in here
            </Link>
          </p>
          <div className="flex justify-center gap-6 text-xs text-gray-400">
            <Link href="/privacy" className="hover:text-gray-600">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-gray-600">Terms of Service</Link>
            <Link href="/contact" className="hover:text-gray-600">Support</Link>
          </div>
        </div>
      </div>
    </div>
  )
}