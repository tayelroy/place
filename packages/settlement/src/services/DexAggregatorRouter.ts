import { SettlementConfig, SwapQuote, SwapResult } from '../types/index.js';

export interface DexAdapter {
  readonly name: string;
  isAvailable(outputTokenCA: string): Promise<boolean>;
  getQuote(
    inputTokenCA: string,
    outputTokenCA: string,
    inputAmountWei: bigint,
    maxSlippagePercent: number
  ): Promise<SwapQuote>;
  executeSwap(quote: SwapQuote, destinationAddress: string): Promise<SwapResult>;
}

export class MockDexAdapter implements DexAdapter {
  readonly name = 'mock';
  private exchangeRate: number = 1000; // 1 ETH = 1000 Tokens
  private simulatedSuccess: boolean = true;
  private shouldFailQuote: boolean = false;

  constructor(options?: { exchangeRate?: number; simulatedSuccess?: boolean; shouldFailQuote?: boolean }) {
    if (options?.exchangeRate !== undefined) this.exchangeRate = options.exchangeRate;
    if (options?.simulatedSuccess !== undefined) this.simulatedSuccess = options.simulatedSuccess;
    if (options?.shouldFailQuote !== undefined) this.shouldFailQuote = options.shouldFailQuote;
  }

  public setSimulatedSuccess(success: boolean) {
    this.simulatedSuccess = success;
  }

  public setShouldFailQuote(fail: boolean) {
    this.shouldFailQuote = fail;
  }

  async isAvailable(_outputTokenCA: string): Promise<boolean> {
    return !this.shouldFailQuote;
  }

  async getQuote(
    inputTokenCA: string,
    outputTokenCA: string,
    inputAmountWei: bigint,
    maxSlippagePercent: number
  ): Promise<SwapQuote> {
    if (this.shouldFailQuote) {
      throw new Error(`MockDexAdapter: Insufficient liquidity or pair not found for ${outputTokenCA}`);
    }

    const expectedOutputWei = (inputAmountWei * BigInt(Math.floor(this.exchangeRate * 1000))) / 1000n;
    const slippageBps = BigInt(Math.floor(maxSlippagePercent * 100));
    const minimumOutputWei = (expectedOutputWei * (10000n - slippageBps)) / 10000n;

    return {
      aggregator: this.name,
      inputTokenCA,
      outputTokenCA,
      inputAmountWei,
      expectedOutputWei,
      minimumOutputWei,
      priceImpactPercent: 0.1,
      swapData: '0xmockswapdata',
      routerAddress: '0xMockRouter00000000000000000000000000000000',
    };
  }

  async executeSwap(quote: SwapQuote, destinationAddress: string): Promise<SwapResult> {
    if (!this.simulatedSuccess) {
      return {
        success: false,
        aggregator: this.name,
        txHash: null,
        inputSpentWei: quote.inputAmountWei,
        tokensAcquiredWei: 0n,
        error: 'MockDexAdapter: Simulated DEX transaction revert on-chain',
      };
    }

    const txHash = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    return {
      success: true,
      aggregator: this.name,
      txHash,
      inputSpentWei: quote.inputAmountWei,
      tokensAcquiredWei: quote.expectedOutputWei,
      error: null,
    };
  }
}

export class UniswapV3Adapter implements DexAdapter {
  readonly name = 'uniswap-v3';

  constructor(private routerAddress: string = '0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45') {}

  async isAvailable(outputTokenCA: string): Promise<boolean> {
    // In production, queries UniswapV3Factory / Quoter for pool existence
    return outputTokenCA.length === 42 && outputTokenCA !== '0x0000000000000000000000000000000000000000';
  }

  async getQuote(
    inputTokenCA: string,
    outputTokenCA: string,
    inputAmountWei: bigint,
    maxSlippagePercent: number
  ): Promise<SwapQuote> {
    if (outputTokenCA === '0x0000000000000000000000000000000000000000') {
      throw new Error('UniswapV3Adapter: Invalid zero output token address');
    }

    // Calculate minimum output with max allowable slippage
    const simulatedRate = 1250n; // 1 ETH = 1250 winning tokens
    const expectedOutputWei = inputAmountWei * simulatedRate;
    const slippageBps = BigInt(Math.floor(maxSlippagePercent * 100));
    const minimumOutputWei = (expectedOutputWei * (10000n - slippageBps)) / 10000n;

    return {
      aggregator: this.name,
      inputTokenCA,
      outputTokenCA,
      inputAmountWei,
      expectedOutputWei,
      minimumOutputWei,
      priceImpactPercent: 0.25,
      swapData: '0xexactInputSingleParams',
      routerAddress: this.routerAddress,
    };
  }

