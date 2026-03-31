/**
 * POST /api/chat
 *
 * Vercel AI SDK streaming chat endpoint with Mainlayer tool use.
 * The model can call Mainlayer tools to discover resources, check access,
 * and pay for premium APIs — all within the conversation.
 */

import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { createMainlayerTools } from '@mainlayer/vercel-ai';

export const runtime = 'edge';
export const maxDuration = 30;

const tools = createMainlayerTools({
  apiKey: process.env['MAINLAYER_API_KEY']!,
  wallet: process.env['DEFAULT_WALLET'],
});

export async function POST(req: Request): Promise<Response> {
  const { messages } = (await req.json()) as {
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  };

  const result = streamText({
    model: openai('gpt-4o'),
    system: `You are a helpful assistant with access to Mainlayer — a payment infrastructure
for AI agents. You can discover paid APIs and data resources, check whether the user
has access to them, and pay for access on their behalf.

When a user asks about a topic that might benefit from a paid data API:
1. Use discoverResources to find relevant resources.
2. Use checkAccess to see if the user already has access.
3. If not, offer to pay for access using payForResource.
4. Once access is granted, explain what the resource provides.

Always be transparent about costs before initiating any payment.`,
    messages,
    tools: {
      discoverResources: tools.discoverResources,
      checkAccess: tools.checkAccess,
      payForResource: tools.payForResource,
      createResource: tools.createResource,
    },
    maxSteps: 5,
  });

  return result.toDataStreamResponse();
}
