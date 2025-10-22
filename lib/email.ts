// lib/email.ts - Email service with ZeptoMail integration
import crypto from 'crypto'

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
}

interface VerificationEmailOptions {
  to: string
  name: string
  verificationToken: string
  companyName: string
}

interface WelcomeEmailOptions {
  to: string
  name: string
  companyName: string
  loginUrl: string
}

// List of common temporary email domains to block
const TEMP_EMAIL_DOMAINS = [
  '10minutemail.com', '10minutemail.net', '10minutemail.org',
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'guerrillamail.biz',
  'mailinator.com', 'maildrop.cc', 'tempmail.org', 'temp-mail.org',
  'throwaway.email', 'getnada.com', 'yopmail.com', 'mohmal.com',
  'sharklasers.com', 'grr.la', 'guerrillamailblock.com', 'pokemail.net',
  'spam4.me', 'bccto.me', 'chacuo.net', 'dispostable.com',
  'disposemail.com', 'fakeinbox.com', 'mailtemp.info', 'trashmail.com',
  'tempinbox.com', 'tempail.com', 'tempr.email', 'burnermail.io',
  '33mail.com', 'addie.email', 'anonymousmail.org', 'deadaddress.com',
  'emailsensei.com', 'emailxfer.com', 'emz.net', 'fakemail.net',
  'filzmail.com', 'getairmail.com', 'harakirimail.com', 'hide.biz.st',
  'jetable.org', 'junk1e.com', 'kuku.lu', 'kurzepost.de',
  'link2mail.net', 'lr78.com', 'mail.by', 'mailcatch.com',
  'maileater.com', 'mailexpire.com', 'mailin8r.com', 'mailmoat.com',
  'mailnull.com', 'mailzilla.com', 'mbx.cc', 'mintemail.com',
  'mytrashmail.com', 'no-spam.ws', 'noclickemail.com', 'nogmailspam.info',
  'nomail.xl.cx', 'notmailinator.com', 'oneoffmail.com', 'onewaymail.com',
  'pookmail.com', 'quickinbox.com', 'rcpt.at', 'recode.me',
  'recursor.net', 'regbypass.com', 'rmqkr.net', 'safe-mail.net',
  'selfdestructingmail.com', 'sendspamhere.com', 'shitmail.me', 'smellfear.com',
  'snakemail.com', 'sneakemail.com', 'sofort-mail.de', 'solvemail.info',
  'spambog.com', 'spambog.de', 'spambog.ru', 'spambox.us',
  'spamcannon.com', 'spamcannon.net', 'spamfree24.com', 'spamfree24.de',
  'spamfree24.eu', 'spamgourmet.com', 'spamgourmet.net', 'spamgourmet.org',
  'spamhole.com', 'spamify.com', 'spamthisplease.com', 'spamtroll.net',
  'speed.1s.fr', 'super-auswahl.de', 'supergreatmail.com', 'supermailer.jp',
  'superrito.com', 'tagyourself.com', 'tempemail.com', 'tempinbox.co.uk',
  'tempymail.com', 'thankyou2010.com', 'thecloudindex.com', 'toomail.biz',
  'turual.com', 'twinmail.de', 'upliftnow.com', 'venompen.com',
  'veryrealemail.com', 'vpn.st', 'vsimcard.com', 'wegwerfmail.de',
  'wegwerfmail.net', 'wegwerfmail.org', 'wh4f.org', 'whyspam.me',
  'willselfdestruct.com', 'xoxy.net', 'zoemail.org'
]

// Additional patterns for temporary emails
const TEMP_EMAIL_PATTERNS = [
  /^.*@.*\.tk$/i,           // .tk domains are often temporary
  /^.*@.*\.cf$/i,           // .cf domains are often temporary
  /^.*@.*\.ml$/i,           // .ml domains are often temporary
  /^.*@.*\.ga$/i,           // .ga domains are often temporary
  /^.*@.*\.gq$/i,           // .gq domains are often temporary
  /^\d+min.*@/i,            // emails starting with numbers and "min"
  /^temp.*@/i,              // emails starting with "temp"
  /^throw.*@/i,             // emails starting with "throw"
  /^trash.*@/i,             // emails starting with "trash"
  /^fake.*@/i,              // emails starting with "fake"
  /^spam.*@/i,              // emails starting with "spam"
]

