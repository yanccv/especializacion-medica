/**
 * Servicio ICD-10 — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { IIcd10Repository } from './icd10.repository.interface';
import { Icd10Code, Icd10Filters, Icd10ListResult } from './icd10.types';

type Result<T> = { error?: string } & T;

export class Icd10Service {
  constructor(private readonly repository: IIcd10Repository) {}

  async list(filters: Icd10Filters = {}): Promise<Icd10ListResult> {
    const limit = filters.limit;
    const offset = filters.offset;
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 0)) {
      throw new Error('El límite debe ser un entero positivo');
    }
    if (offset !== undefined && (!Number.isInteger(offset) || offset < 0)) {
      throw new Error('El offset debe ser un entero positivo');
    }
    return this.repository.list({
      search: filters.search?.trim() || undefined,
      limit,
      offset,
    });
  }

  async getByCode(code: string): Promise<Result<{ code: Icd10Code | null }>> {
    const normalized = (code || '').trim().toUpperCase();
    if (!normalized) {
      return { code: null, error: 'Código CIE-10 es requerido' };
    }
    const found = await this.repository.findByCode(normalized);
    if (!found) {
      return { code: null, error: 'Código CIE-10 no encontrado' };
    }
    return { code: found };
  }

  async getFrequent(codes: string[]): Promise<{ codes: Icd10Code[] }> {
    const normalized = codes
      .map((c) => (c || '').trim().toUpperCase())
      .filter((c) => c.length > 0);
    const unique: string[] = [];
    for (const c of normalized) {
      if (!unique.includes(c)) unique.push(c);
    }
    const found = await this.repository.findByCodes(unique);
    return { codes: found };
  }
}
