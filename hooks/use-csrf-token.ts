import { useState, useEffect } from 'react';
import { getCsrfToken, fetchCsrfToken } from '@/lib/csrf-client';

/**
 * React hook for CSRF token management
 *
 * Usage:
 * ```tsx
 * const { csrfToken, loading, error, refreshToken } = useCsrfToken();
 *
 * // Use in fetch requests
 * fetch('/api/endpoint', {
 *   method: 'POST',
 *   headers: {
 *     'X-CSRF-Token': csrfToken,
 *     'Content-Type': 'application/json',
 *   },
 *   body: JSON.stringify(data),
 * });
 * ```
 */
export function useCsrfToken() {
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadToken = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getCsrfToken();
      setCsrfToken(token);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load CSRF token'));
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadToken();
  }, []);

  const refreshToken = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await fetchCsrfToken();
      setCsrfToken(token);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to refresh CSRF token'));
    } finally {
      setLoading(false);
    }
  };

  return {
    csrfToken,
    loading,
    error,
    refreshToken,
  };
}
