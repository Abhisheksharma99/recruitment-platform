// lib/email-notifications.ts - Email Notification Service for Token Management
import { TokenPlan, UpgradeRequest, TokenPurchaseRequest } from './token-manager'

interface EmailConfig {
  apiKey: string
  fromEmail: string
  ownerEmail: string
}

export class EmailNotificationService {
  private config: EmailConfig

  constructor() {
    this.config = {
      apiKey: process.env.ZEPTOMAIL_API_KEY || '',
      fromEmail: process.env.ZEPTOMAIL_FROM_EMAIL || 'noreply@neocodehub.com',
      ownerEmail: process.env.OWNER_EMAIL || 'abhisheksharma999r@gmail.com'
    }
  }

  /**
   * Send upgrade request notification to owner
   */
  async sendUpgradeRequestNotification(
    request: UpgradeRequest,
    plan: TokenPlan
  ): Promise<boolean> {
    try {
      const emailBody = this.generateUpgradeRequestEmail(request, plan)

      const response = await fetch('https://api.zeptomail.in/v1.1/email', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Zoho-enczapikey ${this.config.apiKey}`
        },
        body: JSON.stringify({
          from: {
            address: this.config.fromEmail,
            name: 'NeoCodeHub - Token Management'
          },
          to: [
            {
              email_address: {
                address: this.config.ownerEmail,
                name: 'Abhishek Sharma'
              }
            }
          ],
          subject: `🚀 Plan Upgrade Request - ${plan.name}`,
          htmlbody: emailBody.html,
          textbody: emailBody.text
        })
      })

      if (response.ok) {
        console.log(`📧 Upgrade request email sent for tenant: ${request.tenantId}`)
        return true
      } else {
        const error = await response.text()
        console.error('Failed to send upgrade email:', error)
        return false
      }
    } catch (error) {
      console.error('Error sending upgrade notification:', error)
      return false
    }
  }

  /**
   * Send token purchase request notification to owner
   */
  async sendTokenPurchaseNotification(
    request: TokenPurchaseRequest
  ): Promise<boolean> {
    try {
      const emailBody = this.generateTokenPurchaseEmail(request)

      const response = await fetch('https://api.zeptomail.in/v1.1/email', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Zoho-enczapikey ${this.config.apiKey}`
        },
        body: JSON.stringify({
          from: {
            address: this.config.fromEmail,
            name: 'NeoCodeHub - Token Management'
          },
          to: [
            {
              email_address: {
                address: this.config.ownerEmail,
                name: 'Abhishek Sharma'
              }
            }
          ],
          subject: `💰 Custom Token Purchase Request - ₹${request.totalCost}`,
          htmlbody: emailBody.html,
          textbody: emailBody.text
        })
      })

