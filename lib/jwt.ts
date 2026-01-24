// Simple JWT implementation for demo purposes
// In production, use a proper JWT library

export interface JWTPayload {
  sessionId: any
  permissions: string[]
  userId: string
  email: string
  name: string
  role: string
  tenantId: string | null
  subscription?: {
    tier: string
    features: string[]
  }
  exp: number
}

const JWT_SECRET = process.env.JWT_SECRET || "demo-secret-key-change-in-production"

// Simple base64 encoding/decoding for demo
function base64UrlEncode(str: string): string {
  return Buffer.from(str).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "")
}

function base64UrlDecode(str: string): string {
  str += new Array(5 - (str.length % 4)).join("=")
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString()
}

export function signJWT(payload: Omit<JWTPayload, "exp">): string {
  const header = {
    alg: "HS256",
    typ: "JWT",
  }

  const now = Math.floor(Date.now() / 1000)
  const fullPayload = {
    ...payload,
    exp: now + 7 * 24 * 60 * 60, // 7 days
  }

  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload))

  // Simple signature for demo (in production, use proper HMAC)
  const signature = base64UrlEncode(`${encodedHeader}.${encodedPayload}.${JWT_SECRET}`)

  return `${encodedHeader}.${encodedPayload}.${signature}`
}

export function verifyJWT(token: string): JWTPayload | null {
  try {
    const [header, payload, signature] = token.split(".")

    if (!header || !payload || !signature) {
      return null
    }

    // Verify signature (simple check for demo)
    const expectedSignature = base64UrlEncode(`${header}.${payload}.${JWT_SECRET}`)
    if (signature !== expectedSignature) {
      return null
    }

    const decodedPayload = JSON.parse(base64UrlDecode(payload)) as JWTPayload

    // Check expiration
    const now = Math.floor(Date.now() / 1000)
    if (decodedPayload.exp < now) {
      return null
    }

    return decodedPayload
  } catch (error) {
    console.error("JWT verification failed:", error)
    return null
  }
}
