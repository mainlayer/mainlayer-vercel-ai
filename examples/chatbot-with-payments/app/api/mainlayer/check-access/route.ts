/**
 * GET /api/mainlayer/check-access?resource_id=&payer_wallet=
 *
 * Server-side proxy for Mainlayer entitlement checks.
 */

import { MainlayerClient } from '@mainlayer/vercel-ai/client';

export const runtime = 'edge';

const client = new MainlayerClient({
  apiKey: process.env['MAINLAYER_API_KEY']!,
});

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const resourceId = searchParams.get('resource_id');
  const payerWallet = searchParams.get('payer_wallet');

  if (!resourceId || !payerWallet) {
    return Response.json(
      { message: 'resource_id and payer_wallet query params are required' },
      { status: 400 },
    );
  }

  try {
    const result = await client.checkEntitlement(resourceId, payerWallet);
    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Access check failed';
    const status = (err as { status?: number }).status ?? 500;
    return Response.json({ message }, { status });
  }
}