export class EmailService {
  private static apiUrl = 'https://api.zeptomail.in/v1.1/email'
  private static apiKey = process.env.ZEPTOMAIL_API_KEY
  private static fromEmail = process.env.ZEPTOMAIL_FROM_EMAIL || 'noreply@nchrecruitpro.com'
  private static fromName = process.env.ZEPTOMAIL_FROM_NAME || 'NCHRecruitPro'

  /**
   * Check if an email domain is from a temporary email service
   */
  static isTemporaryEmail(email: string): boolean {
    if (!email || typeof email !== 'string') return true
    
    const normalizedEmail = email.toLowerCase().trim()
    const domain = normalizedEmail.split('@')[1]
    
    if (!domain) return true
    
    // Check against known temporary domains
    if (TEMP_EMAIL_DOMAINS.includes(domain)) {
      console.log(`🚫 Blocked temporary email domain: ${domain}`)
      return true
    }
    
    // Check against patterns
    for (const pattern of TEMP_EMAIL_PATTERNS) {
      if (pattern.test(normalizedEmail)) {
        console.log(`🚫 Blocked temporary email pattern: ${normalizedEmail}`)
        return true
      }
    }
    
    return false
  }

  /**
   * Validate email format and check for temporary emails
   */
  static validateEmail(email: string): { isValid: boolean; error?: string } {
    if (!email || typeof email !== 'string') {
      return { isValid: false, error: 'Email is required' }
    }
    
    const normalizedEmail = email.toLowerCase().trim()
    
    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(normalizedEmail)) {
      return { isValid: false, error: 'Invalid email format' }
    }
    
    // Check for temporary email
    if (this.isTemporaryEmail(normalizedEmail)) {
      return { 
        isValid: false, 
        error: 'Temporary email addresses are not allowed. Please use a permanent email address.' 
      }
    }
    
    // Check for suspicious patterns
    if (normalizedEmail.includes('+') && normalizedEmail.split('+').length > 2) {
      return { 
        isValid: false, 
        error: 'Email format not supported. Please use a standard email address.' 
      }
    }
    
