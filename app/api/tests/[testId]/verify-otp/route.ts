import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"

export async function POST(request: NextRequest, { params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params
  
  try {
    const { email, otp } = await request.json()
    
    if (!email || !otp) {
      return NextResponse.json({ error: "Email and OTP are required" }, { status: 400 })
    }

    // Verify OTP and check expiration in database
    const otpResult = await executeQuery(`
      SELECT otp, expires_at, 
             CASE WHEN expires_at > CURRENT_TIMESTAMP THEN true ELSE false END as is_valid
      FROM test_otps 
      WHERE test_uuid = $1 AND email = $2 AND otp = $3
    `, [testId, email, otp])

    if (otpResult.rows.length === 0) {
      return NextResponse.json({ 
        error: "Invalid OTP" 
      }, { status: 400 })
    }

    const otpData = otpResult.rows[0]
    
    // Check if OTP has expired using database comparison
    if (!otpData.is_valid) {
      return NextResponse.json({ 
        error: "OTP has expired" 
      }, { status: 410 })
    }

    // Mark OTP as used
    await executeQuery(`
      DELETE FROM test_otps 
      WHERE test_uuid = $1 AND email = $2
    `, [testId, email])

    // Update test assignment to mark email as verified
    await executeQuery(`
      UPDATE test_assignments 
      SET test_metadata = COALESCE(test_metadata, '{}'::jsonb) || jsonb_build_object('emailVerified', true, 'emailVerifiedAt', CURRENT_TIMESTAMP)
      WHERE uuid = $1 AND candidate_email = $2
    `, [testId, email])

    return NextResponse.json({ 
      message: "Email verified successfully",
      verified: true
    })

  } catch (error) {
    console.error("Error verifying OTP:", error)
    return NextResponse.json({ error: "Failed to verify OTP" }, { status: 500 })
  }
}