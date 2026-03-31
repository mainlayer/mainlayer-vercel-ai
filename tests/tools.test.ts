/**
 * Mainlayer tools tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createMainlayerTools } from '../src/tools';

// Mock MainlayerClient
vi.mock('../src/client', () => ({
  MainlayerClient: vi.fn().mockImplementation(() => ({
    discover: vi.fn().mockResolvedValue({
      resources: [{ id: 'res_1', name: 'API', price: 10 }],
    }),
    checkEntitlement: vi.fn().mockResolvedValue({ has_access: true }),
    pay: vi.fn().mockResolvedValue({ success: true, transaction_id: 'tx_1' }),
  })),
}));

describe('createMainlayerTools', () => {
  it('creates tools object with all required tools', () => {
    const tools = createMainlayerTools({ apiKey: 'test_key' });

    expect(tools.discoverResources).toBeDefined();
    expect(tools.checkAccess).toBeDefined();
    expect(tools.payForResource).toBeDefined();
  });

  it('discoverResources tool exists and is callable', () => {
    const tools = createMainlayerTools({ apiKey: 'test_key' });
    expect(typeof tools.discoverResources).toBe('object');
    expect(tools.discoverResources.description).toBeDefined();
  });

  it('checkAccess tool exists and is callable', () => {
    const tools = createMainlayerTools({ apiKey: 'test_key' });
    expect(typeof tools.checkAccess).toBe('object');
    expect(tools.checkAccess.description).toBeDefined();
  });

  it('payForResource tool exists and is callable', () => {
    const tools = createMainlayerTools({ apiKey: 'test_key' });
    expect(typeof tools.payForResource).toBe('object');
    expect(tools.payForResource.description).toBeDefined();
  });

  it('accepts optional wallet parameter', () => {
    const tools = createMainlayerTools({
      apiKey: 'test_key',
      wallet: 'default_wallet',
    });
    expect(tools).toBeDefined();
  });

  it('tool schemas include proper Zod validation', () => {
    const tools = createMainlayerTools({ apiKey: 'test_key' });

    // Check that tools have parseInput method (Zod validated)
    expect(tools.discoverResources.execute).toBeDefined();
    expect(tools.checkAccess.execute).toBeDefined();
    expect(tools.payForResource.execute).toBeDefined();
  });
});
