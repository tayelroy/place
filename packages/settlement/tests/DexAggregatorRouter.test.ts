import { describe, it, expect, beforeEach } from 'vitest';
import { loadSettlementConfig } from '../src/config.js';
import { DexAggregatorRouter, MockDexAdapter } from '../src/services/DexAggregatorRouter.js';

describe('DexAggregatorRouter', () => {
  let router: DexAggregatorRouter;
  const config = loadSettlementConfig({
    minBuybackAmountWei: 10000000000000000n, // 0.01 ETH
    routerPreference: ['mock', 'uniswap-v3', '0x', '1inch'],
  });

  beforeEach(() => {
    router = new DexAggregatorRouter(config);
  });

  it('routes buyback successfully via primary DEX adapter', async () => {
    const result = await router.routeBuyback(
      '0x0000000000000000000000000000000000000000',
      '0x1111111111111111111111111111111111111111',
      50000000000000000n // 0.05 ETH
    );

    expect(result.success).toBe(true);
    expect(result.aggregator).toBe('mock');
    expect(result.txHash).toMatch(/^0x[a-f0-9]{64}$/);
    expect(result.tokensAcquiredWei).toBe(50000000000000000n * 1000n);
  });

  it('rejects buyback if amount is below minimum threshold', async () => {
    const result = await router.routeBuyback(
      '0x0000000000000000000000000000000000000000',
      '0x1111111111111111111111111111111111111111',
      5000000000000000n // 0.005 ETH (< 0.01 ETH)
    );

    expect(result.success).toBe(false);
    expect(result.aggregator).toBe('none');
    expect(result.error).toContain('below minimum threshold');
  });

  it('performs automatic failover to secondary DEX aggregator when primary fails', async () => {
    const failingMockAdapter = new MockDexAdapter({ shouldFailQuote: true });
    const customConfig = loadSettlementConfig({
      routerPreference: ['mock', 'uniswap-v3'],
    });

    const customRouter = new DexAggregatorRouter(customConfig, [failingMockAdapter]);

    const result = await customRouter.routeBuyback(
      '0x0000000000000000000000000000000000000000',
      '0x1111111111111111111111111111111111111111',
      50000000000000000n
    );

    expect(result.success).toBe(true);
    expect(result.aggregator).toBe('uniswap-v3');
  });

  it('handles scenario where all DEX aggregators fail gracefully', async () => {
    const customConfig = loadSettlementConfig({
      routerPreference: ['mock'],
    });
    const failingMockAdapter = new MockDexAdapter({ shouldFailQuote: true });
    const customRouter = new DexAggregatorRouter(customConfig, [failingMockAdapter]);

    const result = await customRouter.routeBuyback(
      '0x0000000000000000000000000000000000000000',
      '0x1111111111111111111111111111111111111111',
      50000000000000000n
    );

    expect(result.success).toBe(false);
    expect(result.aggregator).toBe('failed_all_aggregators');
    expect(result.error).toContain('All DEX aggregators failed');
  });
});
