import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { executeQuery } from "@/lib/db";
import { TokenSecurityMiddleware } from "@/lib/token-security-middleware"

export async function POST(request: NextRequest) {
  // Apply comprehensive security middleware
  const securityResult = await TokenSecurityMiddleware.validateTokenSecurity(request, {
    operationType: 'setup-time-clock',
    estimatedTokens: 500,
    maxRequestsPerMinute: 20
  })

  if (!securityResult.success) {
    return securityResult.errorResponse
  }

  const { user, tokenUsage, consumeTokens } = securityResult

  try {
    console.log('🕒 Setting up Time Clock tables...');

    // Create time_entries table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS time_entries (
          id VARCHAR(255) PRIMARY KEY,
          employee_id VARCHAR(255) NOT NULL,
          entry_date DATE NOT NULL,
          entry_type VARCHAR(50) NOT NULL CHECK (entry_type IN ('clock_in', 'clock_out', 'break_start', 'break_end')),
          entry_time TIMESTAMP WITH TIME ZONE NOT NULL,
          ip_address VARCHAR(45),
          user_agent TEXT,
          device_info JSONB,
          gps_location JSONB,
          location_verified BOOLEAN DEFAULT false,
          is_manual_entry BOOLEAN DEFAULT false,
          requires_approval BOOLEAN DEFAULT false,
          approval_status VARCHAR(20) DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
          approved_by VARCHAR(255),
          approved_at TIMESTAMP WITH TIME ZONE,
          notes TEXT,
          is_overtime BOOLEAN DEFAULT false,
          is_holiday BOOLEAN DEFAULT false,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create daily_time_records table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS daily_time_records (
          id VARCHAR(255) PRIMARY KEY,
          employee_id VARCHAR(255) NOT NULL,
          work_date DATE NOT NULL,
          scheduled_hours NUMERIC(4,2) DEFAULT 8.00,
          actual_clock_in_time TIMESTAMP WITH TIME ZONE,
          actual_clock_out_time TIMESTAMP WITH TIME ZONE,
          actual_hours_worked NUMERIC(4,2) DEFAULT 0.00,
          actual_break_duration INTEGER DEFAULT 0,
          overtime_hours NUMERIC(4,2) DEFAULT 0.00,
          attendance_status VARCHAR(20) DEFAULT 'absent' CHECK (attendance_status IN ('present', 'absent', 'partial', 'late', 'early_departure')),
          is_holiday BOOLEAN DEFAULT false,
          is_weekend BOOLEAN DEFAULT false,
          leave_type VARCHAR(50),
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(employee_id, work_date)
      )
    `);

    // Create work_schedules table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS work_schedules (
          id VARCHAR(255) PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          schedule_type VARCHAR(50) DEFAULT 'fixed' CHECK (schedule_type IN ('fixed', 'flexible', 'shift')),
          start_time TIME,
          end_time TIME,
          break_duration INTEGER DEFAULT 60,
          days_of_week VARCHAR(20) DEFAULT 'mon,tue,wed,thu,fri',
          is_active BOOLEAN DEFAULT true,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create employee_schedules table
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS employee_schedules (
          id VARCHAR(255) PRIMARY KEY,
          employee_id VARCHAR(255) NOT NULL,
          schedule_id VARCHAR(255) NOT NULL,
          effective_date DATE NOT NULL,
          end_date DATE,
          is_active BOOLEAN DEFAULT true,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create employee_profiles table if it doesn't exist
    await executeQuery(`
      CREATE TABLE IF NOT EXISTS employee_profiles (
          id VARCHAR(255) PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL UNIQUE,
          employee_id VARCHAR(50),
          hire_date DATE,
          employment_status VARCHAR(20) DEFAULT 'active' CHECK (employment_status IN ('active', 'inactive', 'terminated', 'on_leave')),
          job_title VARCHAR(255),
          department VARCHAR(255),
          manager_id VARCHAR(255),
          salary NUMERIC(12,2),
          pay_grade VARCHAR(50),
          work_location VARCHAR(255),
          emergency_contact JSONB,
          benefits JSONB,
          performance_reviews JSONB,
          tenant_id VARCHAR(255) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create indexes
    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_time_entries_employee_date ON time_entries(employee_id, entry_date)
    `);

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_time_entries_tenant ON time_entries(tenant_id)
    `);

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_daily_time_records_employee_date ON daily_time_records(employee_id, work_date)
    `);

    await executeQuery(`
      CREATE INDEX IF NOT EXISTS idx_employee_profiles_user ON employee_profiles(user_id)
    `);

    // Insert default work schedule for this tenant
    const scheduleId = `schedule_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    await executeQuery(`
      INSERT INTO work_schedules (
          id, name, description, schedule_type, start_time, end_time, break_duration,
          days_of_week, is_active, tenant_id, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (id) DO NOTHING
    `, [
      scheduleId,
      'Standard 9-5 Schedule',
      'Standard full-time work schedule, Monday to Friday, 9 AM to 5 PM with 1-hour lunch break',
      'fixed',
      '09:00:00',
      '17:00:00',
      60,
      'mon,tue,wed,thu,fri',
      true,
      user.tenantId,
      new Date().toISOString(),
      new Date().toISOString()
    ]);

    console.log('✅ Time Clock tables created successfully!');

    return NextResponse.json({
      success: true,
      message: "Time Clock tables created successfully",
      tables: ['time_entries', 'daily_time_records', 'work_schedules', 'employee_schedules', 'employee_profiles'],
      defaultScheduleId: scheduleId
    })

  } catch (error) {
    console.error('❌ Error setting up Time Clock tables:', error);


    return NextResponse.json({
      error: "Failed to set up Time Clock tables",
      details: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}