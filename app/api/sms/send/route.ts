import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { executeQuery } from '@/lib/db'
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"
import { AIUsageLogger } from "@/lib/ai-usage-logger"

interface SMSRequest {
  to: string
  message: string
  leadId?: string
  campaignId?: string
  templateId?: string
}

interface SMSResponse {
  success: boolean
  messageId?: string
  status: 'sent' | 'failed' | 'pending'
  error?: string
  provider: string
  cost?: number
}

// SMS Provider Interface
interface SMSProvider {
  send(to: string, message: string): Promise<SMSResponse>
}

// Twilio SMS Provider
class TwilioSMSProvider implements SMSProvider {
  private accountSid: string
  private authToken: string
  private fromNumber: string

  constructor() {
    this.accountSid = process.env.TWILIO_ACCOUNT_SID || ''
    this.authToken = process.env.TWILIO_AUTH_TOKEN || ''
    this.fromNumber = process.env.TWILIO_PHONE_NUMBER || ''
  }

  async send(to: string, message: string): Promise<SMSResponse> {
    try {
      if (!this.accountSid || !this.authToken || !this.fromNumber) {
        throw new Error('Twilio credentials not configured')
      }

      // Twilio API call would go here
      // For demo purposes, we'll simulate a successful response
      const messageId = `twilio_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      // In a real implementation, you would make an HTTP request to Twilio's API
      console.log(`📱 [DEMO] Sending SMS via Twilio to ${to}: ${message}`)

      return {
        success: true,
        messageId,
        status: 'sent',
        provider: 'twilio',
        cost: 0.0075 // USD per SMS
      }
    } catch (error) {
      return {
        success: false,
        status: 'failed',
        provider: 'twilio',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }
}

// AWS SNS SMS Provider
class AWSSNSProvider implements SMSProvider {
  async send(to: string, message: string): Promise<SMSResponse> {
    try {
      // AWS SNS API call would go here
      // For demo purposes, we'll simulate a successful response
      const messageId = `sns_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

      console.log(`📱 [DEMO] Sending SMS via AWS SNS to ${to}: ${message}`)

      return {
        success: true,
        messageId,
        status: 'sent',
        provider: 'aws_sns',
        cost: 0.006 // USD per SMS
      }
    } catch (error) {
      return {
        success: false,
        status: 'failed',
        provider: 'aws_sns',
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  }
}

// Mock SMS Provider for Testing
class MockSMSProvider implements SMSProvider {
  async send(to: string, message: string): Promise<SMSResponse> {
    console.log(`📱 [MOCK] SMS to ${to}: ${message}`)

    return {
      success: true,
      messageId: `mock_${Date.now()}`,
      status: 'sent',
      provider: 'mock',
      cost: 0
    }
  }
}

// SMS Service Factory
function getSMSProvider(): SMSProvider {
  const provider = process.env.SMS_PROVIDER || 'mock'

  switch (provider) {
    case 'twilio':
      return new TwilioSMSProvider()
    case 'aws_sns':
      return new AWSSNSProvider()
    default:
      return new MockSMSProvider()
  }
}

// POST - Send SMS
export async function POST(request: NextRequest) {
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'sms_send',
    estimatedTokens: 10,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse!
  }

  const { user, consumeTokens } = securityResult

  try {
    const smsData: SMSRequest = await request.json()

    // Validation
    if (!smsData.to || !smsData.message) {
      return NextResponse.json({
        error: "Phone number and message are required"
      }, { status: 400 })
    }

    // Validate phone number format (basic)
    const phoneRegex = /^\+?[1-9]\d{1,14}$/
    if (!phoneRegex.test(smsData.to.replace(/[\s-()]/g, ''))) {
      return NextResponse.json({
        error: "Invalid phone number format"
      }, { status: 400 })
    }

    // Clean phone number
    const cleanPhone = smsData.to.replace(/[\s-()]/g, '')
    const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+1${cleanPhone}`

    console.log(`📱 SMS send request from user: ${user.email}`)
    console.log(`📱 To: ${formattedPhone}`)
    console.log(`📱 Message: ${smsData.message}`)

    // Get SMS provider and send message
    const smsProvider = getSMSProvider()
    const result = await smsProvider.send(formattedPhone, smsData.message)

    // Save SMS record to database
    const smsId = `sms_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`

    await executeQuery(`
      INSERT INTO outreach_messages (
        id, tenant_id, campaign_id, lead_id, template_id, type,
        recipient_phone, content, status, sent_at, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `, [
      smsId,
      user.tenantId,
      smsData.campaignId || null,
      smsData.leadId || null,
      smsData.templateId || null,
      'sms',
      formattedPhone,
      smsData.message,
      result.status,
      result.success ? new Date().toISOString() : null,
      new Date().toISOString(),
      new Date().toISOString()
    ])

    // Consume tokens
    await consumeTokens(10, {
      operation: 'sms_send',
      phoneNumber: formattedPhone,
      provider: result.provider,
      success: result.success
    })

    // Log the activity
    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'sms_send',
      requestData: {
        phoneNumber: formattedPhone,
        messageLength: smsData.message.length,
        provider: result.provider
      },
      responseData: {
        messageId: result.messageId,
        status: result.status,
        cost: result.cost
      },
      tokensUsed: 10,
      success: result.success,
      processingTimeMs: 200
    })

    if (result.success) {
      console.log(`✅ SMS sent successfully via ${result.provider}`)
      return NextResponse.json({
        success: true,
        messageId: result.messageId,
        status: result.status,
        provider: result.provider,
        cost: result.cost
      })
    } else {
      console.error(`❌ SMS failed via ${result.provider}:`, result.error)
      return NextResponse.json({
        error: result.error || 'Failed to send SMS'
      }, { status: 500 })
    }

  } catch (error) {
    console.error('❌ Error sending SMS:', error)

    await AIUsageLogger.logUsage({
      tenantId: user.tenantId!,
      userId: user.id,
      operationType: 'sms_send',
      requestData: await request.json().catch(() => ({})),
      tokensUsed: 0,
      success: false,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    })

    return NextResponse.json({
      error: "Failed to send SMS"
    }, { status: 500 })
  }
}

// GET - Get SMS history/status
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || !["admin", "recruiter", "super_admin"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const leadId = searchParams.get('leadId')
    const campaignId = searchParams.get('campaignId')
    const limit = parseInt(searchParams.get('limit') || '50')

    let whereClause = 'WHERE om.tenant_id = $1 AND om.type = \'sms\''
    let queryParams: any[] = [user.tenantId]
    let paramIndex = 2

    if (leadId) {
      whereClause += ` AND om.lead_id = $${paramIndex}`
      queryParams.push(leadId)
      paramIndex++
    }

    if (campaignId) {
      whereClause += ` AND om.campaign_id = $${paramIndex}`
      queryParams.push(campaignId)
      paramIndex++
    }

    const messagesQuery = `
      SELECT
        om.*,
        l.company_name,
        l.contact_name,
        ot.name as template_name
      FROM outreach_messages om
      LEFT JOIN leads l ON om.lead_id = l.id
      LEFT JOIN outreach_templates ot ON om.template_id = ot.id
      ${whereClause}
      ORDER BY om.created_at DESC
      LIMIT $${paramIndex}
    `

    queryParams.push(limit)

    const result = await executeQuery(messagesQuery, queryParams)

    return NextResponse.json({
      success: true,
      messages: result.rows
    })

  } catch (error) {
    console.error('Error fetching SMS history:', error)
    return NextResponse.json({
      error: "Failed to fetch SMS history"
    }, { status: 500 })
  }
}