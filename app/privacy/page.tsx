import { Metadata } from 'next'
import PrivacyPolicy from '@/components/legal/privacy-policy'

export const metadata: Metadata = {
  title: 'Privacy Policy - NCH RecruitPro',
  description: 'Privacy Policy for NCH RecruitPro recruitment platform. Learn how we collect, use, and protect your personal information.',
}

export default function PrivacyPage() {
  return <PrivacyPolicy />
}