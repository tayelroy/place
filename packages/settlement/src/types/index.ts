export type EraStatus = 'ACTIVE' | 'SETTLING' | 'SETTLED' | 'FAILED';

export interface FeeSplitConfig {
  /** Percentage of protocol revenue routed to buy back the winning token (0-100) */
  buybackPercent: number;
  /** Percentage routed to $place stakers (0-100) */
  stakerPercent: number;
  /** Percentage retained in protocol treasury (0-100) */
  treasuryPercent: number;
}

export interface SettlementConfig {
  /** L2 block duration per Era (default: 86400 ~ 24h) */
  eraBlockInterval: number;
  /** Fee split breakdown */
  feeSplit: FeeSplitConfig;
  /** Minimum ETH/revenue balance required to trigger a DEX swap (in Wei) */
  minBuybackAmountWei: bigint;
  /** Maximum allowable slippage tolerance (e.g. 1.0 = 1%) */
  maxSlippagePercent: number;
  /** Burn destination address for acquired tokens */
  burnAddress: string;
  /** Protocol treasury address */
  treasuryAddress: string;
  /** Staker reward vault address */
  stakerVaultAddress: string;
  /** Priority list of DEX aggregators to use */
  routerPreference: Array<'0x' | 'uniswap-v3' | '1inch' | 'mock'>;
}

export interface LeaderboardEntry {
  tokenCA: string;
  pixelCount: number;
}

export interface LeaderboardSnapshotResult {
  winningTokenCA: string | null;
  winningPixelCount: number;
  totalPixelCount: number;
  leaderboard: LeaderboardEntry[];
  isTie: boolean;
}

export interface EraRecord {
  eraId: number;
  startBlock: number;
  endBlock: number;
  status: EraStatus;
  winningTokenCA: string | null;
  winningPixelCount: number;
  totalPixelCount: number;
  totalRevenueWei: bigint;
  buybackAmountSpentWei: bigint;
  tokensBoughtWei: bigint;
  treasuryFeeWei: bigint;
  stakerFeeWei: bigint;
  txHash: string | null;
  settledAt: number | null;
  routerUsed: string | null;
  error: string | null;
}

export interface SwapQuote {
  aggregator: string;
  inputTokenCA: string;
  outputTokenCA: string;
  inputAmountWei: bigint;
  expectedOutputWei: bigint;
  minimumOutputWei: bigint;
  priceImpactPercent: number;
  swapData: string;
  routerAddress: string;
}

export interface SwapResult {
  success: boolean;
  aggregator: string;
  txHash: string | null;
  inputSpentWei: bigint;
  tokensAcquiredWei: bigint;
  error: string | null;
}

export interface BlockProvider {
  getBlockNumber(): Promise<number>;
  getBalance(address: string): Promise<bigint>;
}

export interface EraEventListener {
  onEraStarted?(era: EraRecord): void;
  onEraSettling?(era: EraRecord): void;
  onEraSettled?(era: EraRecord, swapResult: SwapResult | null): void;
  onEraFailed?(era: EraRecord, error: Error): void;
}
