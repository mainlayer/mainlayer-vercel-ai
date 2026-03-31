/**
 * GET /api/stream
 *
 * A streaming AI response gated by Mainlayer entitlement.
 * The client must include their wallet address in the `x-payer-wallet` header.
 * If the wallet doesn't have access, a 402 Payment Required is returned.
 *
 * Once access is confirmed, the response is a streaming text/event-stream of
 * AI-generated content.
 */

import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { withMainlayer } from '@mainlayer/vercel-ai/middleware';

export const runtime = 'edge';

async function premiumStreamHandler(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const topic = searchParams.get('topic') ?? 'the future of AI payments';

  const result = streamText({
    model: openai('gpt-4o'),
    prompt: `Write a detailed, insightful analysis of ${topic}. Be specific and actionable.`,
    maxTokens: 800,
  });

  return result.toTextStreamResponse({
    headers: {
      'X-Mainlayer-Resource': process.env['MAINLAYER_RESOURCE_ID'] ?? '',
    },
  });
}

/**
 * The route handler is wrapped with withMainlayer, which:
 * 1. Reads the wallet from the `x-payer-wallet` header.
 * 2. Calls GET /entitlements/check on the Mainlayer API.
 * 3. If access is granted, calls premiumStreamHandler.
 * 4. If not, returns 402 Payment Required.
 */
export const GET = withMainlayer(premiumStreamHandler, {
  resourceId: process.env['MAINLAYER_RESOURCE_ID'] ?? 'res_premium_stream',
  apiKey: process.env['MAINLAYER_API_KEY'],
});
