/**
 * Shared TypeScript types for the Mainlayer Vercel AI SDK integration.
 */

// ---------------------------------------------------------------------------
// Resource
// ---------------------------------------------------------------------------

export type ResourceType = 'api' | 'file' | 'endpoint' | 'page';
export type FeeModel = 'one_time' | 'subscription' | 'pay_per_call';

export interface Resource {
  id: string;
  slug: string;
  type: ResourceType;
  /** Price in USD */
  price: number;
  fee_model: FeeModel;
  description?: string;
  owner?: string;
  created_at?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Payment
// ---------------------------------------------------------------------------

export interface PayRequest {
  resource_id: string;
  payer_wallet: string;
}

export interface PayResult {
  success: boolean;
  transaction_id?: string;
  resource_id: string;
  payer_wallet: string;
  amount?: number;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Entitlements
// ---------------------------------------------------------------------------

export interface EntitlementResult {
  has_access: boolean;
  resource_id: string;
  payer_wallet: string;
  expires_at?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Resource creation
// ---------------------------------------------------------------------------

export interface CreateResourceRequest {
  slug: string;
  type: ResourceType;
  /** Price in USD */
  price: number;
  fee_model: FeeModel;
  description?: string;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Discovery
// ---------------------------------------------------------------------------

export interface DiscoverOptions {
  q?: string;
  type?: ResourceType;
  fee_model?: FeeModel;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export interface RevenueAnalytics {
  total_revenue?: number;
  total_payments?: number;
  resources?: ResourceRevenue[];
  [key: string]: unknown;
}

export interface ResourceRevenue {
  resource_id: string;
  slug?: string;
  revenue?: number;
  payment_count?: number;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Client configuration
// ---------------------------------------------------------------------------

export interface MainlayerClientOptions {
  apiKey: string;
  baseUrl?: string;
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

export interface WithMainlayerOptions {
  /** The resource ID that must be paid for before the handler runs. */
  resourceId: string;
  /**
   * Extract the payer wallet from the incoming request.
   * Defaults to reading the `x-payer-wallet` header.
   */
  getPayerWallet?: (req: Request) => string | null | undefined;
  /**
   * Custom response returned when access is denied.
   * Defaults to a 402 Payment Required JSON response.
   */
  onUnauthorized?: (req: Request) => Response | Promise<Response>;
}
