"use client"

import { Button } from "@/components/ui/button"
import { Play } from "lucide-react"

interface DemoSectionProps {
  onContactClick: () => void
}

export function DemoSection({ onContactClick }: DemoSectionProps) {
  return (
 <div className="bg-card backdrop-blur-sm rounded-2xl p-8 shadow-xl border border-primary/15">
 <div className="text-center mb-8">
 <h3 className="text-2xl font-bold text-foreground mb-4">
          See Our AI in Action
        </h3>
 <p className="text-muted-foreground">
          Watch how our AI transforms the recruitment process
        </p>
      </div>

 <div className="aspect-video bg-gradient-to-br from-primary/10 to-primary/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
 <div className="text-center">
 <div className="w-20 h-20 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center mb-4 mx-auto shadow-lg shadow-primary/20">
 <Play className="w-8 h-8 text-white ml-1" />
          </div>
 <p className="text-muted-foreground mb-4">Demo Video Coming Soon</p>
          <Button
            onClick={onContactClick}
 className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 text-white shadow-lg shadow-primary/20"
          >
            Request Demo
          </Button>
        </div>
      </div>
    </div>
  )
}
