/**
 * MainlayerClient — typed HTTP client for the Mainlayer payments API.
 *
 * Uses the native `fetch` API (Node 18+ / browser / Edge Runtime).
 *
 * @example
 * ```ts
 * import { MainlayerClient } from '@mainlayer/vercel-ai'
 *
 * const client = new MainlayerClient({ apiKey: process.env.MAINLAYER_API_KEY! })
 *
 * // Discover available resources
 * const resources = await client.discover({ q: 'weather' })
 *
 * // Pay for a resource
 * const result = await client.pay({ resource_id: 'res_123', payer_wallet: 'wallet_abc' })
 *
 * // Check entitlement
 * const entitlement = await client.checkEntitlement('res_123', 'wallet_abc')
 * ```
 */

import type {
  MainlayerClientOptions,
  Resource,
  PayRequest,
  PayResult,
  EntitlementResult,
  CreateResourceRequest,
  DiscoverOptions,
  RevenueAnalytics,
} from './types';

export const MAINLAYER_BASE_URL = 'https://api.mainlayer.xyz';

// ---------------------------------------------------------------------------
// Error class
// ---------------------------------------------------------------------------

/**
 * Thrown by MainlayerClient when the API returns a non-2xx status.
 */
export class MainlayerError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'MainlayerError';
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export class MainlayerClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(options: MainlayerClientOptions) {
    if (!options.apiKey) {
      throw new Error('MainlayerClient: apiKey is required');
    }
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? MAINLAYER_BASE_URL).replace(/\/$/, '');
  }

  // -------------------------------------------------------------------------
  // Internal request helper
  // -------------------------------------------------------------------------

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
        ...(init.headers as Record<string, string> | undefined),
      },
    });

    if (!response.ok) {
      let message = `Mainlayer API error: ${response.status} ${response.statusText}`;
      let code: string | undefined;

      try {
        const body = (await response.json()) as {
          message?: string;
          error?: string;
          code?: string;
        };
        message = body.message ?? body.error ?? message;
        code = body.code;
      } catch {
        // Ignore JSON parse errors — fall back to status message.
      }

      throw new MainlayerError(message, response.status, code);
    }

    return response.json() as Promise<T>;
  }

  // -------------------------------------------------------------------------
  // Resources
  // -------------------------------------------------------------------------

  /**
   * Create a new paid resource.
   *
   * @param options - Resource definition including slug, type, price, and fee model.
   * @returns The newly created resource with its assigned ID.
   */
  async createResource(options: CreateResourceRequest): Promise<Resource> {
    return this.request<Resource>('/resources', {
      method: 'POST',
      body: JSON.stringify(options),
    });
  }

  /**
   * Retrieve a resource by its ID.
   *
   * @param resourceId - The resource ID returned from createResource or discover.
   */
  async getResource(resourceId: string): Promise<Resource> {
    return this.request<Resource>(`/resources/${encodeURIComponent(resourceId)}`);
  }

  // -------------------------------------------------------------------------
  // Payments
  // -------------------------------------------------------------------------

  /**
   * Pay for access to a resource.
   *
   * @param options - Payment details including resource_id and payer_wallet.
   * @returns Payment result with transaction ID and success status.
   */
  async pay(options: PayRequest): Promise<PayResult> {
    return this.request<PayResult>('/pay', {
      method: 'POST',
      body: JSON.stringify(options),
    });
  }

  // -------------------------------------------------------------------------
  // Entitlements
  // -------------------------------------------------------------------------

  /**
   * Check whether a wallet currently has access to a resource.
   *
   * @param resourceId - The resource to check.
   * @param payerWallet - The wallet address to check entitlement for.
   * @returns Entitlement status with optional expiry information.
   */
  async checkEntitlement(
    resourceId: string,
    payerWallet: string,
  ): Promise<EntitlementResult> {
    const params = new URLSearchParams({
      resource_id: resourceId,
      payer_wallet: payerWallet,
    });
    return this.request<EntitlementResult>(`/entitlements/check?${params.toString()}`);
  }

  // -------------------------------------------------------------------------
  // Discovery
  // -------------------------------------------------------------------------

  /**
   * Browse available resources on the Mainlayer marketplace.
   *
   * @param options - Optional filters for query, type, fee model, and limit.
   * @returns Array of matching resources.
   */
  async discover(options: DiscoverOptions = {}): Promise<Resource[]> {
    const params = new URLSearchParams();
    if (options.q) params.set('q', options.q);
    if (options.type) params.set('type', options.type);
    if (options.fee_model) params.set('fee_model', options.fee_model);
    if (options.limit != null) params.set('limit', String(options.limit));

    const qs = params.toString();
    return this.request<Resource[]>(`/discover${qs ? `?${qs}` : ''}`);
  }

  // -------------------------------------------------------------------------
  // Analytics
  // -------------------------------------------------------------------------

  /**
   * Fetch revenue analytics for the authenticated account.
   *
   * @returns Revenue totals and per-resource breakdown.
   */
  async getRevenue(): Promise<RevenueAnalytics> {
    return this.request<RevenueAnalytics>('/analytics/revenue');
  }
}
