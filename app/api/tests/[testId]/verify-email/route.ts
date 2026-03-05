import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { SMTPEmailService } from "@/lib/smtp-email"
import { randomInt } from "crypto"
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest, { params }: { params: Promise<{ testId: string }> }) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'verify-email',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    const { testId } = await params
    const { email } = await request.json()
    
    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    // Check if test exists and email matches, get company info
    const testResult = await executeQuery(`
      SELECT 
        ta.uuid, ta.candidate_email, ta.candidate_name, ta.role, ta.status, ta.expires_at,
        ta.assigned_by_name as assignedByName, ta.instructions,
        u.name as recruiterName, u.email as recruiterEmail,
        t.company_name as companyName
      FROM test_assignments ta
      LEFT JOIN users u ON u.id = ta.assigned_by  
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE ta.uuid = $1 AND ta.candidate_email = $2 AND ta.status IN ('assigned', 'pending')
    `, [testId, email])

    if (testResult.rows.length === 0) {
      return NextResponse.json({
        error: "Test not found or email doesn't match"
      }, { status: 404 })
    }

    const test = testResult.rows[0]
    
    // Check if test has expired
    if (new Date(test.expires_at) < new Date()) {
      return NextResponse.json({
        error: "Test has expired"
      }, { status: 410 })
    }

    // Generate 6-digit OTP
    const otp = randomInt(100000, 999999).toString()

    // Store OTP in database with server-side expiration calculation
    await executeQuery(`
      INSERT INTO test_otps (test_uuid, email, otp, expires_at, created_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '10 minutes', CURRENT_TIMESTAMP)
      ON CONFLICT (test_uuid, email) 
      DO UPDATE SET otp = $3, expires_at = CURRENT_TIMESTAMP + INTERVAL '10 minutes', created_at = CURRENT_TIMESTAMP
    `, [testId, email, otp])

    // Send OTP email
    const nodemailer = require('nodemailer')
    const transport = nodemailer.createTransport({
      host: "smtp-relay.brevo.com",
      port: 587,
      auth: {
        user: process.env.BREVO_FROM_EMAIL || 'noreply@neocodehub.com',
        pass: process.env.BREVO_API_KEY
      }
    })

    const mailOptions = {
      from: `"${test.companyName || 'Recruitment'} - ${test.assignedByName || 'Hiring Team'}" <${process.env.BREVO_FROM_EMAIL || 'noreply@neocodehub.com'}>`,
      to: email,
      subject: `🔐 Test Access Code - ${test.role} at ${test.companyName || 'Our Company'}`,
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">
              🔐 Assessment Access Code
            </h1>
            <p style="color: #e2e8f0; margin: 10px 0 0 0; font-size: 16px;">
              ${test.companyName || 'Recruitment Platform'}
            </p>
          </div>
          
          <!-- Content -->
          <div style="padding: 40px 30px;">
            <h2 style="color: #2d3748; margin: 0 0 20px 0; font-size: 22px;">
              Hello ${test.candidate_name},
            </h2>
            
            <p style="color: #4a5568; line-height: 1.6; margin: 0 0 25px 0; font-size: 16px;">
              You have been invited by <strong>${test.assignedByName || test.recruiterName}</strong> to complete a technical assessment for the <strong>${test.role}</strong> position${test.companyName ? ` at ${test.companyName}` : ''}.
            </p>
            
            <!-- OTP Card -->
            <div style="background-color: #f7fafc; border: 2px solid #4299e1; border-radius: 12px; padding: 30px; margin: 25px 0; text-align: center;">
              <h3 style="color: #2d3748; margin: 0 0 15px 0; font-size: 18px;">
                📱 Your Access Code
              </h3>
              <div style="background: #ffffff; border-radius: 8px; padding: 20px; margin: 15px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <div style="font-size: 36px; font-weight: bold; color: #2563eb; letter-spacing: 8px; font-family: 'Courier New', monospace;">${otp}</div>
              </div>
              <p style="color: #718096; font-size: 14px; margin: 10px 0 0 0;">
                ⏰ Expires in 10 minutes
              </p>
            </div>
            
            <!-- Instructions -->
            <div style="background-color: #fff5f5; border-left: 4px solid #f56565; padding: 15px; margin: 25px 0;">
              <h4 style="color: #c53030; margin: 0 0 10px 0; font-size: 16px;">⚠️ Important Security Notice</h4>
              <ul style="color: #742a2a; margin: 0; padding-left: 20px; line-height: 1.5;">
                <li>Do not share this code with anyone</li>
                <li>Use this code only on the official assessment platform</li>
                <li>Contact us if you didn't request this assessment</li>
              </ul>
            </div>

            ${test.instructions ? `
              <div style="background-color: #f0f9ff; border-left: 4px solid #3b82f6; padding: 15px; margin: 25px 0;">
                <h4 style="color: #1e40af; margin: 0 0 10px 0; font-size: 16px;">📝 Additional Instructions</h4>
                <p style="color: #1e3a8a; margin: 0; line-height: 1.5;">${test.instructions}</p>
              </div>
            ` : ''}
            
            <p style="color: #4a5568; line-height: 1.6; margin: 25px 0 0 0; font-size: 16px;">
              If you have any questions about this assessment, please contact <strong>${test.recruiterName || test.assignedByName}</strong>${test.recruiterEmail ? ` at ${test.recruiterEmail}` : ''}.
            </p>
          </div>
          
          <!-- Footer -->
          <div style="background-color: #2d3748; padding: 20px 30px; text-align: center;">
            <p style="color: #a0aec0; margin: 0; font-size: 14px;">
              Best regards,<br>
              <strong style="color: #ffffff;">${test.companyName || 'Recruitment Team'}</strong>
            </p>
            <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #4a5568;">
              <p style="color: #718096; margin: 0; font-size: 12px;">
                This is an automated message from our recruitment platform.<br>
                Please do not reply to this email.
              </p>
            </div>
          </div>
        </div>
      `,
      text: `Hello ${test.candidate_name},

You have been invited by ${test.assignedByName || test.recruiterName} to complete a technical assessment for the ${test.role} position${test.companyName ? ` at ${test.companyName}` : ''}.

Your verification code is: ${otp}

This code will expire in 10 minutes. Do not share this code with anyone.

${test.instructions ? `Additional Instructions: ${test.instructions}` : ''}

If you have questions, please contact ${test.recruiterName || test.assignedByName}${test.recruiterEmail ? ` at ${test.recruiterEmail}` : ''}.

Best regards,
${test.companyName || 'Recruitment Team'}`
    }

    try {
      await transport.sendMail(mailOptions)
      console.log(`📧 OTP sent to ${email} for test ${testId}`)
    } catch (emailError) {
      console.error('Failed to send OTP email:', emailError)
      // Continue anyway - OTP is stored in database
    }

    return NextResponse.json({ 
      message: "OTP sent successfully",
      expiresIn: 600 // 10 minutes in seconds
    })

  } catch (error) {
    console.error("Error sending OTP:", error)
    // Consume tokens for failed operation
    await consumeTokens(0, {
      operationType: 'verify-email',
      success: false
    })

    return NextResponse.json({
      error: "Failed to send OTP. Please try again.",
      code: "INTERNAL_ERROR",
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
}