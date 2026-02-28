/**
 * Client-side CSRF Token Management
 *
 * Utilities for including CSRF tokens in API requests from the browser.
 */

/**
 * Get CSRF token from cookies (client-side)
 */
export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') {
    return null; // Server-side
  }

  const cookies = document.cookie.split(';');
  const csrfCookie = cookies.find(cookie => cookie.trim().startsWith('csrf-token='));

  if (!csrfCookie) {
    return null;
  }

  return csrfCookie.split('=')[1];
}

/**
 * Fetch CSRF token from server
 */
export async function fetchCsrfToken(): Promise<string | null> {
  try {
    const response = await fetch('/api/auth/csrf', {
      method: 'GET',
      credentials: 'same-origin',
    });

    if (!response.ok) {
      console.error('Failed to fetch CSRF token:', response.statusText);
      return null;
    }

    const data = await response.json();
    return data.csrfToken || null;
  } catch (error) {
    console.error('Error fetching CSRF token:', error);
    return null;
  }
}

/**
 * Get CSRF token (from cookie or fetch from server)
 */
export async function getCsrfToken(): Promise<string | null> {
  // Try to get from cookie first
  let token = getCsrfTokenFromCookie();

  // If not in cookie, fetch from server
  if (!token) {
    token = await fetchCsrfToken();
  }

  return token;
}

/**
 * Add CSRF token to fetch headers
 * Use this when making API requests with fetch()
 */
export async function addCsrfHeader(headers: HeadersInit = {}): Promise<HeadersInit> {
  const token = await getCsrfToken();

  if (!token) {
    console.warn('No CSRF token available');
    return headers;
  }

  return {
    ...headers,
    'X-CSRF-Token': token,
  };
}

/**
 * Create fetch wrapper with automatic CSRF token inclusion
 */
export async function fetchWithCsrf(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const method = options.method?.toUpperCase() || 'GET';

  // Only add CSRF token for state-changing methods
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
    options.headers = await addCsrfHeader(options.headers);
  }

  return fetch(url, {
    ...options,
    credentials: 'same-origin', // Include cookies
  });
}

/**
 * Helper for common API methods with CSRF protection
 */
export const apiClient = {
  async get<T = any>(url: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(url, {
      ...options,
      method: 'GET',
      credentials: 'same-origin',
    });

    if (!response.ok) {
      throw new Error(`GET ${url} failed: ${response.statusText}`);
    }

    return response.json();
  },

  async post<T = any>(url: string, data?: any, options: RequestInit = {}): Promise<T> {
    const response = await fetchWithCsrf(url, {
      ...options,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      throw new Error(`POST ${url} failed: ${response.statusText}`);
    }

    return response.json();
  },

  async put<T = any>(url: string, data?: any, options: RequestInit = {}): Promise<T> {
    const response = await fetchWithCsrf(url, {
      ...options,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      throw new Error(`PUT ${url} failed: ${response.statusText}`);
    }

    return response.json();
  },

  async delete<T = any>(url: string, options: RequestInit = {}): Promise<T> {
    const response = await fetchWithCsrf(url, {
      ...options,
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(`DELETE ${url} failed: ${response.statusText}`);
    }

    return response.json();
  },

  async patch<T = any>(url: string, data?: any, options: RequestInit = {}): Promise<T> {
    const response = await fetchWithCsrf(url, {
      ...options,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      throw new Error(`PATCH ${url} failed: ${response.statusText}`);
    }

    return response.json();
  },
};
