/**
 * Servicio de tasas de IVA/ISLR — Reglas de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { ITaxRateRepository } from './tax-rates.repository.interface';
import { validateTaxRateInput } from './tax-rates.validation';
import {
  TaxRate,
  TaxRateFilters,
  CreateTaxRateInput,
  UpdateTaxRateInput,
} from './tax-rates.types';

export interface TaxRateResult {
  tax_rate?: TaxRate;
  tax_rates?: TaxRate[];
  total?: number;
  error?: string;
}

export class TaxRateService {
  constructor(private readonly repository: ITaxRateRepository) {}

  async list(filters: TaxRateFilters = {}): Promise<TaxRateResult> {
    try {
      const result = await this.repository.list(filters);
      return { tax_rates: result.tax_rates, total: result.total };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async getActive(taxType: 'IVA' | 'ISLR', onDate?: string): Promise<TaxRateResult> {
    try {
      const rate = await this.repository.findActive(taxType, onDate);
      return { tax_rate: rate ?? undefined };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async create(input: CreateTaxRateInput): Promise<TaxRateResult> {
    if (!input || typeof input !== 'object') {
      return { error: 'Datos de tasa tributaria inválidos' };
    }
    const { value, error } = validateTaxRateInput(input);
    if (error || !value) return { error };
    if (!value.tax_type) return { error: 'Tipo de impuesto es requerido' };
    if (value.percentage === undefined) return { error: 'Porcentaje es requerido' };
    if (!value.effective_from) return { error: 'Fecha inicio es requerida' };

    // Solo una tasa vigente por tipo: al crear una nueva, se cierra la anterior.
    try {
      const active = await this.repository.findActive(value.tax_type, value.effective_from);
      if (active && active.id !== undefined) {
        if (value.effective_from <= active.effective_from) {
          return {
            error: 'Ya existe una tasa vigente con fecha inicio igual o posterior; ajuste las vigencias o edite la tasa existente',
          };
        }
        const closeDate = new Date(`${value.effective_from}T00:00:00Z`);
        closeDate.setUTCDate(closeDate.getUTCDate() - 1);
        await this.repository.update(active.id, {
          effective_to: closeDate.toISOString().slice(0, 10),
        });
      }
      const tax_rate = await this.repository.create({
        tax_type: value.tax_type,
        percentage: value.percentage,
        effective_from: value.effective_from,
        effective_to: value.effective_to ?? null,
      });
      return { tax_rate };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async update(id: string, input: UpdateTaxRateInput): Promise<TaxRateResult> {
    if (!id) return { error: 'ID de tasa tributaria es requerido' };
    const { value, error } = validateTaxRateInput(input);
    if (error || !value) return { error };

    try {
      const tax_rate = await this.repository.update(id, value);
      if (!tax_rate) return { error: 'Tasa tributaria no encontrada' };
      return { tax_rate };
    } catch (error: any) {
      return { error: error.message };
    }
  }

  async delete(id: string): Promise<{ success: boolean; error?: string }> {
    if (!id) return { success: false, error: 'ID de tasa tributaria es requerido' };
    try {
      const deleted = await this.repository.delete(id);
      if (!deleted) return { success: false, error: 'Tasa tributaria no encontrada' };
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}
