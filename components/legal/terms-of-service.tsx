'use client'

import React from 'react'
import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

export const TermsOfService: React.FC = () => {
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
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-gray-100">Terms of Service</h1>
        <p className="text-gray-600 dark:text-gray-300">Last updated: January 2024</p>
      </div>

      <div className="space-y-6 text-gray-700 dark:text-gray-300 leading-relaxed">
        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">1. Acceptance of Terms</h2>
          <p>By accessing and using this recruitment platform service ("Service"), you accept and agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, you may not access or use our Service.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">2. Description of Service</h2>
          <p>Our Service provides a comprehensive Human Resource Management and Applicant Tracking System (HRM+ATS) platform that enables organizations to:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Manage recruitment processes and job postings</li>
            <li>Track and evaluate job applications</li>
            <li>Utilize AI-powered resume matching and analysis</li>
            <li>Manage employee data and organizational information</li>
            <li>Access analytics and reporting features</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">3. User Accounts and Registration</h2>
          <div className="space-y-3">
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Account Creation</h3>
            <p>To access our Service, you must create an account by providing accurate, complete, and up-to-date information. You are responsible for maintaining the confidentiality of your account credentials.</p>
            
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Free Trial</h3>
            <p>We offer a free trial period allowing you to evaluate our Service. The free trial includes:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Access to premium features</li>
              <li>Support for up to 5 users</li>
              <li>Up to 10 active job postings</li>
              <li>Management of up to 100 candidates</li>
            </ul>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">4. Acceptable Use Policy</h2>
          <p>You agree to use our Service only for lawful purposes and in accordance with these Terms. You agree not to:</p>
          <ul className="list-disc pl-6 space-y-1">
            <li>Upload, post, or transmit any unlawful, harmful, or inappropriate content</li>
            <li>Interfere with or disrupt the Service or servers connected to the Service</li>
            <li>Attempt to gain unauthorized access to any portion of the Service</li>
            <li>Use the Service to spam, harass, or send unsolicited communications</li>
            <li>Violate any applicable laws or regulations</li>
            <li>Infringe upon the intellectual property rights of others</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">5. Data and Privacy</h2>
          <p>Your privacy is important to us. Our collection, use, and protection of your personal information is governed by our Privacy Policy, which is incorporated into these Terms by reference.</p>
          <div className="bg-blue-50 dark:bg-blue-900/30 p-4 rounded-lg mt-4">
            <p><strong>Data Security:</strong> We implement industry-standard security measures to protect your data, including encryption, access controls, and regular security audits.</p>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">6. Intellectual Property Rights</h2>
          <div className="space-y-3">
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Our Rights</h3>
            <p>The Service and its original content, features, and functionality are owned by us and are protected by international copyright, trademark, patent, trade secret, and other intellectual property laws.</p>
            
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Your Content</h3>
            <p>You retain ownership of any content you upload to the Service. By uploading content, you grant us a non-exclusive, worldwide, royalty-free license to use, display, and distribute your content solely for the purpose of providing the Service.</p>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">7. Payment and Subscription Terms</h2>
          <div className="space-y-3">
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Free Trial</h3>
            <p>Your free trial will automatically expire after 14 days. To continue using the Service after your trial period, you must subscribe to a paid plan.</p>
            
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Billing</h3>
            <p>Subscription fees are billed in advance on a monthly or annual basis. All fees are non-refundable except as required by law or as specifically stated in these Terms.</p>
            
            <h3 className="text-xl font-medium text-gray-800 dark:text-gray-200">Cancellation</h3>
            <p>You may cancel your subscription at any time. Upon cancellation, your access to paid features will continue until the end of your current billing period.</p>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">8. Limitation of Liability</h2>
          <p>TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS OR REVENUES, WHETHER INCURRED DIRECTLY OR INDIRECTLY, OR ANY LOSS OF DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">9. Disclaimer of Warranties</h2>
          <p>THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING, BUT NOT LIMITED TO, IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">10. Termination</h2>
          <p>We may terminate or suspend your account and access to the Service immediately, without prior notice, if you breach these Terms. Upon termination, your right to use the Service will cease immediately.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">11. Governing Law</h2>
          <p>These Terms shall be governed by and construed in accordance with the laws of [Your Jurisdiction], without regard to its conflict of law provisions. Any disputes arising under these Terms shall be subject to the exclusive jurisdiction of the courts in [Your Jurisdiction].</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">12. Changes to Terms</h2>
          <p>We reserve the right to modify or replace these Terms at any time. If we make material changes, we will provide at least 30 days' notice before the new terms take effect. Your continued use of the Service after changes become effective constitutes acceptance of the revised Terms.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">13. Severability</h2>
          <p>If any provision of these Terms is held to be invalid or unenforceable by a court, the remaining provisions will remain in effect. This represents the entire agreement between us regarding the Service and supersedes any prior agreements.</p>
        </section>

        <section>
          <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-4">14. Contact Information</h2>
          <p>If you have any questions about these Terms of Service, please contact us at:</p>
          <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg mt-4">
            <p><strong>Email:</strong> support@neocodehub.com</p>
            <p><strong>Address:</strong> [Your Company Address]</p>
            <p><strong>Phone:</strong> [Your Phone Number]</p>
          </div>
        </section>
      </div>
    </div>
  )
}

export default TermsOfService