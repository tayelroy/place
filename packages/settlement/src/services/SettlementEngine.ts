import { SettlementConfig, LeaderboardSnapshotResult, SwapResult } from '../types/index.js';
import { LeaderboardSnapshotService } from './LeaderboardSnapshot.js';
import { DexAggregatorRouter } from './DexAggregatorRouter.js';

export interface SettlementCalculation {
  totalRevenueWei: bigint;
  buybackFeeWei: bigint;
  stakerFeeWei: bigint;
  treasuryFeeWei: bigint;
  winningTokenCA: string | null;
  winningPixelCount: number;
  totalPixelCount: number;
  isTie: boolean;
  canExecuteBuyback: boolean;
}

export interface SettlementExecutionResult {
  calculation: SettlementCalculation;
  swapResult: SwapResult | null;
  status: 'SETTLED' | 'SETTLED_NO_WINNER' | 'SETTLED_INSUFFICIENT_FUNDS' | 'FAILED';
  error: string | null;
}

export class SettlementEngine {
  constructor(
    private config: SettlementConfig,
    private snapshotService: LeaderboardSnapshotService,
    private dexRouter: DexAggregatorRouter
  ) {}

  /**
   * Calculates fee splits for total protocol revenue.
   */
  public calculateFeeSplits(totalRevenueWei: bigint): {
    buybackFeeWei: bigint;
    stakerFeeWei: bigint;
    treasuryFeeWei: bigint;
  } {
    const buybackFeeWei = (totalRevenueWei * BigInt(this.config.feeSplit.buybackPercent)) / 100n;
    const stakerFeeWei = (totalRevenueWei * BigInt(this.config.feeSplit.stakerPercent)) / 100n;
    const treasuryFeeWei = totalRevenueWei - buybackFeeWei - stakerFeeWei;

    return {
      buybackFeeWei,
      stakerFeeWei,
      treasuryFeeWei,
    };
  }

  /**
   * Computes settlement calculations (snapshot + fee splits).
   */
  public async computeSettlement(totalRevenueWei: bigint): Promise<SettlementCalculation> {
    const snapshot: LeaderboardSnapshotResult = await this.snapshotService.takeSnapshot();
    const { buybackFeeWei, stakerFeeWei, treasuryFeeWei } = this.calculateFeeSplits(totalRevenueWei);

    const canExecuteBuyback =
      snapshot.winningTokenCA !== null &&
      buybackFeeWei >= this.config.minBuybackAmountWei;

    return {
      totalRevenueWei,
      buybackFeeWei,
      stakerFeeWei,
      treasuryFeeWei,
      winningTokenCA: snapshot.winningTokenCA,
      winningPixelCount: snapshot.winningPixelCount,
      totalPixelCount: snapshot.totalPixelCount,
      isTie: snapshot.isTie,
      canExecuteBuyback,
    };
  }

  /**
   * Executes the full era settlement pipeline: snapshot, fee calculation, and DEX buyback routing.
   */
  public async executeSettlement(
    inputTokenCA: string,
    totalRevenueWei: bigint
  ): Promise<SettlementExecutionResult> {
    const calculation = await this.computeSettlement(totalRevenueWei);

    if (!calculation.winningTokenCA) {
      return {
        calculation,
        swapResult: null,
        status: 'SETTLED_NO_WINNER',
        error: null,
      };
    }

    if (!calculation.canExecuteBuyback) {
      return {
        calculation,
        swapResult: null,
        status: 'SETTLED_INSUFFICIENT_FUNDS',
        error: `Buyback fee (${calculation.buybackFeeWei} wei) is below minimum required (${this.config.minBuybackAmountWei} wei)`,
      };
    }

    // Route protocol revenue to buy back the winning token
    const swapResult = await this.dexRouter.routeBuyback(
      inputTokenCA,
      calculation.winningTokenCA,
      calculation.buybackFeeWei
    );

    if (!swapResult.success) {
      return {
        calculation,
        swapResult,
        status: 'FAILED',
        error: swapResult.error,
      };
    }

    return {
      calculation,
      swapResult,
      status: 'SETTLED',
      error: null,
    };
  }
}
