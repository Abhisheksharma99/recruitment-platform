"use client"

import type React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { X, Mail, Building2, User, MessageSquare } from "lucide-react"

interface ContactModalProps {
  isOpen: boolean
  onClose: () => void
  contactForm: {
    name: string
    email: string
    company: string
    message: string
  }
  setContactForm: (form: any) => void
  handleContactSubmit: (e: React.FormEvent) => void
}

export function ContactModal({
  isOpen,
  onClose,
  contactForm,
  setContactForm,
  handleContactSubmit,
}: ContactModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg mx-auto max-h-[95vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="p-8">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-2">Contact Sales</h3>
              <p className="text-gray-600 dark:text-gray-400">Our team will get back to you within 24 hours</p>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-10 w-10 p-0 hover:bg-gray-100 dark:hover:bg-gray-700">
              <X className="h-5 w-5" />
            </Button>
          </div>

          <form onSubmit={handleContactSubmit} className="space-y-5">
            <div>
              <Label htmlFor="contact-name" className="text-sm font-semibold text-gray-700 dark:text-gray-300">Full Name *</Label>
              <div className="relative mt-2">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input
                  id="contact-name"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  placeholder="John Doe"
                  className="pl-10 h-12"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contact-email" className="text-sm font-semibold text-gray-700 dark:text-gray-300">Work Email *</Label>
              <div className="relative mt-2">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input
                  id="contact-email"
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  placeholder="john@company.com"
                  className="pl-10 h-12"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contact-company" className="text-sm font-semibold text-gray-700 dark:text-gray-300">Company Name *</Label>
              <div className="relative mt-2">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <Input
                  id="contact-company"
                  value={contactForm.company}
                  onChange={(e) => setContactForm({ ...contactForm, company: e.target.value })}
                  placeholder="Acme Inc."
                  className="pl-10 h-12"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="contact-message" className="text-sm font-semibold text-gray-700 dark:text-gray-300">How can we help? *</Label>
              <div className="relative mt-2">
                <MessageSquare className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <Textarea
                  id="contact-message"
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="Tell us about your team size, current challenges, and what features you're most interested in..."
                  className="pl-10 min-h-[120px] resize-none"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="w-full h-12 text-base bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg">
              <Mail className="mr-2 h-5 w-5" />
              Send Message
            </Button>

            <p className="text-xs text-center text-gray-500 dark:text-gray-400">
              By submitting, you agree to our privacy policy and terms of service.
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}
