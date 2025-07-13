// scripts/fix-role-constraint.ts
// Run with: npx tsx scripts/fix-role-constraint.ts

import { Pool } from 'pg'
import bcrypt from 'bcryptjs'

const DATABASE_URL = "postgresql://neocodehub:neocodehubDB%401973@34.46.83.84:5432/neocodehub"
const SUPER_ADMIN_PASSWORD = "superadmin123"

const pool = new Pool({
  connectionString: DATABASE_URL,
})

async function executeQuery(text: string, params?: any[]) {
  const client = await pool.connect()
  try {
    const result = await client.query(text, params)
    return result
  } finally {
    client.release()
  }
}

async function fixRoleConstraintAndCreateSuperAdmin() {
  try {
    console.log('🔧 FIXING ROLE CONSTRAINT AND CREATING SUPER ADMIN')
    console.log('='.repeat(60))

    // STEP 1: Check current role constraint
    console.log('📊 STEP 1: Checking current role constraint...')
    
    const constraintInfo = await executeQuery(`
      SELECT conname, pg_get_constraintdef(oid) as definition
      FROM pg_constraint 
      WHERE conname = 'users_role_check'
    `)

    if (constraintInfo.rows.length > 0) {
      console.log('🔍 Current constraint:', constraintInfo.rows[0].definition)
    }

    // STEP 2: Check what roles currently exist
    console.log('\n📊 STEP 2: Checking existing roles in database...')
    const existingRoles = await executeQuery(`
      SELECT DISTINCT role FROM users WHERE role IS NOT NULL
    `)
    
    console.log('📋 Current roles in database:')
    existingRoles.rows.forEach(row => {
      console.log(`   - ${row.role}`)
    })

    // STEP 3: Drop the existing constraint
    console.log('\n🔧 STEP 3: Dropping existing role constraint...')
    try {
      await executeQuery(`ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check`)
      console.log('✅ Old constraint dropped')
    } catch (error) {
      console.log('⚠️  No existing constraint to drop or error:', error.message)
    }

    // STEP 4: Create new constraint with super_admin included
    console.log('\n🔧 STEP 4: Creating new role constraint with super_admin...')
    try {
      await executeQuery(`
        ALTER TABLE users 
        ADD CONSTRAINT users_role_check 
        CHECK (role IN ('admin', 'recruiter', 'candidate', 'super_admin'))
      `)
      console.log('✅ New constraint created with super_admin support')
    } catch (error) {
      console.log('⚠️  Error creating constraint:', error.message)
      console.log('🔄 Trying alternative constraint...')
      
      // Alternative: more flexible constraint
      await executeQuery(`
        ALTER TABLE users 
        ADD CONSTRAINT users_role_check 
        CHECK (role IN ('admin', 'recruiter', 'candidate', 'super_admin', 'user', 'manager'))
      `)
      console.log('✅ Flexible constraint created')
    }

    // STEP 5: Verify constraint is working
    console.log('\n✅ STEP 5: Verifying new constraint...')
    const newConstraintInfo = await executeQuery(`
      SELECT conname, pg_get_constraintdef(oid) as definition
      FROM pg_constraint 
      WHERE conname = 'users_role_check'
    `)

    if (newConstraintInfo.rows.length > 0) {
      console.log('🔍 New constraint:', newConstraintInfo.rows[0].definition)
    }

    // STEP 6: Create super admin user
    console.log('\n👑 STEP 6: Creating super admin user...')
    
    // Check if super admin already exists
    const existing = await executeQuery(`
      SELECT id, email FROM users WHERE email = 'superadmin@recruitpro.com'
    `)

    if (existing.rows.length > 0) {
      console.log('⚠️  Super admin already exists, updating...')
      
      // Hash the password
      const hashedPassword = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 12)
      
      // Update existing super admin
      await executeQuery(`
        UPDATE users 
        SET 
          name = 'Platform Super Administrator',
          role = 'super_admin',
          status = 'active',
          is_active = true,
          email_verified = true,
          password_hash = $1,
          must_change_password = false,
          subscription = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE email = 'superadmin@recruitpro.com'
      `, [
        hashedPassword,
        JSON.stringify({
          tier: "unlimited",
          features: ["all"]
        })
      ])
      
      console.log('✅ Super admin updated successfully')
    } else {
      console.log('🔄 Creating new super admin...')
      
      // Hash the password
      const hashedPassword = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 12)
      
      // Create super admin
      await executeQuery(`
        INSERT INTO users (
          id, email, name, role, status, is_active,
          email_verified, password_hash, must_change_password,
          subscription, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `, [
        'super_admin_001',
        'superadmin@recruitpro.com',
        'Platform Super Administrator',
        'super_admin',
        'active',
        true,
        true,
        hashedPassword,
        false,
        JSON.stringify({
          tier: "unlimited",
          features: ["all"]
        })
      ])
      
      console.log('✅ Super admin created successfully')
    }

    // STEP 7: Verify creation
    console.log('\n📊 STEP 7: Verifying super admin...')
    const verify = await executeQuery(`
      SELECT id, email, name, role, password_hash, is_active
      FROM users 
      WHERE email = 'superadmin@recruitpro.com'
    `)

    if (verify.rows.length > 0) {
      const admin = verify.rows[0]
      console.log('📋 SUPER ADMIN DETAILS:')
      console.log(`   ID: ${admin.id}`)
      console.log(`   Email: ${admin.email}`)
      console.log(`   Name: ${admin.name}`)
      console.log(`   Role: ${admin.role}`)
      console.log(`   Active: ${admin.is_active}`)
      console.log(`   Password Hash: ${admin.password_hash.substring(0, 20)}...`)
      
      // Test password
      const passwordWorks = await bcrypt.compare(SUPER_ADMIN_PASSWORD, admin.password_hash)
      console.log(`   Password Test: ${passwordWorks ? '✅ WORKS' : '❌ FAILED'}`)
      
      if (passwordWorks) {
        console.log('\n🎉 SUCCESS: Super admin setup complete!')
        console.log('\n🚀 SUPER ADMIN LOGIN CREDENTIALS:')
        console.log(`   📧 Email: superadmin@recruitpro.com`)
        console.log(`   🔑 Password: ${SUPER_ADMIN_PASSWORD}`)
        console.log(`   🌐 Login URL: /super-admin/login`)
        console.log('\n✅ Ready to deploy super admin login API and form!')
      }
    }

    // STEP 8: Show all roles now supported
    console.log('\n📋 STEP 8: All supported roles:')
    const allRoles = await executeQuery(`
      SELECT DISTINCT role FROM users WHERE role IS NOT NULL ORDER BY role
    `)
    
    allRoles.rows.forEach(row => {
      console.log(`   ✅ ${row.role}`)
    })

  } catch (error) {
    console.error('💥 Error:', error)
    console.log('\n🔧 TROUBLESHOOTING:')
    console.log('If this fails, you might need to manually run:')
    console.log('ALTER TABLE users DROP CONSTRAINT users_role_check;')
    console.log('ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN (\'admin\', \'recruiter\', \'candidate\', \'super_admin\'));')
  } finally {
    await pool.end()
  }
}

fixRoleConstraintAndCreateSuperAdmin()