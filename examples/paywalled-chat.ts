/**
 * Example: AI Chatbot with Payment Paywall
 *
 * Run with:
 *   MAINLAYER_API_KEY=... OPENAI_API_KEY=... npx ts-node examples/paywalled-chat.ts
 */

import { Readable } from 'stream';
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { createMainlayerTools, MainlayerClient } from '../src/index';

const apiKey = process.env.MAINLAYER_API_KEY;
if (!apiKey) throw new Error('MAINLAYER_API_KEY required');

const client = new MainlayerClient({ apiKey });
const tools = createMainlayerTools({ apiKey });

async function main() {
  const wallet = '0xuser123';
  const resourceId = 'res_chat_premium';

  // Check access first
  const entitlement = await client.checkEntitlement(resourceId, wallet);

  if (!entitlement.has_access) {
    console.log('❌ Access denied. Payment required.');
    return;
  }

  console.log('✅ Access granted. Starting chat...\n');

  const messages = [
    {
      role: 'user' as const,
      content:
        'Find a weather API on Mainlayer, check if I have access to it, and if not, explain what I need to do to get access.',
    },
  ];

  const result = await streamText({
    model: openai('gpt-4o-mini'),
    messages,
    tools: {
      discover: tools.discoverResources,
      checkAccess: tools.checkAccess,
      pay: tools.payForResource,
    },
    maxSteps: 5,
  });

  // Stream to console
  for await (const chunk of result.textStream) {
    process.stdout.write(chunk);
  }

  console.log('\n');
}

main().catch(console.error);
