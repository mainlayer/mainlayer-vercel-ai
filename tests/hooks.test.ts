/**
 * Tests for React hooks: useMainlayer, useEntitlement, useMainlayerPayment.
 *
 * Uses React Testing Library and jest-fetch-mock (via global.fetch mock).
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { useMainlayer, useEntitlement } from '../src/hooks-public';
import { useMainlayerPayment } from '../src/hooks';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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
    json: () => Promise.resolve({ message }),
  } as Response);
}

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

const sampleResources = [
  { id: 'res_1', slug: 'weather-api', type: 'api', price: 1.0, fee_model: 'pay_per_call' },
];

// ---------------------------------------------------------------------------
// useMainlayer
// ---------------------------------------------------------------------------

describe('useMainlayer', () => {
  it('initializes with isLoading=false and error=null', () => {
    global.fetch = jest.fn();
    const { result } = renderHook(() => useMainlayer());

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(typeof result.current.pay).toBe('function');
    expect(typeof result.current.checkAccess).toBe('function');
    expect(typeof result.current.discover).toBe('function');
  });

  it('pay() posts to /api/mainlayer/pay and returns result', async () => {
    mockFetchOk(samplePayResult);

    const { result } = renderHook(() => useMainlayer());

    let payResult: unknown;
    await act(async () => {
      payResult = await result.current.pay('res_1', 'wallet_a');
    });

    expect(payResult).toEqual(samplePayResult);

    const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/mainlayer/pay');
    expect(JSON.parse(init.body as string)).toEqual({
      resource_id: 'res_1',
      payer_wallet: 'wallet_a',
    });
  });

  it('pay() sets error state on failure', async () => {
    mockFetchError(402, 'Insufficient funds');

    const { result } = renderHook(() => useMainlayer());

    await act(async () => {
      await result.current.pay('res_1', 'wallet_a').catch(() => undefined);
    });

    expect(result.current.error).not.toBeNull();
    expect(result.current.error?.message).toBe('Insufficient funds');
  });

  it('checkAccess() calls /api/mainlayer/check-access with query params', async () => {
    mockFetchOk(sampleEntitlement);

    const { result } = renderHook(() => useMainlayer());

    let checkResult: unknown;
    await act(async () => {
      checkResult = await result.current.checkAccess('res_1', 'wallet_a');
    });

    expect((checkResult as typeof sampleEntitlement).has_access).toBe(true);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('/api/mainlayer/check-access');
    expect(url).toContain('resource_id=res_1');
    expect(url).toContain('payer_wallet=wallet_a');
  });

  it('discover() calls /api/mainlayer/discover', async () => {
    mockFetchOk(sampleResources);

    const { result } = renderHook(() => useMainlayer());

    let discoverResult: unknown;
    await act(async () => {
      discoverResult = await result.current.discover('weather');
    });

    expect(discoverResult).toEqual(sampleResources);

    const [url] = (global.fetch as jest.Mock).mock.calls[0] as [string];
    expect(url).toContain('/api/mainlayer/discover');
    expect(url).toContain('q=weather');
  });

  it('sets isLoading=true during in-flight requests', async () => {
    let resolvePayload: (val: unknown) => void;
    const fetchPromise = new Promise((resolve) => {
      resolvePayload = resolve;
    });

    global.fetch = jest.fn().mockReturnValue(
      fetchPromise.then((body) => ({ ok: true, json: () => Promise.resolve(body) })),
    );

    const { result } = renderHook(() => useMainlayer());

    act(() => {
      void result.current.discover();
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolvePayload!(sampleResources);
      await Promise.resolve();
    });
  });
});

// ---------------------------------------------------------------------------
// useEntitlement
// ---------------------------------------------------------------------------

describe('useEntitlement', () => {
  it('checks entitlement on mount', async () => {
    mockFetchOk(sampleEntitlement);

    const { result } = renderHook(() => useEntitlement('res_1', 'wallet_a'));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.hasAccess).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('sets hasAccess=false when entitlement check returns has_access=false', async () => {
    mockFetchOk({ ...sampleEntitlement, has_access: false });

    const { result } = renderHook(() => useEntitlement('res_1', 'wallet_a'));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.hasAccess).toBe(false);
  });

  it('sets hasAccess=false and error on fetch failure', async () => {
    mockFetchError(500, 'Server error');

    const { result } = renderHook(() => useEntitlement('res_1', 'wallet_a'));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.hasAccess).toBe(false);
    expect(result.current.error?.message).toBe('Server error');
  });

  it('pay() posts to /api/mainlayer/pay and re-checks entitlement', async () => {
    // First call: mount check returns no access
    // Second call: pay
    // Third call: re-check returns access
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ...sampleEntitlement, has_access: false }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(samplePayResult),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(sampleEntitlement),
      } as Response);

    const { result } = renderHook(() => useEntitlement('res_1', 'wallet_a'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.hasAccess).toBe(false);

    await act(async () => {
      await result.current.pay();
    });

    expect(result.current.hasAccess).toBe(true);
  });

  it('recheck() re-fetches entitlement', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ...sampleEntitlement, has_access: false }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(sampleEntitlement),
      } as Response);

    const { result } = renderHook(() => useEntitlement('res_1', 'wallet_a'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.hasAccess).toBe(false);

    await act(async () => {
      await result.current.recheck();
    });

    expect(result.current.hasAccess).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// useMainlayerPayment (existing hook — backwards compat)
// ---------------------------------------------------------------------------

describe('useMainlayerPayment', () => {
  it('checks entitlement on mount when autoCheck=true', async () => {
    mockFetchOk(sampleEntitlement);

    const { result } = renderHook(() =>
      useMainlayerPayment({
        resourceId: 'res_1',
        wallet: 'wallet_a',
        checkEndpoint: '/api/mainlayer/check-access',
      }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.hasAccess).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('does not auto-check when autoCheck=false', () => {
    global.fetch = jest.fn();

    renderHook(() =>
      useMainlayerPayment({
        resourceId: 'res_1',
        wallet: 'wallet_a',
        autoCheck: false,
      }),
    );

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('pay() calls the pay endpoint and re-checks access', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ...sampleEntitlement, has_access: false }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(samplePayResult),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(sampleEntitlement),
      } as Response);

    const { result } = renderHook(() =>
      useMainlayerPayment({
        resourceId: 'res_1',
        wallet: 'wallet_a',
        payEndpoint: '/api/mainlayer/pay',
        checkEndpoint: '/api/mainlayer/check-access',
      }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.pay();
    });

    expect(result.current.hasAccess).toBe(true);
  });
});
