'use client';

/**
 * React hooks for Mainlayer payments — client-side only.
 *
 * @example
 * ```tsx
 * import { useMainlayerPayment } from '@mainlayer/vercel-ai/hooks'
 *
 * function BuyButton({ resourceId, wallet }: Props) {
 *   const { pay, isPaying, hasAccess, isLoading, error } = useMainlayerPayment({
 *     resourceId,
 *     wallet,
 *   })
 *
 *   if (isLoading) return <p>Checking access...</p>
 *   if (hasAccess) return <p>You have access!</p>
 *
 *   return (
 *     <button onClick={pay} disabled={isPaying}>
 *       {isPaying ? 'Processing...' : 'Buy Access'}
 *     </button>
 *   )
 * }
 * ```
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { EntitlementResult, PayResult } from './mainlayer';

export interface UseMainlayerPaymentOptions {
  /**
   * The Mainlayer resource ID to check and pay for.
   */
  resourceId: string;

  /**
   * The wallet address used for payment and entitlement checks.
   */
  wallet: string;

  /**
   * URL for your server-side pay endpoint (defaults to `/api/mainlayer/pay`).
   * The endpoint must accept POST `{ resource_id, payer_wallet }` and return
   * the Mainlayer pay response.
   */
  payEndpoint?: string;

  /**
   * URL for your server-side entitlement check endpoint
   * (defaults to `/api/mainlayer/check-access`).
   * The endpoint must accept GET `?resource_id=&payer_wallet=` and return
   * the Mainlayer entitlement response.
   */
  checkEndpoint?: string;

  /**
   * Automatically re-check entitlement on mount. Defaults to `true`.
   */
  autoCheck?: boolean;
}

export interface UseMainlayerPaymentResult {
  /**
   * Trigger a payment for the resource.
   * Resolves with the payment result on success, or throws on failure.
   */
  pay: () => Promise<PayResult>;

  /**
   * Whether a payment request is in-flight.
   */
  isPaying: boolean;

  /**
   * Whether the wallet currently has access to the resource.
   * `undefined` while the initial check is loading.
   */
  hasAccess: boolean | undefined;

  /**
   * Whether the entitlement check is loading.
   */
  isLoading: boolean;

  /**
   * The most recent error from either a payment or entitlement check.
   */
  error: Error | null;

  /**
   * Manually re-check entitlement status.
   */
  recheck: () => Promise<void>;

  /**
   * Raw entitlement data from the last successful check.
   */
  entitlement: EntitlementResult | null;
}

/**
 * React hook for Mainlayer payment flows.
 *
 * Checks entitlement on mount and exposes a `pay()` function that posts to a
 * server-side endpoint. After a successful payment, entitlement is re-checked
 * automatically.
 *
 * The hook delegates API calls to server-side routes to keep the API key
 * out of the browser bundle.
 */
export function useMainlayerPayment(
  options: UseMainlayerPaymentOptions,
): UseMainlayerPaymentResult {
  const {
    resourceId,
    wallet,
    payEndpoint = '/api/mainlayer/pay',
    checkEndpoint = '/api/mainlayer/check-access',
    autoCheck = true,
  } = options;

  const [isPaying, setIsPaying] = useState(false);
  const [isLoading, setIsLoading] = useState(autoCheck);
  const [hasAccess, setHasAccess] = useState<boolean | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const [entitlement, setEntitlement] = useState<EntitlementResult | null>(null);

  // Track the latest resourceId/wallet to avoid stale closures
  const paramsRef = useRef({ resourceId, wallet });
  paramsRef.current = { resourceId, wallet };

  const recheck = useCallback(async () => {
    const { resourceId: rid, wallet: w } = paramsRef.current;
    if (!rid || !w) return;

    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ resource_id: rid, payer_wallet: w });
      const res = await fetch(`${checkEndpoint}?${params.toString()}`);

      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { message?: string };
        throw new Error(body.message ?? `Check failed: ${res.status}`);
      }

      const data = await res.json() as EntitlementResult;
      setEntitlement(data);
      setHasAccess(data.has_access);
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      setError(e);
      setHasAccess(false);
    } finally {
      setIsLoading(false);
    }
  }, [checkEndpoint]);

  // Run entitlement check on mount / when resourceId or wallet changes
  useEffect(() => {
    if (autoCheck && resourceId && wallet) {
      void recheck();
    }
  }, [autoCheck, resourceId, wallet, recheck]);

  const pay = useCallback(async (): Promise<PayResult> => {
    const { resourceId: rid, wallet: w } = paramsRef.current;

    setIsPaying(true);
    setError(null);

    try {
      const res = await fetch(payEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: rid, payer_wallet: w }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { message?: string };
        throw new Error(body.message ?? `Payment failed: ${res.status}`);
      }

      const data = await res.json() as PayResult;

      // Re-check entitlement after successful payment
      await recheck();

      return data;
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      setError(e);
      throw e;
    } finally {
      setIsPaying(false);
    }
  }, [payEndpoint, recheck]);

  return { pay, isPaying, hasAccess, isLoading, error, recheck, entitlement };
}
