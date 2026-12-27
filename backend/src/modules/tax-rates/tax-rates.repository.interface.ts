import {
  TaxRate,
  TaxRateFilters,
  TaxRateListResult,
  CreateTaxRateInput,
  UpdateTaxRateInput,
} from './tax-rates.types';

export interface ITaxRateRepository {
  list(filters?: TaxRateFilters): Promise<TaxRateListResult>;
  findById(id: string): Promise<TaxRate | null>;
  findActive(taxType: 'IVA' | 'ISLR', onDate?: string): Promise<TaxRate | null>;
  create(input: CreateTaxRateInput): Promise<TaxRate>;
  update(id: string, input: UpdateTaxRateInput): Promise<TaxRate | null>;
  delete(id: string): Promise<boolean>;
}
