import { describe, it, expect, beforeEach } from 'vitest';
import { loadSettlementConfig } from '../src/config.js';
import { InMemoryLeaderboardDataProvider, LeaderboardSnapshotService } from '../src/services/LeaderboardSnapshot.js';
import { DexAggregatorRouter, MockDexAdapter } from '../src/services/DexAggregatorRouter.js';
import { SettlementEngine } from '../src/services/SettlementEngine.js';

describe('SettlementEngine', () => {
  let leaderboardProvider: InMemoryLeaderboardDataProvider;
  let snapshotService: LeaderboardSnapshotService;
  let dexRouter: DexAggregatorRouter;
  let settlementEngine: SettlementEngine;
  const config = loadSettlementConfig({
    minBuybackAmountWei: 10000000000000000n, // 0.01 ETH
  });

  beforeEach(() => {
    leaderboardProvider = new InMemoryLeaderboardDataProvider();
    snapshotService = new LeaderboardSnapshotService(leaderboardProvider);
    dexRouter = new DexAggregatorRouter(config);
    settlementEngine = new SettlementEngine(config, snapshotService, dexRouter);
  });

  it('calculates fee splits correctly according to 80/10/10 rules', () => {
    const totalRevenue = 1000000000000000000n; // 1 ETH
    const splits = settlementEngine.calculateFeeSplits(totalRevenue);

    expect(splits.buybackFeeWei).toBe(800000000000000000n); // 0.8 ETH (80%)
    expect(splits.stakerFeeWei).toBe(100000000000000000n);  // 0.1 ETH (10%)
    expect(splits.treasuryFeeWei).toBe(100000000000000000n); // 0.1 ETH (10%)
    expect(splits.buybackFeeWei + splits.stakerFeeWei + splits.treasuryFeeWei).toBe(totalRevenue);
  });

  it('correctly identifies top winning token from leaderboard', async () => {
    leaderboardProvider.setPixelCount('0xTokenA00000000000000000000000000000000001', 500);
    leaderboardProvider.setPixelCount('0xTokenB00000000000000000000000000000000002', 300);
    leaderboardProvider.setPixelCount('0xTokenC00000000000000000000000000000000003', 200);

    const calculation = await settlementEngine.computeSettlement(100000000000000000n); // 0.1 ETH

    expect(calculation.winningTokenCA).toBe('0xtokena00000000000000000000000000000000001');
    expect(calculation.winningPixelCount).toBe(500);
    expect(calculation.totalPixelCount).toBe(1000);
    expect(calculation.isTie).toBe(false);
    expect(calculation.canExecuteBuyback).toBe(true);
  });

  it('handles empty canvas without crashing', async () => {
    const calculation = await settlementEngine.computeSettlement(100000000000000000n);

    expect(calculation.winningTokenCA).toBeNull();
    expect(calculation.winningPixelCount).toBe(0);
    expect(calculation.totalPixelCount).toBe(0);
    expect(calculation.canExecuteBuyback).toBe(false);
  });

  it('executes buyback successfully when revenue threshold is met', async () => {
    const winningCA = '0xTokenA00000000000000000000000000000000001';
    leaderboardProvider.setPixelCount(winningCA, 100);

    const result = await settlementEngine.executeSettlement(
      '0x0000000000000000000000000000000000000000',
      100000000000000000n // 0.1 ETH -> 0.08 ETH buyback fee
    );

    expect(result.status).toBe('SETTLED');
    expect(result.swapResult).not.toBeNull();
    expect(result.swapResult?.success).toBe(true);
    expect(result.swapResult?.tokensAcquiredWei).toBeGreaterThan(0n);
    expect(result.error).toBeNull();
  });

  it('rejects buyback if revenue is below minimum required threshold', async () => {
    const winningCA = '0xTokenA00000000000000000000000000000000001';
    leaderboardProvider.setPixelCount(winningCA, 100);

    const result = await settlementEngine.executeSettlement(
      '0x0000000000000000000000000000000000000000',
      1000000000000000n // 0.001 ETH -> 0.0008 ETH buyback fee (< 0.01 ETH min)
    );

    expect(result.status).toBe('SETTLED_INSUFFICIENT_FUNDS');
    expect(result.swapResult).toBeNull();
    expect(result.error).toContain('below minimum required');
  });
});
