import { BlockProvider, SettlementConfig, EraRecord, EraStatus } from '../types/index.js';
import { SettlementEngine } from './SettlementEngine.js';
import { EraRepository } from './EraRepository.js';
import { EraEventEmitter } from './EraEvents.js';

export interface LockManager {
  acquireLock(lockKey: string, ttlMs: number): Promise<boolean>;
  releaseLock(lockKey: string): Promise<void>;
}

export class InMemoryLockManager implements LockManager {
  private locks: Map<string, number> = new Map();

  async acquireLock(lockKey: string, ttlMs: number): Promise<boolean> {
    const now = Date.now();
    const expiry = this.locks.get(lockKey);
    if (expiry && expiry > now) {
      return false; // Already locked
    }
    this.locks.set(lockKey, now + ttlMs);
    return true;
  }

  async releaseLock(lockKey: string): Promise<void> {
    this.locks.delete(lockKey);
  }
}

export class MockBlockProvider implements BlockProvider {
  private currentBlock: number = 1000000;
  private balances: Map<string, bigint> = new Map();

  constructor(initialBlock: number = 1000000) {
    this.currentBlock = initialBlock;
  }

  public setBlockNumber(blockNumber: number): void {
    this.currentBlock = blockNumber;
  }

  public advanceBlocks(count: number): void {
    this.currentBlock += count;
  }

  public setBalance(address: string, balanceWei: bigint): void {
    this.balances.set(address.toLowerCase(), balanceWei);
  }

  async getBlockNumber(): Promise<number> {
    return this.currentBlock;
  }

  async getBalance(address: string): Promise<bigint> {
    return this.balances.get(address.toLowerCase()) || 0n;
  }
}

export class EraKeeperService {
  private isRunning: boolean = false;
  private checkIntervalTimer: NodeJS.Timeout | null = null;
  private inputTokenCA: string = '0x0000000000000000000000000000000000000000'; // ETH / Native asset

  constructor(
    private config: SettlementConfig,
    private blockProvider: BlockProvider,
    private repository: EraRepository,
    private settlementEngine: SettlementEngine,
    private lockManager: LockManager = new InMemoryLockManager(),
    private eventEmitter: EraEventEmitter = new EraEventEmitter()
  ) {}

  public setInputTokenCA(tokenCA: string): void {
    this.inputTokenCA = tokenCA;
  }

  public getEventEmitter(): EraEventEmitter {
    return this.eventEmitter;
  }

  /**
   * Initializes or returns the current active Era.
   */
  public async ensureActiveEra(): Promise<EraRecord> {
    let currentEra = await this.repository.getCurrentEra();
    if (!currentEra || currentEra.status === 'SETTLED' || currentEra.status === 'FAILED') {
      const currentBlock = await this.blockProvider.getBlockNumber();
      const newEraId = currentEra ? currentEra.eraId + 1 : 1;

      currentEra = {
        eraId: newEraId,
        startBlock: currentBlock,
        endBlock: currentBlock + this.config.eraBlockInterval,
        status: 'ACTIVE',
        winningTokenCA: null,
        winningPixelCount: 0,
        totalPixelCount: 0,
        totalRevenueWei: 0n,
        buybackAmountSpentWei: 0n,
        tokensBoughtWei: 0n,
        treasuryFeeWei: 0n,
        stakerFeeWei: 0n,
        txHash: null,
        settledAt: null,
        routerUsed: null,
        error: null,
      };

      await this.repository.saveEra(currentEra);
      this.eventEmitter.emitEraStarted(currentEra);
    }
    return currentEra;
  }

