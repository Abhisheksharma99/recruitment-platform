"use client"

import { useRouter } from "next/navigation"
import Image from "next/image"
import { Linkedin, Twitter, Github } from "lucide-react"

interface LandingFooterProps {
  onPrivacyClick: () => void
  onTermsClick: () => void
  onContactClick: () => void
}

export function LandingFooter({ onPrivacyClick, onTermsClick, onContactClick }: LandingFooterProps) {
  const router = useRouter()

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
 <footer className="bg-foreground/[0.97] dark:bg-card text-white py-16 relative overflow-hidden">
      {/* Background decoration */}
 <div className="absolute inset-0 pointer-events-none">
 <div className="absolute top-0 left-1/4 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
 <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-primary/5 rounded-full blur-3xl"></div>
      </div>

 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
 <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12 mb-12">
          {/* Brand */}
 <div className="col-span-2 md:col-span-1">
 <div className="flex items-center gap-3 mb-4">
 <Image src="/assets/nch_logo.png" alt="NCHRecruitPro" width={32} height={32} className="rounded-lg" />
 <div className="flex flex-col">
 <span className="text-lg font-bold text-white">NCHRecruitPro</span>
 <span className="text-xs text-white/40">Recruitment Platform</span>
              </div>
            </div>
 <p className="text-white/50 mb-6 text-sm leading-relaxed">
              Next-generation recruitment platform powered by AI and designed for modern hiring teams.
            </p>
 <div className="flex gap-2">
 <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="w-9 h-9 bg-white/5 hover:bg-primary/20 hover:text-primary rounded-lg flex items-center justify-center transition-all duration-300 border border-white/10">
 <Twitter className="h-4 w-4" />
              </a>
 <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="w-9 h-9 bg-white/5 hover:bg-primary/20 hover:text-primary rounded-lg flex items-center justify-center transition-all duration-300 border border-white/10">
 <Linkedin className="h-4 w-4" />
              </a>
 <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="w-9 h-9 bg-white/5 hover:bg-white/10 rounded-lg flex items-center justify-center transition-all duration-300 border border-white/10">
 <Github className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Platform */}
          <div>
 <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Platform</h3>
 <ul className="space-y-3 text-sm">
 <li><button onClick={() => scrollTo('features')} className="text-white/60 hover:text-white transition-colors">ATS Features</button></li>
 <li><button onClick={() => scrollTo('features')} className="text-white/60 hover:text-white transition-colors">HRM Features</button></li>
 <li><button onClick={() => scrollTo('ai-features')} className="text-white/60 hover:text-white transition-colors">AI Capabilities</button></li>
 <li><button onClick={() => scrollTo('pricing')} className="text-white/60 hover:text-white transition-colors">Pricing Plans</button></li>
            </ul>
          </div>

          {/* Resources */}
          <div>
 <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Resources</h3>
 <ul className="space-y-3 text-sm">
 <li><button onClick={onContactClick} className="text-white/60 hover:text-white transition-colors">Help Center</button></li>
 <li><button onClick={onContactClick} className="text-white/60 hover:text-white transition-colors">API Documentation</button></li>
 <li><button onClick={onContactClick} className="text-white/60 hover:text-white transition-colors">Security & Compliance</button></li>
 <li><button onClick={onContactClick} className="text-white/60 hover:text-white transition-colors">System Status</button></li>
            </ul>
          </div>

          {/* Get Started */}
          <div>
 <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40 mb-4">Get Started</h3>
 <ul className="space-y-3 text-sm">
 <li><button onClick={() => router.push('/register')} className="text-white/60 hover:text-white transition-colors">Free Trial</button></li>
 <li><button onClick={onContactClick} className="text-white/60 hover:text-white transition-colors">Schedule Demo</button></li>
 <li><button onClick={onContactClick} className="text-white/60 hover:text-white transition-colors">Contact Sales</button></li>
 <li><button onClick={() => scrollTo('pricing')} className="text-white/60 hover:text-white transition-colors">View Pricing</button></li>
            </ul>
          </div>
        </div>

 <div className="border-t border-white/10 pt-8">
 <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
 <div className="text-white/40 text-sm text-center sm:text-left">
              &copy; {new Date().getFullYear()}{" "}
 <a href="https://neocodehub.com" className="font-semibold text-white/60 hover:text-white transition-colors" target="_blank" rel="noopener noreferrer">
                Neocodehub
              </a>
              . All rights reserved.
            </div>
 <div className="flex flex-wrap justify-center gap-6 text-sm text-white/40">
 <button onClick={onPrivacyClick} className="hover:text-white transition-colors">Privacy</button>
 <button onClick={onTermsClick} className="hover:text-white transition-colors">Terms</button>
 <button onClick={onPrivacyClick} className="hover:text-white transition-colors">Cookies</button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
