import { SettlementConfig } from './types/index.js';

export const DEFAULT_SETTLEMENT_CONFIG: SettlementConfig = {
  eraBlockInterval: 86400, // 86,400 L2 blocks (~24 hours at 1 block/sec)
  feeSplit: {
    buybackPercent: 80,
    stakerPercent: 10,
    treasuryPercent: 10,
  },
  minBuybackAmountWei: 10000000000000000n, // 0.01 ETH minimum for swap
  maxSlippagePercent: 1.0, // 1.0% maximum allowed slippage
  burnAddress: '0x000000000000000000000000000000000000dEaD',
  treasuryAddress: '0x1111111111111111111111111111111111111111',
  stakerVaultAddress: '0x2222222222222222222222222222222222222222',
  routerPreference: ['uniswap-v3', '0x', '1inch', 'mock'],
};

export function loadSettlementConfig(overrides: Partial<SettlementConfig> = {}): SettlementConfig {
  const feeSplit = {
    ...DEFAULT_SETTLEMENT_CONFIG.feeSplit,
    ...(overrides.feeSplit || {}),
  };

  const totalFeePercent = feeSplit.buybackPercent + feeSplit.stakerPercent + feeSplit.treasuryPercent;
  if (totalFeePercent !== 100) {
    throw new Error(`Fee split percentages must sum to 100%. Got ${totalFeePercent}%`);
  }

  return {
    ...DEFAULT_SETTLEMENT_CONFIG,
    ...overrides,
    feeSplit,
  };
}
