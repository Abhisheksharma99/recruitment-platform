// lib/api-client.ts - API client helper with automatic cookie inclusion

/**
 * Fetch wrapper that automatically includes credentials (cookies)
 * for same-origin API requests
 */
export async function apiFetch(url: string, options: RequestInit = {}) {
  return fetch(url, {
    ...options,
    credentials: 'include', // Always include cookies
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
}

/**
 * Helper for GET requests
 */
export async function apiGet(url: string) {
  return apiFetch(url, { method: 'GET' })
}

/**
 * Helper for POST requests
 */
export async function apiPost(url: string, data?: any) {
  return apiFetch(url, {
    method: 'POST',
    body: data ? JSON.stringify(data) : undefined,
  })
}

/**
 * Helper for PUT requests
 */
export async function apiPut(url: string, data?: any) {
  return apiFetch(url, {
    method: 'PUT',
    body: data ? JSON.stringify(data) : undefined,
  })
}

/**
 * Helper for PATCH requests
 */
export async function apiPatch(url: string, data?: any) {
  return apiFetch(url, {
    method: 'PATCH',
    body: data ? JSON.stringify(data) : undefined,
  })
}

/**
 * Helper for DELETE requests
 */
export async function apiDelete(url: string) {
  return apiFetch(url, { method: 'DELETE' })
}
