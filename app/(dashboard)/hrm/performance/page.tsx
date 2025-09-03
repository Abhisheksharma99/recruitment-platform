import { Metadata } from 'next'
import PerformanceDashboard from '@/components/hrm/performance-dashboard'

export const metadata: Metadata = {
  title: 'Performance Management - HRM',
  description: 'Track goals, conduct reviews, and drive employee development',
}

export default function HRMPerformancePage() {
  return <PerformanceDashboard />
}