    return { isValid: true }
  }

  /**
   * Send email using ZeptoMail API
   */
  static async sendEmail(options: EmailOptions): Promise<boolean> {
    try {
      if (!this.apiKey) {
        console.error('❌ ZeptoMail API key not configured')
        return false
      }

      const payload = {
        from: {
          address: this.fromEmail,
          name: this.fromName
        },
        to: [
          {
            email_address: {
              address: options.to,
              name: options.to.split('@')[0]
            }
          }
        ],
        subject: options.subject,
        htmlbody: options.html,
        textbody: options.text || this.stripHtml(options.html)
      }

      console.log(`📧 Sending email to: ${options.to}`)
      console.log(`📧 Subject: ${options.subject}`)

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Zoho-enczapikey ${this.apiKey}`
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.text()
        console.error('❌ ZeptoMail API error:', errorData)
        return false
      }

      const result = await response.json()
      console.log('✅ Email sent successfully:', result)
      return true

    } catch (error) {
      console.error('❌ Email sending failed:', error)
      return false
    }
  }

  /**
   * Generate a secure verification token
   */
  static generateVerificationToken(): string {
    return crypto.randomBytes(32).toString('hex')
  }

  /**
   * Send email verification email
   */
  static async sendVerificationEmail(options: VerificationEmailOptions): Promise<boolean> {
    const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'}/verify-email?token=${options.verificationToken}&email=${encodeURIComponent(options.to)}`

    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify Your Email - NCHRecruitPro</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f4f4f5;">
          <tr>
            <td style="padding: 40px 20px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">

                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #3B82F6 0%, #6366F1 100%); padding: 40px 30px; text-align: center; border-radius: 12px 12px 0 0;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                      🚀 Welcome to NCHRecruitPro!
                    </h1>
                    <p style="margin: 12px 0 0 0; color: rgba(255, 255, 255, 0.95); font-size: 16px; font-weight: 400;">
                      Start your 14-day free trial today
                    </p>
                  </td>
                </tr>

                <!-- Content -->
                <tr>
                  <td style="padding: 40px 30px;">
                    <h2 style="margin: 0 0 16px 0; color: #18181b; font-size: 24px; font-weight: 600;">
                      Hi ${options.name}! 👋
                    </h2>
                    <p style="margin: 0 0 24px 0; color: #52525b; font-size: 16px; line-height: 1.6;">
                      Welcome to <strong style="color: #18181b;">${options.companyName}</strong>'s recruitment journey! We're excited to help you transform your hiring process with AI-powered tools.
                    </p>

                    <p style="margin: 0 0 32px 0; color: #52525b; font-size: 16px; line-height: 1.6;">
                      To activate your free trial and access all features, please verify your email address:
                    </p>

                    <!-- CTA Button -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                      <tr>
                        <td style="text-align: center; padding: 0 0 32px 0;">
                          <a href="${verificationUrl}" style="display: inline-block; background: linear-gradient(135deg, #3B82F6 0%, #6366F1 100%); color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 16px 40px; border-radius: 8px; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);">
                            ✅ Verify Email Address
                          </a>
                        </td>
                      </tr>
                    </table>

                    <!-- Security Notice -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 0 0 32px 0;">
                      <tr>
                        <td style="background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 16px 20px; border-radius: 6px;">
                          <p style="margin: 0; color: #78350f; font-size: 14px; line-height: 1.5;">
                            <strong style="font-weight: 600;">🔒 Security Notice:</strong> This verification link expires in 24 hours. If you didn't create this account, please ignore this email.
                          </p>
                        </td>
                      </tr>
                    </table>

                    <!-- Features List -->
                    <p style="margin: 0 0 16px 0; color: #18181b; font-size: 16px; font-weight: 600;">
                      Once verified, you'll unlock:
                    </p>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 0 0 32px 0;">
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #22c55e; font-size: 16px; margin-right: 8px;">✓</span>
                          <span style="color: #52525b; font-size: 15px;">AI-powered resume matching & scoring</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #22c55e; font-size: 16px; margin-right: 8px;">✓</span>
                          <span style="color: #52525b; font-size: 15px;">Advanced analytics dashboard</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #22c55e; font-size: 16px; margin-right: 8px;">✓</span>
                          <span style="color: #52525b; font-size: 15px;">Smart interview scheduling</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #22c55e; font-size: 16px; margin-right: 8px;">✓</span>
                          <span style="color: #52525b; font-size: 15px;">Team collaboration tools</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 0;">
                          <span style="color: #22c55e; font-size: 16px; margin-right: 8px;">✓</span>
                          <span style="color: #52525b; font-size: 15px;">Culture fit scoring & bias detection</span>
                        </td>
                      </tr>
                    </table>

                    <!-- Alternative Link -->
                    <p style="margin: 0 0 12px 0; color: #71717a; font-size: 14px;">
                      If the button doesn't work, copy and paste this link:
                    </p>
                    <p style="margin: 0 0 32px 0; padding: 12px 16px; background-color: #f4f4f5; border-radius: 6px; word-break: break-all; font-family: 'Courier New', monospace; font-size: 13px; color: #3B82F6;">
                      ${verificationUrl}
                    </p>

                    <!-- Support -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #e4e4e7; padding-top: 24px;">
                      <tr>
                        <td>
                          <p style="margin: 0; color: #52525b; font-size: 14px; line-height: 1.6;">
                            <strong style="color: #18181b;">Need help?</strong> Our support team is ready to assist you at
                            <a href="mailto:support@nchrecruitpro.com" style="color: #3B82F6; text-decoration: none;">support@nchrecruitpro.com</a>
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="background-color: #fafafa; padding: 30px; text-align: center; border-radius: 0 0 12px 12px;">
                    <p style="margin: 0 0 8px 0; color: #71717a; font-size: 13px;">
                      © 2024 NCHRecruitPro. All rights reserved.
                    </p>
                    <p style="margin: 0; color: #a1a1aa; font-size: 12px;">
                      AI-Powered Recruitment Platform
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `

    const text = `
Welcome to NCHRecruitPro!

Hi ${options.name},

Thank you for starting your free trial with ${options.companyName}.

To activate your account and access all features, please verify your email address by visiting:
${verificationUrl}

This link will expire in 24 hours for security reasons.

Once verified, you'll unlock:
✓ AI-powered resume matching & scoring
✓ Advanced analytics dashboard
✓ Smart interview scheduling
✓ Team collaboration tools
✓ Culture fit scoring & bias detection

Need help? Contact us at support@nchrecruitpro.com

© 2024 NCHRecruitPro - AI-Powered Recruitment Platform
    `

    return this.sendEmail({
      to: options.to,
      subject: `🚀 Verify your email to activate your NCHRecruitPro free trial`,
      html,
      text
    })
  }

  /**
   * Send test assignment notification to candidate
   */
  static async sendTestAssignmentNotification(params: {
    candidateEmail: string
    candidateName: string
    testLink: string
    jobTitle: string
    assignedBy: string
    duration: number
    expiresAt: string
    testType: string
    difficulty: string
    questionCount: number
    instructions: string
  }): Promise<boolean> {
    try {
      console.log(`📧 Sending test assignment email to ${params.candidateEmail}`)

      const expiryDate = new Date(params.expiresAt).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })

      const testTypeDisplay = params.testType === 'mcq' ? 'Multiple Choice Questions' : 
                             params.testType === 'coding' ? 'Coding Challenge' : 
                             'Mixed Assessment'

      const difficultyDisplay = params.difficulty.charAt(0).toUpperCase() + params.difficulty.slice(1)

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Test Assignment - ${params.jobTitle}</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 28px;">🎯 Assessment Assigned</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">You have been invited to complete a technical assessment</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
            <div style="background: white; padding: 25px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
              <h2 style="color: #333; margin-top: 0;">Hello ${params.candidateName}! 👋</h2>
              
              <p style="margin-bottom: 20px;">
                You have been assigned a technical assessment for the <strong>${params.jobTitle}</strong> position by ${params.assignedBy}.
              </p>

              <div style="background: #e3f2fd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2196f3;">
                <h3 style="margin: 0 0 15px 0; color: #1976d2;">📋 Assessment Details</h3>
                <ul style="margin: 0; padding-left: 20px;">
                  <li><strong>Type:</strong> ${testTypeDisplay}</li>
                  <li><strong>Difficulty Level:</strong> ${difficultyDisplay}</li>
                  <li><strong>Questions:</strong> ${params.questionCount} questions</li>
                  <li><strong>Duration:</strong> ${params.duration} minutes</li>
                  <li><strong>Expires:</strong> ${expiryDate}</li>
                </ul>
              </div>

              <div style="background: #fff3e0; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ff9800;">
                <h3 style="margin: 0 0 15px 0; color: #f57c00;">💡 Instructions</h3>
                <p style="margin: 0;">${params.instructions}</p>
              </div>

              <div style="background: #e8f5e8; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4caf50;">
                <h3 style="margin: 0 0 15px 0; color: #388e3c;">✅ Before You Start</h3>
                <ul style="margin: 0; padding-left: 20px;">
                  <li>Ensure you have a stable internet connection</li>
                  <li>Use a computer or laptop (mobile not recommended)</li>
                  <li>Find a quiet environment free from distractions</li>
                  <li>Have your development tools ready (for coding questions)</li>
                  <li>Complete the assessment in one sitting</li>
                </ul>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${params.testLink}" 
                   style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                          color: white; 
                          padding: 15px 30px; 
                          text-decoration: none; 
                          border-radius: 8px; 
                          display: inline-block; 
                          font-weight: bold; 
                          font-size: 16px; 
                          box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4);
                          transition: transform 0.2s;">
                  🚀 Start Assessment
                </a>
              </div>

              <div style="border-top: 1px solid #eee; padding-top: 20px; margin-top: 20px; color: #666; font-size: 14px;">
                <p><strong>Need Help?</strong></p>
                <p>If you encounter any technical issues or have questions about the assessment, please contact us immediately.</p>
                
                <p style="margin-top: 15px;">
                  <strong>Assessment Link:</strong><br>
                  <a href="${params.testLink}" style="color: #667eea; word-break: break-all;">${params.testLink}</a>
                </p>
                
                <p style="color: #999; font-size: 12px; margin-top: 20px;">
                  This assessment link is unique to you and expires on ${expiryDate}. Please do not share this link with others.
                </p>
              </div>
            </div>
            
            <div style="text-align: center; margin-top: 20px; color: #666; font-size: 12px;">
              <p>This email was sent by NCH RecruitPro. If you received this in error, please ignore this email.</p>
            </div>
          </div>
        </body>
        </html>
      `

      const textContent = `
        Assessment Assigned - ${params.jobTitle}

        Hello ${params.candidateName}!

        You have been assigned a technical assessment for the ${params.jobTitle} position by ${params.assignedBy}.

        Assessment Details:
        - Type: ${testTypeDisplay}
        - Difficulty Level: ${difficultyDisplay}
        - Questions: ${params.questionCount} questions
        - Duration: ${params.duration} minutes
        - Expires: ${expiryDate}

        Instructions:
        ${params.instructions}

        Before You Start:
        - Ensure you have a stable internet connection
        - Use a computer or laptop (mobile not recommended)
        - Find a quiet environment free from distractions
        - Have your development tools ready (for coding questions)
        - Complete the assessment in one sitting

        Start Assessment: ${params.testLink}

        This assessment link is unique to you and expires on ${expiryDate}. Please do not share this link with others.

        Need help? Contact us if you encounter any technical issues.

        Best regards,
        NCH RecruitPro Team
      `

      const emailData = {
        from: {
          email: process.env.ZEPTOMAIL_FROM_EMAIL!,
          name: process.env.ZEPTOMAIL_FROM_NAME!
        },
        to: [{
          email: params.candidateEmail,
          name: params.candidateName
        }],
        subject: `🎯 Technical Assessment: ${params.jobTitle} Position`,
        htmlbody: htmlContent,
        textbody: textContent
      }

      const response = await fetch('https://api.zeptomail.com/v1.1/email', {
        method: 'POST',
        headers: {
          'Authorization': `Zoho-enczapikey ${process.env.ZEPTOMAIL_API_KEY}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(emailData),
        signal: AbortSignal.timeout(30000) // 30 second timeout
      })

      if (response.ok) {
        console.log(`✅ Test assignment email sent successfully to ${params.candidateEmail}`)
        return true
      } else {
        const errorData = await response.text()
        console.error(`❌ ZeptoMail API error:`, errorData)
        return false
      }
    } catch (error) {
      console.error(`❌ Error sending test assignment email:`, error)
      
      // Fallback: Log email details for testing purposes
      console.log(`📧 FALLBACK EMAIL LOG for ${params.candidateEmail}:`)
      console.log(`📧 Subject: 🎯 Technical Assessment: ${params.jobTitle} Position`)
      console.log(`📧 Test Link: ${params.testLink}`)
      console.log(`📧 Candidate: ${params.candidateName}`)
      console.log(`📧 Assigned By: ${params.assignedByName}`)
      console.log(`📧 Instructions: ${params.instructions || 'Standard test instructions apply.'}`)
      console.log(`📧 Note: Email would be sent to ${params.candidateEmail} in production`)
      
      return false
    }
  }

  /**
   * Send welcome email after successful verification
   */
  static async sendWelcomeEmail(options: WelcomeEmailOptions): Promise<boolean> {
    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to NCHRecruitPro!</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #10B981, #3B82F6); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .feature-box { background: white; border: 2px solid #E5E7EB; border-radius: 8px; padding: 20px; margin: 15px 0; }
          .credentials-box { background: #FEF3C7; border: 2px solid #F59E0B; border-radius: 8px; padding: 20px; margin: 15px 0; }
          .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 Welcome to NCHRecruitPro!</h1>
            <p>Your account is now active and ready to use</p>
          </div>
          <div class="content">
            <h2>Hi ${options.name}!</h2>
            <p>Congratulations! Your email has been verified and your <strong>${options.companyName}</strong> account is now active with a <strong>14-day free trial</strong>.</p>

            <div class="credentials-box">
              <h3>🔐 Your Account Details</h3>
              <p><strong>Email:</strong> ${options.to}</p>
              <p><strong>Login URL:</strong> <a href="${options.loginUrl}">${options.loginUrl}</a></p>
              <p><strong>Trial Period:</strong> 14 days (full access to all features)</p>
              <p><strong>Account Type:</strong> Admin (full access to manage your company's recruitment)</p>
            </div>

            <div style="text-align: center;">
              <a href="${options.loginUrl}" class="button">🚀 Access Your Dashboard</a>
            </div>

            <div class="feature-box">
              <h3>🚀 Quick Start Guide</h3>
              <ol>
                <li><strong>Log in to your dashboard</strong> - Use your email and the password you created during registration</li>
                <li><strong>Complete your profile</strong> - Add company details and preferences</li>
                <li><strong>Post your first job</strong> - Use our AI-powered job description generator</li>
                <li><strong>Upload candidate resumes</strong> - Try our bulk upload feature</li>
                <li><strong>Experience AI matching</strong> - See how our AI ranks candidates</li>
                <li><strong>Schedule interviews</strong> - Use our smart scheduling system</li>
              </ol>
            </div>

            <div class="feature-box">
              <h3>🎯 Your Free Trial Includes (All Features):</h3>
              <ul>
                <li>✅ Up to 10 active job postings</li>
                <li>✅ Manage up to 100 candidates</li>
                <li>✅ 5 team members with collaboration tools</li>
                <li>✅ AI resume matching and scoring</li>
                <li>✅ Advanced analytics dashboard</li>
                <li>✅ Smart interview scheduling</li>
                <li>✅ Automated candidate screening</li>
                <li>✅ Culture fit analysis</li>
                <li>✅ Performance tracking & reports</li>
                <li>✅ Email & chat support</li>
              </ul>
            </div>

            <div class="feature-box">
              <h3>📱 Application Access</h3>
              <p><strong>Web Application:</strong> <a href="${options.loginUrl}">${options.loginUrl}</a></p>
              <p>Access your recruitment platform from any device with a modern web browser.</p>
              <p><strong>Support Email:</strong> <a href="mailto:support@nchrecruitpro.com">support@nchrecruitpro.com</a></p>
              <p>We're here to help Monday-Friday, 9 AM - 6 PM EST.</p>
            </div>

            <p><strong>Need help getting started?</strong></p>
            <ul>
              <li>📖 Check our <a href="${process.env.NEXT_PUBLIC_APP_URL}/help">Help Center</a></li>
              <li>📧 Email us at <a href="mailto:support@nchrecruitpro.com">support@nchrecruitpro.com</a></li>
              <li>💬 Live chat available in your dashboard</li>
              <li>📞 Schedule a demo call with our team</li>
            </ul>

            <p>We're excited to help you transform your recruitment process!</p>

            <p>Best regards,<br>The NCHRecruitPro Team</p>
          </div>
          <div class="footer">
            <p>© 2024 NCHRecruitPro. All rights reserved.</p>
            <p>AI-Powered Recruitment Platform</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
      Welcome to NCHRecruitPro!

      Hi ${options.name},

      Congratulations! Your email has been verified and your ${options.companyName} account is now active with a 14-day free trial.

      YOUR ACCOUNT DETAILS:
      - Email: ${options.to}
      - Login URL: ${options.loginUrl}
      - Trial Period: 14 days (full access to all features)
      - Account Type: Admin

      Access your dashboard: ${options.loginUrl}

      QUICK START:
      1. Log in to your dashboard
      2. Complete your profile
      3. Post your first job
      4. Upload candidate resumes
      5. Experience AI matching
      6. Schedule interviews

      YOUR FREE TRIAL INCLUDES:
      - Up to 10 active job postings
      - Manage up to 100 candidates
      - 5 team members with collaboration tools
      - AI resume matching and scoring
      - Advanced analytics dashboard
      - Smart interview scheduling
      - Automated candidate screening
      - Culture fit analysis
      - Performance tracking & reports
      - Email & chat support

      Need help? Contact us at support@nchrecruitpro.com

      Best regards,
      The NCHRecruitPro Team

      © 2024 NCHRecruitPro - AI-Powered Recruitment Platform
    `

    return this.sendEmail({
      to: options.to,
      subject: `🎉 Welcome to NCHRecruitPro! Your account is ready`,
      html,
      text
    })
  }

  /**
   * Strip HTML tags for text version
   */
  private static stripHtml(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim()
  }
}