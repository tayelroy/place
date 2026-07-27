import { verifyTypedData, Hex } from 'viem';

export interface PlacementPayload {
  x: number;
  y: number;
  color: number;
  ca: string;
  painter: string;
  nonce: bigint;
  deadline: bigint;
}

export interface CooldownCheckResult {
  allowed: boolean;
  remainingSeconds: number;
  cooldownSeconds: number;
}

export interface CooldownConfig {
  chainId: number;
  verifyingContract: string;
  baseCooldownSeconds?: number;
}

export class CooldownAndSigEngine {
  readonly domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: Hex;
  };

  readonly types = {
    PixelPlacement: [
      { name: 'x', type: 'uint32' },
      { name: 'y', type: 'uint32' },
      { name: 'color', type: 'uint24' },
      { name: 'ca', type: 'address' },
      { name: 'painter', type: 'address' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
    ],
  } as const;

  private baseCooldownSeconds: number;
  private lastPlacementMap: Map<string, number> = new Map();
  private userNonces: Map<string, bigint> = new Map();
  private stakedBalances: Map<string, bigint> = new Map();

  constructor(config: CooldownConfig) {
    this.domain = {
      name: '$place Canvas',
      version: '1',
      chainId: config.chainId,
      verifyingContract: config.verifyingContract as Hex,
    };
    this.baseCooldownSeconds = config.baseCooldownSeconds ?? 300;
  }

  async verifySignature(payload: PlacementPayload, signature: Hex): Promise<boolean> {
    try {
      const nowSec = BigInt(Math.floor(Date.now() / 1000));
      if (payload.deadline < nowSec) {
        return false;
      }

      const valid = await verifyTypedData({
        address: payload.painter as Hex,
        domain: this.domain,
        types: this.types,
        primaryType: 'PixelPlacement',
        message: {
          x: payload.x,
          y: payload.y,
          color: payload.color,
          ca: payload.ca as Hex,
          painter: payload.painter as Hex,
          nonce: payload.nonce,
          deadline: payload.deadline,
        },
        signature,
      });

      return valid;
    } catch {
      return false;
    }
  }

  setStakedBalance(address: string, balanceWei: bigint): void {
    this.stakedBalances.set(address.toLowerCase(), balanceWei);
  }

  getCooldownForUser(address: string): number {
    const balance = this.stakedBalances.get(address.toLowerCase()) || 0n;
    const balanceTokens = balance / 10n ** 18n;

    if (balanceTokens >= 10000n) {
      return 0; // Tier 3: Instant batch placement
    }
    if (balanceTokens >= 1000n) {
      return 30; // Tier 2: 30s
    }
    if (balanceTokens >= 100n) {
      return 120; // Tier 1: 120s
    }
    return this.baseCooldownSeconds; // Tier 0: 300s
  }

  checkCooldown(painterAddress: string): CooldownCheckResult {
    const normalized = painterAddress.toLowerCase();
    const lastTime = this.lastPlacementMap.get(normalized) || 0;
    const cooldownSec = this.getCooldownForUser(normalized);
    const nowSec = Math.floor(Date.now() / 1000);
    const elapsed = nowSec - lastTime;

    if (elapsed >= cooldownSec) {
      return {
        allowed: true,
        remainingSeconds: 0,
        cooldownSeconds: cooldownSec,
      };
    }

    return {
      allowed: false,
      remainingSeconds: cooldownSec - elapsed,
      cooldownSeconds: cooldownSec,
    };
  }

  recordPlacement(painterAddress: string): void {
    const normalized = painterAddress.toLowerCase();
    const nowSec = Math.floor(Date.now() / 1000);
    this.lastPlacementMap.set(normalized, nowSec);

    const currentNonce = this.userNonces.get(normalized) || 0n;
    this.userNonces.set(normalized, currentNonce + 1n);
  }

  getUserNextNonce(painterAddress: string): bigint {
    return this.userNonces.get(painterAddress.toLowerCase()) || 0n;
  }
}
