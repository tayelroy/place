import { PixelData } from '../canvas/CanvasStore.js';

export interface LeaderboardEntry {
  ca: string;
  count: number;
  percentage: number;
}

export class LeaderboardEngine {
  private counts: Map<string, number>;
  private totalPixels: number;
  private ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

  constructor(totalPixels = 1000000) {
    this.counts = new Map<string, number>();
    this.totalPixels = totalPixels;
  }

  handlePixelUpdate(prev: PixelData, next: PixelData): void {
    const prevCA = prev.ca ? prev.ca.toLowerCase() : this.ZERO_ADDRESS;
    const nextCA = next.ca ? next.ca.toLowerCase() : this.ZERO_ADDRESS;

    if (prevCA === nextCA) {
      return;
    }

    // Decrement previous CA count
    if (prevCA !== this.ZERO_ADDRESS && this.counts.has(prevCA)) {
      const current = this.counts.get(prevCA)!;
      if (current <= 1) {
        this.counts.delete(prevCA);
      } else {
        this.counts.set(prevCA, current - 1);
      }
    }

    // Increment next CA count
    if (nextCA !== this.ZERO_ADDRESS) {
      const current = this.counts.get(nextCA) || 0;
      this.counts.set(nextCA, current + 1);
    }
  }

  getLeaderboard(limit = 100): LeaderboardEntry[] {
    const entries: LeaderboardEntry[] = [];

    for (const [ca, count] of this.counts.entries()) {
      const percentage = Number(((count / this.totalPixels) * 100).toFixed(4));
      entries.push({ ca, count, percentage });
    }

    entries.sort((a, b) => b.count - a.count);

    return entries.slice(0, limit);
  }

  getPixelCountForCA(ca: string): number {
    return this.counts.get(ca.toLowerCase()) || 0;
  }
}
