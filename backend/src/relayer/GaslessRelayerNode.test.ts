import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GaslessRelayerNode, QueuedPlacement } from './GaslessRelayerNode.js';
import { PlacementPayload } from '../auth/CooldownAndSigEngine.js';

describe('GaslessRelayerNode', () => {
  let relayer: GaslessRelayerNode;

  beforeEach(() => {
    relayer = new GaslessRelayerNode({
      batchSize: 5,
      flushIntervalMs: 100,
    });
  });

  it('should enqueue signed pixel placement and return queue item ID', () => {
    const payload: PlacementPayload = {
      x: 10,
      y: 20,
      color: 0xff0000,
      ca: '0x1111111111111111111111111111111111111111',
      painter: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      nonce: 1n,
      deadline: 1000000n,
    };
    const signature = '0x1234';

    const item = relayer.enqueuePlacement(payload, signature);
    expect(item.id).toBeDefined();
    expect(item.status).toBe('queued');
    expect(relayer.getPendingCount()).toBe(1);
  });

  it('should automatically process batch when batchSize threshold is reached', async () => {
    const mockSubmitBatch = vi.fn().mockResolvedValue('0xtxhash123');
    relayer.setBatchSubmitter(mockSubmitBatch);

    for (let i = 0; i < 5; i++) {
      relayer.enqueuePlacement(
        {
          x: i,
          y: i,
          color: 0x00ff00,
          ca: '0x1111111111111111111111111111111111111111',
          painter: `0x${i.toString().padStart(40, '0')}`,
          nonce: BigInt(i),
          deadline: 1000000n,
        },
        '0x1234'
      );
    }

    // Wait for async batch processing
    await new Promise((res) => setTimeout(res, 50));

    expect(mockSubmitBatch).toHaveBeenCalledTimes(1);
    expect(mockSubmitBatch.mock.calls[0][0]).toHaveLength(5);
    expect(relayer.getPendingCount()).toBe(0);
  });

  it('should process pending queue on timer flush interval', async () => {
    const mockSubmitBatch = vi.fn().mockResolvedValue('0xtxhash456');
    relayer.setBatchSubmitter(mockSubmitBatch);
    relayer.startAutoFlush();

    relayer.enqueuePlacement(
      {
        x: 1,
        y: 1,
        color: 0x0000ff,
        ca: '0x1111111111111111111111111111111111111111',
        painter: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        nonce: 1n,
        deadline: 1000000n,
      },
      '0x1234'
    );

    expect(relayer.getPendingCount()).toBe(1);

    await new Promise((res) => setTimeout(res, 150));

    expect(mockSubmitBatch).toHaveBeenCalledTimes(1);
    expect(relayer.getPendingCount()).toBe(0);

    relayer.stopAutoFlush();
  });
});
