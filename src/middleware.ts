/**
 * Next.js / Edge Runtime middleware helpers for Mainlayer payment gating.
 *
 * @example
 * ```ts
 * // app/api/premium/route.ts
 * import { withMainlayer } from '@mainlayer/vercel-ai/middleware'
 *
 * async function handler(req: Request): Promise<Response> {
 *   return Response.json({ secret: 'You have access!' })
 * }
 *
 * export const GET = withMainlayer(handler, {
 *   resourceId: 'res_my_premium_api',
 * })
 * ```
 */

import { MainlayerClient } from './client';
import type { WithMainlayerOptions } from './types';

// ---------------------------------------------------------------------------
// Default helpers
// ---------------------------------------------------------------------------

function defaultGetPayerWallet(req: Request): string | null {
  return req.headers.get('x-payer-wallet');
}

function defaultOnUnauthorized(_req: Request): Response {
  return new Response(
    JSON.stringify({
      error: 'Payment Required',
      message:
        'You must pay for access to this resource. ' +
        'Include your wallet address in the x-payer-wallet header and call POST /pay first.',
      docs: 'https://docs.mainlayer.xyz/access-control',
    }),
    {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    },
  );
}

// ---------------------------------------------------------------------------
// withMainlayer
// ---------------------------------------------------------------------------

/**
 * Higher-order function that wraps a Next.js Route Handler (or any
 * `(req: Request) => Response | Promise<Response>` function) with a
 * Mainlayer entitlement check.
 *
 * The wrapper:
 * 1. Extracts the payer wallet from the request (default: `x-payer-wallet` header).
 * 2. Calls `GET /entitlements/check` to verify access.
 * 3. If access is granted, calls the wrapped handler.
 * 4. If access is denied or the wallet is missing, returns a 402 response.
 *
 * The Mainlayer API key is read from the `MAINLAYER_API_KEY` environment
 * variable by default, or can be passed via `apiKey` in options.
 *
 * @param handler - The route handler to protect.
 * @param options - Mainlayer gating options.
 * @returns A new route handler with entitlement enforcement.
 *
 * @example
 * ```ts
 * export const GET = withMainlayer(myHandler, { resourceId: 'res_abc123' })
 * ```
 */
export function withMainlayer(
  handler: (req: Request) => Response | Promise<Response>,
  options: WithMainlayerOptions & { apiKey?: string; baseUrl?: string },
): (req: Request) => Promise<Response> {
  const {
    resourceId,
    getPayerWallet = defaultGetPayerWallet,
    onUnauthorized = defaultOnUnauthorized,
    apiKey = process.env['MAINLAYER_API_KEY'] ?? '',
    baseUrl,
  } = options;

  if (!apiKey) {
    throw new Error(
      'withMainlayer: apiKey is required. ' +
        'Pass it via options.apiKey or set the MAINLAYER_API_KEY environment variable.',
    );
  }

  const client = new MainlayerClient({ apiKey, baseUrl });

  return async (req: Request): Promise<Response> => {
    // 1. Extract payer wallet
    const payerWallet = getPayerWallet(req);

    if (!payerWallet) {
      return onUnauthorized(req);
    }

    // 2. Check entitlement
    try {
      const entitlement = await client.checkEntitlement(resourceId, payerWallet);

      if (!entitlement.has_access) {
        return onUnauthorized(req);
      }
    } catch {
      // If the entitlement check itself fails, deny access rather than
      // exposing internal errors to the caller.
      return onUnauthorized(req);
    }

    // 3. Delegate to the wrapped handler
    return handler(req);
  };
}
