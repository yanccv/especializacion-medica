/**
 * Tipos del módulo Tax Rates (IVA/ISLR)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export type TaxRateType = 'IVA' | 'ISLR';

export interface TaxRate {
  id: string;
  tax_type: TaxRateType;
  percentage: number;
  effective_from: string;
  effective_to: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface TaxRateFilters {
  tax_type?: TaxRateType;
  active_only?: boolean;
  limit?: number;
  offset?: number;
}

export interface TaxRateListResult {
  tax_rates: TaxRate[];
  total: number;
}

export interface CreateTaxRateInput {
  tax_type: TaxRateType;
  percentage: number;
  effective_from: string;
  effective_to?: string | null;
}

export interface UpdateTaxRateInput {
  tax_type?: TaxRateType;
  percentage?: number;
  effective_from?: string;
  effective_to?: string | null;
}
