/**
 * GET /api/mainlayer/discover?q=&type=&fee_model=&limit=
 *
 * Server-side proxy for Mainlayer resource discovery.
 */

import { MainlayerClient } from '@mainlayer/vercel-ai/client';
import type { DiscoverOptions } from '@mainlayer/vercel-ai';

export const runtime = 'edge';

const client = new MainlayerClient({
  apiKey: process.env['MAINLAYER_API_KEY']!,
});

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);

  const options: DiscoverOptions = {
    q: searchParams.get('q') ?? undefined,
    type: (searchParams.get('type') as DiscoverOptions['type']) ?? undefined,
    fee_model: (searchParams.get('fee_model') as DiscoverOptions['fee_model']) ?? undefined,
    limit: searchParams.has('limit') ? Number(searchParams.get('limit')) : undefined,
  };

  try {
    const resources = await client.discover(options);
    return Response.json(resources);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Discovery failed';
    const status = (err as { status?: number }).status ?? 500;
    return Response.json({ message }, { status });
  }
}
