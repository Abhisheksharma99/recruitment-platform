"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Lightbulb, X, Sparkles, TrendingUp, Users, Target } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { dynamicTipsSystem } from "@/lib/agents/dynamic-tips-system"

interface Suggestion {
  text: string
  category: 'prompt' | 'feature' | 'tip'
  icon?: React.ReactNode
}

interface AISuggestionsBannerProps {
  featureType?: 'culture-fit' | 'resume-matching' | 'org-chart' | 'next-best-action' | 'job-description' | 'general'
  onSuggestionClick?: (suggestion: string) => void
  className?: string
  userRole?: string
  currentPage?: string
  intentType?: string
}

const suggestionsByFeature: Record<string, Suggestion[]> = {
  'culture-fit': [
    {
      text: "Analyze candidate John Smith's alignment with our innovation and collaboration values",
      category: 'prompt',
      icon: <Users className="h-4 w-4" />
    },
    {
      text: "Compare team culture dynamics across different departments",
      category: 'prompt', 
      icon: <Target className="h-4 w-4" />
    },
    {
      text: "Assess company culture health and recommend improvements",
      category: 'prompt',
      icon: <TrendingUp className="h-4 w-4" />
    },
    {
      text: "Culture fit analysis helps reduce turnover by 40%",
      category: 'tip',
      icon: <Sparkles className="h-4 w-4" />
    }
  ],
  'resume-matching': [
    {
      text: "Find React developers with 3+ years experience for our frontend team",
      category: 'prompt',
      icon: <Target className="h-4 w-4" />
    },
    {
      text: "Match candidates to our Senior Software Engineer position requirements",
      category: 'prompt',
      icon: <Users className="h-4 w-4" />
    },
    {
      text: "Upload multiple resumes at once for batch analysis",
      category: 'feature',
      icon: <Sparkles className="h-4 w-4" />
    },
    {
      text: "AI matching increases hiring accuracy by 65%",
      category: 'tip',
      icon: <TrendingUp className="h-4 w-4" />
    }
  ],
  'org-chart': [
    {
      text: "Analyze our organizational structure for efficiency and suggest improvements",
      category: 'prompt',
      icon: <Target className="h-4 w-4" />
    },
    {
      text: "Identify collaboration opportunities between engineering and design teams",
      category: 'prompt',
      icon: <Users className="h-4 w-4" />
    },
    {
      text: "Recommend team restructuring for better skill distribution",
      category: 'prompt',
      icon: <TrendingUp className="h-4 w-4" />
    },
    {
      text: "Optimize team structures based on skills and collaboration patterns",
      category: 'feature',
      icon: <Sparkles className="h-4 w-4" />
    }
  ],
  'next-best-action': [
    {
      text: "AI monitors your data to suggest optimal HR actions",
      category: 'tip',
      icon: <Sparkles className="h-4 w-4" />
    },
    {
      text: "Follow-up recommendations increase candidate engagement by 50%",
      category: 'tip',
      icon: <TrendingUp className="h-4 w-4" />
    },
    {
      text: "Complete actions to improve your AI recommendation accuracy",
      category: 'feature',
      icon: <Target className="h-4 w-4" />
    },
    {
      text: "Review high-priority actions first for maximum impact",
      category: 'tip',
      icon: <Users className="h-4 w-4" />
    }
  ],
  'job-description': [
    {
      text: "Generate a comprehensive job description for Senior Product Manager in Marketing",
      category: 'prompt',
      icon: <Target className="h-4 w-4" />
    },
    {
      text: "Create a remote-friendly job posting for Full-Stack Developer position",
      category: 'prompt',
      icon: <Users className="h-4 w-4" />
    },
    {
      text: "Include salary range and company culture information for better applications",
      category: 'tip',
      icon: <Sparkles className="h-4 w-4" />
    },
    {
      text: "AI-generated job descriptions get 35% more qualified applications",
      category: 'tip',
      icon: <TrendingUp className="h-4 w-4" />
    }
  ],
  'general': [
    {
      text: "Try different AI features to optimize your recruitment process",
      category: 'feature',
      icon: <Sparkles className="h-4 w-4" />
    },
    {
      text: "AI tools can reduce hiring time by up to 60%",
      category: 'tip',
      icon: <TrendingUp className="h-4 w-4" />
    },
    {
      text: "Use specific, detailed queries for better AI results",
      category: 'tip',
      icon: <Target className="h-4 w-4" />
    }
  ]
}

export function AISuggestionsBanner({
  featureType = 'general',
  onSuggestionClick,
  className = "",
  userRole = 'admin',
  currentPage,
  intentType
}: AISuggestionsBannerProps) {
  const [isVisible, setIsVisible] = useState(true)
  const [currentSuggestionIndex, setCurrentSuggestionIndex] = useState(0)
  const [dynamicTips, setDynamicTips] = useState<any[]>([])

  // Get dynamic tips based on context
  useEffect(() => {
    const tips = dynamicTipsSystem.getTipsForContext({
      userRole,
      currentPage,
      intentType
    });

    // Convert dynamic tips to suggestion format
    const suggestions = tips.map(tip => ({
      text: tip.actionSuggestion || tip.message,
      category: 'prompt' as const,
      icon: <Sparkles className="h-4 w-4" />
    }));

    // Fallback to static suggestions if no dynamic tips
    if (suggestions.length === 0) {
      const staticSuggestions = suggestionsByFeature[featureType] || suggestionsByFeature.general;
      setDynamicTips(staticSuggestions);
    } else {
      setDynamicTips(suggestions);
    }
  }, [userRole, currentPage, intentType, featureType]);

  const suggestions = dynamicTips.length > 0 ? dynamicTips : (suggestionsByFeature[featureType] || suggestionsByFeature.general);
  const currentSuggestion = suggestions[currentSuggestionIndex]

  const nextSuggestion = () => {
    setCurrentSuggestionIndex((prev) => (prev + 1) % suggestions.length)
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'prompt':
        return 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
      case 'feature':
        return 'bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800'
      case 'tip':
        return 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
      default:
        return 'bg-gray-50 dark:bg-gray-950/30 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800'
    }
  }

  if (!isVisible) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className={className}
      >
        <Card className={`border-l-4 border-l-blue-500 dark:border-l-blue-400 ${getCategoryColor(currentSuggestion.category)}`}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 flex-1">
                <div className="p-2 rounded-lg bg-white/50 dark:bg-white/10 border border-gray-200 dark:border-gray-700">
                  <Lightbulb className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline" className="text-xs">
                      {currentSuggestion.category === 'prompt' ? 'Try This' : 
                       currentSuggestion.category === 'feature' ? 'Feature' : 'Tip'}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {currentSuggestionIndex + 1} of {suggestions.length}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    {currentSuggestion.icon}
                    <p className="text-sm font-medium leading-relaxed">
                      {currentSuggestion.text}
                    </p>
                  </div>
                  <div className="flex gap-2 mt-3">
                    {currentSuggestion.category === 'prompt' && onSuggestionClick && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSuggestionClick(currentSuggestion.text)}
                        className="text-xs bg-white/70 dark:bg-gray-800/70 hover:bg-white dark:hover:bg-gray-800 border-gray-300 dark:border-gray-600"
                      >
                        <Sparkles className="h-3 w-3 mr-1 text-blue-600 dark:text-blue-400" />
                        Use This
                      </Button>
                    )}
                    {suggestions.length > 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={nextSuggestion}
                        className="text-xs hover:bg-white/70 dark:hover:bg-gray-800/50"
                      >
                        Next Tip
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsVisible(false)}
                className="text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-gray-800/50"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  )
}