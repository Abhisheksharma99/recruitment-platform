"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { HelpCircle, MessageSquare, Calendar } from "lucide-react"

interface FAQSectionProps {
  onContactClick: () => void
  onDemoClick: () => void
}

export function FAQSection({ onContactClick, onDemoClick }: FAQSectionProps) {
  const generalQuestions = [
    {
      question: "What is NCHRecruitPro?",
      answer: "NCHRecruitPro is an AI-powered Applicant Tracking System (ATS) and Human Resource Management (HRM) platform that streamlines recruitment, employee management, payroll, and performance tracking in one integrated solution.",
    },
    {
      question: "How does the AI resume matching work?",
      answer: "Our AI analyzes job requirements and candidate resumes using natural language processing and machine learning to automatically score and rank candidates based on skills, experience, and cultural fit.",
    },
    {
      question: "Is my data secure?",
      answer: "Yes, we maintain SOC 2 Type II compliance with bank-level encryption, regular security audits, and GDPR compliance. Your data is stored in secure, geo-redundant data centers.",
    },
    {
      question: "Can I integrate with existing tools?",
      answer: "Absolutely! We offer integrations with popular job boards, calendar applications, payroll systems, and productivity tools. Our API also allows custom integrations.",
    },
  ]

  const implementationQuestions = [
    {
      question: "How long does implementation take?",
      answer: "Most clients are up and running within 24-48 hours. Our implementation team provides guided setup, data migration assistance, and training to ensure a smooth transition.",
    },
    {
      question: "What support do you provide?",
      answer: "We offer 24/7 customer support via chat, email, and phone. Plus dedicated account managers for enterprise clients, comprehensive documentation, video tutorials, and regular training webinars.",
    },
    {
      question: "Can I migrate data from my current system?",
      answer: "Yes! Our migration specialists help transfer data from most major ATS and HRM systems. We handle candidate profiles, job postings, employee records, and historical data.",
    },
    {
      question: "Is there a mobile app?",
      answer: "Yes, we provide mobile apps for iOS and Android with full functionality including candidate review, interview scheduling, time tracking, and approval workflows.",
    },
  ]

  const pricingQuestions = [
    {
      question: "Is there a free trial?",
      answer: "Yes! We offer a free trial with full access to all features. No credit card required.",
    },
    {
      question: "Can I change plans anytime?",
      answer: "Absolutely! You can upgrade or downgrade your plan at any time. Changes take effect immediately.",
    },
    {
      question: "Are there setup fees?",
      answer: "No setup fees for any plan. Enterprise clients get white-glove onboarding included.",
    },
  ]

  return (
    <section id="faq" className="py-20 bg-gradient-to-b from-gray-50 to-white dark:from-gray-800 dark:to-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-2xl sm:text-3xl md:text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Get answers to common questions about NCHRecruitPro's features, pricing, and implementation
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          <Accordion type="single" collapsible className="space-y-4">
            {/* General Questions */}
            <AccordionItem value="general" className="border border-blue-200 dark:border-blue-700/50 rounded-lg px-6 bg-white dark:bg-gray-800 shadow-lg">
              <AccordionTrigger className="text-xl font-bold text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 py-6">
                <div className="flex items-center">
                  <HelpCircle className="w-6 h-6 mr-3 text-blue-600 dark:text-blue-400" />
                  General Questions
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <Accordion type="single" collapsible className="space-y-3 pl-2">
                  {generalQuestions.map((faq, index) => (
                    <AccordionItem
                      key={index}
                      value={`general-${index}`}
                      className="border border-slate-200 dark:border-slate-700 rounded-md px-4 bg-slate-50 dark:bg-slate-900/50"
                    >
                      <AccordionTrigger className="text-base font-semibold text-gray-800 dark:text-gray-200 hover:text-blue-600 dark:hover:text-blue-400 py-4">
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-gray-600 dark:text-gray-300 pb-4 pt-2">
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </AccordionContent>
            </AccordionItem>

            {/* Implementation & Support */}
            <AccordionItem value="implementation" className="border border-green-200 dark:border-green-700/50 rounded-lg px-6 bg-white dark:bg-gray-800 shadow-lg">
              <AccordionTrigger className="text-xl font-bold text-gray-900 dark:text-white hover:text-green-600 dark:hover:text-green-400 py-6">
                <div className="flex items-center">
                  <MessageSquare className="w-6 h-6 mr-3 text-green-600 dark:text-green-400" />
                  Implementation & Support
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <Accordion type="single" collapsible className="space-y-3 pl-2">
                  {implementationQuestions.map((faq, index) => (
                    <AccordionItem
                      key={index}
                      value={`implementation-${index}`}
                      className="border border-slate-200 dark:border-slate-700 rounded-md px-4 bg-slate-50 dark:bg-slate-900/50"
                    >
                      <AccordionTrigger className="text-base font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 py-4">
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-gray-600 dark:text-gray-300 pb-4 pt-2">
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </AccordionContent>
            </AccordionItem>

            {/* Pricing & Plans */}
            <AccordionItem value="pricing" className="border border-purple-200 dark:border-purple-700/50 rounded-lg px-6 bg-white dark:bg-gray-800 shadow-lg">
              <AccordionTrigger className="text-xl font-bold text-gray-900 dark:text-white hover:text-purple-600 dark:hover:text-purple-400 py-6">
                <div className="flex items-center">
                  <Calendar className="w-6 h-6 mr-3 text-purple-600 dark:text-purple-400" />
                  Pricing & Plans
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <Accordion type="single" collapsible className="space-y-3 pl-2">
                  {pricingQuestions.map((faq, index) => (
                    <AccordionItem
                      key={index}
                      value={`pricing-${index}`}
                      className="border border-slate-200 dark:border-slate-700 rounded-md px-4 bg-slate-50 dark:bg-slate-900/50"
                    >
                      <AccordionTrigger className="text-base font-semibold text-gray-800 dark:text-gray-200 hover:text-purple-600 dark:hover:text-purple-400 py-4">
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-gray-600 dark:text-gray-300 pb-4 pt-2">
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>

        {/* CTA */}
        <div className="text-center mt-16">
          <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-900/30 rounded-2xl p-8 backdrop-blur-sm">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
              Still have questions?
            </h3>
            <p className="text-lg text-gray-600 dark:text-gray-300 mb-6">
              Our team is here to help you get started with the perfect solution for your business
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                onClick={onContactClick}
                className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg shadow-blue-500/30"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                Contact Sales
              </Button>
              <Button
                variant="outline"
                onClick={onDemoClick}
                className="border-2 border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
              >
                <Calendar className="w-4 h-4 mr-2" />
                Schedule Demo
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
