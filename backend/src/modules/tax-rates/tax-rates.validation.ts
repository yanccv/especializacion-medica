/**
 * Validación pura de tasas de IVA/ISLR — SRP
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { CreateTaxRateInput, TaxRateType, UpdateTaxRateInput } from './tax-rates.types';

export interface NormalizedTaxRateInput {
  tax_type: TaxRateType;
  percentage: number;
  effective_from: string;
  effective_to: string | null;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeTaxRateDate(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return null;
  return value;
}

function validateRange(effective_from: string, effective_to: string | null): string | undefined {
  if (effective_to !== null && effective_to < effective_from) {
    return 'La fecha fin no puede ser anterior a la fecha inicio';
  }
  return undefined;
}

export function validateTaxRateInput(input: CreateTaxRateInput | UpdateTaxRateInput): {
  value?: NormalizedTaxRateInput;
  error?: string;
} {
  const result: Partial<NormalizedTaxRateInput> = {};

  if ('tax_type' in input && input.tax_type !== undefined) {
    if (input.tax_type !== 'IVA' && input.tax_type !== 'ISLR') {
      return { error: 'Tipo de impuesto no válido. Use IVA o ISLR' };
    }
    result.tax_type = input.tax_type;
  }

  if ('percentage' in input && input.percentage !== undefined) {
    const percentage = Number(input.percentage);
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      return { error: 'El porcentaje debe estar entre 0 y 100' };
    }
    result.percentage = Math.round(percentage * 100) / 100;
  }

  if ('effective_from' in input && input.effective_from !== undefined) {
    const date = normalizeTaxRateDate(input.effective_from);
    if (!date) return { error: 'La fecha inicio no válida. Use formato YYYY-MM-DD' };
    result.effective_from = date;
  }

  if ('effective_to' in input) {
    const date = normalizeTaxRateDate(input.effective_to);
    if (input.effective_to !== null && input.effective_to !== '' && !date) {
      return { error: 'La fecha fin no válida. Use formato YYYY-MM-DD o deje vacío para vigente' };
    }
    result.effective_to = date;
  }

  const rangeError = validateRange(
    result.effective_from ?? '',
    result.effective_to ?? null
  );
  if (rangeError) return { error: rangeError };

  return { value: result as NormalizedTaxRateInput };
}
