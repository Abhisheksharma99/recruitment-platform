"use client"

import { Button } from "@/components/ui/button"
import { Play } from "lucide-react"

interface DemoSectionProps {
  onContactClick: () => void
}

export function DemoSection({ onContactClick }: DemoSectionProps) {
  return (
    <div className="bg-white dark:bg-gray-800 backdrop-blur-sm rounded-2xl p-8 shadow-xl border border-blue-100 dark:border-blue-700/50">
      <div className="text-center mb-8">
        <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          See Our AI in Action
        </h3>
        <p className="text-gray-600 dark:text-gray-300">
          Watch how our AI transforms the recruitment process
        </p>
      </div>

      <div className="aspect-video bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/50 dark:to-blue-800/50 rounded-lg flex items-center justify-center backdrop-blur-sm">
        <div className="text-center">
          <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center mb-4 mx-auto shadow-lg shadow-blue-500/30">
            <Play className="w-8 h-8 text-white ml-1" />
          </div>
          <p className="text-gray-600 dark:text-gray-400 mb-4">Demo Video Coming Soon</p>
          <Button
            onClick={onContactClick}
            className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg shadow-blue-500/30"
          >
            Request Demo
          </Button>
        </div>
      </div>
    </div>
  )
}
