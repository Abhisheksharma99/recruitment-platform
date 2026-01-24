"use client"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Star, Quote } from "lucide-react"

export function TestimonialsSection() {
  const testimonials = [
    {
      name: "Aman Gupta",
      role: "Founder & CEO",
      content: "As a hiring consultancy, we place candidates across multiple clients daily. NCHRecruitPro revolutionized our workflow - from managing hundreds of candidates to tracking placements across different companies. The AI matching and pipeline management features increased our placement rate by 75% while cutting our operational time in half!",
      rating: 5,
      company: "Aspire Code",
      industry: "Hiring Consultancy",
      avatar: "AG",
      color: "from-blue-500 to-blue-600"
    },
    {
      name: "Anand Prajapati",
      role: "Founder & CEO",
      content: "We're a financial services firm, not a recruitment company, but NCHRecruitPro made our hiring process incredibly efficient. The platform simplified everything from posting positions to onboarding. Our HR team loves how easy it is to manage candidates and track the entire pipeline.",
      rating: 5,
      company: "AKSP Financials",
      industry: "Financial Services",
      avatar: "AP",
      color: "from-green-500 to-green-600"
    },
    {
      name: "Ranjit Banerjee",
      role: "Founder & CEO",
      content: "Even though we're in the chemical manufacturing industry with specialized hiring needs, NCHRecruitPro adapted perfectly to our requirements. The system helped us streamline hiring for both technical and non-technical roles. Managing employee records and compliance has never been easier!",
      rating: 5,
      company: "Kashyap Enterprises",
      industry: "Chemical Manufacturing",
      avatar: "RB",
      color: "from-purple-500 to-purple-600"
    },
  ]

  return (
    <section className="py-20 bg-gradient-to-b from-white to-slate-50 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <div className="inline-block mb-4">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 border border-blue-200/50 dark:border-blue-800/50">
              <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">Trusted by Leading Companies</span>
            </div>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Real Stories, Real Results
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            See how businesses across industries are transforming their hiring with NCHRecruitPro
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <Card
              key={index}
              className="border-2 border-slate-200 dark:border-slate-700 shadow-xl hover:shadow-2xl bg-white dark:bg-gray-800 transition-all duration-300 hover:-translate-y-2 group relative overflow-hidden"
            >
              <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${testimonial.color}`}></div>

              <CardHeader className="pb-4">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-14 h-14 rounded-full bg-gradient-to-br ${testimonial.color} flex items-center justify-center text-white font-bold text-lg shadow-lg`}>
                    {testimonial.avatar}
                  </div>
                  <Quote className="w-10 h-10 text-slate-200 dark:text-slate-700" />
                </div>

                <div className="flex gap-1 mb-4">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                  ))}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                  "{testimonial.content}"
                </p>

                <div className="border-t-2 border-slate-100 dark:border-slate-700 pt-4 mt-4">
                  <p className="font-bold text-lg text-gray-900 dark:text-white">{testimonial.name}</p>
                  <p className="text-sm font-semibold text-gray-600 dark:text-gray-400 mt-1">{testimonial.role}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <div className={`w-2 h-2 rounded-full bg-gradient-to-r ${testimonial.color}`}></div>
                    <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">{testimonial.company}</p>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">{testimonial.industry}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Trust Badge */}
        <div className="mt-16 text-center">
          <div className="inline-flex items-center gap-8 px-8 py-4 bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800/50 dark:to-slate-900/50 rounded-full border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Star className="w-6 h-6 text-yellow-500 fill-yellow-500" />
              <div className="text-left">
                <div className="text-2xl font-bold text-gray-900 dark:text-white">5.0</div>
                <div className="text-xs text-gray-600 dark:text-gray-400">Average Rating</div>
              </div>
            </div>
            <div className="w-px h-12 bg-slate-300 dark:bg-slate-600"></div>
            <div className="text-left">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">500+</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Happy Clients</div>
            </div>
            <div className="w-px h-12 bg-slate-300 dark:bg-slate-600"></div>
            <div className="text-left">
              <div className="text-2xl font-bold text-gray-900 dark:text-white">50K+</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">Successful Hires</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
