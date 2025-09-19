import { Metadata } from 'next'
import TermsOfService from '@/components/legal/terms-of-service'

export const metadata: Metadata = {
  title: 'Terms of Service - NCH RecruitPro',
  description: 'Terms of Service for NCH RecruitPro recruitment platform. Read our terms and conditions for using our HRM+ATS services.',
}

export default function TermsPage() {
  return <TermsOfService />
}