import { type NextRequest, NextResponse } from "next/server"
import { Resend } from "resend"

export async function POST(request: NextRequest) {
  try {
    const { candidateEmail, candidateName, submissionId, score, totalQuestions, correctAnswers } = await request.json()

    if (!candidateEmail || !candidateName || !submissionId) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: "Email service not configured" }, { status: 500 })
    }

    const resend = new Resend(process.env.RESEND_API_KEY)

    const emailHTML = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Submission Confirmation</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: white; padding: 30px; border: 1px solid #e5e5e5; }
        .footer { background: #f8f9fa; padding: 20px; text-align: center; border-radius: 0 0 8px 8px; font-size: 14px; color: #666; }
        .success-badge { background: #10b981; color: white; padding: 8px 16px; border-radius: 20px; display: inline-block; margin: 20px 0; }
        .stats { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .stat-item { display: flex; justify-content: space-between; margin: 10px 0; }
        .button { background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎉 Test Submitted Successfully!</h1>
            <p>Thank you for completing your assessment</p>
        </div>
        
        <div class="content">
            <p>Dear ${candidateName},</p>
            
            <div class="success-badge">
                ✅ Submission Confirmed
            </div>
            
            <p>Your test has been successfully submitted and is now being evaluated by our team. Here are your submission details:</p>
            
            <div class="stats">
                <div class="stat-item">
                    <strong>Submission ID:</strong>
                    <span>${submissionId}</span>
                </div>
                <div class="stat-item">
                    <strong>Questions Answered:</strong>
                    <span>${correctAnswers || 0}/${totalQuestions || 0}</span>
                </div>
                <div class="stat-item">
                    <strong>Submission Time:</strong>
                    <span>${new Date().toLocaleString()}</span>
                </div>
            </div>
            
            <h3>What happens next?</h3>
            <ul>
                <li>✨ Your responses are being evaluated by our assessment team</li>
                <li>📊 Results will be compiled and reviewed within 24-48 hours</li>
                <li>📧 You'll receive detailed feedback via this email address</li>
                <li>🤝 Our HR team will contact you regarding next steps</li>
            </ul>
            
            <p><strong>Important:</strong> Please keep this confirmation email for your records. Your submission ID is: <code>${submissionId}</code></p>
            
            <p>If you have any questions about your submission, please don't hesitate to reach out to our HR team.</p>
            
            <p>Best regards,<br>
            The Assessment Team</p>
        </div>
        
        <div class="footer">
            <p>This is an automated confirmation email. Please do not reply directly to this message.</p>
            <p>© ${new Date().getFullYear()} Recruitment Platform. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
    `

    const emailText = `
Dear ${candidateName},

Your test has been successfully submitted! 

Submission Details:
- Submission ID: ${submissionId}
- Questions Answered: ${correctAnswers || 0}/${totalQuestions || 0}
- Submission Time: ${new Date().toLocaleString()}

What happens next?
• Your responses are being evaluated by our assessment team
• Results will be compiled and reviewed within 24-48 hours  
• You'll receive detailed feedback via this email address
• Our HR team will contact you regarding next steps

Please keep this confirmation email for your records.

Best regards,
The Assessment Team
    `

    const { data, error } = await resend.emails.send({
      from: process.env.FROM_EMAIL || 'noreply@recruitmentplatform.com',
      to: [candidateEmail],
      subject: '✅ Test Submission Confirmed - Next Steps',
      html: emailHTML,
      text: emailText,
    })

    if (error) {
      console.error('Resend error:', error)
      return NextResponse.json({ error: 'Failed to send email' }, { status: 500 })
    }

    return NextResponse.json({ 
      message: 'Confirmation email sent successfully',
      emailId: data?.id 
    })

  } catch (error) {
    console.error('Error sending test submission email:', error)
    return NextResponse.json({ error: 'Failed to send confirmation email' }, { status: 500 })
  }
}