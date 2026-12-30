/**
 * Servicio de tasas de cambio configurables
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: validación y orquestación de tasas de cambio.
 */

import { CurrencyRateRepository } from './currency-rates.repository';
import { normalizeCurrencyRateInput, CurrencyRateInput } from './currency-rates.validation';

export class CurrencyRateService {
  constructor(private readonly repository: CurrencyRateRepository) {}

  async list() {
    return { rates: await this.repository.list() };
  }

  async findActive() {
    return { rates: await this.repository.findActive() };
  }

  async save(input: CurrencyRateInput) {
    try {
      const normalized = normalizeCurrencyRateInput(input);
      const rate = await this.repository.upsert(normalized);
      return { rate };
    } catch (error: any) {
      return { rate: null, error: error.message };
    }
  }

  async delete(id: string): Promise<{ success: boolean; error?: string }> {
    if (!id) return { success: false, error: 'ID de tasa requerido' };
    const removed = await this.repository.delete(id);
    return removed
      ? { success: true }
      : { success: false, error: 'Tasa de cambio no encontrada' };
  }
}
