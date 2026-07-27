import { describe, it, expect, beforeEach } from 'vitest';
import { LeaderboardEngine } from './LeaderboardEngine.js';
import { PixelData } from '../canvas/CanvasStore.js';

describe('LeaderboardEngine', () => {
  let engine: LeaderboardEngine;

  beforeEach(() => {
    engine = new LeaderboardEngine(1000000); // 1000x1000 total pixels
  });

  it('should start with empty leaderboard', () => {
    expect(engine.getLeaderboard()).toEqual([]);
  });

  it('should track pixel placements for a token contract address', () => {
    const tokenA = '0x1111111111111111111111111111111111111111';
    const prev: PixelData = {
      x: 0,
      y: 0,
      color: '#FFFFFF',
      ca: '0x0000000000000000000000000000000000000000',
      painter: '0x0000000000000000000000000000000000000000',
      timestamp: 0,
    };
    const next: PixelData = {
      x: 0,
      y: 0,
      color: '#FF0000',
      ca: tokenA,
      painter: '0xaaaa',
      timestamp: 100,
    };

    engine.handlePixelUpdate(prev, next);

    const leaderboard = engine.getLeaderboard();
    expect(leaderboard).toHaveLength(1);
    expect(leaderboard[0]).toEqual({
      ca: tokenA.toLowerCase(),
      count: 1,
      percentage: 0.0001, // 1 / 1000000 * 100
    });
  });

  it('should handle overwriting pixel from one token CA to another', () => {
    const tokenA = '0x1111111111111111111111111111111111111111';
    const tokenB = '0x2222222222222222222222222222222222222222';

    const p0: PixelData = {
      x: 0,
      y: 0,
      color: '#FFFFFF',
      ca: '0x0000000000000000000000000000000000000000',
      painter: '0x0',
      timestamp: 0,
    };
    const p1: PixelData = {
      x: 0,
      y: 0,
      color: '#FF0000',
      ca: tokenA,
      painter: '0xa',
      timestamp: 1,
    };
    const p2: PixelData = {
      x: 0,
      y: 0,
      color: '#00FF00',
      ca: tokenB,
      painter: '0xb',
      timestamp: 2,
    };

    engine.handlePixelUpdate(p0, p1);
    engine.handlePixelUpdate(p1, p2);

    const leaderboard = engine.getLeaderboard();
    expect(leaderboard).toHaveLength(1);
    expect(leaderboard[0].ca).toBe(tokenB.toLowerCase());
    expect(leaderboard[0].count).toBe(1);
  });

  it('should return top N entries sorted descending by count', () => {
    const tokenA = '0x1111111111111111111111111111111111111111';
    const tokenB = '0x2222222222222222222222222222222222222222';
    const empty: PixelData = {
      x: 0,
      y: 0,
      color: '#FFFFFF',
      ca: '0x0000000000000000000000000000000000000000',
      painter: '0x0',
      timestamp: 0,
    };

    engine.handlePixelUpdate(empty, { ...empty, ca: tokenA });
    engine.handlePixelUpdate(empty, { ...empty, ca: tokenB });
    engine.handlePixelUpdate(empty, { ...empty, ca: tokenB });

    const top = engine.getLeaderboard(10);
    expect(top[0].ca).toBe(tokenB.toLowerCase());
    expect(top[0].count).toBe(2);
    expect(top[1].ca).toBe(tokenA.toLowerCase());
    expect(top[1].count).toBe(1);
  });
});
