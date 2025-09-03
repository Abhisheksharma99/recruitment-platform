import { Metadata } from 'next'
import ReviewsPage from '@/components/hrm/reviews-page'

export const metadata: Metadata = {
  title: 'Performance Reviews - HRM',
  description: 'Conduct comprehensive performance evaluations and feedback sessions',
}

export default function HRMPerformanceReviewsPage() {
  return <ReviewsPage />
}