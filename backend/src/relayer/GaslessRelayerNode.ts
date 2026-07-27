import { Hex } from 'viem';
import { PlacementPayload } from '../auth/CooldownAndSigEngine.js';

export interface QueuedPlacement {
  id: string;
  payload: PlacementPayload;
  signature: Hex;
  status: 'queued' | 'batching' | 'submitted' | 'failed';
  txHash?: string;
  error?: string;
  createdAt: number;
}

export interface RelayerConfig {
  batchSize?: number;
  flushIntervalMs?: number;
}

export type BatchSubmitter = (
  items: { payload: PlacementPayload; signature: Hex }[]
) => Promise<string>;

export class GaslessRelayerNode {
  private queue: QueuedPlacement[] = [];
  private batchSize: number;
  private flushIntervalMs: number;
  private timer?: NodeJS.Timeout;
  private submitter?: BatchSubmitter;
  private isProcessing = false;
  private processedHistory: Map<string, QueuedPlacement> = new Map();

  constructor(config: RelayerConfig = {}) {
    this.batchSize = config.batchSize ?? 50;
    this.flushIntervalMs = config.flushIntervalMs ?? 1000;
  }

  setBatchSubmitter(submitter: BatchSubmitter): void {
    this.submitter = submitter;
  }

  enqueuePlacement(payload: PlacementPayload, signature: Hex): QueuedPlacement {
    const id = `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const item: QueuedPlacement = {
      id,
      payload,
      signature,
      status: 'queued',
      createdAt: Date.now(),
    };

    this.queue.push(item);
    this.processedHistory.set(id, item);

    if (this.queue.length >= this.batchSize) {
      this.flushBatch();
    }

    return item;
  }

  getPendingCount(): number {
    return this.queue.filter((i) => i.status === 'queued').length;
  }

  getItemStatus(id: string): QueuedPlacement | undefined {
    return this.processedHistory.get(id);
  }

  async flushBatch(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const batch = this.queue.splice(0, this.batchSize);

    for (const item of batch) {
      item.status = 'batching';
    }

    try {
      if (this.submitter) {
        const txHash = await this.submitter(
          batch.map((item) => ({ payload: item.payload, signature: item.signature }))
        );
        for (const item of batch) {
          item.status = 'submitted';
          item.txHash = txHash;
        }
      } else {
        // Fallback simulation mode
        const mockTxHash = `0xmock_tx_${Date.now().toString(16)}`;
        for (const item of batch) {
          item.status = 'submitted';
          item.txHash = mockTxHash;
        }
      }
    } catch (err: any) {
      for (const item of batch) {
        item.status = 'failed';
        item.error = err.message || 'Batch transaction failed';
      }
    } finally {
      this.isProcessing = false;
    }
  }

  startAutoFlush(): void {
    if (!this.timer) {
      this.timer = setInterval(() => {
        this.flushBatch();
      }, this.flushIntervalMs);
    }
  }

  stopAutoFlush(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  getStats(): { pending: number; totalProcessed: number } {
    return {
      pending: this.getPendingCount(),
      totalProcessed: this.processedHistory.size,
    };
  }
}
