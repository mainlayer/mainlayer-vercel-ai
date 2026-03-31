# @mainlayer/vercel-ai

[![CI](https://github.com/mainlayer/mainlayer-vercel-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/mainlayer/mainlayer-vercel-ai/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/@mainlayer/vercel-ai.svg)](https://www.npmjs.com/package/@mainlayer/vercel-ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org/)

Vercel AI SDK integration for [Mainlayer](https://mainlayer.xyz) — payment infrastructure for AI agents.

Add payment paywalls, agent monetization, and access control to your AI applications in minutes.

---

## What is Mainlayer?

Mainlayer is payment infrastructure for AI agents — think Stripe, but purpose-built for the agentic web. It lets you:

- **Monetize AI tools and APIs** — create paid resources agents can discover and purchase.
- **Gate access to premium content** — charge per-call, via subscription, or one-time.
- **Enable agent-to-agent payments** — AI agents autonomously discover and pay for the resources they need.

---

## Installation

```bash
npm install @mainlayer/vercel-ai ai zod
```

```bash
pnpm add @mainlayer/vercel-ai ai zod
```

```bash
yarn add @mainlayer/vercel-ai ai zod
```

Set your API key:

```bash
export MAINLAYER_API_KEY=your_api_key_here
```

---

## Quickstart: AI Chatbot with Payment Paywall

### 1. Add Mainlayer tools to your chat route

```typescript
// app/api/chat/route.ts
import { streamText } from 'ai';
import { openai } from '@ai-sdk/openai';
import { createMainlayerTools } from '@mainlayer/vercel-ai';

const tools = createMainlayerTools({
  apiKey: process.env.MAINLAYER_API_KEY!,
  wallet: process.env.DEFAULT_WALLET,
});

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: openai('gpt-4o'),
    messages,
    tools: {
      discoverResources: tools.discoverResources,
      checkAccess: tools.checkAccess,
      payForResource: tools.payForResource,
    },
    maxSteps: 5,
  });

  return result.toDataStreamResponse();
}
```

### 2. Add server-side payment proxy routes

```typescript
// app/api/mainlayer/pay/route.ts
import { MainlayerClient } from '@mainlayer/vercel-ai/client';

const client = new MainlayerClient({ apiKey: process.env.MAINLAYER_API_KEY! });

export async function POST(req: Request) {
  const { resource_id, payer_wallet } = await req.json();
  const result = await client.pay({ resource_id, payer_wallet });
  return Response.json(result);
}
```

```typescript
// app/api/mainlayer/check-access/route.ts
import { MainlayerClient } from '@mainlayer/vercel-ai/client';

const client = new MainlayerClient({ apiKey: process.env.MAINLAYER_API_KEY! });

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const result = await client.checkEntitlement(
    searchParams.get('resource_id')!,
    searchParams.get('payer_wallet')!,
  );
  return Response.json(result);
}
```

### 3. Gate your UI with `useEntitlement`

```tsx
// app/page.tsx
'use client';

import { useChat } from 'ai/react';
import { useEntitlement } from '@mainlayer/vercel-ai/hooks';

export default function ChatPage() {
  const { hasAccess, loading, pay } = useEntitlement('res_my_chat', 'wallet_user_123');
  const { messages, input, handleInputChange, handleSubmit } = useChat({ api: '/api/chat' });

  if (loading) return <p>Checking access...</p>;

  if (!hasAccess) {
    return (
      <div>
        <h1>Premium AI Chat</h1>
        <button onClick={pay}>Unlock Access</button>
      </div>
    );
  }

  return (
    <div>
      {messages.map((m) => (
        <div key={m.id}>{m.content}</div>
      ))}
      <form onSubmit={handleSubmit}>
        <input value={input} onChange={handleInputChange} />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
```

---

## API Reference

### `MainlayerClient`

A typed HTTP client for the Mainlayer API. Use this in server-side code (route handlers, server components, scripts).

```typescript
import { MainlayerClient } from '@mainlayer/vercel-ai/client';

const client = new MainlayerClient({ apiKey: process.env.MAINLAYER_API_KEY! });
```

| Method | Description |
|--------|-------------|
| `createResource(options)` | Register a new paid resource |
| `getResource(id)` | Fetch resource details by ID |
| `pay({ resource_id, payer_wallet })` | Pay for access to a resource |
| `checkEntitlement(resourceId, payerWallet)` | Check whether a wallet has access |
| `discover(options?)` | Browse available resources |
| `getRevenue()` | Fetch revenue analytics |

**Example:**

```typescript
// Discover resources
const resources = await client.discover({ q: 'weather', type: 'api', limit: 5 });

// Pay for access
const payment = await client.pay({
  resource_id: 'res_abc123',
  payer_wallet: 'wallet_xyz',
});

// Check entitlement
const { has_access } = await client.checkEntitlement('res_abc123', 'wallet_xyz');

// Create a resource
const resource = await client.createResource({
  slug: 'my-premium-api',
  type: 'api',
  price: 2.50,
  fee_model: 'pay_per_call',
  description: 'Real-time stock data for AI agents',
});
```

---

### `createMainlayerTools(options)`

Returns a set of Vercel AI SDK tools for use in `generateText`, `streamText`, and any Vercel AI SDK function that accepts a `tools` map.

```typescript
import { createMainlayerTools } from '@mainlayer/vercel-ai';

const tools = createMainlayerTools({
  apiKey: process.env.MAINLAYER_API_KEY!,
  wallet: 'wallet_default', // optional default wallet
});
```

**Available tools:**

| Tool | Description |
|------|-------------|
| `discoverResources` | Search the Mainlayer marketplace |
| `payForResource` | Pay for access to a resource |
| `checkAccess` | Check whether a wallet has entitlement |
| `createResource` | Register a new paid resource |
| `getResourceDetails` | Fetch details for a specific resource |
| `getAnalytics` | Fetch account analytics |

**Singleton (reads `MAINLAYER_API_KEY` automatically):**

```typescript
import { mainlayerTools } from '@mainlayer/vercel-ai';

const result = await generateText({
  model: openai('gpt-4o'),
  tools: mainlayerTools,
  prompt: 'Find a weather API on Mainlayer and check my access.',
});
```

---

### `useMainlayer(apiKey?)`

General-purpose React hook for Mainlayer operations. All calls proxy through server-side routes.

```tsx
import { useMainlayer } from '@mainlayer/vercel-ai/hooks';

function MyComponent() {
  const { pay, checkAccess, discover, isLoading, error } = useMainlayer();

  const handlePay = async () => {
    await pay('res_abc123', 'wallet_xyz');
  };
}
```

**Returns:**

| Field | Type | Description |
|-------|------|-------------|
| `pay` | `(resourceId, payerId) => Promise<PayResult>` | Pay for a resource |
| `checkAccess` | `(resourceId, payerId) => Promise<EntitlementResult>` | Check entitlement |
| `discover` | `(query?) => Promise<Resource[]>` | Browse resources |
| `isLoading` | `boolean` | True during any in-flight request |
| `error` | `Error \| null` | Most recent error |

---

### `useEntitlement(resourceId, payerId)`

Checks entitlement on mount and provides a `pay()` function.

```tsx
import { useEntitlement } from '@mainlayer/vercel-ai/hooks';

function PremiumFeature({ resourceId, wallet }) {
  const { hasAccess, loading, pay, error, recheck } = useEntitlement(resourceId, wallet);

  if (loading) return <Spinner />;
  if (!hasAccess) return <button onClick={pay}>Unlock</button>;
  return <PremiumContent />;
}
```

**Returns:**

| Field | Type | Description |
|-------|------|-------------|
| `hasAccess` | `boolean \| undefined` | Access status (`undefined` while loading) |
| `loading` | `boolean` | True during entitlement check |
| `pay` | `() => Promise<PayResult>` | Pay and re-check entitlement |
| `error` | `Error \| null` | Most recent error |
| `recheck` | `() => Promise<void>` | Manually re-check entitlement |

---

### `withMainlayer(handler, options)`

Next.js Route Handler middleware that gates access behind a Mainlayer entitlement check.

```typescript
// app/api/premium-data/route.ts
import { withMainlayer } from '@mainlayer/vercel-ai/middleware';

async function handler(req: Request): Promise<Response> {
  return Response.json({ data: 'This is premium content' });
}

export const GET = withMainlayer(handler, {
  resourceId: 'res_my_premium_api',
  // apiKey defaults to process.env.MAINLAYER_API_KEY
});
```

The middleware reads the payer wallet from the `x-payer-wallet` request header by default. Customize this behavior:

```typescript
export const GET = withMainlayer(handler, {
  resourceId: 'res_abc',
  getPayerWallet: (req) => req.headers.get('x-user-wallet'),
  onUnauthorized: (req) => new Response('Access denied', { status: 403 }),
});
```

**Options:**

| Option | Type | Description |
|--------|------|-------------|
| `resourceId` | `string` | Required. The resource to check entitlement for. |
| `apiKey` | `string` | Defaults to `MAINLAYER_API_KEY` env var. |
| `getPayerWallet` | `(req) => string \| null` | Extract wallet from request. |
| `onUnauthorized` | `(req) => Response` | Custom 402 response. |

---

## TypeScript Types

All types are exported from `@mainlayer/vercel-ai`:

```typescript
import type {
  Resource,
  ResourceType,
  FeeModel,
  PayRequest,
  PayResult,
  EntitlementResult,
  CreateResourceRequest,
  DiscoverOptions,
  RevenueAnalytics,
  WithMainlayerOptions,
} from '@mainlayer/vercel-ai';
```

---

## Examples

### AI Chatbot with Paywall

A full Next.js app demonstrating an AI chatbot where the model can autonomously discover and pay for Mainlayer resources. Users must pay for access before the chat interface is shown.

**Path:** `examples/chatbot-with-payments/`

```bash
cd examples/chatbot-with-payments
cp .env.example .env.local
# Add MAINLAYER_API_KEY and OPENAI_API_KEY
npm install && npm run dev
```

### Streaming Paywall

A streaming AI response endpoint gated by `withMainlayer` middleware. Clients include their wallet in the `x-payer-wallet` header, and the middleware enforces payment before streaming begins.

**Path:** `examples/streaming-paywall/`

```bash
cd examples/streaming-paywall
cp .env.example .env.local
npm install && npm run dev
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `MAINLAYER_API_KEY` | Yes | Your Mainlayer API key |
| `NEXT_PUBLIC_MAINLAYER_RESOURCE_ID` | No | Resource ID to expose to the client |
| `NEXT_PUBLIC_USER_WALLET` | No | Demo wallet (use a real auth system in production) |

---

## Development

```bash
# Install dependencies
npm install

# Type check
npm run typecheck

# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Build
npm run build
```

---

## Architecture

```
src/
  client.ts          # MainlayerClient — typed fetch wrapper
  tools.ts           # createMainlayerTools — Vercel AI SDK tools
  tools-singleton.ts # mainlayerTools — env-var-powered singleton
  hooks.ts           # useMainlayerPayment — full-featured hook
  hooks-public.ts    # useMainlayer, useEntitlement — public API
  middleware.ts      # withMainlayer — Next.js route guard
  types.ts           # Shared TypeScript types
  index.ts           # Package entry point
```

All browser-facing hooks delegate to server-side route handlers. The Mainlayer API key never reaches the client bundle.

---

## Support

- Documentation: [https://docs.mainlayer.xyz](https://docs.mainlayer.xyz)
- GitHub Issues: [https://github.com/mainlayer/mainlayer-vercel-ai/issues](https://github.com/mainlayer/mainlayer-vercel-ai/issues)
- Email: [hello@mainlayer.xyz](mailto:hello@mainlayer.xyz)

---

## License

MIT — see [LICENSE](LICENSE).
