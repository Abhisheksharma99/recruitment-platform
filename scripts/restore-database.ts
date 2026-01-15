#!/usr/bin/env npx tsx

import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const connectionString = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/postgres";

const pool = new Pool({
  connectionString,
});

async function restoreDatabase() {
  const client = await pool.connect();

  try {
    console.log('🔄 Starting Database Restoration...');

    // --- 1. Tenants Table ---
    console.log('📋 Creating tenants table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id VARCHAR(255) PRIMARY KEY,
        company_name VARCHAR(255) NOT NULL,
        plan VARCHAR(50) DEFAULT 'free',
        status VARCHAR(20) DEFAULT 'active',
        settings JSONB DEFAULT '{}',
        usage JSONB DEFAULT '{}',
        security_config JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 2. Users Table ---
    console.log('📋 Creating users table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255),
        name VARCHAR(255),
        role VARCHAR(50) DEFAULT 'user', -- 'super_admin', 'admin', 'recruiter', 'user'
        tenant_id VARCHAR(255) REFERENCES tenants(id),
        permissions TEXT[],
        avatar VARCHAR(255),
        phone VARCHAR(50),
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 3. Lead Sources ---
    console.log('📋 Creating lead_sources table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_sources (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL, -- REFERENCES tenants(id) - intentionally loose for now
        name VARCHAR(255) NOT NULL,
        type VARCHAR(100) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        configuration JSONB,
        api_credentials JSONB,
        rate_limits JSONB,
        last_sync_at TIMESTAMP,
        sync_status VARCHAR(50),
        total_leads_collected INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `);

    // --- 4. Leads ---
    console.log('📋 Creating leads table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS leads (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        source_id VARCHAR(255) REFERENCES lead_sources(id),
        external_id VARCHAR(255),
        company_name VARCHAR(500) NOT NULL,
        company_website VARCHAR(500),
        company_domain VARCHAR(255),
        company_size VARCHAR(100),
        industry VARCHAR(255),
        location VARCHAR(500),
        country VARCHAR(100),
        contact_name VARCHAR(255),
        contact_title VARCHAR(255),
        contact_email VARCHAR(255),
        contact_phone VARCHAR(50),
        contact_linkedin VARCHAR(500),
        status VARCHAR(50) NOT NULL DEFAULT 'new',
        quality_score INTEGER,
        priority VARCHAR(20) DEFAULT 'medium',
        ai_analysis JSONB,
        match_score INTEGER,
        hiring_likelihood DECIMAL(3,2),
        budget_estimate VARCHAR(100),
        decision_maker_confidence DECIMAL(3,2),
        last_contacted_at TIMESTAMP,
        last_activity_at TIMESTAMP,
        contact_attempts INTEGER DEFAULT 0,
        responses_received INTEGER DEFAULT 0,
        meetings_scheduled INTEGER DEFAULT 0,
        social_profiles JSONB,
        company_description TEXT,
        recent_job_postings INTEGER,
        tech_stack JSONB,
        funding_info JSONB,
        employee_count INTEGER,
        growth_indicators JSONB,
        tags JSONB,
        notes TEXT,
        assigned_to VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `);

    // --- 5. Lead Campaigns ---
    console.log('📋 Creating lead_campaigns table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        type VARCHAR(100) NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'draft',
        target_criteria JSONB,
        message_templates JSONB,
        sequence_config JSONB,
        schedule_config JSONB,
        total_leads INTEGER DEFAULT 0,
        contacted_leads INTEGER DEFAULT 0,
        responses_received INTEGER DEFAULT 0,
        meetings_scheduled INTEGER DEFAULT 0,
        conversions INTEGER DEFAULT 0,
        open_rate DECIMAL(5,4),
        response_rate DECIMAL(5,4),
        conversion_rate DECIMAL(5,4),
        cost_per_lead DECIMAL(10,2),
        start_date DATE,
        end_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `);

    // --- 6. Lead Activities ---
    console.log('📋 Creating lead_activities table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_activities (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        lead_id VARCHAR(255) REFERENCES leads(id) ON DELETE CASCADE,
        campaign_id VARCHAR(255) REFERENCES lead_campaigns(id),
        activity_type VARCHAR(100) NOT NULL,
        activity_data JSONB,
        details JSONB DEFAULT '{}', -- Added for compatibility
        subject VARCHAR(500),
        message TEXT,
        email_message_id VARCHAR(255),
        email_thread_id VARCHAR(255),
        opened_at TIMESTAMP,
        clicked_at TIMESTAMP,
        replied_at TIMESTAMP,
        outcome VARCHAR(100),
        response_sentiment VARCHAR(50),
        notes TEXT, -- Added for compatibility
        scheduled_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255) NOT NULL
      );
    `);

    // --- 7. Lead Automation Rules ---
    console.log('📋 Creating lead_automation_rules table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_automation_rules (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        trigger_conditions JSONB,
        actions JSONB,
        filters JSONB,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        priority INTEGER DEFAULT 100,
        total_executions INTEGER DEFAULT 0,
        successful_executions INTEGER DEFAULT 0,
        last_executed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `);

    // --- 8. Lead Enrichment Queue ---
    console.log('📋 Creating lead_enrichment_queue table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_enrichment_queue (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        lead_id VARCHAR(255) REFERENCES leads(id) ON DELETE CASCADE,
        enrichment_type VARCHAR(100) NOT NULL,
        priority INTEGER DEFAULT 100,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        input_data JSONB,
        result_data JSONB,
        error_message TEXT,
        attempts INTEGER DEFAULT 0,
        max_attempts INTEGER DEFAULT 3,
        next_attempt_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP
      );
    `);

    // --- 9. Custom Crawler Config ---
    console.log('📋 Creating custom_crawler_config table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS custom_crawler_config (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        crawler_type VARCHAR(100),
        configuration JSONB,
        search_parameters JSONB,
        filters JSONB,
        status VARCHAR(50) DEFAULT 'active',
        last_run_at TIMESTAMP,
        next_run_at TIMESTAMP,
        run_frequency VARCHAR(50),
        total_runs INTEGER DEFAULT 0,
        successful_runs INTEGER DEFAULT 0,
        total_leads_collected INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255)
      );
    `);

    // --- 10. Tenant Activity Logs ---
    console.log('📋 Creating tenant_activity_logs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS tenant_activity_logs (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        action VARCHAR(100) NOT NULL,
        resource_type VARCHAR(50) NOT NULL,
        resource_id VARCHAR(255),
        details JSONB DEFAULT '{}',
        ip_address INET,
        user_agent TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 11. Tenant Users ---
    console.log('📋 Creating tenant_users table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS tenant_users (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'recruiter',
        permissions JSONB DEFAULT '[]',
        status VARCHAR(20) DEFAULT 'active',
        invited_by VARCHAR(255),
        invited_at TIMESTAMP,
        joined_at TIMESTAMP,
        last_active_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(tenant_id, user_id)
      );
    `);

    // --- 12. Lead Sharing ---
    console.log('📋 Creating lead_sharing table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_sharing (
        id VARCHAR(255) PRIMARY KEY,
        lead_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255) NOT NULL,
        shared_by VARCHAR(255) NOT NULL,
        shared_with VARCHAR(255) NOT NULL,
        permissions VARCHAR(20) DEFAULT 'read',
        message TEXT,
        expires_at TIMESTAMP,
        accepted_at TIMESTAMP,
        status VARCHAR(20) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 13. Lead Duplicates ---
    console.log('📋 Creating lead_duplicates table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS lead_duplicates (
        id VARCHAR(255) PRIMARY KEY,
        primary_lead_id VARCHAR(255) NOT NULL,
        duplicate_lead_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255) NOT NULL,
        similarity_score DECIMAL(3,2) NOT NULL,
        match_criteria JSONB NOT NULL,
        status VARCHAR(20) DEFAULT 'detected',
        detected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        resolved_at TIMESTAMP,
        resolved_by VARCHAR(255),
        merge_data JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 14. Audit Logs (Generic) ---
    console.log('📋 Creating audit_logs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id VARCHAR(255) PRIMARY KEY,
        timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        action VARCHAR(100) NOT NULL,
        by_user VARCHAR(255),
        user_name VARCHAR(255),
        tenant_id VARCHAR(255),
        company_name VARCHAR(255),
        details JSONB,
        ip_address VARCHAR(45),
        user_agent TEXT,
        severity VARCHAR(20) DEFAULT 'low',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        http_method VARCHAR(10),
        endpoint TEXT,
        request_body JSONB,
        response_status INTEGER,
        response_body JSONB,
        duration_ms INTEGER,
        error_details JSONB,
        session_id VARCHAR(255),
        source VARCHAR(50) DEFAULT 'web',
        geo_country VARCHAR(2),
        geo_city VARCHAR(100),
        device_type VARCHAR(50),
        browser VARCHAR(100),
        os VARCHAR(100),
        referrer TEXT,
        api_version VARCHAR(20),
        transaction_id VARCHAR(255),
        tags VARCHAR(255)[]
      );
    `);

    // --- 15. Outreach Templates ---
    console.log('📋 Creating outreach_templates table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS outreach_templates (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL REFERENCES tenants(id),
        name VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        subject VARCHAR(255),
        content TEXT NOT NULL,
        personalized_fields JSONB DEFAULT '[]',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255) NOT NULL
      );
    `);

    // --- 16. Outreach Campaigns ---
    console.log('📋 Creating outreach_campaigns table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS outreach_campaigns (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL REFERENCES tenants(id),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        type VARCHAR(50) NOT NULL,
        status VARCHAR(50) DEFAULT 'draft',
        template_id VARCHAR(255) REFERENCES outreach_templates(id),
        target_criteria JSONB DEFAULT '{}',
        target_leads INTEGER DEFAULT 0,
        sent_messages INTEGER DEFAULT 0,
        responses INTEGER DEFAULT 0,
        meetings INTEGER DEFAULT 0,
        open_rate DECIMAL(5,2) DEFAULT 0,
        response_rate DECIMAL(5,2) DEFAULT 0,
        scheduled_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255) NOT NULL
      );
    `);

    // --- 17. Outreach Messages ---
    console.log('📋 Creating outreach_messages table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS outreach_messages (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL REFERENCES tenants(id),
        campaign_id VARCHAR(255) REFERENCES outreach_campaigns(id),
        lead_id VARCHAR(255) REFERENCES leads(id),
        template_id VARCHAR(255) REFERENCES outreach_templates(id),
        type VARCHAR(50) NOT NULL,
        recipient_email VARCHAR(255),
        recipient_phone VARCHAR(50),
        subject VARCHAR(255),
        content TEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        sent_at TIMESTAMP,
        opened_at TIMESTAMP,
        replied_at TIMESTAMP,
        error_message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 18. Automation Workflows ---
    console.log('📋 Creating automation_workflows table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS automation_workflows (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        workflow_type VARCHAR(100) NOT NULL,
        config JSONB NOT NULL DEFAULT '{}',
        status VARCHAR(50) NOT NULL DEFAULT 'scheduled',
        results JSONB DEFAULT '{}',
        scheduled_for TIMESTAMP,
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by VARCHAR(255),
        error_message TEXT,
        tokens_used INTEGER DEFAULT 0,
        leads_processed INTEGER DEFAULT 0
      );
    `);

    // --- 19. Workflow Executions ---
    console.log('📋 Creating workflow_executions table...');
    await client.query(`
        CREATE TABLE IF NOT EXISTS workflow_executions (
          id VARCHAR(255) PRIMARY KEY,
          tenant_id VARCHAR(255) NOT NULL,
          workflow_id VARCHAR(255) NOT NULL,
          step_name VARCHAR(100) NOT NULL,
          step_type VARCHAR(50) NOT NULL,
          status VARCHAR(50) NOT NULL DEFAULT 'pending',
          input_data JSONB DEFAULT '{}',
          output_data JSONB DEFAULT '{}',
          error_details TEXT,
          started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          completed_at TIMESTAMP,
          processing_time_ms INTEGER DEFAULT 0,
          tokens_used INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // --- 20. Companies ---
    console.log('📋 Creating companies table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        industry VARCHAR(255),
        location VARCHAR(255),
        website VARCHAR(255),
        description TEXT,
        size VARCHAR(100),
        founded VARCHAR(50),
        company_size VARCHAR(100),
        tenant_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 21. Departments ---
    console.log('📋 Creating departments table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        head_of_department VARCHAR(255), -- REFERENCES users(id)
        parent_department VARCHAR(255), -- REFERENCES departments(id)
        budget DECIMAL(15,2),
        cost_center VARCHAR(100),
        location VARCHAR(255),
        tenant_id VARCHAR(255),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 22. Employee Profiles ---
    console.log('📋 Creating employee_profiles table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_profiles (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL UNIQUE, -- REFERENCES users(id)
        employee_id VARCHAR(255) NOT NULL,
        department_id VARCHAR(255), -- REFERENCES departments(id)
        job_title VARCHAR(255),
        job_level VARCHAR(100) DEFAULT 'junior',
        employment_type VARCHAR(100) DEFAULT 'full_time',
        employment_status VARCHAR(100) DEFAULT 'active',
        hire_date DATE,
        termination_date DATE,
        probation_end_date DATE,
        manager_id VARCHAR(255), -- REFERENCES users(id)
        work_location VARCHAR(255),
        remote_work_eligible BOOLEAN DEFAULT false,
        annual_leave_days INTEGER DEFAULT 20,
        sick_leave_days INTEGER DEFAULT 10,
        personal_leave_days INTEGER DEFAULT 5,
        skills JSONB DEFAULT '[]',
        certifications JSONB DEFAULT '[]',
        languages JSONB DEFAULT '[]',
        emergency_contact_name VARCHAR(255),
        emergency_contact_phone VARCHAR(50),
        emergency_contact_email VARCHAR(255),
        emergency_contact_relationship VARCHAR(100),
        tenant_id VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 23. Jobs ---
    console.log('📋 Creating jobs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS jobs (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        company_id VARCHAR(255), -- REFERENCES companies(id)
        tenant_id VARCHAR(255),
        description TEXT,
        requirements JSONB DEFAULT '[]',
        required_skills JSONB DEFAULT '[]',
        location VARCHAR(255),
        type VARCHAR(100) DEFAULT 'full-time',
        salary VARCHAR(100),
        posted_by VARCHAR(255), -- REFERENCES users(id)
        recruiter_id VARCHAR(255), -- REFERENCES users(id)
        status VARCHAR(50) DEFAULT 'draft',
        department VARCHAR(255),
        applicants JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 24. Applications ---
    console.log('📋 Creating applications table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS applications (
        id VARCHAR(255) PRIMARY KEY,
        job_id VARCHAR(255) NOT NULL, -- REFERENCES jobs(id)
        candidate_id VARCHAR(255) NOT NULL, -- REFERENCES users(id)
        tenant_id VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'applied',
        resume_url VARCHAR(500),
        cover_letter TEXT,
        ai_match_score INTEGER,
        culture_fit_score INTEGER,
        pipeline JSONB DEFAULT '{}',
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 25. Time Off Requests (Inferred) ---
    console.log('📋 Creating time_off_requests table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS time_off_requests (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES employee_profiles(id)
        tenant_id VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL, -- 'annual', 'sick', 'personal'
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        reason TEXT,
        approved_by VARCHAR(255),
        approved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 26. Employee Reviews (Inferred) ---
    console.log('📋 Creating employee_reviews table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_reviews (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES employee_profiles(id)
        reviewer_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'draft',
        review_period_start DATE,
        review_period_end DATE,
        rating DECIMAL(3,1),
        summary TEXT,
        feedback JSONB,
        goals JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 27. Notifications (Generic) ---
    console.log('📋 Creating notifications table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255),
        type VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT,
        data JSONB,
        is_read BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 28. Conversations (Generic) ---
    console.log('📋 Creating conversations table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255),
        participants JSONB NOT NULL, -- Array of user IDs
        last_message_at TIMESTAMP,
        last_message_preview TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 29. AI Usage Logs ---
    console.log('📋 Creating ai_usage_logs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_logs (
        id SERIAL PRIMARY KEY,
        tenant_id VARCHAR(255),
        user_id VARCHAR(255),
        operation_type VARCHAR(100) NOT NULL,
        tokens_used INTEGER DEFAULT 0,
        success BOOLEAN DEFAULT true,
        processing_time_ms INTEGER DEFAULT 0,
        error_message TEXT,
        request_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 30. Pay Grades ---
    console.log('📋 Creating pay_grades table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS pay_grades (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        grade_name VARCHAR(255) NOT NULL,
        grade_code VARCHAR(100),
        min_salary DECIMAL(15,2),
        mid_salary DECIMAL(15,2),
        max_salary DECIMAL(15,2),
        currency VARCHAR(10) DEFAULT 'USD',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 31. Compensation Plans ---
    console.log('📋 Creating compensation_plans table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS compensation_plans (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES users(id)
        plan_name VARCHAR(255),
        pay_grade_id VARCHAR(255), -- REFERENCES pay_grades(id)
        base_salary DECIMAL(15,2),
        currency VARCHAR(10) DEFAULT 'USD',
        pay_frequency VARCHAR(50) DEFAULT 'monthly',
        overtime_rate DECIMAL(5,2) DEFAULT 1.5,
        bonus_eligible BOOLEAN DEFAULT false,
        commission_rate DECIMAL(5,2) DEFAULT 0,
        effective_date DATE,
        end_date DATE,
        is_active BOOLEAN DEFAULT true,
        notes TEXT,
        created_by VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 32. Payroll Runs ---
    console.log('📋 Creating payroll_runs table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS payroll_runs (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255) NOT NULL,
        pay_period_start DATE,
        pay_period_end DATE,
        pay_date DATE,
        department_id VARCHAR(255),
        status VARCHAR(50) DEFAULT 'draft',
        total_gross_pay DECIMAL(15,2) DEFAULT 0,
        total_taxes DECIMAL(15,2) DEFAULT 0,
        total_deductions DECIMAL(15,2) DEFAULT 0,
        total_net_pay DECIMAL(15,2) DEFAULT 0,
        processed_by VARCHAR(255),
        approved_by VARCHAR(255),
        approved_at TIMESTAMP,
        processed_at TIMESTAMP,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 33. Payroll Items ---
    console.log('📋 Creating payroll_items table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS payroll_items (
        id VARCHAR(255) PRIMARY KEY,
        payroll_run_id VARCHAR(255) NOT NULL, -- REFERENCES payroll_runs(id)
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES users(id)
        gross_pay DECIMAL(15,2) DEFAULT 0,
        taxes DECIMAL(15,2) DEFAULT 0,
        deductions DECIMAL(15,2) DEFAULT 0,
        net_pay DECIMAL(15,2) DEFAULT 0,
        breakdown JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 34. AI Culture Fit Scoring ---
    console.log('📋 Creating ai_culture_fit_scoring table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_culture_fit_scoring (
        id SERIAL PRIMARY KEY,
        candidate_id VARCHAR(255) NOT NULL,
        job_id VARCHAR(255),
        tenant_id VARCHAR(255),
        overall_score INTEGER,
        value_alignment JSONB,
        reasoning TEXT,
        recommendations JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 35. Pulse Responses ---
    console.log('📋 Creating pulse_responses table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS pulse_responses (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES users(id)
        tenant_id VARCHAR(255),
        week DATE,
        mood INTEGER,
        stress INTEGER,
        workload INTEGER,
        satisfaction INTEGER,
        burnout_risk VARCHAR(50),
        comments TEXT,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 36. Pulse Alerts ---
    console.log('📋 Creating pulse_alerts table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS pulse_alerts (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES users(id)
        tenant_id VARCHAR(255),
        type VARCHAR(100),
        severity VARCHAR(50),
        message TEXT,
        resolved BOOLEAN DEFAULT false,
        resolved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 37. Test Assignments ---
    console.log('📋 Creating test_assignments table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_assignments (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255),
        candidate_name VARCHAR(255),
        candidate_email VARCHAR(255),
        type VARCHAR(50),
        difficulty VARCHAR(50),
        role VARCHAR(100),
        questions JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 38. Test Submissions ---
    console.log('📋 Creating test_submissions table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_submissions (
        submission_id VARCHAR(255) PRIMARY KEY,
        test_id VARCHAR(255) NOT NULL, -- REFERENCES test_assignments(id)
        candidate_id VARCHAR(255),
        tenant_id VARCHAR(255),
        answers JSONB DEFAULT '[]',
        score INTEGER,
        status VARCHAR(50),
        time_spent INTEGER,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 39. Test Results ---
    console.log('📋 Creating test_results table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_results (
        id SERIAL PRIMARY KEY,
        test_id VARCHAR(255) NOT NULL,
        submission_id VARCHAR(255),
        candidate_id VARCHAR(255),
        score INTEGER,
        remarks TEXT,
        reviewed_by VARCHAR(255),
        reviewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(test_id, candidate_id)
      );
    `);

    // --- 40. Timesheet Periods ---
    console.log('📋 Creating timesheet_periods table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS timesheet_periods (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255),
        period_name VARCHAR(255),
        start_date DATE,
        end_date DATE,
        status VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 41. Employee Timesheets ---
    console.log('📋 Creating employee_timesheets table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_timesheets (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES employee_profiles(id)
        period_id VARCHAR(255) NOT NULL, -- REFERENCES timesheet_periods(id)
        tenant_id VARCHAR(255),
        total_hours_worked DECIMAL(10,2) DEFAULT 0,
        total_overtime_hours DECIMAL(10,2) DEFAULT 0,
        total_break_time INTEGER DEFAULT 0,
        total_regular_hours DECIMAL(10,2) DEFAULT 0,
        regular_pay DECIMAL(15,2) DEFAULT 0,
        overtime_pay DECIMAL(15,2) DEFAULT 0,
        total_gross_pay DECIMAL(15,2) DEFAULT 0,
        submission_status VARCHAR(50) DEFAULT 'draft',
        submitted_date TIMESTAMP,
        submitted_by VARCHAR(255),
        approved_by VARCHAR(255),
        approved_date TIMESTAMP,
        rejection_reason TEXT,
        manager_notes TEXT,
        employee_acknowledged BOOLEAN DEFAULT false,
        acknowledged_date TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 42. Time Entries ---
    console.log('📋 Creating time_entries table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS time_entries (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL, -- REFERENCES employee_profiles(id)
        tenant_id VARCHAR(255),
        entry_date DATE,
        entry_type VARCHAR(50), -- 'clock_in', 'clock_out', etc.
        entry_time TIMESTAMP,
        notes TEXT,
        approval_status VARCHAR(50) DEFAULT 'pending',
        location_verified BOOLEAN DEFAULT false,
        is_manual_entry BOOLEAN DEFAULT false,
        approved_by VARCHAR(255),
        approved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 43. Daily Time Records (Inferred from aggregation logic, but good to have for caching/perf) ---
    console.log('📋 Creating daily_time_records table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS daily_time_records (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL,
        tenant_id VARCHAR(255),
        work_date DATE,
        clock_in TIMESTAMP,
        clock_out TIMESTAMP,
        actual_hours_worked DECIMAL(5,2),
        overtime_hours DECIMAL(5,2),
        attendance_status VARCHAR(50),
        late_arrival_minutes INTEGER DEFAULT 0,
        is_weekend BOOLEAN DEFAULT false,
        is_holiday BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(employee_id, work_date)
      );
    `);

    // --- 44. Candidates (The main profiles table) ---
    console.log('📋 Creating candidates table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS candidates (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255), -- Link to users table if they have a login
        tenant_id VARCHAR(255),
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE,
        phone VARCHAR(50),
        location VARCHAR(255),
        experience VARCHAR(255),
        skills JSONB DEFAULT '[]',
        resume_url TEXT,
        linkedin_url TEXT,
        github_url TEXT,
        portfolio_url TEXT,
        pipeline_stage VARCHAR(100) DEFAULT 'new',
        status VARCHAR(50) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 45. Candidate Stars ---
    console.log('📋 Creating candidate_stars table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS candidate_stars (
        candidate_id VARCHAR(255) NOT NULL,
        recruiter_id VARCHAR(255) NOT NULL, -- REFERENCES users(id)
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (candidate_id, recruiter_id)
      );
    `);

    // --- 46. Interviews ---
    console.log('📋 Creating interviews table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS interviews (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255),
        application_id VARCHAR(255), -- REFERENCES applications(id)
        candidate_id VARCHAR(255) NOT NULL,
        interviewer_id VARCHAR(255), -- REFERENCES users(id)
        job_id VARCHAR(255),
        scheduled_at TIMESTAMP,
        duration_minutes INTEGER DEFAULT 60,
        type VARCHAR(50) DEFAULT 'video',
        status VARCHAR(50) DEFAULT 'scheduled',
        meeting_link TEXT,
        notes TEXT,
        score INTEGER,
        feedback TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 47. Work Schedules ---
    console.log('📋 Creating work_schedules table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS work_schedules (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255),
        employee_id VARCHAR(255) NOT NULL,
        week_start_date DATE,
        schedule_json JSONB, -- Stores complex shift data
        is_published BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 48. Performance Review Cycles ---
    console.log('📋 Creating performance_review_cycles table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS performance_review_cycles (
        id VARCHAR(255) PRIMARY KEY,
        tenant_id VARCHAR(255),
        name VARCHAR(255) NOT NULL,
        start_date DATE,
        end_date DATE,
        status VARCHAR(50) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 49. Performance Goals ---
    console.log('📋 Creating performance_goals table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS performance_goals (
        id VARCHAR(255) PRIMARY KEY,
        review_id VARCHAR(255), -- REFERENCES employee_reviews(id)
        employee_id VARCHAR(255),
        title VARCHAR(255),
        description TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        progress INTEGER DEFAULT 0,
        due_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 50. Saved Searches ---
    console.log('📋 Creating saved_searches table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS saved_searches (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        query JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 51. Messages (Chat) ---
    console.log('📋 Creating messages table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id VARCHAR(255) PRIMARY KEY,
        conversation_id VARCHAR(255) NOT NULL, -- REFERENCES conversations(id)
        sender_id VARCHAR(255) NOT NULL,
        content TEXT,
        attachments JSONB DEFAULT '[]',
        read_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 52. Automation Executions (Logs) ---
    console.log('📋 Creating automation_executions table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS automation_executions (
        id VARCHAR(255) PRIMARY KEY,
        workflow_id VARCHAR(255),
        tenant_id VARCHAR(255),
        status VARCHAR(50),
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP,
        result_json JSONB,
        error_message TEXT
      );
    `);

    // --- 53. Resume Analyses ---
    console.log('📋 Creating resume_analyses table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS resume_analyses (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255),
        organization_id VARCHAR(255),
        tenant_id VARCHAR(255),
        candidate_id VARCHAR(255),
        job_title VARCHAR(255),
        job_description TEXT,
        resume_text TEXT,
        resume_files JSONB,
        analysis_results JSONB,
        parsed_skills JSONB,
        education JSONB,
        experience JSONB,
        ai_summary TEXT,
        total_resumes INTEGER DEFAULT 0,
        average_score DECIMAL(5, 2) DEFAULT 0,
        best_match VARCHAR(255),
        tokens_used INTEGER DEFAULT 0,
        processing_time DECIMAL(10, 2) DEFAULT 0,
        status VARCHAR(50) DEFAULT 'completed',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes for resume_analyses
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_user_id ON resume_analyses(user_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_tenant_id ON resume_analyses(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_candidate_id ON resume_analyses(candidate_id);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_status ON resume_analyses(status);
      CREATE INDEX IF NOT EXISTS idx_resume_analyses_created_at ON resume_analyses(created_at DESC);
    `);

    // --- 54. Candidate Notes ---
    console.log('📋 Creating candidate_notes table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS candidate_notes (
        id SERIAL PRIMARY KEY,
        candidate_id VARCHAR(255) NOT NULL,
        author_id VARCHAR(255),
        content TEXT,
        is_private BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 55. VR Onboarding Progress ---
    console.log('📋 Creating vr_onboarding_progress table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS vr_onboarding_progress (
        id VARCHAR(255) PRIMARY KEY,
        employee_id VARCHAR(255) NOT NULL,
        module_id VARCHAR(255),
        status VARCHAR(50),
        score INTEGER,
        time_spent_seconds INTEGER,
        completed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 56. Email Outbox ---
    console.log('📋 Creating email_outbox table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS email_outbox (
        id SERIAL PRIMARY KEY,
        tenant_id VARCHAR(255),
        recipient VARCHAR(255),
        subject VARCHAR(255),
        body TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        sent_at TIMESTAMP,
        retry_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- 57. Helper: Hiring Posts (Social) ---
    console.log('📋 Creating hiring_posts table...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS hiring_posts (
        id VARCHAR(255) PRIMARY KEY,
        job_id VARCHAR(255),
        platform VARCHAR(50), -- linkedin, twitter, etc
        post_url TEXT,
        views INTEGER DEFAULT 0,
        clicks INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // --- SEEDING ---
    console.log('🌱 Seeding initial data...');

    // 1. Seed Tenant
    const tenantId = 'tenant_1755800890439_nv43i9';
    await client.query(`
      INSERT INTO tenants (id, company_name, plan, status, settings)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (id) DO NOTHING;
    `, [
      tenantId,
      'RecruitPro Corp',
      'enterprise',
      'active',
      JSON.stringify({
        featuresEnabled: ['lead_generation', 'ai_scoring', 'automation', 'analytics'],
        limits: { leads: 10000, campaigns: 100 }
      })
    ]);

    // 2. Seed Super Admin User
    const hashedPassword = await bcrypt.hash('password123', 10);
    const userId = 'user_super_admin_01';

    await client.query(`
      INSERT INTO users (id, email, password_hash, name, role, tenant_id, permissions, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (id) DO NOTHING;
    `, [
      userId,
      'admin@recruitpro.com',
      hashedPassword,
      'Super Admin',
      'super_admin',
      tenantId,
      ['*'],
      'active'
    ]);

    console.log('✅ Database restoration completed successfully!');

  } catch (error) {
    console.error('❌ Database restoration failed:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

restoreDatabase();
