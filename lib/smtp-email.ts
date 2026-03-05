const nodemailer = require('nodemailer');

export class SMTPEmailService {
  static async sendTestAssignmentNotification(params: {
    candidateEmail: string
    candidateName: string
    testLink: string
    jobTitle: string
    assignedByName: string
    instructions?: string
    duration?: number
    testType?: string
    difficulty?: string
  }) {
    try {
      console.log(`📧 Sending test assignment email to ${params.candidateEmail} via SMTP`)
      
      // Create SMTP transporter using Brevo
      const transport = nodemailer.createTransport({
        host: "smtp-relay.brevo.com",
        port: 587,
        auth: {
          user: process.env.BREVO_FROM_EMAIL || 'noreply@neocodehub.com',
          pass: process.env.BREVO_API_KEY
        }
      });

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Technical Assessment - ${params.jobTitle}</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
            <!-- Header -->
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">
                🎯 Technical Assessment
              </h1>
              <p style="color: #e2e8f0; margin: 10px 0 0 0; font-size: 16px;">
                ${params.jobTitle} Position
              </p>
            </div>
            
            <!-- Content -->
            <div style="padding: 40px 30px;">
              <h2 style="color: #2d3748; margin: 0 0 20px 0; font-size: 22px;">
                Hello ${params.candidateName},
              </h2>
              
              <p style="color: #4a5568; line-height: 1.6; margin: 0 0 25px 0; font-size: 16px;">
                You have been assigned a technical assessment for the <strong>${params.jobTitle}</strong> position. 
                This assessment will help us evaluate your technical skills and problem-solving abilities.
              </p>
              
              <!-- Test Details Card -->
              <div style="background-color: #f7fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="color: #2d3748; margin: 0 0 15px 0; font-size: 18px;">
                  📋 Test Details
                </h3>
                <table style="width: 100%; border-collapse: collapse;">
                  <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 8px 0; color: #718096; font-weight: 500;">Position:</td>
                    <td style="padding: 8px 0; color: #2d3748;">${params.jobTitle}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 8px 0; color: #718096; font-weight: 500;">Duration:</td>
                    <td style="padding: 8px 0; color: #2d3748;">${params.duration || 60} minutes</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 8px 0; color: #718096; font-weight: 500;">Type:</td>
                    <td style="padding: 8px 0; color: #2d3748;">${params.testType || 'Mixed Assessment'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #718096; font-weight: 500;">Difficulty:</td>
                    <td style="padding: 8px 0; color: #2d3748;">${params.difficulty || 'Medium'}</td>
                  </tr>
                </table>
              </div>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin: 30px 0;">
                <a href="${params.testLink}" 
                   style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                          color: #ffffff; text-decoration: none; padding: 15px 30px; border-radius: 8px; 
                          font-weight: 600; font-size: 16px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                  🚀 Start Your Assessment
                </a>
              </div>
              
              <!-- Instructions -->
              ${params.instructions ? `
                <div style="background-color: #fff5f5; border-left: 4px solid #f56565; padding: 15px; margin: 25px 0;">
                  <h4 style="color: #c53030; margin: 0 0 10px 0; font-size: 16px;">📝 Special Instructions</h4>
                  <p style="color: #742a2a; margin: 0; line-height: 1.5;">${params.instructions}</p>
                </div>
              ` : ''}
              
              <!-- General Guidelines -->
              <div style="background-color: #f0fff4; border-left: 4px solid #48bb78; padding: 15px; margin: 25px 0;">
                <h4 style="color: #2f855a; margin: 0 0 10px 0; font-size: 16px;">💡 Assessment Guidelines</h4>
                <ul style="color: #276749; margin: 0; padding-left: 20px; line-height: 1.6;">
                  <li>Complete the assessment within the allotted time</li>
                  <li>Ensure you have a stable internet connection</li>
                  <li>Do not refresh the page during the assessment</li>
                  <li>Submit your answers before the deadline</li>
                  <li>Contact us if you encounter any technical issues</li>
                </ul>
              </div>
              
              <p style="color: #4a5568; line-height: 1.6; margin: 25px 0 0 0; font-size: 16px;">
                If you have any questions or need assistance, please don't hesitate to reach out to our recruitment team.
              </p>
            </div>
            
            <!-- Footer -->
            <div style="background-color: #2d3748; padding: 20px 30px; text-align: center;">
              <p style="color: #a0aec0; margin: 0; font-size: 14px;">
                Best regards,<br>
                <strong style="color: #ffffff;">${params.assignedByName}</strong><br>
                NCHRecruitPro Recruitment Team
              </p>
              <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #4a5568;">
                <p style="color: #718096; margin: 0; font-size: 12px;">
                  This is an automated message. Please do not reply to this email.
                </p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `

      const textContent = `
Technical Assessment: ${params.jobTitle} Position

Hello ${params.candidateName},

You have been assigned a technical assessment for the ${params.jobTitle} position.

Test Details:
- Position: ${params.jobTitle}
- Duration: ${params.duration || 60} minutes
- Type: ${params.testType || 'Mixed Assessment'}
- Difficulty: ${params.difficulty || 'Medium'}

Access your test here: ${params.testLink}

${params.instructions ? `Special Instructions: ${params.instructions}` : ''}

Assessment Guidelines:
• Complete the assessment within the allotted time
• Ensure you have a stable internet connection  
• Do not refresh the page during the assessment
• Submit your answers before the deadline
• Contact us if you encounter any technical issues

If you have any questions, please contact our recruitment team.

Best regards,
${params.assignedByName}
NCHRecruitPro Recruitment Team
      `

      const mailOptions = {
        from: `"${process.env.BREVO_FROM_NAME || 'NCHRecruitPro'}" <${process.env.BREVO_FROM_EMAIL || 'noreply@neocodehub.com'}>`,
        to: params.candidateEmail,
        subject: `🎯 Technical Assessment: ${params.jobTitle} Position`,
        html: htmlContent,
        text: textContent
      };

      // Send email using SMTP
      const info = await transport.sendMail(mailOptions);
      console.log(`✅ Test assignment email sent successfully to ${params.candidateEmail}`);
      console.log(`📧 Message ID: ${info.messageId}`);
      return true;

    } catch (error) {
      console.error(`❌ Error sending test assignment email via SMTP:`, error);
      return false;
    }
  }
}