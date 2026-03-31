/**
 * MainlayerClient tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MainlayerClient } from '../src/client';

// Mock fetch globally
global.fetch = vi.fn();

describe('MainlayerClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('constructs with required apiKey', () => {
    const client = new MainlayerClient({ apiKey: 'test_key' });
    expect(client).toBeDefined();
  });

  it('throws on missing apiKey', () => {
    expect(() => {
      new MainlayerClient({ apiKey: '' });
    }).toThrow();
  });

  it('checks entitlement via GET /entitlements/check', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ has_access: true }),
    });

    const client = new MainlayerClient({ apiKey: 'test_key' });
    const result = await client.checkEntitlement('res_123', '0xABC');

    expect(result.has_access).toBe(true);
    expect(mockFetch).toHaveBeenCalled();
    const [url] = mockFetch.mock.calls[0];
    expect(url).toContain('entitlements/check');
  });

  it('discovers resources via GET /discover', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        resources: [
          { id: 'res_1', name: 'API 1', price: 10 },
        ],
      }),
    });

    const client = new MainlayerClient({ apiKey: 'test_key' });
    const result = await client.discover();

    expect(result.resources).toBeDefined();
    expect(result.resources.length).toBeGreaterThan(0);
  });

  it('executes payment via POST /pay', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, transaction_id: 'tx_123' }),
    });

    const client = new MainlayerClient({ apiKey: 'test_key' });
    const result = await client.pay({ resource_id: 'res_123', payer_wallet: '0xABC' });

    expect(result.success).toBe(true);
    expect(result.transaction_id).toBe('tx_123');
  });

  it('includes Authorization header with apiKey', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const client = new MainlayerClient({ apiKey: 'test_key_xyz' });
    await client.discover();

    const [, options] = mockFetch.mock.calls[0];
    expect(options.headers.Authorization).toContain('Bearer test_key_xyz');
  });

  it('handles API errors', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'not_found' }),
    });

    const client = new MainlayerClient({ apiKey: 'test_key' });

    expect(async () => {
      await client.discover();
    }).rejects.toThrow();
  });

  it('handles network errors', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockRejectedValueOnce(new Error('Network error'));

    const client = new MainlayerClient({ apiKey: 'test_key' });

    expect(async () => {
      await client.discover();
    }).rejects.toThrow('Network error');
  });

  it('respects baseUrl override', async () => {
    const mockFetch = global.fetch as any;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    const client = new MainlayerClient({
      apiKey: 'test_key',
      baseUrl: 'https://custom.api.com',
    });
    await client.discover();

    const [url] = mockFetch.mock.calls[0];
    expect(url).toContain('custom.api.com');
  });
});