  /**
   * Checks current block number and performs settlement if era interval threshold is reached.
   */
  public async checkAndSettle(): Promise<{ settled: boolean; era: EraRecord }> {
    const activeEra = await this.ensureActiveEra();
    const currentBlock = await this.blockProvider.getBlockNumber();

    if (currentBlock < activeEra.endBlock) {
      return { settled: false, era: activeEra };
    }

    const lockKey = `era_settlement_lock_${activeEra.eraId}`;
    const acquired = await this.lockManager.acquireLock(lockKey, 60000);
    if (!acquired) {
      // Settlement already in progress by another keeper instance
      return { settled: false, era: activeEra };
    }

    try {
      // Update Era status to SETTLING
      activeEra.status = 'SETTLING';
      await this.repository.saveEra(activeEra);
      this.eventEmitter.emitEraSettling(activeEra);

      // Fetch protocol revenue available for buyback from treasury balance
      const totalRevenueWei = await this.blockProvider.getBalance(this.config.treasuryAddress);

      // Execute settlement calculation & buyback routing
      const settlementRes = await this.settlementEngine.executeSettlement(
        this.inputTokenCA,
        totalRevenueWei
      );

      // Finalize Era record
      activeEra.status = settlementRes.status === 'FAILED' ? 'FAILED' : 'SETTLED';
      activeEra.winningTokenCA = settlementRes.calculation.winningTokenCA;
      activeEra.winningPixelCount = settlementRes.calculation.winningPixelCount;
      activeEra.totalPixelCount = settlementRes.calculation.totalPixelCount;
      activeEra.totalRevenueWei = settlementRes.calculation.totalRevenueWei;
      activeEra.buybackAmountSpentWei = settlementRes.calculation.buybackFeeWei;
      activeEra.stakerFeeWei = settlementRes.calculation.stakerFeeWei;
      activeEra.treasuryFeeWei = settlementRes.calculation.treasuryFeeWei;
      activeEra.settledAt = Date.now();

      if (settlementRes.swapResult) {
        activeEra.tokensBoughtWei = settlementRes.swapResult.tokensAcquiredWei;
        activeEra.txHash = settlementRes.swapResult.txHash;
        activeEra.routerUsed = settlementRes.swapResult.aggregator;
      }

      if (settlementRes.error) {
        activeEra.error = settlementRes.error;
      }

      await this.repository.saveEra(activeEra);

      if (activeEra.status === 'SETTLED') {
        this.eventEmitter.emitEraSettled(activeEra, settlementRes.swapResult);
      } else {
        this.eventEmitter.emitEraFailed(activeEra, new Error(settlementRes.error || 'Settlement failed'));
      }

      // Automatically initialize next Era
      const nextStartBlock = currentBlock;
      const nextEra: EraRecord = {
        eraId: activeEra.eraId + 1,
        startBlock: nextStartBlock,
        endBlock: nextStartBlock + this.config.eraBlockInterval,
        status: 'ACTIVE',
        winningTokenCA: null,
        winningPixelCount: 0,
        totalPixelCount: 0,
        totalRevenueWei: 0n,
        buybackAmountSpentWei: 0n,
        tokensBoughtWei: 0n,
        treasuryFeeWei: 0n,
        stakerFeeWei: 0n,
        txHash: null,
        settledAt: null,
        routerUsed: null,
        error: null,
      };

      await this.repository.saveEra(nextEra);
      this.eventEmitter.emitEraStarted(nextEra);

      return { settled: true, era: activeEra };
    } finally {
      await this.lockManager.releaseLock(lockKey);
    }
  }

  /**
   * Starts periodic monitoring loop.
   */
  public start(intervalMs: number = 10000): void {
    if (this.isRunning) return;
    this.isRunning = true;

    const poll = async () => {
      if (!this.isRunning) return;
      try {
        await this.checkAndSettle();
      } catch (err) {
        console.error('Error in EraKeeper checkAndSettle loop:', err);
      }
      if (this.isRunning) {
        this.checkIntervalTimer = setTimeout(poll, intervalMs);
      }
    };

    poll();
  }

  /**
   * Stops monitoring loop.
   */
  public stop(): void {
    this.isRunning = false;
    if (this.checkIntervalTimer) {
      clearTimeout(this.checkIntervalTimer);
      this.checkIntervalTimer = null;
    }
  }
}
