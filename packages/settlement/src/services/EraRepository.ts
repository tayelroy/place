import { EraRecord } from '../types/index.js';

export interface EraRepository {
  getCurrentEra(): Promise<EraRecord | null>;
  saveEra(era: EraRecord): Promise<void>;
  getEraById(eraId: number): Promise<EraRecord | null>;
  getEraHistory(limit?: number): Promise<EraRecord[]>;
}

export class InMemoryEraRepository implements EraRepository {
  private eras: Map<number, EraRecord> = new Map();
  private activeEraId: number | null = null;

  async getCurrentEra(): Promise<EraRecord | null> {
    if (this.activeEraId === null) return null;
    return this.eras.get(this.activeEraId) || null;
  }

  async saveEra(era: EraRecord): Promise<void> {
    this.eras.set(era.eraId, { ...era });
    if (era.status === 'ACTIVE' || era.status === 'SETTLING') {
      this.activeEraId = era.eraId;
    }
  }

  async getEraById(eraId: number): Promise<EraRecord | null> {
    const era = this.eras.get(eraId);
    return era ? { ...era } : null;
  }

  async getEraHistory(limit: number = 50): Promise<EraRecord[]> {
    const list = Array.from(this.eras.values());
    list.sort((a, b) => b.eraId - a.eraId);
    return list.slice(0, limit);
  }
}
