/**
 * Vercel AI SDK tools for Mainlayer payments.
 *
 * Use with `generateText`, `streamText`, or any Vercel AI SDK function that
 * accepts a `tools` map.
 *
 * @example
 * ```ts
 * import { generateText } from 'ai'
 * import { openai } from '@ai-sdk/openai'
 * import { createMainlayerTools } from '@mainlayer/vercel-ai'
 *
 * const tools = createMainlayerTools({ apiKey: process.env.MAINLAYER_API_KEY! })
 *
 * const result = await generateText({
 *   model: openai('gpt-4o'),
 *   tools,
 *   prompt: 'Find a weather API on Mainlayer and check my access.',
 * })
 * ```
 */

import { tool } from 'ai';
import { z } from 'zod';
import { MainlayerClient, type Resource, type PayResult, type EntitlementResult } from './mainlayer';

export interface CreateMainlayerToolsOptions {
  /**
   * Mainlayer API key. Required for all tool calls.
   */
  apiKey: string;

  /**
   * Default wallet address used when `payer_wallet` is not provided by the
   * model. Useful so callers don't have to include the wallet in every prompt.
   */
  wallet?: string;

  /**
   * Override the Mainlayer base URL (useful for testing).
   * @default 'https://api.mainlayer.xyz'
   */
  baseUrl?: string;
}

export interface MainlayerTools {
  discoverResources: ReturnType<typeof tool<
    z.ZodObject<{
      query: z.ZodString;
      type: z.ZodOptional<z.ZodEnum<['api', 'file', 'endpoint', 'page']>>;
      fee_model: z.ZodOptional<z.ZodEnum<['one_time', 'subscription', 'pay_per_call']>>;
      limit: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }>,
    Resource[]
  >>;

  payForResource: ReturnType<typeof tool<
    z.ZodObject<{
      resource_id: z.ZodString;
      payer_wallet: z.ZodString;
    }>,
    PayResult
  >>;

  checkAccess: ReturnType<typeof tool<
    z.ZodObject<{
      resource_id: z.ZodString;
      payer_wallet: z.ZodString;
    }>,
    EntitlementResult
  >>;

  createResource: ReturnType<typeof tool<
    z.ZodObject<{
      slug: z.ZodString;
      type: z.ZodEnum<['api', 'file', 'endpoint', 'page']>;
      price_usdc: z.ZodNumber;
      fee_model: z.ZodEnum<['one_time', 'subscription', 'pay_per_call']>;
      description: z.ZodOptional<z.ZodString>;
    }>,
    Resource
  >>;

  getResourceDetails: ReturnType<typeof tool<
    z.ZodObject<{ resource_id: z.ZodString }>,
    Resource
  >>;

  getAnalytics: ReturnType<typeof tool<
    z.ZodObject<Record<string, never>>,
    unknown
  >>;
}

/**
 * Create a set of Mainlayer tools ready for use with Vercel AI SDK.
 *
 * All tools share a single API client instance. If you provide `wallet`, it
 * becomes the default for `payForResource` and `checkAccess` so the model
 * doesn't need to know your wallet address.
 */
export function createMainlayerTools(
  options: CreateMainlayerToolsOptions,
): MainlayerTools {
  const client = new MainlayerClient({
    apiKey: options.apiKey,
    baseUrl: options.baseUrl,
  });

  const defaultWallet = options.wallet ?? '';

  const discoverResources = tool({
    description:
      'Search the Mainlayer marketplace for paid APIs, datasets, files, and services ' +
      'that AI agents can access. Returns a list of resources with their IDs, pricing, ' +
      'and fee models. Use this before payForResource to find the resource_id you need.',
    parameters: z.object({
      query: z.string().describe('Search terms — e.g. "weather forecast", "stock prices"'),
      type: z
        .enum(['api', 'file', 'endpoint', 'page'])
        .optional()
        .describe('Filter by resource type'),
      fee_model: z
        .enum(['one_time', 'subscription', 'pay_per_call'])
        .optional()
        .describe('Filter by pricing model'),
      limit: z
        .number()
        .optional()
        .default(10)
        .describe('Maximum number of results to return (default: 10)'),
    }),
    execute: async ({ query, type, fee_model, limit }) => {
      return client.discover({ q: query, type, fee_model, limit });
    },
  });

  const payForResource = tool({
    description:
      'Pay to access a resource on Mainlayer using a wallet address. ' +
      'Call discoverResources first to get the resource_id. ' +
      'After a successful payment the wallet gains entitlement to use the resource.',
    parameters: z.object({
      resource_id: z
        .string()
        .describe('The ID of the resource to pay for — obtained from discoverResources'),
      payer_wallet: z
        .string()
        .default(defaultWallet)
        .describe('Wallet address that will be charged and receive entitlement'),
    }),
    execute: async ({ resource_id, payer_wallet }) => {
      return client.pay({ resource_id, payer_wallet });
    },
  });

  const checkAccess = tool({
    description:
      'Check whether a wallet currently has active access (entitlement) to a Mainlayer resource. ' +
      'Returns has_access: true/false and expiry information when applicable. ' +
      'Use this before making a paid API call to avoid double-charging.',
    parameters: z.object({
      resource_id: z
        .string()
        .describe('The ID of the resource to check'),
      payer_wallet: z
        .string()
        .default(defaultWallet)
        .describe('Wallet address to check entitlement for'),
    }),
    execute: async ({ resource_id, payer_wallet }) => {
      return client.checkEntitlement(resource_id, payer_wallet);
    },
  });

  const createResource = tool({
    description:
      'Register a new paid resource on Mainlayer so other agents and users can pay to access it. ' +
      'The slug must be unique. Price is denominated in USDC. ' +
      'Returns the created resource including its ID.',
    parameters: z.object({
      slug: z
        .string()
        .describe('URL-safe unique identifier for the resource, e.g. "my-weather-api"'),
      type: z
        .enum(['api', 'file', 'endpoint', 'page'])
        .describe('Kind of resource being registered'),
      price_usdc: z
        .number()
        .positive()
        .describe('Price in USDC that buyers will pay to access this resource'),
      fee_model: z
        .enum(['one_time', 'subscription', 'pay_per_call'])
        .describe(
          'How buyers are charged: one_time (permanent access), ' +
          'subscription (recurring), pay_per_call (each request)',
        ),
      description: z
        .string()
        .optional()
        .describe('Human-readable description shown in the Mainlayer marketplace'),
    }),
    execute: async (params) => {
      return client.createResource(params);
    },
  });

  const getResourceDetails = tool({
    description:
      'Retrieve full details about a specific Mainlayer resource by its ID. ' +
      'Returns pricing, fee model, description, and owner information.',
    parameters: z.object({
      resource_id: z.string().describe('The resource ID to look up'),
    }),
    execute: async ({ resource_id }) => {
      return client.getResource(resource_id);
    },
  });

  const getAnalytics = tool({
    description:
      'Fetch analytics and usage statistics for your Mainlayer account. ' +
      'Returns data about resource views, payments received, and revenue.',
    parameters: z.object({}),
    execute: async () => {
      return client.getAnalytics();
    },
  });

  return {
    discoverResources,
    payForResource,
    checkAccess,
    createResource,
    getResourceDetails,
    getAnalytics,
  };
}
