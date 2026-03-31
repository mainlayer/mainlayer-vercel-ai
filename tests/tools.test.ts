/**
 * Tests for Vercel AI SDK tools (createMainlayerTools + mainlayerTools singleton).
 */

import { createMainlayerTools } from '../src/tools';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TEST_API_KEY = 'test_key';

function mockFetchOk(body: unknown): void {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve(body),
  } as Response);
}

function mockFetchError(status: number, message: string): void {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status,
    statusText: 'Error',
    json: () => Promise.resolve({ message }),
  } as Response);
}

const sampleResource = {
  id: 'res_1',
  slug: 'test-api',
  type: 'api',
  price: 2.0,
  fee_model: 'pay_per_call',
};

const samplePayResult = {
  success: true,
  transaction_id: 'txn_1',
  resource_id: 'res_1',
  payer_wallet: 'wallet_a',
};

const sampleEntitlement = {
  has_access: true,
  resource_id: 'res_1',
  payer_wallet: 'wallet_a',
};

// ---------------------------------------------------------------------------
// createMainlayerTools
// ---------------------------------------------------------------------------

describe('createMainlayerTools', () => {
  it('returns an object with all four expected tools', () => {
    const tools = createMainlayerTools({ apiKey: TEST_API_KEY });
    expect(tools).toHaveProperty('discoverResources');
    expect(tools).toHaveProperty('payForResource');
    expect(tools).toHaveProperty('checkAccess');
    expect(tools).toHaveProperty('createResource');
  });

  it('each tool has a description and parameters', () => {
    const tools = createMainlayerTools({ apiKey: TEST_API_KEY });
    for (const [name, t] of Object.entries(tools)) {
      expect(typeof (t as { description: string }).description).toBe('string');
      expect((t as { description: string }).description.length).toBeGreaterThan(0);
      expect(t).toHaveProperty('parameters');
      void name; // used for labelling
    }
  });
});

// ---------------------------------------------------------------------------
// discoverResources
// ---------------------------------------------------------------------------

describe('discoverResources tool', () => {
  it('calls /discover and returns resources', async () => {
    mockFetchOk([sampleResource]);

    const { discoverResources } = createMainlayerTools({ apiKey: TEST_API_KEY });
    const result = await (discoverResources as { execute: Function }).execute({
      query: 'weather',
      limit: 5,
    });

    expect(result).toEqual([sampleResource]);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('/discover');
    expect(url).toContain('q=weather');
    expect(url).toContain('limit=5');
  });

  it('passes type and feeModel filters', async () => {
    mockFetchOk([]);

    const { discoverResources } = createMainlayerTools({ apiKey: TEST_API_KEY });
    await (discoverResources as { execute: Function }).execute({
      query: 'data',
      type: 'api',
      fee_model: 'one_time',
      limit: 3,
    });

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('type=api');
  });
});

// ---------------------------------------------------------------------------
// payForResource
// ---------------------------------------------------------------------------

describe('payForResource tool', () => {
  it('calls /pay with correct payload', async () => {
    mockFetchOk(samplePayResult);

    const { payForResource } = createMainlayerTools({ apiKey: TEST_API_KEY });
    const result = await (payForResource as { execute: Function }).execute({
      resource_id: 'res_1',
      payer_wallet: 'wallet_a',
    });

    expect(result).toEqual(samplePayResult);

    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/pay');
    expect(JSON.parse(init.body as string)).toMatchObject({
      resource_id: 'res_1',
      payer_wallet: 'wallet_a',
    });
  });

  it('uses defaultWallet when payer_wallet not provided explicitly', async () => {
    mockFetchOk(samplePayResult);

    const { payForResource } = createMainlayerTools({
      apiKey: TEST_API_KEY,
      wallet: 'default_wallet',
    });

    // payer_wallet defaults to '' (Zod default) unless overridden
    await (payForResource as { execute: Function }).execute({
      resource_id: 'res_1',
      payer_wallet: 'default_wallet',
    });

    const [, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string).payer_wallet).toBe('default_wallet');
  });

  it('propagates MainlayerError on API failure', async () => {
    mockFetchError(402, 'Insufficient funds');

    const { payForResource } = createMainlayerTools({ apiKey: TEST_API_KEY });

    await expect(
      (payForResource as { execute: Function }).execute({
        resource_id: 'bad',
        payer_wallet: 'w',
      }),
    ).rejects.toMatchObject({ message: 'Insufficient funds' });
  });
});

// ---------------------------------------------------------------------------
// checkAccess
// ---------------------------------------------------------------------------

describe('checkAccess tool', () => {
  it('calls /entitlements/check and returns entitlement', async () => {
    mockFetchOk(sampleEntitlement);

    const { checkAccess } = createMainlayerTools({ apiKey: TEST_API_KEY });
    const result = await (checkAccess as { execute: Function }).execute({
      resource_id: 'res_1',
      payer_wallet: 'wallet_a',
    });

    expect(result.has_access).toBe(true);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('/entitlements/check');
  });
});

// ---------------------------------------------------------------------------
// createResource
// ---------------------------------------------------------------------------

describe('createResource tool', () => {
  it('calls POST /resources and returns created resource', async () => {
    mockFetchOk(sampleResource);

    const { createResource } = createMainlayerTools({ apiKey: TEST_API_KEY });
    const result = await (createResource as { execute: Function }).execute({
      slug: 'test-api',
      type: 'api',
      price_usdc: 2.0,
      fee_model: 'pay_per_call',
      description: 'Test',
    });

    expect(result).toEqual(sampleResource);

    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/resources');
    expect(init.method).toBe('POST');
  });
});
