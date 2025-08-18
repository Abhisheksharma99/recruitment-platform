// app/api/test-pool/route.ts - Properly Typed Test Pool
import { NextResponse } from "next/server"
import { testConnection, executeQuery, getDbPool } from "@/lib/db"
import { getCurrentUser } from "@/lib/auth"
import type { Pool } from 'pg'

// Response interfaces
interface PoolStats {
  totalCount: number
  idleCount: number
  waitingCount: number
}

interface DatabaseInfo {
  timestamp: string
  serverProcessIds: number[]
  usersTableSchema: TableColumn[] | null
}

interface TableColumn {
  column_name: string
  data_type: string
  is_nullable: string
}

interface TestResult {
  basicConnection: boolean
  poolStats: PoolStats
  concurrentQueries: number
  usersTableExists: boolean
  userCount: number
  transactionTest: boolean
}

interface SuccessResponse {
  success: true
  message: string
  tests: TestResult
  databaseInfo: DatabaseInfo
  recommendations: string[]
}

interface ErrorResponse {
  success: false
  error: string
  errorType: string
  troubleshooting: string[]
  databaseUrl: string
  suggestions: string[]
}

interface DatabaseError extends Error {
  code?: string
  detail?: string
}

interface ConcurrentQueryResult {
  query_number: number
  timestamp: string
  pid: number
}

interface CountResult {
  count: string
}

interface TimeVersionResult {
  current_time: string
  postgres_version: string
}

interface TransactionResult {
  transaction_time: string
}

