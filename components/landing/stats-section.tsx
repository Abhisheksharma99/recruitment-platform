"use client"

import { useEffect, useRef, useState } from "react"

export function StatsSection() {
  const [isVisible, setIsVisible] = useState(false)
  const [counts, setCounts] = useState([0, 0, 0, 0])
  const [progress, setProgress] = useState(0)
  const sectionRef = useRef<HTMLDivElement>(null)

  const stats = [
    {
      value: 75,
      suffix: "%",
      label: "Faster Hiring",
      colorClass: "text-blue-600 dark:text-blue-400",
      iconType: "lightning",
      iconColor: "text-blue-500"
    },
    {
      value: 90,
      suffix: "%",
      label: "Better Matches",
      colorClass: "text-green-600 dark:text-green-400",
      iconType: "trending-up",
      iconColor: "text-green-500"
    },
    {
      value: 60,
      suffix: "%",
      label: "Lower Costs",
      colorClass: "text-purple-600 dark:text-purple-400",
      iconType: "trending-down",
      iconColor: "text-purple-500"
    },
    {
      value: 95,
      suffix: "%",
      label: "Satisfaction",
      colorClass: "text-orange-600 dark:text-orange-400",
      iconType: "smile",
      iconColor: "text-orange-500"
    },
  ]

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isVisible) {
          setIsVisible(true)
        }
      },
      { threshold: 0.3 }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => {
      if (sectionRef.current) {
        observer.unobserve(sectionRef.current)
      }
    }
  }, [isVisible])

  useEffect(() => {
    if (!isVisible) return

    const duration = 2000 // 2 seconds
    const steps = 60
    const interval = duration / steps

    let currentStep = 0

    const timer = setInterval(() => {
      currentStep++
      const progressValue = currentStep / steps

      setProgress(progressValue)
      setCounts(stats.map(stat => Math.floor(stat.value * progressValue)))

      if (currentStep >= steps) {
        setCounts(stats.map(stat => stat.value))
        setProgress(1)
        clearInterval(timer)
      }
    }, interval)

    return () => clearInterval(timer)
  }, [isVisible])

  const renderIcon = (iconType: string, iconColor: string, progressValue: number) => {
    const isComplete = progressValue >= 1

    switch (iconType) {
      case "lightning":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-10 h-10 md:w-12 md:h-12 ${iconColor}`}
            style={{
              filter: isComplete ? 'drop-shadow(0 0 8px currentColor)' : 'none'
            }}
          >
            <path
              d="M13 2L3 14h8l-1 8 10-12h-8l1-8z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="currentColor"
              style={{
                strokeDasharray: 60,
                strokeDashoffset: 60 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
          </svg>
        )

      case "trending-up":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-10 h-10 md:w-12 md:h-12 ${iconColor}`}
          >
            <polyline
              points="23 6 13.5 15.5 8.5 10.5 1 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 40,
                strokeDashoffset: 40 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
            <polyline
              points="17 6 23 6 23 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 20,
                strokeDashoffset: 20 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
          </svg>
        )

      case "trending-down":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-10 h-10 md:w-12 md:h-12 ${iconColor}`}
          >
            <polyline
              points="23 18 13.5 8.5 8.5 13.5 1 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 40,
                strokeDashoffset: 40 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
            <polyline
              points="17 18 23 18 23 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              style={{
                strokeDasharray: 20,
                strokeDashoffset: 20 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
          </svg>
        )

      case "smile":
        return (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className={`w-10 h-10 md:w-12 md:h-12 ${iconColor}`}
          >
            {/* Face circle */}
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="2"
              fill="none"
              style={{
                strokeDasharray: 63,
                strokeDashoffset: 63 * (1 - progressValue),
                transition: 'stroke-dashoffset 0.1s linear'
              }}
            />
            {/* Left eye */}
            {progressValue > 0.4 && (
              <circle cx="9" cy="9" r="1" fill="currentColor" />
            )}
            {/* Right eye */}
            {progressValue > 0.5 && (
              <circle cx="15" cy="9" r="1" fill="currentColor" />
            )}
            {/* Smile */}
            {progressValue > 0.6 && (
              <path
                d="M8 14s1.5 2 4 2 4-2 4-2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
                style={{
                  strokeDasharray: 10,
                  strokeDashoffset: 10 * (1 - Math.min(1, (progressValue - 0.6) / 0.4)),
                  transition: 'stroke-dashoffset 0.1s linear'
                }}
              />
            )}
          </svg>
        )

      default:
        return null
    }
  }

  return (
    <section ref={sectionRef} className="py-16 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat, i) => (
            <div key={i} className="text-center group hover:scale-105 transition-transform duration-300">
              <div className="flex items-center justify-center mb-3">
                {renderIcon(stat.iconType, stat.iconColor, progress)}
              </div>
              <div className={`text-4xl md:text-5xl font-bold mb-2 ${stat.colorClass} transition-all duration-300`}>
                {counts[i]}{stat.suffix}
              </div>
              <div className="text-slate-600 dark:text-slate-400 font-medium">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