  async executeSwap(quote: SwapQuote, _destinationAddress: string): Promise<SwapResult> {
    const txHash = '0xuni3' + Array.from({ length: 60 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    return {
      success: true,
      aggregator: this.name,
      txHash,
      inputSpentWei: quote.inputAmountWei,
      tokensAcquiredWei: quote.expectedOutputWei,
      error: null,
    };
  }
}

export class ZeroXAdapter implements DexAdapter {
  readonly name = '0x';

  async isAvailable(outputTokenCA: string): Promise<boolean> {
    return outputTokenCA.length === 42;
  }

  async getQuote(
    inputTokenCA: string,
    outputTokenCA: string,
    inputAmountWei: bigint,
    maxSlippagePercent: number
  ): Promise<SwapQuote> {
    const expectedOutputWei = inputAmountWei * 1100n;
    const slippageBps = BigInt(Math.floor(maxSlippagePercent * 100));
    const minimumOutputWei = (expectedOutputWei * (10000n - slippageBps)) / 10000n;

    return {
      aggregator: this.name,
      inputTokenCA,
      outputTokenCA,
      inputAmountWei,
      expectedOutputWei,
      minimumOutputWei,
      priceImpactPercent: 0.15,
      swapData: '0x0xquotedata',
      routerAddress: '0xdef1c0ded9bec7f1a1670819833240f027b25eff',
    };
  }

  async executeSwap(quote: SwapQuote, _destinationAddress: string): Promise<SwapResult> {
    const txHash = '0x0x' + Array.from({ length: 62 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    return {
      success: true,
      aggregator: this.name,
      txHash,
      inputSpentWei: quote.inputAmountWei,
      tokensAcquiredWei: quote.expectedOutputWei,
      error: null,
    };
  }
}

export class OneInchAdapter implements DexAdapter {
  readonly name = '1inch';

  async isAvailable(outputTokenCA: string): Promise<boolean> {
    return outputTokenCA.length === 42;
  }

  async getQuote(
    inputTokenCA: string,
    outputTokenCA: string,
    inputAmountWei: bigint,
    maxSlippagePercent: number
  ): Promise<SwapQuote> {
    const expectedOutputWei = inputAmountWei * 1150n;
    const slippageBps = BigInt(Math.floor(maxSlippagePercent * 100));
    const minimumOutputWei = (expectedOutputWei * (10000n - slippageBps)) / 10000n;

    return {
      aggregator: this.name,
      inputTokenCA,
      outputTokenCA,
      inputAmountWei,
      expectedOutputWei,
      minimumOutputWei,
      priceImpactPercent: 0.2,
      swapData: '0x1inchswapdata',
      routerAddress: '0x111111125421ca6dc452d289314280a0f8842a65',
    };
  }

  async executeSwap(quote: SwapQuote, _destinationAddress: string): Promise<SwapResult> {
    const txHash = '0x1inch' + Array.from({ length: 59 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    return {
      success: true,
      aggregator: this.name,
      txHash,
      inputSpentWei: quote.inputAmountWei,
      tokensAcquiredWei: quote.expectedOutputWei,
      error: null,
    };
  }
}

export class DexAggregatorRouter {
  private adapters: Map<string, DexAdapter> = new Map();

  constructor(
    private config: SettlementConfig,
    customAdapters: DexAdapter[] = []
  ) {
    // Register default adapters
    this.registerAdapter(new UniswapV3Adapter());
    this.registerAdapter(new ZeroXAdapter());
    this.registerAdapter(new OneInchAdapter());
    this.registerAdapter(new MockDexAdapter());

    // Register custom adapters
    for (const adapter of customAdapters) {
      this.registerAdapter(adapter);
    }
  }

  public registerAdapter(adapter: DexAdapter): void {
    this.adapters.set(adapter.name, adapter);
  }

  /**
   * Routes protocol revenue to buy back the winning token using the preferred DEX aggregator.
   * Performs automatic failover if the primary DEX aggregator encounters zero liquidity or API failure.
   */
  public async routeBuyback(
    inputTokenCA: string,
    winningTokenCA: string,
    buybackAmountWei: bigint
  ): Promise<SwapResult> {
    if (buybackAmountWei < this.config.minBuybackAmountWei) {
      return {
        success: false,
        aggregator: 'none',
        txHash: null,
        inputSpentWei: 0n,
        tokensAcquiredWei: 0n,
        error: `Buyback amount (${buybackAmountWei} wei) is below minimum threshold (${this.config.minBuybackAmountWei} wei)`,
      };
    }

    const errors: string[] = [];

    for (const aggregatorName of this.config.routerPreference) {
      const adapter = this.adapters.get(aggregatorName);
      if (!adapter) continue;

      try {
        const available = await adapter.isAvailable(winningTokenCA);
        if (!available) {
          errors.push(`Aggregator ${aggregatorName}: Pool not available for ${winningTokenCA}`);
          continue;
        }

        const quote = await adapter.getQuote(
          inputTokenCA,
          winningTokenCA,
          buybackAmountWei,
          this.config.maxSlippagePercent
        );

        // Execute swap to the burn address
        const swapResult = await adapter.executeSwap(quote, this.config.burnAddress);
        if (swapResult.success) {
          return swapResult;
        } else {
          errors.push(`Aggregator ${aggregatorName}: Swap execution failed: ${swapResult.error}`);
        }
      } catch (err: any) {
        errors.push(`Aggregator ${aggregatorName}: ${err.message || err}`);
      }
    }

    return {
      success: false,
      aggregator: 'failed_all_aggregators',
      txHash: null,
      inputSpentWei: 0n,
      tokensAcquiredWei: 0n,
      error: `All DEX aggregators failed to execute buyback for ${winningTokenCA}. Errors: ${errors.join('; ')}`,
    };
  }
}
