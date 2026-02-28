// app/api/auth/register/route.ts - Free trial registration with email verification
import { type NextRequest, NextResponse } from "next/server"
import { executeQuery } from "@/lib/db"
import { EmailService } from "@/lib/email"
import bcrypt from 'bcryptjs'
import { withUserActionLogging } from "@/lib/audit-middleware"
import { createRequestLogger } from "@/lib/logger"
import { randomUUID } from 'crypto'
import { z } from 'zod'

// Define validation schema inline
const registrationSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  email: z.string().email('Invalid email').toLowerCase().trim().max(255),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain uppercase letter')
    .regex(/[a-z]/, 'Password must contain lowercase letter')
    .regex(/[0-9]/, 'Password must contain number'),
  confirmPassword: z.string().min(1),
  companyName: z.string().trim().min(2).max(100),
  industry: z.string().max(100).optional(),
  companySize: z.string().max(50).optional(),
  location: z.string().max(255).optional(),
  website: z.string().url().max(2048).optional(),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/).optional(),
  jobTitle: z.string().max(255).optional(),
  hearAboutUs: z.string().max(500).optional(),
  acceptTerms: z.boolean().refine(val => val === true),
  acceptPrivacy: z.boolean().refine(val => val === true),
  acceptMarketing: z.boolean().optional(),
}).refine(data => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

async function registerHandler(request: NextRequest): Promise<NextResponse> {
  const correlationId = randomUUID()
  const log = createRequestLogger(correlationId)

  try {
    // Validate request body
    const body = await request.json()
    const validation = registrationSchema.safeParse(body)
    if (!validation.success) {
      const errors = validation.error.errors.map(e => e.message).join(', ')
      return NextResponse.json({
        error: errors,
        code: 'VALIDATION_ERROR'
      }, { status: 400 })
    }

    const registrationData = validation.data

    log.info('Free trial registration started', {
      email: registrationData.email,
      companyName: registrationData.companyName
    })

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
        log.warn('Registration failed - user already exists', { email: registrationData.email })
        return NextResponse.json({
          error: "An account with this email already exists and is verified",
          code: 'USER_EXISTS'
        }, { status: 409 })
      } else {
        // User exists but not verified - we'll update the record
        log.info('Updating existing unverified user', { email: registrationData.email })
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

      log.info('User and tenant created successfully', {
        userId: newUser.id,
        tenantId,
        companyId
      })

      // 6. Send verification email
      const emailSent = await EmailService.sendVerificationEmail({
        to: registrationData.email,
        name: registrationData.name,
        verificationToken,
        companyName: registrationData.companyName
      })

      if (!emailSent) {
        log.error('Failed to send verification email', new Error('Email send failed'), {
          userId: newUser.id,
          email: registrationData.email
        })
        // Don't fail the registration if email fails - user can request new verification
      }

      log.info('Free trial registration completed', {
        userId: newUser.id,
        email: registrationData.email,
        companyName: registrationData.companyName,
        trialExpiresAt: freeTrialSubscription.trialEndsAt
      })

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
    log.error("Registration error", error as Error)

    // Handle specific database errors
    if ((error as Error).message?.includes('duplicate key')) {
      return NextResponse.json({
        error: "An account with this email or company name already exists",
        code: 'DUPLICATE_ERROR'
      }, { status: 409 })
    }

    return NextResponse.json({
      error: "Registration failed. Please try again.",
      code: 'INTERNAL_ERROR',
      details: process.env.NODE_ENV === 'development' ? (error as Error).message : undefined
    }, { status: 500 })
  }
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