"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ArrowRight, Calendar } from "lucide-react"
import { motion } from "framer-motion"

interface CTASectionProps {
  onDemoClick: () => void
}

export function CTASection({ onDemoClick }: CTASectionProps) {
  const router = useRouter()

  return (
 <section className="py-24 relative overflow-hidden">
      {/* Background */}
 <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary/90 to-primary/80" />
 <div className="absolute inset-0 bg-grid opacity-10" />
 <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
 <div className="absolute bottom-0 left-0 w-96 h-96 bg-white/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/3" />

 <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8 relative">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
 <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-6 text-balance">
            Ready to Transform Your Recruitment?
          </h2>
 <p className="text-xl text-white/80 mb-10 max-w-2xl mx-auto">
            Join forward-thinking companies already using NCHRecruitPro to hire better, faster, and smarter.
          </p>
 <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
 className="bg-white text-primary hover:bg-white/90 shadow-2xl shadow-black/20 text-base px-8 py-6 h-auto hover:scale-[1.02] transition-all duration-300 group rounded-xl font-semibold"
              onClick={() => router.push('/register')}
            >
              Start Free Trial
 <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-0.5 transition-transform" />
            </Button>
            <Button
              size="lg"
              variant="outline"
 className="border-2 border-white/30 text-white hover:bg-white/10 bg-transparent backdrop-blur-sm text-base px-8 py-6 h-auto hover:scale-[1.02] transition-all duration-300 group rounded-xl font-semibold"
              onClick={onDemoClick}
            >
 <Calendar className="mr-2 h-5 w-5" />
              Schedule Demo
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
