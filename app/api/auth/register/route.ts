// app/api/auth/register/route.ts - Free trial registration with email verification
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { EmailService } from "@/lib/email"
import bcrypt from 'bcryptjs'
import { withUserActionLogging } from "@/lib/audit-middleware"

interface RegistrationData {
  // User details
  name: string
  email: string
  password: string
  confirmPassword: string
  
  // Company details
  companyName: string
  industry?: string
  companySize?: string
  location?: string
  website?: string
  
  // Additional info
  phone?: string
  jobTitle?: string
  hearAboutUs?: string
  
  // Terms acceptance
  acceptTerms: boolean
  acceptPrivacy: boolean
  acceptMarketing?: boolean
}

async function registerHandler(request: NextRequest): Promise<NextResponse> {
  try {
    const registrationData: RegistrationData = await request.json()
    
    console.log('🚀 Free trial registration started for:', registrationData.email)
    console.log('🏢 Company:', registrationData.companyName)
    
    // Input validation
    const validationError = validateRegistrationData(registrationData)
    if (validationError) {
      return NextResponse.json({ 
        error: validationError,
        code: 'VALIDATION_ERROR'
      }, { status: 400 })
    }

    // Validate email and check for temporary emails
    const emailValidation = EmailService.validateEmail(registrationData.email)
    if (!emailValidation.isValid) {
      return NextResponse.json({ 
        error: emailValidation.error,
        code: 'INVALID_EMAIL'
      }, { status: 400 })
    }

    // Check if user already exists
    const existingUser = await executeQuery(`
      SELECT id, email_verified, status FROM users WHERE LOWER(email) = LOWER($1)
    `, [registrationData.email])

    if (existingUser.rows.length > 0) {
      const user = existingUser.rows[0]
      if (user.email_verified) {
        return NextResponse.json({ 
          error: "An account with this email already exists and is verified",
          code: 'USER_EXISTS'
        }, { status: 409 })
      } else {
        // User exists but not verified - we'll update the record
        console.log('👤 Updating existing unverified user:', registrationData.email)
      }
    }

    // Check if company name is already taken
    const existingCompany = await executeQuery(`
      SELECT id FROM companies WHERE LOWER(name) = LOWER($1)
    `, [registrationData.companyName])

    if (existingCompany.rows.length > 0) {
      return NextResponse.json({ 
        error: "A company with this name already exists. Please choose a different name or contact support if this is your company.",
        code: 'COMPANY_EXISTS'
      }, { status: 409 })
    }

    // Generate IDs and tokens
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const tenantId = `tenant_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const companyId = `company_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
    const verificationToken = EmailService.generateVerificationToken()
    const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    // Hash password with high security
    const hashedPassword = await bcrypt.hash(registrationData.password, 12)
    
    // Prepare free trial subscription
    const freeTrialSubscription = {
      tier: "free_trial",
      features: [
        "basic_dashboard", "job_search", "basic_applications", "profile_management",
        "ai_resume_matching", "advanced_analytics", "culture_fit_scoring", 
        "next_best_action", "smart_scheduler", "team_collaboration", "email_support",
        "time_attendance", "admin_time_attendance", "timesheet_management", 
        "admin_timesheet_management", "advanced_testing", "test_review", "employee_management", 
        "department_management", "performance_management", "goal_management", 
        "performance_reviews", "payroll_management", "compensation_management", 
        "payroll_analytics", "skill_gap_analysis", "automated_onboarding",
        "bias_detection"
      ],
      maxUsers: 5,        // Allow small team for trial
      maxJobs: 10,        // Up to 10 active jobs
      maxCandidates: 100, // Up to 100 candidates
      priority: "standard",
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
      isActive: false,    // Will be activated after email verification
      createdAt: new Date().toISOString()
    }

    // Prepare company details
    const companyDetails = {
      name: registrationData.companyName,
      industry: registrationData.industry || null,
      location: registrationData.location || null,
      website: registrationData.website || null,
      companySize: registrationData.companySize || null,
      registeredBy: userId,
      registrationSource: 'free_trial_signup'
    }

    // Start transaction
    await executeQuery('BEGIN')

    try {
      // 1. Create or update company record
      await executeQuery(`
        INSERT INTO companies (
          id, name, industry, location, website,
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [
        companyId,
        registrationData.companyName,
        registrationData.industry || null,
        registrationData.location || null,
        registrationData.website || null
      ])

      // 2. Create tenant record with AI tokens
      const trialAiTokens = {
        monthly_limit: 100000,  // Free trial gets 100k tokens
        used_this_month: 0,
        reset_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString(),
        custom_tokens: 0,
        plan: 'free_trial',
        upgrade_requested: false,
        usage_history: []
      }

      await executeQuery(`
        INSERT INTO tenants (
          id, company_id, company_name, subscription_status, plan,
          admins, recruiters, candidates, settings, billing, usage,
          company_details, ai_tokens, created_at, last_active, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `, [
        tenantId,
        companyId,
        registrationData.companyName,
        'trial_pending',  // Will change to 'trial_active' after verification
        'free_trial',
        JSON.stringify([]), // Will be updated after user creation
        JSON.stringify([]),
        JSON.stringify([]),
        JSON.stringify({
          featuresEnabled: freeTrialSubscription.features,
          maxUsers: freeTrialSubscription.maxUsers,
          maxJobs: freeTrialSubscription.maxJobs,
          customBranding: false,
          emailVerificationRequired: true
        }),
        JSON.stringify({
          monthlyPrice: 0,
          paymentStatus: "trial",
          trialEndsAt: freeTrialSubscription.trialEndsAt,
          nextBillingDate: null
        }),
        JSON.stringify({
          activeUsers: 0, // Will be incremented after verification
          jobsPosted: 0,
          candidatesAdded: 0,
          storageUsed: "0MB"
        }),
        JSON.stringify(companyDetails),
        JSON.stringify(trialAiTokens)  // Add AI tokens for the trial
      ])

      // 3. Create user record (unverified initially)
      let userQuery, userParams

      if (existingUser.rows.length > 0) {
        // Update existing unverified user
        userQuery = `
          UPDATE users SET 
            name = $2, password_hash = $3, role = $4, status = $5,
            tenant_id = $6, company_id = $7, phone = $8, title = $9,
            subscription = $10, email_verification_token = $11, 
            email_verification_expires = $12, must_change_password = $13,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING id, email, name, role, status, is_active, email_verified, created_at
        `
        userParams = [
          existingUser.rows[0].id,      // Use existing ID
          registrationData.name.trim(),
          hashedPassword,
          'admin',                      // Free trial users get admin role for their tenant
          'pending_verification',       // Status pending until email verified
          tenantId,
          companyId,
          registrationData.phone || null,
          registrationData.jobTitle || 'Administrator',
          JSON.stringify(freeTrialSubscription),
          verificationToken,
          verificationExpiry,
          false                         // User chose their own password
        ]
      } else {
        // Create new user
        userQuery = `
          INSERT INTO users (
            id, email, name, role, status, is_active,
            email_verified, password_hash, must_change_password,
            tenant_id, company_id, phone, title,
            subscription, email_verification_token, email_verification_expires,
            created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 
            $11, $12, $13, $14, $15, $16, 
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          ) RETURNING id, email, name, role, status, is_active, email_verified, created_at
        `
        userParams = [
          userId,
          registrationData.email.toLowerCase().trim(),
          registrationData.name.trim(),
          'admin',                      // Free trial users get admin role for their tenant
          'pending_verification',       // Status pending until email verified
          false,                        // Not active until verified
          false,                        // Email not verified yet
          hashedPassword,
          false,                        // User chose their own password
          tenantId,
          companyId,
          registrationData.phone || null,
          registrationData.jobTitle || 'Administrator',
          JSON.stringify(freeTrialSubscription),
          verificationToken,
          verificationExpiry
        ]
      }

      const userResult = await executeQuery(userQuery, userParams)
      const newUser = userResult.rows[0]

      // 4. Update tenant with admin ID
      await executeQuery(`
        UPDATE tenants SET admins = $1 WHERE id = $2
      `, [JSON.stringify([newUser.id]), tenantId])

      // 5. Store registration metadata
      await executeQuery(`
        INSERT INTO user_registrations (
          user_id, registration_source, registration_data, 
          ip_address, user_agent, created_at
        ) VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
      `, [
        newUser.id,
        'free_trial_web',
        JSON.stringify({
          hearAboutUs: registrationData.hearAboutUs,
          acceptMarketing: registrationData.acceptMarketing,
          companySize: registrationData.companySize,
          industry: registrationData.industry
        }),
        getClientIP(request),
        request.headers.get('user-agent') || 'unknown'
      ])

      // Commit transaction before sending email
      await executeQuery('COMMIT')

      console.log('✅ User and tenant created successfully, sending verification email...')

      // 6. Send verification email
      const emailSent = await EmailService.sendVerificationEmail({
        to: registrationData.email,
        name: registrationData.name,
        verificationToken,
        companyName: registrationData.companyName
      })

      if (!emailSent) {
        console.error('❌ Failed to send verification email, but user was created')
        // Don't fail the registration if email fails - user can request new verification
      }

      console.log(`✅ Free trial registration completed for: ${registrationData.email}`)
      console.log(`🏢 Company: ${registrationData.companyName}`)
      console.log(`🎯 Trial expires: ${freeTrialSubscription.trialEndsAt}`)

      return NextResponse.json({
        success: true,
        message: "Registration successful! Please check your email to verify your account.",
        data: {
          userId: newUser.id,
          email: registrationData.email,
          companyName: registrationData.companyName,
          verificationRequired: true,
          trialDuration: "14 days",
          emailSent: emailSent
        }
      }, { status: 201 })

    } catch (innerError) {
      await executeQuery('ROLLBACK')
      throw innerError
    }

  } catch (error) {
    console.error("❌ Registration error:", error)
    
    // Handle specific database errors
    if (error.message.includes('duplicate key')) {
      return NextResponse.json({ 
        error: "An account with this email or company name already exists",
        code: 'DUPLICATE_ERROR'
      }, { status: 409 })
    }
    
    return NextResponse.json({ 
      error: "Registration failed. Please try again.",
      code: 'INTERNAL_ERROR',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 })
  }
}

function validateRegistrationData(data: RegistrationData): string | null {
  // Required fields
  if (!data.name?.trim()) return "Full name is required"
  if (!data.email?.trim()) return "Email address is required"
  if (!data.password) return "Password is required"
  if (!data.confirmPassword) return "Password confirmation is required"
  if (!data.companyName?.trim()) return "Company name is required"
  
  // Password validation
  if (data.password !== data.confirmPassword) {
    return "Passwords do not match"
  }
  
  if (data.password.length < 8) {
    return "Password must be at least 8 characters long"
  }
  
  // Strong password requirements
  const hasUpperCase = /[A-Z]/.test(data.password)
  const hasLowerCase = /[a-z]/.test(data.password)
  const hasNumbers = /\d/.test(data.password)
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(data.password)
  
  if (!hasUpperCase || !hasLowerCase || !hasNumbers || !hasSpecialChar) {
    return "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
  }
  
  // Company name validation
  if (data.companyName.length < 2) {
    return "Company name must be at least 2 characters long"
  }
  
  if (data.companyName.length > 100) {
    return "Company name must be less than 100 characters"
  }
  
  // Terms acceptance
  if (!data.acceptTerms) {
    return "You must accept the Terms of Service to continue"
  }
  
  if (!data.acceptPrivacy) {
    return "You must accept the Privacy Policy to continue"
  }
  
  // Optional field validations
  if (data.website && !isValidUrl(data.website)) {
    return "Please enter a valid website URL"
  }
  
  if (data.phone && !isValidPhone(data.phone)) {
    return "Please enter a valid phone number"
  }
  
  return null
}

function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`)
    return ['http:', 'https:'].includes(urlObj.protocol)
  } catch {
    return false
  }
}

function isValidPhone(phone: string): boolean {
  // Basic phone validation - allows international formats
  const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/
  return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''))
}

function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const realIP = request.headers.get('x-real-ip')
  
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }
  
  if (realIP) {
    return realIP
  }
  
  return 'unknown'
}

export const POST = withUserActionLogging(
  registerHandler,
  "user_registered",
  (request) => ({
    resourceType: "user",
    action: "free_trial_registration",
    registrationSource: "web_signup",
    emailVerificationRequired: true
  })
)