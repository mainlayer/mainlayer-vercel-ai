/**
 * @mainlayer/vercel-ai — Vercel AI SDK integration for Mainlayer payments.
 *
 * @example
 * ```ts
 * import { MainlayerClient, mainlayerTools } from '@mainlayer/vercel-ai'
 * ```
 */

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------
export { MainlayerClient, MainlayerError, MAINLAYER_BASE_URL } from './client';

// ---------------------------------------------------------------------------
// Vercel AI SDK tools
// ---------------------------------------------------------------------------
// Named export used in the requested API: mainlayerTools
// Re-exported from the tools module which provides createMainlayerTools
export { createMainlayerTools } from './tools';

/**
 * Pre-built Vercel AI SDK tool set that reads the MAINLAYER_API_KEY environment
 * variable.  Useful for quick setup in server components and route handlers.
 *
 * For full control (custom wallet, baseUrl, etc.) use `createMainlayerTools`.
 */
export { mainlayerTools } from './tools-singleton';

// ---------------------------------------------------------------------------
// React hooks
// ---------------------------------------------------------------------------
// Named export used in the requested API: useMainlayer
export { useMainlayerPayment, type UseMainlayerPaymentOptions, type UseMainlayerPaymentResult } from './hooks';
export { useMainlayer, useEntitlement } from './hooks-public';

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
export { withMainlayer } from './middleware';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type {
  Resource,
  ResourceType,
  FeeModel,
  PayRequest,
  PayResult,
  EntitlementResult,
  CreateResourceRequest,
  DiscoverOptions,
  RevenueAnalytics,
  ResourceRevenue,
  MainlayerClientOptions,
  WithMainlayerOptions,
} from './types';
