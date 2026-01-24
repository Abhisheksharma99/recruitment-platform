"use client"

import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { CheckCircle, DollarSign } from "lucide-react"

interface PricingSectionProps {
  onContactClick: () => void
}

export function PricingSection({ onContactClick }: PricingSectionProps) {
  const router = useRouter()

  const plans = [
    {
      name: "Free Forever",
      price: "$0",
      period: "/month",
      tokens: "50,000 tokens/month",
      description: "Perfect to get started",
      features: [
        "50,000 AI tokens monthly (resets every month)",
        "Up to 5 active jobs",
        "AI resume matching",
        "Basic analytics dashboard",
        "Email support",
        "No credit card required",
      ],
      buttonText: "Get Started Free",
      buttonAction: () => router.push('/register'),
      buttonVariant: "default" as const,
      borderColor: "border-green-200 dark:border-green-700/50",
      popular: false,
      highlight: "🎉 Always Free",
    },
    {
      name: "Starter",
      price: "$49",
      period: "/month",
      tokens: "200,000 tokens/month",
      description: "For small teams",
      features: [
        "200,000 AI tokens monthly + rollover",
        "Up to 20 active jobs",
        "Advanced AI features",
        "Complete analytics suite",
        "Priority email support",
        "Buy additional tokens anytime",
      ],
      buttonText: "Start Free Trial",
      buttonAction: () => router.push('/register'),
      buttonVariant: "default" as const,
      borderColor: "border-blue-200 dark:border-blue-700/50",
      popular: false,
    },
    {
      name: "Pro",
      price: "$149",
      period: "/month",
      tokens: "1,000,000 tokens/month",
      description: "For growing companies",
      features: [
        "1,000,000 AI tokens monthly + rollover",
        "Unlimited jobs & candidates",
        "All AI features unlocked",
        "Advanced analytics & reporting",
        "Priority support (24/7)",
        "Custom integrations & API access",
      ],
      buttonText: "Start Free Trial",
      buttonAction: () => router.push('/register'),
      buttonVariant: "default" as const,
      borderColor: "border-blue-500 dark:border-blue-600",
      popular: true,
    },
    {
      name: "Pay As You Go",
      price: "$0.002",
      period: "/token",
      tokens: "No monthly commitment",
      description: "Ultimate flexibility",
      features: [
        "Only pay for what you use",
        "No monthly subscription",
        "$0.002 per AI token",
        "Bulk discounts available",
        "Unlimited jobs & features",
        "Same features as Pro plan",
      ],
      buttonText: "Start Using Tokens",
      buttonAction: () => router.push('/register'),
      buttonVariant: "outline" as const,
      borderColor: "border-purple-200 dark:border-purple-700/50",
      popular: false,
      highlight: "💡 Most Flexible",
    },
    {
      name: "Enterprise",
      price: "Custom",
      period: " pricing",
      tokens: "Custom token allocation",
      description: "For large organizations",
      features: [
        "Custom token packages",
        "Volume discounts",
        "Multi-tenant setup",
        "Advanced security & compliance",
        "Dedicated account manager",
        "Custom SLA & onboarding",
      ],
      buttonText: "Contact Sales",
      buttonAction: onContactClick,
      buttonVariant: "outline" as const,
      borderColor: "border-slate-200 dark:border-slate-700/50",
      popular: false,
    },
  ]

  return (
    <section id="pricing" className="py-20 bg-gradient-to-b from-gray-50 to-white dark:from-gray-800 dark:to-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-2xl sm:text-3xl md:text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Simple, Transparent Pricing
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300">
            Choose the perfect plan for your team size and needs
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          <Accordion type="single" collapsible className="space-y-4">
            {plans.map((plan, index) => (
              <AccordionItem
                key={index}
                value={plan.name}
                className={`border-2 ${plan.borderColor} rounded-lg px-6 bg-white dark:bg-gray-800 shadow-xl relative ${
                  plan.popular ? 'ring-2 ring-blue-500 dark:ring-blue-400' : ''
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
                    <Badge className="bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg">⭐ Most Popular</Badge>
                  </div>
                )}
                {plan.highlight && !plan.popular && (
                  <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
                    <Badge className="bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg">{plan.highlight}</Badge>
                  </div>
                )}
                <AccordionTrigger className="text-xl font-bold text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 py-6 hover:no-underline">
                  <div className="flex items-center justify-between w-full pr-4">
                    <div className="flex items-center gap-4">
                      <DollarSign className={`w-6 h-6 ${
                        plan.popular ? 'text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'
                      }`} />
                      <div className="text-left">
                        <div className="text-xl font-bold">{plan.name}</div>
                        <div className="text-sm text-gray-600 dark:text-gray-400 font-normal">{plan.description}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl sm:text-3xl font-bold text-blue-600 dark:text-blue-400">
                        {plan.price}
                        <span className="text-base font-normal text-gray-600 dark:text-gray-400">{plan.period}</span>
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-500 font-normal mt-1">{plan.tokens}</div>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="pt-4 pb-6 space-y-6">
                    <div className="grid gap-3">
                      {plan.features.map((feature, featureIndex) => (
                        <div key={featureIndex} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                          <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                          <span className="text-gray-700 dark:text-gray-300">{feature}</span>
                        </div>
                      ))}
                    </div>
                    <Button
                      variant={plan.buttonVariant}
                      className={`w-full mt-4 h-12 text-base ${
                        plan.buttonVariant === 'default'
                          ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg shadow-blue-500/30'
                          : 'border-2 border-blue-300 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20 bg-transparent text-slate-900 dark:text-white'
                      }`}
                      onClick={plan.buttonAction}
                    >
                      {plan.buttonText}
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  )
}
