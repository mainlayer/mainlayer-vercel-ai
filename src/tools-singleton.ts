/**
 * Lazy singleton for `mainlayerTools` — reads MAINLAYER_API_KEY at call time
 * so the module can be imported safely in environments where env vars are not
 * yet available at module evaluation (e.g. some Edge runtimes).
 *
 * Usage:
 * ```ts
 * import { mainlayerTools } from '@mainlayer/vercel-ai'
 *
 * const result = await generateText({
 *   model: openai('gpt-4o'),
 *   tools: mainlayerTools,
 *   prompt: 'Find a weather API on Mainlayer and pay for it.',
 * })
 * ```
 */

import { tool } from 'ai';
import { z } from 'zod';
import { MainlayerClient } from './client';

function getClient(): MainlayerClient {
  const apiKey = process.env['MAINLAYER_API_KEY'];
  if (!apiKey) {
    throw new Error(
      'mainlayerTools: MAINLAYER_API_KEY environment variable is not set. ' +
        'Set it or use createMainlayerTools({ apiKey }) for explicit configuration.',
    );
  }
  return new MainlayerClient({ apiKey });
}

/**
 * Ready-to-use Vercel AI SDK tools powered by `MAINLAYER_API_KEY`.
 *
 * Includes: `payForResource`, `checkAccess`, `discoverResources`, `createResource`.
 */
export const mainlayerTools = {
  payForResource: tool({
    description:
      'Pay for access to a Mainlayer resource using a payer wallet. ' +
      'After a successful payment the wallet receives entitlement to use the resource.',
    parameters: z.object({
      resourceId: z.string().describe('The Mainlayer resource ID to pay for'),
      payerId: z.string().describe('The wallet address that will be charged'),
    }),
    execute: async ({ resourceId, payerId }) => {
      const client = getClient();
      return client.pay({ resource_id: resourceId, payer_wallet: payerId });
    },
  }),

  checkAccess: tool({
    description:
      'Check whether a wallet currently has active access to a Mainlayer resource. ' +
      'Returns has_access: true/false and optional expiry data.',
    parameters: z.object({
      resourceId: z.string().describe('The resource ID to check'),
      payerId: z.string().describe('The wallet address to verify entitlement for'),
    }),
    execute: async ({ resourceId, payerId }) => {
      const client = getClient();
      return client.checkEntitlement(resourceId, payerId);
    },
  }),

  discoverResources: tool({
    description:
      'Browse the Mainlayer marketplace for paid APIs, datasets, and services ' +
      'that AI agents can access. Returns resources with IDs, pricing, and fee models.',
    parameters: z.object({
      query: z.string().optional().describe('Search terms, e.g. "weather forecast"'),
      type: z
        .enum(['api', 'file', 'endpoint', 'page'])
        .optional()
        .describe('Filter by resource type'),
      feeModel: z
        .enum(['one_time', 'subscription', 'pay_per_call'])
        .optional()
        .describe('Filter by pricing model'),
      limit: z.number().optional().default(10).describe('Maximum results to return'),
    }),
    execute: async ({ query, type, feeModel, limit }) => {
      const client = getClient();
      return client.discover({ q: query, type, fee_model: feeModel, limit });
    },
  }),

  createResource: tool({
    description:
      'Register a new paid resource on Mainlayer so other agents and users can pay to access it. ' +
      'Returns the created resource including its assigned ID.',
    parameters: z.object({
      slug: z.string().describe('URL-safe unique identifier, e.g. "my-weather-api"'),
      type: z
        .enum(['api', 'file', 'endpoint', 'page'])
        .describe('Kind of resource being registered'),
      price: z.number().positive().describe('Price in USD that buyers will pay'),
      feeModel: z
        .enum(['one_time', 'subscription', 'pay_per_call'])
        .describe('Charging model: one_time, subscription, or pay_per_call'),
      description: z
        .string()
        .optional()
        .describe('Human-readable description for the marketplace listing'),
    }),
    execute: async ({ slug, type, price, feeModel, description }) => {
      const client = getClient();
      return client.createResource({
        slug,
        type,
        price,
        fee_model: feeModel,
        description,
      });
    },
  }),
};
