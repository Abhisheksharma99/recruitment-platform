"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import { Menu, X, ArrowRight } from "lucide-react"
import Image from "next/image"
import nchlogo from "@/public/assets/nch_logo.png"

interface LandingNavProps {
  onLoginClick: () => void
}

export function LandingNav({ onLoginClick }: LandingNavProps) {
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const navLinks = [
    { label: "Features", id: "features" },
    { label: "Pricing", id: "pricing" },
    { label: "About", id: "about" },
    { label: "Contact", id: "contact" },
  ]

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
 <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      scrolled
        ? "bg-background/80 backdrop-blur-xl border-b border-border/50 shadow-sm"
        : "bg-transparent"
    }`}>
 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
 <div className="flex justify-between items-center h-16">
          {/* Brand */}
 <div className="flex items-center gap-3">
 <div className="relative w-10 h-10 rounded-xl overflow-hidden shadow-md shadow-primary/20">
 <Image src={nchlogo} alt="Logo" width={40} height={40} className="object-cover" />
            </div>
 <div className="flex flex-col">
 <span className="text-lg font-bold tracking-tight text-foreground">
                NCHRecruitPro
              </span>
 <span className="text-2xs text-muted-foreground font-medium -mt-0.5 hidden sm:block">
                Recruitment Platform
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
 <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => scrollTo(link.id)}
 className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted/50"
              >
                {link.label}
              </button>
            ))}
          </div>

          {/* Desktop Actions */}
 <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            <Button
              variant="ghost"
              onClick={onLoginClick}
 className="text-muted-foreground hover:text-foreground font-medium"
            >
              Sign In
            </Button>
            <Button
              onClick={() => router.push('/register')}
 className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 group"
            >
              Get Started
 <ArrowRight className="ml-1.5 h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </div>

          {/* Mobile */}
 <div className="md:hidden flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
 {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
 <div className="md:hidden border-t border-border bg-background/95 backdrop-blur-xl animate-slide-in">
 <div className="px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => scrollTo(link.id)}
 className="block w-full text-left px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-colors"
              >
                {link.label}
              </button>
            ))}
 <div className="pt-3 space-y-2 border-t border-border mt-2">
              <Button
                variant="outline"
 className="w-full justify-center"
                onClick={() => { onLoginClick(); setMobileMenuOpen(false) }}
              >
                Sign In
              </Button>
              <Button
 className="w-full justify-center bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20"
                onClick={() => { router.push('/register'); setMobileMenuOpen(false) }}
              >
                Get Started
 <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}
