"use client"

import { useRouter } from "next/navigation"
import Image from "next/image";

interface LandingFooterProps {
  onPrivacyClick: () => void
  onTermsClick: () => void
  onContactClick: () => void
}

export function LandingFooter({ onPrivacyClick, onTermsClick, onContactClick }: LandingFooterProps) {
  const router = useRouter()

  return (
    <footer className="bg-gray-900 dark:bg-gray-950 text-white py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-4 gap-8 mb-12">
          <div>
            <div className="flex items-center mb-4">
              <Image src="/assets/nch_logo.png" alt="NCHRecruitPro Logo" width={32} height={32} className="rounded-md mr-2" />
              <span className="text-xl font-bold">NCHRecruitPro</span>
            </div>
            <p className="text-gray-400 dark:text-gray-300 mb-6">
              Next-generation recruitment platform powered by AI and designed for modern hiring teams.
            </p>
            <div className="flex space-x-4">
              <button className="w-8 h-8 bg-gray-800 dark:bg-gray-900 rounded-full flex items-center justify-center hover:bg-gray-700 dark:hover:bg-gray-800 transition-colors">
                <span className="text-sm">tw</span>
              </button>
              <button className="w-8 h-8 bg-gray-800 dark:bg-gray-900 rounded-full flex items-center justify-center hover:bg-gray-700 dark:hover:bg-gray-800 transition-colors">
                <span className="text-sm">in</span>
              </button>
              <button className="w-8 h-8 bg-gray-800 dark:bg-gray-900 rounded-full flex items-center justify-center hover:bg-gray-700 dark:hover:bg-gray-800 transition-colors">
                <span className="text-sm">fb</span>
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Platform</h3>
            <ul className="space-y-2 text-gray-400 dark:text-gray-300">
              <li>
                <a
                  href="#features"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  ATS Features
                </a>
              </li>
              <li>
                <a
                  href="#features"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  HRM Features
                </a>
              </li>
              <li>
                <a
                  href="#ai-features"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('ai-features')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  AI Capabilities
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  Pricing Plans
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Resources</h3>
            <ul className="space-y-2 text-gray-400 dark:text-gray-300">
              <li>
                <a
                  href="#contact"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  Help Center
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  API Documentation
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  Security & Compliance
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  System Status
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-4 text-white">Get Started</h3>
            <ul className="space-y-2 text-gray-400 dark:text-gray-300">
              <li>
                <button
                  onClick={() => router.push('/register')}
                  className="hover:text-white dark:hover:text-gray-100"
                >
                  Free Trial
                </button>
              </li>
              <li>
                <button
                  onClick={onContactClick}
                  className="hover:text-white dark:hover:text-gray-100"
                >
                  Schedule Demo
                </button>
              </li>
              <li>
                <a
                  href="#contact"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  Contact Sales
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  onClick={(e) => {
                    e.preventDefault()
                    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="hover:text-white dark:hover:text-gray-100 cursor-pointer"
                >
                  View Pricing
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 pt-8">
          <div className="md:flex md:items-center md:justify-between">
            <div className="text-gray-400 dark:text-gray-300 text-sm">
              © 2024 <a href="https://neocodehub.com" className="text-decoration-none text-md font-bold" target="_blank" rel="noopener noreferrer">Neocodehub</a>. All rights reserved. Built with cutting-edge technology for modern recruitment.
            </div>
            <div className="mt-4 md:mt-0">
              <ul className="flex space-x-6 text-sm text-gray-400 dark:text-gray-300">
                <li>
                  <button
                    onClick={onPrivacyClick}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    onClick={onTermsClick}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Terms of Service
                  </button>
                </li>
                <li>
                  <button
                    onClick={onPrivacyClick}
                    className="hover:text-white dark:hover:text-gray-100"
                  >
                    Cookie Policy
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
