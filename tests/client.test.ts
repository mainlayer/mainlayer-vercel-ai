/**
 * Tests for MainlayerClient.
 * All HTTP calls are intercepted via Jest's global fetch mock.
 */

import { MainlayerClient, MainlayerError } from '../src/client';
import type { Resource, PayResult, EntitlementResult } from '../src/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const TEST_API_KEY = 'test_api_key_123';
const BASE_URL = 'https://api.mainlayer.xyz';

function makeClient(overrides: { baseUrl?: string } = {}): MainlayerClient {
  return new MainlayerClient({
    apiKey: TEST_API_KEY,
    ...overrides,
  });
}

function mockFetchOk(body: unknown): void {
  global.fetch = jest.fn().mockResolvedValueOnce({
    ok: true,
    json: () => Promise.resolve(body),
  } as Response);
}

function mockFetchError(status: number, body: { message?: string; code?: string }): void {
  global.fetch = jest.fn().mockResolvedValueOnce({
    ok: false,
    status,
    statusText: 'Error',
    json: () => Promise.resolve(body),
  } as Response);
}

const sampleResource: Resource = {
  id: 'res_abc123',
  slug: 'weather-api',
  type: 'api',
  price: 1.5,
  fee_model: 'pay_per_call',
  description: 'Real-time weather data',
};

const samplePayResult: PayResult = {
  success: true,
  transaction_id: 'txn_xyz',
  resource_id: 'res_abc123',
  payer_wallet: 'wallet_001',
  amount: 1.5,
};

const sampleEntitlement: EntitlementResult = {
  has_access: true,
  resource_id: 'res_abc123',
  payer_wallet: 'wallet_001',
};

// ---------------------------------------------------------------------------
// Constructor
// ---------------------------------------------------------------------------

describe('MainlayerClient — constructor', () => {
  it('throws when apiKey is missing', () => {
    expect(() => new MainlayerClient({ apiKey: '' })).toThrow(
      'MainlayerClient: apiKey is required',
    );
  });

  it('constructs without error when apiKey is provided', () => {
    expect(() => makeClient()).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// createResource
// ---------------------------------------------------------------------------

describe('MainlayerClient — createResource', () => {
  it('POSTs to /resources and returns the created resource', async () => {
    mockFetchOk(sampleResource);

    const client = makeClient();
    const result = await client.createResource({
      slug: 'weather-api',
      type: 'api',
      price: 1.5,
      fee_model: 'pay_per_call',
      description: 'Real-time weather data',
    });

    expect(result).toEqual(sampleResource);

    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE_URL}/resources`);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toMatchObject({ slug: 'weather-api' });
  });

  it('includes Authorization header', async () => {
    mockFetchOk(sampleResource);
    await makeClient().createResource({
      slug: 's',
      type: 'api',
      price: 1,
      fee_model: 'one_time',
    });
    const [, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['Authorization']).toBe(
      `Bearer ${TEST_API_KEY}`,
    );
  });
});

// ---------------------------------------------------------------------------
// pay
// ---------------------------------------------------------------------------

describe('MainlayerClient — pay', () => {
  it('POSTs to /pay with resource_id and payer_wallet', async () => {
    mockFetchOk(samplePayResult);

    const result = await makeClient().pay({
      resource_id: 'res_abc123',
      payer_wallet: 'wallet_001',
    });

    expect(result).toEqual(samplePayResult);

    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE_URL}/pay`);
    expect(JSON.parse(init.body as string)).toEqual({
      resource_id: 'res_abc123',
      payer_wallet: 'wallet_001',
    });
  });

  it('throws MainlayerError on API error', async () => {
    mockFetchError(402, { message: 'Insufficient funds', code: 'PAYMENT_FAILED' });

    await expect(
      makeClient().pay({ resource_id: 'res_bad', payer_wallet: 'w' }),
    ).rejects.toMatchObject({
      name: 'MainlayerError',
      status: 402,
      code: 'PAYMENT_FAILED',
      message: 'Insufficient funds',
    });
  });
});

// ---------------------------------------------------------------------------
// checkEntitlement
// ---------------------------------------------------------------------------

describe('MainlayerClient — checkEntitlement', () => {
  it('GETs /entitlements/check with correct query params', async () => {
    mockFetchOk(sampleEntitlement);

    const result = await makeClient().checkEntitlement('res_abc123', 'wallet_001');

    expect(result.has_access).toBe(true);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('/entitlements/check');
    expect(url).toContain('resource_id=res_abc123');
    expect(url).toContain('payer_wallet=wallet_001');
  });
});

// ---------------------------------------------------------------------------
// discover
// ---------------------------------------------------------------------------

describe('MainlayerClient — discover', () => {
  it('GETs /discover with no params when called with no options', async () => {
    mockFetchOk([sampleResource]);

    const results = await makeClient().discover();
    expect(results).toHaveLength(1);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toBe(`${BASE_URL}/discover`);
  });

  it('appends query params when options are provided', async () => {
    mockFetchOk([sampleResource]);

    await makeClient().discover({ q: 'weather', type: 'api', limit: 5 });

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('q=weather');
    expect(url).toContain('type=api');
    expect(url).toContain('limit=5');
  });
});

// ---------------------------------------------------------------------------
// getRevenue
// ---------------------------------------------------------------------------

describe('MainlayerClient — getRevenue', () => {
  it('GETs /analytics/revenue', async () => {
    const analyticsData = { total_revenue: 42.5, total_payments: 10 };
    mockFetchOk(analyticsData);

    const result = await makeClient().getRevenue();
    expect(result).toEqual(analyticsData);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toBe(`${BASE_URL}/analytics/revenue`);
  });
});

// ---------------------------------------------------------------------------
// Error handling
// ---------------------------------------------------------------------------

describe('MainlayerClient — error handling', () => {
  it('falls back to status message when error body has no message field', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: () => Promise.reject(new Error('not json')),
    } as unknown as Response);

    await expect(makeClient().getRevenue()).rejects.toMatchObject({
      name: 'MainlayerError',
      status: 500,
    });
  });

  it('trims trailing slashes from baseUrl', async () => {
    mockFetchOk([]);
    const client = new MainlayerClient({ apiKey: TEST_API_KEY, baseUrl: 'https://custom.test/' });
    await client.discover();

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toBe('https://custom.test/discover');
  });
});
