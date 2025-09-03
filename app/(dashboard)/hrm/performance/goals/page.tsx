import { Metadata } from 'next'
import GoalsPage from '@/components/hrm/goals-page'

export const metadata: Metadata = {
  title: 'Performance Goals - HRM',
  description: 'Set, track, and achieve SMART performance objectives',
}

export default function HRMPerformanceGoalsPage() {
  return <GoalsPage />
}