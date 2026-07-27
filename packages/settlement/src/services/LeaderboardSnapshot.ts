import { LeaderboardEntry, LeaderboardSnapshotResult } from '../types/index.js';

export interface LeaderboardDataProvider {
  getTopTokens(limit?: number): Promise<LeaderboardEntry[]>;
  getTotalPixelsCount(): Promise<number>;
}

export class InMemoryLeaderboardDataProvider implements LeaderboardDataProvider {
  private data: Map<string, number> = new Map();

  public setPixelCount(tokenCA: string, count: number): void {
    const normalized = tokenCA.toLowerCase();
    if (count <= 0) {
      this.data.delete(normalized);
    } else {
      this.data.set(normalized, count);
    }
  }

  public async getTopTokens(limit: number = 100): Promise<LeaderboardEntry[]> {
    const entries: LeaderboardEntry[] = [];
    for (const [tokenCA, pixelCount] of this.data.entries()) {
      entries.push({ tokenCA, pixelCount });
    }
    entries.sort((a, b) => b.pixelCount - a.pixelCount);
    return entries.slice(0, limit);
  }

  public async getTotalPixelsCount(): Promise<number> {
    let total = 0;
    for (const count of this.data.values()) {
      total += count;
    }
    return total;
  }
}

export class LeaderboardSnapshotService {
  constructor(private provider: LeaderboardDataProvider) {}

  public async takeSnapshot(): Promise<LeaderboardSnapshotResult> {
    const leaderboard = await this.provider.getTopTokens(100);
    const totalPixelCount = await this.provider.getTotalPixelsCount();

    if (leaderboard.length === 0 || totalPixelCount === 0) {
      return {
        winningTokenCA: null,
        winningPixelCount: 0,
        totalPixelCount: 0,
        leaderboard: [],
        isTie: false,
      };
    }

    const topCount = leaderboard[0].pixelCount;
    const topTokens = leaderboard.filter((entry) => entry.pixelCount === topCount);
    const isTie = topTokens.length > 1;

    // Winning token CA (first top token in case of tie, or single highest)
    const winningTokenCA = topTokens[0].tokenCA;

    return {
      winningTokenCA,
      winningPixelCount: topCount,
      totalPixelCount,
      leaderboard,
      isTie,
    };
  }
}
