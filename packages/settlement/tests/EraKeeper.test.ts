import { describe, it, expect, beforeEach } from 'vitest';
import { loadSettlementConfig } from '../src/config.js';
import { InMemoryLeaderboardDataProvider, LeaderboardSnapshotService } from '../src/services/LeaderboardSnapshot.js';
import { DexAggregatorRouter } from '../src/services/DexAggregatorRouter.js';
import { SettlementEngine } from '../src/services/SettlementEngine.js';
import { InMemoryEraRepository } from '../src/services/EraRepository.js';
import { EraKeeperService, MockBlockProvider } from '../src/services/EraKeeper.js';

describe('EraKeeperService', () => {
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
    blockProvider = new MockBlockProvider(1000000); // start at block 1,000,000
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

    // Fund protocol treasury address
    blockProvider.setBalance(config.treasuryAddress, 100000000000000000n); // 0.1 ETH
  });

  it('initializes active Era on startup with 86,400 block interval', async () => {
    const era = await keeper.ensureActiveEra();

    expect(era.eraId).toBe(1);
    expect(era.startBlock).toBe(1000000);
    expect(era.endBlock).toBe(1086400);
    expect(era.status).toBe('ACTIVE');
  });

  it('does not trigger settlement before 86,400 block interval is reached', async () => {
    await keeper.ensureActiveEra();
    blockProvider.advanceBlocks(50000); // advance to 1,050,000 (< 1,086,400)

    const result = await keeper.checkAndSettle();

    expect(result.settled).toBe(false);
    expect(result.era.status).toBe('ACTIVE');
  });

  it('automatically triggers settlement when block threshold is reached', async () => {
    leaderboardProvider.setPixelCount('0xWinnerToken0000000000000000000000000000001', 1200);
    await keeper.ensureActiveEra();

    // Advance block height past 86,400 interval (1,086,401)
    blockProvider.setBlockNumber(1086401);

    const result = await keeper.checkAndSettle();

    expect(result.settled).toBe(true);
    expect(result.era.eraId).toBe(1);
    expect(result.era.status).toBe('SETTLED');
    expect(result.era.winningTokenCA).toBe('0xwinnertoken0000000000000000000000000000001');
    expect(result.era.winningPixelCount).toBe(1200);
    expect(result.era.tokensBoughtWei).toBeGreaterThan(0n);

    // Check that next Era (Era 2) was automatically initialized
    const newActiveEra = await repository.getCurrentEra();
    expect(newActiveEra?.eraId).toBe(2);
    expect(newActiveEra?.startBlock).toBe(1086401);
    expect(newActiveEra?.endBlock).toBe(1086401 + 86400);
    expect(newActiveEra?.status).toBe('ACTIVE');
  });
});
