"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

interface CTASectionProps {
  onDemoClick: () => void
}

export function CTASection({ onDemoClick }: CTASectionProps) {
  const router = useRouter()

  return (
    <section className="py-20 bg-gradient-to-r from-blue-600 via-blue-700 to-purple-600 dark:from-blue-700 dark:via-purple-700 dark:to-blue-800">
      <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl md:text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-6">Ready to Transform Your Recruitment?</h2>
        <p className="text-xl text-blue-50 mb-8">
          Join forward-thinking companies already using NCHRecruitPro to hire better, faster, and smarter.
        </p>
        <div className="space-y-4 sm:space-y-0 sm:space-x-4 sm:flex sm:justify-center">
          <Button
            size="lg"
            variant="secondary"
            className="bg-white text-blue-600 hover:bg-gray-100 shadow-2xl shadow-blue-900/30"
            onClick={() => router.push('/register')}
          >
            Start Free Trial
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-2 border-white text-white hover:bg-white hover:text-blue-600 bg-transparent backdrop-blur-sm shadow-lg"
            onClick={onDemoClick}
          >
            Schedule Demo
          </Button>
        </div>
      </div>
    </section>
  )
}
