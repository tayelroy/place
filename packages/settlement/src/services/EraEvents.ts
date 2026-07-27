import { EraEventListener, EraRecord, SwapResult } from '../types/index.js';

export class EraEventEmitter {
  private listeners: Set<EraEventListener> = new Set();

  public addListener(listener: EraEventListener): void {
    this.listeners.add(listener);
  }

  public removeListener(listener: EraEventListener): void {
    this.listeners.delete(listener);
  }

  public emitEraStarted(era: EraRecord): void {
    for (const listener of this.listeners) {
      try {
        listener.onEraStarted?.(era);
      } catch (err) {
        console.error('Error in EraEventListener onEraStarted:', err);
      }
    }
  }

  public emitEraSettling(era: EraRecord): void {
    for (const listener of this.listeners) {
      try {
        listener.onEraSettling?.(era);
      } catch (err) {
        console.error('Error in EraEventListener onEraSettling:', err);
      }
    }
  }

  public emitEraSettled(era: EraRecord, swapResult: SwapResult | null): void {
    for (const listener of this.listeners) {
      try {
        listener.onEraSettled?.(era, swapResult);
      } catch (err) {
        console.error('Error in EraEventListener onEraSettled:', err);
      }
    }
  }

  public emitEraFailed(era: EraRecord, error: Error): void {
    for (const listener of this.listeners) {
      try {
        listener.onEraFailed?.(era, error);
      } catch (err) {
        console.error('Error in EraEventListener onEraFailed:', err);
      }
    }
  }
}
