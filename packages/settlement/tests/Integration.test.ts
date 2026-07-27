import { describe, it, expect, beforeEach } from 'vitest';
import { loadSettlementConfig } from '../src/config.js';
import { InMemoryLeaderboardDataProvider, LeaderboardSnapshotService } from '../src/services/LeaderboardSnapshot.js';
import { DexAggregatorRouter } from '../src/services/DexAggregatorRouter.js';
import { SettlementEngine } from '../src/services/SettlementEngine.js';
import { InMemoryEraRepository } from '../src/services/EraRepository.js';
import { EraKeeperService, MockBlockProvider } from '../src/services/EraKeeper.js';
import { EraRecord, SwapResult } from '../src/types/index.js';

describe('Era Settlement & DEX Buyback Integration Test', () => {
  let blockProvider: MockBlockProvider;
  let leaderboardProvider: InMemoryLeaderboardDataProvider;
  let snapshotService: LeaderboardSnapshotService;
  let dexRouter: DexAggregatorRouter;
  let settlementEngine: SettlementEngine;
  let repository: InMemoryEraRepository;
  let keeper: EraKeeperService;

  const config = loadSettlementConfig({
    eraBlockInterval: 86400,
    minBuybackAmountWei: 10000000000000000n, // 0.01 ETH
  });

  beforeEach(() => {
    blockProvider = new MockBlockProvider(2000000);
    leaderboardProvider = new InMemoryLeaderboardDataProvider();
    snapshotService = new LeaderboardSnapshotService(leaderboardProvider);
    dexRouter = new DexAggregatorRouter(config);
    settlementEngine = new SettlementEngine(config, snapshotService, dexRouter);
    repository = new InMemoryEraRepository();

    keeper = new EraKeeperService(
      config,
      blockProvider,
      repository,
      settlementEngine
    );

    blockProvider.setBalance(config.treasuryAddress, 500000000000000000n); // 0.5 ETH
  });

  it('completes end-to-end Era lifecycle with live leaderboard, block trigger, DEX buyback, and event emissions', async () => {
    const eventsTracked: string[] = [];
    let settledRecord: EraRecord | null = null;
    let swapExecuted: SwapResult | null = null;

    keeper.getEventEmitter().addListener({
      onEraStarted(era) {
        eventsTracked.push(`STARTED_${era.eraId}`);
      },
      onEraSettling(era) {
        eventsTracked.push(`SETTLING_${era.eraId}`);
      },
      onEraSettled(era, swap) {
        eventsTracked.push(`SETTLED_${era.eraId}`);
        settledRecord = era;
        swapExecuted = swap;
      },
    });

    // 1. Initialize Era 1
    await keeper.ensureActiveEra();
    expect(eventsTracked).toContain('STARTED_1');

    // 2. Simulate community pixel placement battles
    const tokenA = '0xA000000000000000000000000000000000000001';
    const tokenB = '0xB000000000000000000000000000000000000002';
    const tokenC = '0xC000000000000000000000000000000000000003';

    leaderboardProvider.setPixelCount(tokenA, 45000); // 45k pixels (WINNER)
    leaderboardProvider.setPixelCount(tokenB, 32000); // 32k pixels
    leaderboardProvider.setPixelCount(tokenC, 12000); // 12k pixels

    // 3. Advance L2 blocks past 86,400 block interval (~24h)
    blockProvider.setBlockNumber(2086405);

    // 4. Trigger Era Keeper execution
    const res = await keeper.checkAndSettle();

    expect(res.settled).toBe(true);
    expect(eventsTracked).toEqual(['STARTED_1', 'SETTLING_1', 'SETTLED_1', 'STARTED_2']);

    // 5. Assert settlement results & buyback execution
    expect(settledRecord).not.toBeNull();
    expect(settledRecord?.winningTokenCA).toBe(tokenA.toLowerCase());
    expect(settledRecord?.winningPixelCount).toBe(45000);
    expect(settledRecord?.totalPixelCount).toBe(89000);

    // Revenue fee split assertions: 0.5 ETH total revenue
    // Buyback = 80% (0.4 ETH), Staker = 10% (0.05 ETH), Treasury = 10% (0.05 ETH)
    expect(settledRecord?.buybackAmountSpentWei).toBe(400000000000000000n);
    expect(settledRecord?.stakerFeeWei).toBe(50000000000000000n);
    expect(settledRecord?.treasuryFeeWei).toBe(50000000000000000n);

    // Swap assertions
    expect(swapExecuted?.success).toBe(true);
    expect(swapExecuted?.inputSpentWei).toBe(400000000000000000n);
    expect(swapExecuted?.tokensAcquiredWei).toBeGreaterThan(0n);
    expect(swapExecuted?.txHash).toMatch(/^0x/);

    // 6. Verify Era history records in repository
    const history = await repository.getEraHistory();
    expect(history.length).toBe(2); // Era 2 (ACTIVE) and Era 1 (SETTLED)
    expect(history[0].eraId).toBe(2);
    expect(history[1].eraId).toBe(1);
    expect(history[1].status).toBe('SETTLED');
  });
});