export async function GET(): Promise<NextResponse<SuccessResponse | ErrorResponse>> {
  try {
    // CRITICAL SECURITY: Only super_admin can access database diagnostics
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json<ErrorResponse>({
        success: false,
        error: "Unauthorized",
        errorType: "Authentication Required",
        troubleshooting: ["User must be authenticated to access database diagnostics"],
        databaseUrl: "Hidden",
        suggestions: ["Please log in with super admin credentials"]
      }, { status: 401 })
    }

    if (user.role !== "super_admin") {
      return NextResponse.json<ErrorResponse>({
        success: false,
        error: "Forbidden - Super admin access required",
        errorType: "Insufficient Permissions",
        troubleshooting: ["Only super administrators can access database diagnostics"],
        databaseUrl: "Hidden",
        suggestions: ["Contact your system administrator"]
      }, { status: 403 })
    }
    
    console.log('=== Testing Database Pool ===')
    
    // Test 1: Basic connection test
    console.log('Test 1: Basic connection test...')
    const connectionTest: boolean = await testConnection()
    
    if (!connectionTest) {
      return NextResponse.json<ErrorResponse>({
        success: false,
        error: "Basic connection test failed",
        errorType: "Connection Failed",
        troubleshooting: [
          "Database connection could not be established",
          "Check DATABASE_URL configuration",
          "Verify database server is running"
        ],
        databaseUrl: process.env.DATABASE_URL ? 
          process.env.DATABASE_URL.replace(/\/\/.*@/, '//***:***@') : 
          'Not set',
        suggestions: [
          "Check your .env.local file",
          "Verify database credentials",
          "Test network connectivity"
        ]
      }, { status: 500 })
    }
    
    // Test 2: Pool stats
    console.log('Test 2: Getting pool stats...')
    const pool: Pool = getDbPool()
    const poolStats: PoolStats = {
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount
    }
    console.log('Pool stats:', poolStats)
    
    // Test 3: Multiple concurrent queries
    console.log('Test 3: Testing concurrent queries...')
    const concurrentPromises: Promise<any>[] = []
    for (let i = 0; i < 5; i++) {
      concurrentPromises.push(
        executeQuery<ConcurrentQueryResult>(
          `SELECT ${i + 1} as query_number, NOW() as timestamp, pg_backend_pid() as pid`
        )
      )
    }
    
    const concurrentResults = await Promise.all(concurrentPromises)
    console.log(`Successfully executed ${concurrentResults.length} concurrent queries`)
    
    // Test 4: Check if users table exists and get schema
    console.log('Test 4: Checking users table...')
    const tableCheck = await executeQuery<TableColumn>(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable 
      FROM information_schema.columns 
      WHERE table_name = 'users' 
      AND table_schema = 'public'
      ORDER BY ordinal_position
    `)
    
    const usersTableExists: boolean = tableCheck.rows.length > 0
    console.log('Users table exists:', usersTableExists)
    
    let userCount = 0
    if (usersTableExists) {
      const countResult = await executeQuery<CountResult>('SELECT COUNT(*) as count FROM users')
      userCount = parseInt(countResult.rows[0].count)
      console.log('Users count:', userCount)
    }
    
    // Test 5: Test transaction
    console.log('Test 5: Testing transaction...')
    const client = await pool.connect()
    let transactionTime: string
    try {
      await client.query('BEGIN')
      const transactionResult = await client.query<TransactionResult>('SELECT NOW() as transaction_time')
      transactionTime = transactionResult.rows[0].transaction_time
      await client.query('COMMIT')
      console.log('Transaction test successful')
    } catch (transactionError) {
      await client.query('ROLLBACK')
      throw transactionError
    } finally {
      client.release()
    }
    
    console.log('=== All Database Pool Tests Passed ===')
    
    const successResponse: SuccessResponse = {
      success: true,
      message: "All database pool tests passed successfully",
      tests: {
        basicConnection: true,
        poolStats,
        concurrentQueries: concurrentResults.length,
        usersTableExists,
        userCount,
        transactionTest: true
      },
      databaseInfo: {
        timestamp: concurrentResults[0].rows[0].timestamp,
        serverProcessIds: concurrentResults.map(r => r.rows[0].pid),
        usersTableSchema: usersTableExists ? tableCheck.rows : null
      },
      recommendations: usersTableExists ? [] : [
        "Users table does not exist. You may need to run database migrations.",
        "Create the users table using the provided SQL schema."
      ]
    }
    
    return NextResponse.json(successResponse)
    
  } catch (error) {
    console.error('=== Database Pool Test Failed ===')
    const dbError = error as DatabaseError
    console.error('Error type:', dbError.constructor.name)
    console.error('Error message:', dbError.message)
    console.error('Error stack:', dbError.stack)
    
    let errorType = 'Unknown Error'
    let troubleshooting: string[] = []
    
    if (dbError.message.includes('timeout')) {
      errorType = 'Connection Timeout'
      troubleshooting = [
        'The database server is taking too long to respond',
        'Check if the database server is running',
        'Verify network connectivity to the database host',
        'Consider increasing the connection timeout values'
      ]
    } else if (dbError.message.includes('connection refused')) {
      errorType = 'Connection Refused'
      troubleshooting = [
        'The database server refused the connection',
        'Check if PostgreSQL is running on the specified host and port',
        'Verify firewall settings allow connections to the database port',
        'Confirm the database server is configured to accept external connections'
      ]
    } else if (dbError.message.includes('host not found')) {
      errorType = 'Host Not Found'
      troubleshooting = [
        'The database host could not be resolved',
        'Verify the hostname or IP address in DATABASE_URL is correct',
        'Check DNS resolution if using a hostname',
        'Ensure the network can reach the database host'
      ]
    } else if (dbError.message.includes('authentication')) {
      errorType = 'Authentication Failed'
      troubleshooting = [
        'Database credentials are incorrect',
        'Verify username and password in DATABASE_URL',
        'Check if the database user has proper permissions',
        'Confirm the database name is correct'
      ]
    }
    
    const errorResponse: ErrorResponse = {
      success: false,
      error: dbError.message,
      errorType,
      troubleshooting,
      databaseUrl: process.env.DATABASE_URL ? 
        process.env.DATABASE_URL.replace(/\/\/.*@/, '//***:***@') : 
        'Not set',
      suggestions: [
        'Check your .env.local file has the correct DATABASE_URL',
        'Ensure the database server is running and accessible',
        'Verify your database credentials are correct',
        'Test the connection from your local machine',
        'Check firewall and network connectivity'
      ]
    }
    
    return NextResponse.json(errorResponse, { status: 500 })
  }
}