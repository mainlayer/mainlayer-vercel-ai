/**
 * Mainlayer API client — thin wrapper over fetch with auth and error handling.
 * Used internally by tools and server utilities.
 */

export const MAINLAYER_BASE_URL = 'https://api.mainlayer.xyz';

export class MainlayerError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'MainlayerError';
  }
}

export interface MainlayerClientOptions {
  apiKey: string;
  baseUrl?: string;
}

export interface DiscoverOptions {
  q?: string;
  type?: 'api' | 'file' | 'endpoint' | 'page';
  fee_model?: 'one_time' | 'subscription' | 'pay_per_call';
  limit?: number;
}

export interface Resource {
  id: string;
  slug: string;
  type: 'api' | 'file' | 'endpoint' | 'page';
  price_usdc: number;
  fee_model: 'one_time' | 'subscription' | 'pay_per_call';
  description?: string;
  owner?: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface PayOptions {
  resource_id: string;
  payer_wallet: string;
}

export interface PayResult {
  success: boolean;
  transaction_id?: string;
  resource_id: string;
  payer_wallet: string;
  amount_usdc?: number;
  [key: string]: unknown;
}

export interface EntitlementResult {
  has_access: boolean;
  resource_id: string;
  payer_wallet: string;
  expires_at?: string;
  [key: string]: unknown;
}

export interface CreateResourceOptions {
  slug: string;
  type: 'api' | 'file' | 'endpoint' | 'page';
  price_usdc: number;
  fee_model: 'one_time' | 'subscription' | 'pay_per_call';
  description?: string;
  [key: string]: unknown;
}

export interface AnalyticsResult {
  [key: string]: unknown;
}

export class MainlayerClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(options: MainlayerClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? MAINLAYER_BASE_URL;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const response = await fetch(url, {
      ...init,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...init.headers,
      },
    });

    if (!response.ok) {
      let message = `Mainlayer API error: ${response.status} ${response.statusText}`;
      let code: string | undefined;
      try {
        const body = await response.json() as { message?: string; error?: string; code?: string };
        message = body.message ?? body.error ?? message;
        code = body.code;
      } catch {
        // ignore parse errors — use status message
      }
      throw new MainlayerError(message, response.status, code);
    }

    return response.json() as Promise<T>;
  }

  async discover(options: DiscoverOptions = {}): Promise<Resource[]> {
    const params = new URLSearchParams();
    if (options.q) params.set('q', options.q);
    if (options.type) params.set('type', options.type);
    if (options.fee_model) params.set('fee_model', options.fee_model);
    if (options.limit != null) params.set('limit', String(options.limit));

    const qs = params.toString();
    return this.request<Resource[]>(`/discover${qs ? `?${qs}` : ''}`);
  }

  async getResource(id: string): Promise<Resource> {
    return this.request<Resource>(`/resources/public/${id}`);
  }

  async pay(options: PayOptions): Promise<PayResult> {
    return this.request<PayResult>('/pay', {
      method: 'POST',
      body: JSON.stringify(options),
    });
  }

  async checkEntitlement(
    resource_id: string,
    payer_wallet: string,
  ): Promise<EntitlementResult> {
    const params = new URLSearchParams({ resource_id, payer_wallet });
    return this.request<EntitlementResult>(`/entitlements/check?${params.toString()}`);
  }

  async createResource(options: CreateResourceOptions): Promise<Resource> {
    return this.request<Resource>('/resources', {
      method: 'POST',
      body: JSON.stringify(options),
    });
  }

  async getAnalytics(): Promise<AnalyticsResult> {
    return this.request<AnalyticsResult>('/analytics');
  }
}
