import { z } from 'zod';

/**
 * Comprehensive Zod Validation Schemas
 *
 * These schemas validate all API inputs to prevent:
 * - SQL injection
 * - XSS attacks
 * - Invalid data types
 * - Malformed inputs
 */

// ============================================================================
// COMMON VALIDATORS
// ============================================================================

export const emailSchema = z
  .string()
  .email('Invalid email address')
  .toLowerCase()
  .trim()
  .max(255, 'Email is too long');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const uuidSchema = z
  .string()
  .uuid('Invalid UUID format');

export const nameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(255, 'Name is too long')
  .regex(/^[a-zA-Z\s'-]+$/, 'Name contains invalid characters');

export const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
  .optional();

export const urlSchema = z
  .string()
  .url('Invalid URL format')
  .max(2048, 'URL is too long')
  .optional();

export const positiveIntSchema = z
  .number()
  .int('Must be an integer')
  .positive('Must be positive');

// Sanitize HTML to prevent XSS
export const sanitizedStringSchema = z
  .string()
  .transform((str) => {
    // Remove HTML tags and dangerous characters
    return str
      .replace(/<script[^>]*>.*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '');
  });

// ============================================================================
// AUTHENTICATION SCHEMAS
// ============================================================================

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  role: z.enum(['candidate', 'recruiter', 'admin']).optional(),
  tenantId: uuidSchema.optional(),
});

// Free trial registration schema with company details
export const freeTrialRegisterSchema = z.object({
  // User details
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Password confirmation is required'),

  // Company details
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').max(100, 'Company name must be less than 100 characters'),
  industry: z.string().max(100).optional(),
  companySize: z.string().max(50).optional(),
  location: z.string().max(255).optional(),
  website: z.string().url('Invalid URL format').max(2048, 'URL is too long').optional(),

  // Additional info
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format').optional(),
  jobTitle: z.string().max(255).optional(),
  hearAboutUs: z.string().max(500).optional(),

  // Terms acceptance
  acceptTerms: z.boolean().refine((val) => val === true, {
    message: 'You must accept the Terms of Service to continue',
  }),
  acceptPrivacy: z.boolean().refine((val) => val === true, {
    message: 'You must accept the Privacy Policy to continue',
  }),
  acceptMarketing: z.boolean().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
});

// ============================================================================
// USER MANAGEMENT SCHEMAS
// ============================================================================

export const createUserSchema = z.object({
  email: emailSchema,
  name: nameSchema,
  role: z.enum(['candidate', 'recruiter', 'admin', 'hiring_manager', 'super_admin']),
  tenantId: uuidSchema.optional(),
  password: passwordSchema.optional(),
  sendInvite: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  name: nameSchema.optional(),
  email: emailSchema.optional(),
  role: z.enum(['candidate', 'recruiter', 'admin', 'hiring_manager', 'super_admin']).optional(),
  isActive: z.boolean().optional(),
  phone: phoneSchema,
});

export const userIdSchema = z.object({
  userId: uuidSchema,
});

// ============================================================================
// CANDIDATE SCHEMAS
// ============================================================================

export const createCandidateSchema = z.object({
  email: emailSchema,
  name: nameSchema,
  phone: phoneSchema,
  location: z.string().max(255).optional(),
  experience: z.number().min(0).max(100).optional(),
  skills: z.array(z.string().max(100)).max(50).optional(),
  education: z.string().max(500).optional(),
  resume: z.string().optional(), // Base64 or URL
  source: z.string().max(100).optional(),
});

export const updateCandidateSchema = z.object({
  name: nameSchema.optional(),
  email: emailSchema.optional(),
  phone: phoneSchema,
  location: z.string().max(255).optional(),
  experience: z.number().min(0).max(100).optional(),
  skills: z.array(z.string().max(100)).max(50).optional(),
  education: z.string().max(500).optional(),
  status: z.enum(['active', 'inactive', 'hired', 'rejected']).optional(),
  notes: sanitizedStringSchema.max(2000).optional(),
});

export const candidateSearchSchema = z.object({
  query: z.string().max(500).optional(),
  skills: z.array(z.string().max(100)).max(20).optional(),
  location: z.string().max(255).optional(),
  minExperience: z.number().min(0).max(100).optional(),
  maxExperience: z.number().min(0).max(100).optional(),
  status: z.enum(['active', 'inactive', 'hired', 'rejected']).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

// ============================================================================
// JOB SCHEMAS
// ============================================================================

export const createJobSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: sanitizedStringSchema.min(10).max(10000),
  requirements: z.array(z.string().max(500)).max(50).optional(),
  skills: z.array(z.string().max(100)).max(50),
  location: z.string().max(255),
  type: z.enum(['full-time', 'part-time', 'contract', 'internship']),
  experience: z.object({
    min: z.number().min(0).max(100),
    max: z.number().min(0).max(100),
  }).refine((data) => data.min <= data.max, {
    message: 'Minimum experience must be less than or equal to maximum',
  }),
  salary: z.object({
    min: z.number().min(0),
    max: z.number().min(0),
    currency: z.string().length(3),
  }).optional(),
  status: z.enum(['draft', 'open', 'closed', 'on-hold']).default('draft'),
});

