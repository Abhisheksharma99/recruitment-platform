'use client'

import React from 'react'
import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

export const PrivacyPolicy: React.FC = () => {
  const router = useRouter()

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 transition-colors mb-4"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>Back</span>
      </button>
      <div className="text-center space-y-4">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-gray-100">Privacy Policy</h1>
        <p className="text-gray-600 dark:text-gray-300">Last updated: January 2024</p>
      </div>

      <div className="space-y-6 text-gray-700 dark:text-gray-300 leading-relaxed">
        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">1. Information We Collect</h2>
          <div className="space-y-3">
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Personal Information</h3>
            <p>We collect information you provide directly to us, including:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Name, email address, and contact information</li>
              <li>Company name, industry, and business details</li>
              <li>Resume data, job applications, and profile information</li>
              <li>Communication preferences and account settings</li>
            </ul>
          </div>
          
          <div className="space-y-3 mt-4">
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Usage Information</h3>
            <p>We automatically collect certain information about your use of our services:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Log data, IP addresses, and device information</li>
              <li>Usage patterns and feature interactions</li>
              <li>Performance metrics and error reports</li>
            </ul>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">2. How We Use Your Information</h2>
          <p>We use the information we collect to:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Provide, maintain, and improve our recruitment platform services</li>
            <li>Process job applications and facilitate hiring processes</li>
            <li>Send important notices about your account and our services</li>
            <li>Provide customer support and respond to your inquiries</li>
            <li>Analyze usage trends to enhance user experience</li>
            <li>Ensure the security and integrity of our platform</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">3. Information Sharing and Disclosure</h2>
          <p>We do not sell, trade, or rent your personal information to third parties. We may share your information only in the following circumstances:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>With your consent:</strong> When you explicitly authorize us to share information</li>
            <li><strong>Service providers:</strong> With trusted third-party services that help us operate our platform</li>
            <li><strong>Legal requirements:</strong> When required by law or to protect our rights and safety</li>
            <li><strong>Business transfers:</strong> In connection with mergers, acquisitions, or asset sales</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">4. Data Security</h2>
          <p>We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. These measures include:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Encryption of data in transit and at rest</li>
            <li>Regular security assessments and monitoring</li>
            <li>Access controls and authentication mechanisms</li>
            <li>Employee training on data protection practices</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">5. Your Rights and Choices</h2>
          <p>Depending on your location, you may have the following rights regarding your personal information:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li><strong>Access:</strong> Request a copy of your personal information</li>
            <li><strong>Correction:</strong> Request correction of inaccurate information</li>
            <li><strong>Deletion:</strong> Request deletion of your personal information</li>
            <li><strong>Portability:</strong> Request your data in a portable format</li>
            <li><strong>Objection:</strong> Object to certain processing of your information</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">6. Data Retention</h2>
          <p>We retain your personal information for as long as necessary to provide our services and fulfill the purposes described in this privacy policy. We may retain certain information for longer periods when required by law or for legitimate business purposes.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">7. International Data Transfers</h2>
          <p>Your information may be transferred to and processed in countries other than your own. We ensure appropriate safeguards are in place to protect your information in accordance with this privacy policy and applicable data protection laws.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">8. Children's Privacy</h2>
          <p>Our services are not intended for individuals under the age of 16. We do not knowingly collect personal information from children under 16. If we become aware that we have collected information from a child under 16, we will delete such information.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">9. Changes to This Privacy Policy</h2>
          <p>We may update this privacy policy from time to time. We will notify you of any changes by posting the new privacy policy on this page and updating the "Last updated" date. We encourage you to review this privacy policy periodically.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">10. Contact Us</h2>
          <p>If you have any questions about this privacy policy or our privacy practices, please contact us at:</p>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mt-4">
            <p><strong>Email:</strong> privacy@neocodehub.com</p>
            <p><strong>Address:</strong> [Your Company Address]</p>
          </div>
        </section>
      </div>
    </div>
  )
}

export default PrivacyPolicy