// lib/db.ts - Properly Typed Database Pool
import { Pool, PoolClient, QueryResult, PoolConfig, QueryResultRow } from 'pg'

let pool: Pool | null = null

interface DatabaseError extends Error {
  code?: string
  detail?: string
  hint?: string
  position?: string
  internalPosition?: string
  internalQuery?: string
  where?: string
  schema?: string
  table?: string
  column?: string
  dataType?: string
  constraint?: string
  file?: string
  line?: string
  routine?: string
}

export function getDbPool(): Pool {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL environment variable is not set')
    }

    // Clean the DATABASE_URL (remove any angle brackets if they exist)
    const cleanDbUrl: string = process.env.DATABASE_URL.replace(/[<>]/g, '')

    const poolConfig: PoolConfig = {
      connectionString: cleanDbUrl,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      
      // Connection pool settings
      max: 20, // Maximum number of clients in the pool
      min: 2,  // Minimum number of clients to keep in the pool
      
      // Timeout settings (increased for better reliability)
      connectionTimeoutMillis: 30000, // 30 seconds to establish connection
      idleTimeoutMillis: 300000,      // 5 minutes before closing idle clients
      query_timeout: 60000,           // 60 seconds for query timeout
      
      // Keep-alive settings
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000, // 10 seconds
      
      // Statement timeout (PostgreSQL-specific)
      statement_timeout: 30000, // 30 seconds
    }

    pool = new Pool(poolConfig)

    // Set max listeners to prevent EventEmitter memory leak warnings
    pool.setMaxListeners(20)

    // Handle pool errors
    pool.on('error', (err: DatabaseError) => {
      console.error('Unexpected error on idle database client:', err)
      // Don't exit the process, just log the error
    })

    pool.on('connect', (client: PoolClient) => {
      console.log('New database client connected')
      
      // Set a statement timeout for this client
      client.query('SET statement_timeout = 30000') // 30 seconds
        .catch((err: DatabaseError) => console.warn('Failed to set statement timeout:', err.message))
    })

    // Graceful shutdown handlers - Set max listeners for process to prevent warnings
    process.setMaxListeners(30)
    
    const gracefulShutdown = (): void => {
      console.log('Closing database pool...')
      pool?.end(() => {
        console.log('Database pool closed')
        process.exit(0)
      })
    }

    process.on('SIGINT', gracefulShutdown)
    process.on('SIGTERM', gracefulShutdown)
    process.on('SIGQUIT', gracefulShutdown)

    console.log('Database pool initialized with URL:', cleanDbUrl.substring(0, 30) + '...')
  }

  return pool
}

// Helper function to execute queries with better error handling
export async function executeQuery<T extends QueryResultRow = any>(
  text: string, 
  params?: any[]
): Promise<QueryResult<T>> {
  const pool = getDbPool()
  const start = Date.now()
  
  try {
    console.log('Executing query:', text.substring(0, 100) + '...')
    
    const result: QueryResult<T> = await pool.query(text, params)
    const duration = Date.now() - start
    
    console.log(`Query executed successfully in ${duration}ms, rows: ${result.rowCount}`)
    return result
    
  } catch (error) {
    const duration = Date.now() - start
    const dbError = error as DatabaseError
    console.error(`Query failed after ${duration}ms:`, dbError.message)
    
    // Add more context to the error
    if (dbError.message.includes('timeout')) {
      throw new Error(`Database query timeout after ${duration}ms: ${dbError.message}`)
    }
    
    if (dbError.code === 'ECONNREFUSED') {
      throw new Error('Database connection refused. Please check if the database server is running.')
    }
    
    if (dbError.code === 'ENOTFOUND') {
      throw new Error('Database host not found. Please check the connection URL.')
    }
    
    throw dbError
  }
}

// Helper function to get a client from the pool (for transactions)
export async function getClient(): Promise<PoolClient> {
  const pool = getDbPool()
  const client = await pool.connect()
  
  // Add timeout warning to individual client
  const originalQuery = client.query.bind(client)
  client.query = function<T = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
    const timeout = setTimeout(() => {
      console.warn('Long running query detected:', text.substring(0, 100))
    }, 10000) // Warn after 10 seconds
    
    const result = originalQuery(text, params) as Promise<QueryResult<T>>
    result.finally(() => clearTimeout(timeout))
    return result
  }
  
  return client
}

// Test connection function
export async function testConnection(): Promise<boolean> {
  try {
    console.log('Testing database connection...')
    const result = await executeQuery<{current_time: string, postgres_version: string}>(
      'SELECT NOW() as current_time, version() as postgres_version'
    )
    console.log('Database connection test successful:', result.rows[0].current_time)
    return true
  } catch (error) {
    const dbError = error as DatabaseError
    console.error('Database connection test failed:', dbError.message)
    return false
  }
}

// User interface for database operations
export interface DatabaseUser {
  id: string
  email: string
  name: string
  role: string
  status: string
  phone?: string | null
  avatar?: string | null
  department?: string | null
  companyId?: string | null
  location?: string | null
  title?: string | null
  lastActive: string
  createdAt: string
  lastLogin?: string | null
  updatedAt?: string | null
}

// Query interfaces
export interface CreateUserData {
  name: string
  email: string
  role: string
  status?: string
  phone?: string
  avatar?: string
  department?: string
  companyId?: string
  location?: string
  title?: string
}

export interface UpdateUserData {
  name?: string
  email?: string
  role?: string
  status?: string
  phone?: string
  avatar?: string
  department?: string
  companyId?: string
  location?: string
  title?: string
}