export const updateJobSchema = createJobSchema.partial();

export const jobSearchSchema = z.object({
  query: z.string().max(500).optional(),
  skills: z.array(z.string().max(100)).max(20).optional(),
  location: z.string().max(255).optional(),
  type: z.enum(['full-time', 'part-time', 'contract', 'internship']).optional(),
  status: z.enum(['draft', 'open', 'closed', 'on-hold']).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

// ============================================================================
// APPLICATION SCHEMAS
// ============================================================================

export const createApplicationSchema = z.object({
  jobId: uuidSchema,
  candidateId: uuidSchema,
  coverLetter: sanitizedStringSchema.max(5000).optional(),
  resume: z.string().optional(), // Base64 or URL
  source: z.string().max(100).optional(),
});

export const updateApplicationSchema = z.object({
  status: z.enum(['applied', 'screening', 'interview', 'offer', 'hired', 'rejected']),
  stage: z.string().max(100).optional(),
  notes: sanitizedStringSchema.max(2000).optional(),
  rating: z.number().min(1).max(5).optional(),
});

// ============================================================================
// LEAD SCHEMAS
// ============================================================================

export const createLeadSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  company: z.string().max(255).optional(),
  position: z.string().max(255).optional(),
  source: z.string().max(100).optional(),
  status: z.enum(['new', 'contacted', 'qualified', 'converted', 'lost']).default('new'),
  notes: sanitizedStringSchema.max(2000).optional(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const leadSearchSchema = z.object({
  query: z.string().max(500).optional(),
  status: z.enum(['new', 'contacted', 'qualified', 'converted', 'lost']).optional(),
  source: z.string().max(100).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

// ============================================================================
// HRM SCHEMAS
// ============================================================================

export const createEmployeeSchema = z.object({
  userId: uuidSchema,
  employeeId: z.string().max(50),
  department: z.string().max(100),
  position: z.string().max(255),
  startDate: z.string().datetime(),
  salary: z.number().min(0),
  manager: uuidSchema.optional(),
});

export const updateEmployeeSchema = createEmployeeSchema.partial().omit({ userId: true });

export const timesheetSchema = z.object({
  employeeId: uuidSchema,
  date: z.string().datetime(),
  hoursWorked: z.number().min(0).max(24),
  projectId: uuidSchema.optional(),
  description: sanitizedStringSchema.max(500).optional(),
});

// ============================================================================
// FILE UPLOAD SCHEMAS
// ============================================================================

export const fileUploadSchema = z.object({
  filename: z.string().max(255),
  mimeType: z.enum([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
    'image/gif',
    'text/plain',
  ]),
  size: z.number().min(1).max(10 * 1024 * 1024), // Max 10MB
  data: z.string(), // Base64 encoded
});

// ============================================================================
// PAGINATION & FILTERING SCHEMAS
// ============================================================================

export const paginationSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  sortBy: z.string().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const dateRangeSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
}).refine((data) => new Date(data.startDate) <= new Date(data.endDate), {
  message: 'Start date must be before or equal to end date',
});

// ============================================================================
// QUERY PARAMETER SCHEMAS
// ============================================================================

export const idParamSchema = z.object({
  id: uuidSchema,
});

export const searchQuerySchema = z.object({
  q: z.string().max(500).optional(),
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1)).default('1'),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).default('20'),
});

// ============================================================================
// VALIDATION HELPERS
// ============================================================================

/**
 * Validate data against a schema and return validated data
 * Throws ZodError if validation fails
 */
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

/**
 * Validate data against a schema and return result with errors
 * Does not throw, returns success/error result
 */
export function validateSafe<T>(schema: z.ZodSchema<T>, data: unknown) {
  return schema.safeParse(data);
}

/**
 * Format Zod errors into user-friendly messages
 */
export function formatZodError(error: z.ZodError): Record<string, string[]> {
  const formatted: Record<string, string[]> = {};

  error.errors.forEach((err) => {
    const path = err.path.join('.');
    if (!formatted[path]) {
      formatted[path] = [];
    }
    formatted[path].push(err.message);
  });

  return formatted;
}
