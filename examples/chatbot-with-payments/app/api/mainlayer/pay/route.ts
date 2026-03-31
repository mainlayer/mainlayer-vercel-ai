/**
 * POST /api/mainlayer/pay
 *
 * Server-side proxy for Mainlayer payments. The browser-side React hooks
 * post here so the API key stays server-only.
 */

import { MainlayerClient } from '@mainlayer/vercel-ai/client';
import type { PayRequest } from '@mainlayer/vercel-ai';

export const runtime = 'edge';

const client = new MainlayerClient({
  apiKey: process.env['MAINLAYER_API_KEY']!,
});

export async function POST(req: Request): Promise<Response> {
  let body: PayRequest;

  try {
    body = (await req.json()) as PayRequest;
  } catch {
    return Response.json({ message: 'Invalid request body' }, { status: 400 });
  }

  if (!body.resource_id || !body.payer_wallet) {
    return Response.json(
      { message: 'resource_id and payer_wallet are required' },
      { status: 400 },
    );
  }

  try {
    const result = await client.pay(body);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment failed';
    const status = (err as { status?: number }).status ?? 500;
    return Response.json({ message }, { status });
  }
}
