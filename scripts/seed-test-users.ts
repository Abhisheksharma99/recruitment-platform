#!/usr/bin/env npx tsx

import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const connectionString = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/recruitment_platform";

const pool = new Pool({
  connectionString,
});

async function seedTestUsers() {
  const client = await pool.connect();

  try {
    console.log('🌱 Seeding test users...\n');

    const tenantId = 'tenant_1755800890439_nv43i9';
    const password = 'password123'; // Same password for all test users
    const hashedPassword = await bcrypt.hash(password, 10);

    const testUsers = [
      // Admins
      {
        id: 'user_admin_01',
        email: 'admin1@recruitpro.com',
        name: 'John Admin',
        role: 'admin',
        phone: '+1-555-0101',
        department: 'Management',
        title: 'Platform Administrator'
      },
      {
        id: 'user_admin_02',
        email: 'admin2@recruitpro.com',
        name: 'Sarah Admin',
        role: 'admin',
        phone: '+1-555-0102',
        department: 'Management',
        title: 'System Administrator'
      },

      // Recruiters
      {
        id: 'user_recruiter_01',
        email: 'recruiter1@recruitpro.com',
        name: 'Mike Recruiter',
        role: 'recruiter',
        phone: '+1-555-0201',
        department: 'Human Resources',
        title: 'Senior Recruiter',
        experience: '5 years'
      },
      {
        id: 'user_recruiter_02',
        email: 'recruiter2@recruitpro.com',
        name: 'Emily Recruiter',
        role: 'recruiter',
        phone: '+1-555-0202',
        department: 'Human Resources',
        title: 'Technical Recruiter',
        experience: '3 years'
      },
      {
        id: 'user_recruiter_03',
        email: 'recruiter3@recruitpro.com',
        name: 'David Recruiter',
        role: 'recruiter',
        phone: '+1-555-0203',
        department: 'Human Resources',
        title: 'Lead Recruiter',
        experience: '7 years'
      },

      // Candidates
      {
        id: 'user_candidate_01',
        email: 'candidate1@example.com',
        name: 'Alice Johnson',
        role: 'candidate',
        phone: '+1-555-0301',
        title: 'Senior Software Engineer',
        experience: '6 years',
        location: 'San Francisco, CA',
        education: 'BS Computer Science, Stanford University',
        skills: JSON.stringify(['JavaScript', 'React', 'Node.js', 'Python', 'AWS'])
      },
      {
        id: 'user_candidate_02',
        email: 'candidate2@example.com',
        name: 'Bob Smith',
        role: 'candidate',
        phone: '+1-555-0302',
        title: 'Full Stack Developer',
        experience: '4 years',
        location: 'New York, NY',
        education: 'BS Software Engineering, MIT',
        skills: JSON.stringify(['Java', 'Spring Boot', 'React', 'PostgreSQL', 'Docker'])
      },
      {
        id: 'user_candidate_03',
        email: 'candidate3@example.com',
        name: 'Carol Martinez',
        role: 'candidate',
        phone: '+1-555-0303',
        title: 'Frontend Developer',
        experience: '3 years',
        location: 'Austin, TX',
        education: 'BS Computer Science, UT Austin',
        skills: JSON.stringify(['React', 'TypeScript', 'CSS', 'Vue.js', 'Figma'])
      },
      {
        id: 'user_candidate_04',
        email: 'candidate4@example.com',
        name: 'Daniel Lee',
        role: 'candidate',
        phone: '+1-555-0304',
        title: 'Backend Engineer',
        experience: '5 years',
        location: 'Seattle, WA',
        education: 'MS Computer Science, University of Washington',
        skills: JSON.stringify(['Python', 'Django', 'PostgreSQL', 'Redis', 'Kubernetes'])
      },
      {
        id: 'user_candidate_05',
        email: 'candidate5@example.com',
        name: 'Emma Wilson',
        role: 'candidate',
        phone: '+1-555-0305',
        title: 'DevOps Engineer',
        experience: '4 years',
        location: 'Remote',
        education: 'BS Information Technology, Georgia Tech',
        skills: JSON.stringify(['AWS', 'Terraform', 'Docker', 'Kubernetes', 'CI/CD'])
      },
      {
        id: 'user_candidate_06',
        email: 'candidate6@example.com',
        name: 'Frank Brown',
        role: 'candidate',
        phone: '+1-555-0306',
        title: 'Data Engineer',
        experience: '5 years',
        location: 'Boston, MA',
        education: 'MS Data Science, Harvard University',
        skills: JSON.stringify(['Python', 'Spark', 'Airflow', 'SQL', 'AWS'])
      },
      {
        id: 'user_candidate_07',
        email: 'candidate7@example.com',
        name: 'Grace Taylor',
        role: 'candidate',
        phone: '+1-555-0307',
        title: 'UI/UX Designer',
        experience: '4 years',
        location: 'Los Angeles, CA',
        education: 'BFA Design, Art Center College of Design',
        skills: JSON.stringify(['Figma', 'Adobe XD', 'Sketch', 'User Research', 'Prototyping'])
      },
      {
        id: 'user_candidate_08',
        email: 'candidate8@example.com',
        name: 'Henry Davis',
        role: 'candidate',
        phone: '+1-555-0308',
        title: 'Mobile Developer',
        experience: '3 years',
        location: 'Chicago, IL',
        education: 'BS Computer Science, Northwestern University',
        skills: JSON.stringify(['React Native', 'Swift', 'Kotlin', 'Firebase', 'iOS'])
      },
      {
        id: 'user_candidate_09',
        email: 'candidate9@example.com',
        name: 'Iris Chen',
        role: 'candidate',
        phone: '+1-555-0309',
        title: 'QA Engineer',
        experience: '4 years',
        location: 'Portland, OR',
        education: 'BS Software Engineering, Oregon State',
        skills: JSON.stringify(['Selenium', 'Jest', 'Cypress', 'API Testing', 'Automation'])
      },
      {
        id: 'user_candidate_10',
        email: 'candidate10@example.com',
        name: 'Jack Anderson',
        role: 'candidate',
        phone: '+1-555-0310',
        title: 'Product Manager',
        experience: '6 years',
        location: 'Denver, CO',
        education: 'MBA, University of Colorado',
        skills: JSON.stringify(['Product Strategy', 'Agile', 'JIRA', 'Analytics', 'Roadmapping'])
      }
    ];

    for (const user of testUsers) {
      const currentTimestamp = new Date().toISOString();

      await client.query(`
        INSERT INTO users (
          id, email, password_hash, name, role, tenant_id,
          phone, location, department, title, experience, skills, education,
          status, is_active, email_verified, must_change_password,
          created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
        ON CONFLICT (email) DO NOTHING
      `, [
        user.id,
        user.email,
        hashedPassword,
        user.name,
        user.role,
        tenantId,
        user.phone || null,
        user.location || null,
        user.department || null,
        user.title || null,
        user.experience || null,
        user.skills || null,
        user.education || null,
        'active',
        true,
        true,
        false,
        currentTimestamp,
        currentTimestamp
      ]);

      console.log(`✅ Created ${user.role}: ${user.email} (${user.name})`);
    }

    console.log('\n🎉 Test users seeded successfully!\n');
    console.log('📝 All users have the password: password123\n');
    console.log('User Credentials:');
    console.log('═'.repeat(70));
    console.log('\n👑 Super Admin:');
    console.log('   Email: admin@recruitpro.com');
    console.log('   Password: password123');

    console.log('\n🔧 Admins:');
    console.log('   Email: admin1@recruitpro.com | Password: password123 (John Admin)');
    console.log('   Email: admin2@recruitpro.com | Password: password123 (Sarah Admin)');

    console.log('\n💼 Recruiters:');
    console.log('   Email: recruiter1@recruitpro.com | Password: password123 (Mike Recruiter)');
    console.log('   Email: recruiter2@recruitpro.com | Password: password123 (Emily Recruiter)');
    console.log('   Email: recruiter3@recruitpro.com | Password: password123 (David Recruiter)');

    console.log('\n👥 Candidates:');
    console.log('   Email: candidate1@example.com | Password: password123 (Alice Johnson - Sr. Software Engineer)');
    console.log('   Email: candidate2@example.com | Password: password123 (Bob Smith - Full Stack Developer)');
    console.log('   Email: candidate3@example.com | Password: password123 (Carol Martinez - Frontend Developer)');
    console.log('   Email: candidate4@example.com | Password: password123 (Daniel Lee - Backend Engineer)');
    console.log('   Email: candidate5@example.com | Password: password123 (Emma Wilson - DevOps Engineer)');
    console.log('   Email: candidate6@example.com | Password: password123 (Frank Brown - Data Engineer)');
    console.log('   Email: candidate7@example.com | Password: password123 (Grace Taylor - UI/UX Designer)');
    console.log('   Email: candidate8@example.com | Password: password123 (Henry Davis - Mobile Developer)');
    console.log('   Email: candidate9@example.com | Password: password123 (Iris Chen - QA Engineer)');
    console.log('   Email: candidate10@example.com | Password: password123 (Jack Anderson - Product Manager)');
    console.log('\n' + '═'.repeat(70) + '\n');

  } catch (error) {
    console.error('❌ Error seeding users:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seedTestUsers().catch(console.error);
