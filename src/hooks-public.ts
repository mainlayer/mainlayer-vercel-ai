'use client';

/**
 * Public-facing React hooks with the API shape specified in the integration contract.
 *
 * These hooks proxy API calls through server-side routes so the Mainlayer API key
 * never reaches the browser bundle.
 *
 * @example
 * ```tsx
 * import { useMainlayer } from '@mainlayer/vercel-ai'
 *
 * function ChatPaywall() {
 *   const { pay, checkAccess, isLoading, error } = useMainlayer()
 *
 *   const handlePay = async () => {
 *     await pay('res_abc123', 'wallet_xyz')
 *   }
 * }
 * ```
 */

import { useState, useEffect, useCallback } from 'react';
import type { PayResult, EntitlementResult, Resource } from './types';

// ---------------------------------------------------------------------------
// useMainlayer
// ---------------------------------------------------------------------------

export interface UseMainlayerReturn {
  /**
   * Pay for a resource. Posts to `/api/mainlayer/pay`.
   */
  pay: (resourceId: string, payerId: string) => Promise<PayResult>;

  /**
   * Check access for a resource. Calls `/api/mainlayer/check-access`.
   */
  checkAccess: (resourceId: string, payerId: string) => Promise<EntitlementResult>;

  /**
   * Discover resources. Calls `/api/mainlayer/discover`.
   */
  discover: (query?: string) => Promise<Resource[]>;

  /** True while any request is in-flight. */
  isLoading: boolean;

  /** The most recent error, or null. */
  error: Error | null;
}

/**
 * General-purpose hook for interacting with the Mainlayer payments API.
 *
 * All calls route through server-side Next.js API routes to keep credentials
 * server-only.
 *
 * @param _apiKey - Ignored in this hook (kept for API symmetry); the API key
 *   is only used server-side via the route handlers.
 */
export function useMainlayer(_apiKey?: string): UseMainlayerReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const withLoading = useCallback(
    async <T>(fn: () => Promise<T>): Promise<T> => {
      setIsLoading(true);
      setError(null);
      try {
        return await fn();
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        setError(e);
        throw e;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const pay = useCallback(
    (resourceId: string, payerId: string): Promise<PayResult> =>
      withLoading(async () => {
        const res = await fetch('/api/mainlayer/pay', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resource_id: resourceId, payer_wallet: payerId }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(body.message ?? `Payment failed: ${res.status}`);
        }
        return res.json() as Promise<PayResult>;
      }),
    [withLoading],
  );

  const checkAccess = useCallback(
    (resourceId: string, payerId: string): Promise<EntitlementResult> =>
      withLoading(async () => {
        const params = new URLSearchParams({
          resource_id: resourceId,
          payer_wallet: payerId,
        });
        const res = await fetch(`/api/mainlayer/check-access?${params.toString()}`);
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(body.message ?? `Access check failed: ${res.status}`);
        }
        return res.json() as Promise<EntitlementResult>;
      }),
    [withLoading],
  );

  const discover = useCallback(
    (query?: string): Promise<Resource[]> =>
      withLoading(async () => {
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        const res = await fetch(`/api/mainlayer/discover?${params.toString()}`);
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(body.message ?? `Discover failed: ${res.status}`);
        }
        return res.json() as Promise<Resource[]>;
      }),
    [withLoading],
  );

  return { pay, checkAccess, discover, isLoading, error };
}

// ---------------------------------------------------------------------------
// useEntitlement
// ---------------------------------------------------------------------------

export interface UseEntitlementReturn {
  /** Whether the payer currently has access. `undefined` while loading. */
  hasAccess: boolean | undefined;
  /** True while the entitlement check is in-flight. */
  loading: boolean;
  /** Trigger a payment and re-check entitlement. */
  pay: () => Promise<PayResult>;
  /** The most recent error, or null. */
  error: Error | null;
  /** Manually re-check entitlement. */
  recheck: () => Promise<void>;
}

/**
 * Hook that automatically checks entitlement on mount and exposes a `pay()`
 * function to purchase access and re-check.
 *
 * @param resourceId - The resource to check access for.
 * @param payerId - The wallet address to check.
 *
 * @example
 * ```tsx
 * function PremiumContent({ resourceId, wallet }: Props) {
 *   const { hasAccess, loading, pay } = useEntitlement(resourceId, wallet)
 *
 *   if (loading) return <Spinner />
 *   if (!hasAccess) return <button onClick={pay}>Unlock Access</button>
 *   return <SecretContent />
 * }
 * ```
 */
export function useEntitlement(
  resourceId: string,
  payerId: string,
): UseEntitlementReturn {
  const [hasAccess, setHasAccess] = useState<boolean | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const recheck = useCallback(async (): Promise<void> => {
    if (!resourceId || !payerId) return;

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        resource_id: resourceId,
        payer_wallet: payerId,
      });
      const res = await fetch(`/api/mainlayer/check-access?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Access check failed: ${res.status}`);
      }
      const data = (await res.json()) as EntitlementResult;
      setHasAccess(data.has_access);
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      setError(e);
      setHasAccess(false);
    } finally {
      setLoading(false);
    }
  }, [resourceId, payerId]);

  // Auto-check on mount and when ids change
  useEffect(() => {
    void recheck();
  }, [recheck]);

  const pay = useCallback(async (): Promise<PayResult> => {
    setError(null);

    try {
      const res = await fetch('/api/mainlayer/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId, payer_wallet: payerId }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Payment failed: ${res.status}`);
      }
      const data = (await res.json()) as PayResult;
      await recheck();
      return data;
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      setError(e);
      throw e;
    }
  }, [resourceId, payerId, recheck]);

  return { hasAccess, loading, pay, error, recheck };
}