      if (response.ok) {
        console.log(`📧 Token purchase email sent for tenant: ${request.tenantId}`)
        return true
      } else {
        const error = await response.text()
        console.error('Failed to send token purchase email:', error)
        return false
      }
    } catch (error) {
      console.error('Error sending token purchase notification:', error)
      return false
    }
  }

  /**
   * Send confirmation email to user
   */
  async sendUserConfirmationEmail(
    userEmail: string,
    userName: string,
    type: 'upgrade' | 'token_purchase',
    details: any
  ): Promise<boolean> {
    try {
      const emailBody = this.generateUserConfirmationEmail(userName, type, details)

      const response = await fetch('https://api.zeptomail.in/v1.1/email', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': `Zoho-enczapikey ${this.config.apiKey}`
        },
        body: JSON.stringify({
          from: {
            address: this.config.fromEmail,
            name: 'NeoCodeHub Support'
          },
          to: [
            {
              email_address: {
                address: userEmail,
                name: userName
              }
            }
          ],
          subject: type === 'upgrade'
            ? '✅ Upgrade Request Received'
            : '✅ Token Purchase Request Received',
          htmlbody: emailBody.html,
          textbody: emailBody.text
        })
      })

      if (response.ok) {
        console.log(`📧 Confirmation email sent to user: ${userEmail}`)
        return true
      } else {
        const error = await response.text()
        console.error('Failed to send user confirmation email:', error)
        return false
      }
    } catch (error) {
      console.error('Error sending user confirmation:', error)
      return false
    }
  }

  /**
   * Generate upgrade request email content
   */
  private generateUpgradeRequestEmail(request: UpgradeRequest, plan: TokenPlan) {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
          .details { background: #fff; border: 1px solid #e9ecef; padding: 20px; border-radius: 8px; }
          .footer { margin-top: 20px; font-size: 12px; color: #666; }
          .highlight { background: #fff3cd; padding: 10px; border-radius: 4px; margin: 10px 0; }
          .price { font-size: 24px; font-weight: bold; color: #28a745; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>🚀 Plan Upgrade Request</h2>
            <p>A user has requested to upgrade their plan on NeoCodeHub.</p>
          </div>

          <div class="details">
            <h3>Request Details</h3>
            <p><strong>User:</strong> ${request.userName} (${request.userEmail})</p>
            <p><strong>Tenant ID:</strong> ${request.tenantId}</p>
            <p><strong>User ID:</strong> ${request.userId}</p>
            <p><strong>Request Date:</strong> ${new Date(request.requestDate).toLocaleString()}</p>

            <div class="highlight">
              <h4>Requested Plan: ${plan.name}</h4>
              <p class="price">₹${plan.price}/month</p>
              <p><strong>Monthly Tokens:</strong> ${(plan.monthlyLimit / 1000).toLocaleString()}K</p>
              <p><strong>Features:</strong></p>
              <ul>
                ${plan.features.map(feature => `<li>${feature}</li>`).join('')}
              </ul>
            </div>

            <p><strong>Current Usage:</strong> ${request.currentUsage.toLocaleString()} tokens this month</p>
          </div>

          <div class="footer">
            <p>This is an automated notification from NeoCodeHub Token Management System.</p>
            <p>Please process this request and contact the user for payment and activation.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Plan Upgrade Request - NeoCodeHub

User: ${request.userName} (${request.userEmail})
Tenant ID: ${request.tenantId}
User ID: ${request.userId}
Request Date: ${new Date(request.requestDate).toLocaleString()}

Requested Plan: ${plan.name}
Price: ₹${plan.price}/month
Monthly Tokens: ${(plan.monthlyLimit / 1000).toLocaleString()}K

Features:
${plan.features.map(feature => `- ${feature}`).join('\n')}

Current Usage: ${request.currentUsage.toLocaleString()} tokens this month

Please process this request and contact the user for payment and activation.
    `

    return { html, text }
  }

  /**
   * Generate token purchase request email content
   */
  private generateTokenPurchaseEmail(request: TokenPurchaseRequest) {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
          .details { background: #fff; border: 1px solid #e9ecef; padding: 20px; border-radius: 8px; }
          .footer { margin-top: 20px; font-size: 12px; color: #666; }
          .highlight { background: #d4edda; padding: 15px; border-radius: 4px; margin: 10px 0; }
          .price { font-size: 24px; font-weight: bold; color: #28a745; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>💰 Custom Token Purchase Request</h2>
            <p>A user has requested to purchase additional tokens.</p>
          </div>

          <div class="details">
            <h3>Purchase Details</h3>
            <p><strong>User:</strong> ${request.userName} (${request.userEmail})</p>
            <p><strong>Tenant ID:</strong> ${request.tenantId}</p>
            <p><strong>User ID:</strong> ${request.userId}</p>

            <div class="highlight">
              <h4>Token Purchase Request</h4>
              <p><strong>Tokens Requested:</strong> ${request.tokensRequested.toLocaleString()}</p>
              <p class="price">Total Cost: ₹${request.totalCost}</p>
              <p><strong>Rate:</strong> ₹6.25 per 1,000 tokens</p>
            </div>
          </div>

          <div class="footer">
            <p>This is an automated notification from NeoCodeHub Token Management System.</p>
            <p>Please contact the user with payment instructions and add tokens after payment confirmation.</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Custom Token Purchase Request - NeoCodeHub

User: ${request.userName} (${request.userEmail})
Tenant ID: ${request.tenantId}
User ID: ${request.userId}

Tokens Requested: ${request.tokensRequested.toLocaleString()}
Total Cost: ₹${request.totalCost}
Rate: ₹6.25 per 1,000 tokens

Please contact the user with payment instructions and add tokens after payment confirmation.
    `

    return { html, text }
  }

  /**
   * Generate user confirmation email content
   */
  private generateUserConfirmationEmail(userName: string, type: 'upgrade' | 'token_purchase', details: any) {
    const isUpgrade = type === 'upgrade'

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; text-align: center; }
          .content { background: #fff; border: 1px solid #e9ecef; padding: 20px; border-radius: 8px; }
          .footer { margin-top: 20px; font-size: 12px; color: #666; text-align: center; }
          .highlight { background: #d1ecf1; padding: 15px; border-radius: 4px; margin: 15px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h2>✅ Request Received</h2>
            <p>Thank you for your ${isUpgrade ? 'upgrade' : 'token purchase'} request!</p>
          </div>

          <div class="content">
            <p>Dear ${userName},</p>

            <p>We have successfully received your ${isUpgrade ? 'plan upgrade' : 'token purchase'} request.</p>

            <div class="highlight">
              <h4>What happens next?</h4>
              <ol>
                <li>Our team will review your request within 24 hours</li>
                <li>You'll receive payment instructions via email</li>
                <li>After payment confirmation, your ${isUpgrade ? 'plan will be upgraded' : 'tokens will be added'}</li>
                <li>You'll receive a confirmation email once activated</li>
              </ol>
            </div>

            <p><strong>Request Details:</strong></p>
            <ul>
              ${isUpgrade
                ? `<li>Requested Plan: ${details.planName}</li><li>Monthly Cost: ₹${details.price}</li>`
                : `<li>Tokens Requested: ${details.tokens?.toLocaleString()}</li><li>Total Cost: ₹${details.cost}</li>`
              }
            </ul>

            <p>If you have any questions, please don't hesitate to contact our support team.</p>
          </div>

          <div class="footer">
            <p>Thank you for choosing NeoCodeHub!</p>
            <p>Support: support@neocodehub.com | Website: neocodehub.com</p>
          </div>
        </div>
      </body>
      </html>
    `

    const text = `
Request Received - NeoCodeHub

Dear ${userName},

We have successfully received your ${isUpgrade ? 'plan upgrade' : 'token purchase'} request.

What happens next?
1. Our team will review your request within 24 hours
2. You'll receive payment instructions via email
3. After payment confirmation, your ${isUpgrade ? 'plan will be upgraded' : 'tokens will be added'}
4. You'll receive a confirmation email once activated

Request Details:
${isUpgrade
  ? `- Requested Plan: ${details.planName}\n- Monthly Cost: ₹${details.price}`
  : `- Tokens Requested: ${details.tokens?.toLocaleString()}\n- Total Cost: ₹${details.cost}`
}

If you have any questions, please contact our support team.

Thank you for choosing NeoCodeHub!
Support: support@neocodehub.com | Website: neocodehub.com
    `

    return { html, text }
  }
}

export default EmailNotificationService