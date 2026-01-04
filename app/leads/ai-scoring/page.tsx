'use client'

import dynamic from 'next/dynamic'
import { Loader2 } from 'lucide-react'

const AIScoringContent = dynamic(() => import('./ai-scoring-content'), {
  loading: () => (
    <div className="flex h-[50vh] w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  ),
  ssr: false
})

export default function AILeadScoringPage() {
  return <AIScoringContent />
}