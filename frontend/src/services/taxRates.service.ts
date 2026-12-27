import api from './api';

export type TaxRateType = 'IVA' | 'ISLR';

export interface TaxRate {
  id: string;
  tax_type: TaxRateType;
  percentage: number;
  effective_from: string;
  /** null significa que el impuesto sigue aplicándose */
  effective_to: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaxRateFilters {
  tax_type?: TaxRateType;
  active_only?: boolean;
  limit?: number;
  offset?: number;
}

export interface TaxRateInput {
  tax_type: TaxRateType;
  percentage: number;
  effective_from: string;
  effective_to?: string | null;
}

export const taxRatesService = {
  async list(filters: TaxRateFilters = {}): Promise<{ tax_rates: TaxRate[]; total: number }> {
    const response = await api.get('/tax-rates', { params: filters });
    return { tax_rates: response.data.data ?? [], total: response.data.meta?.total ?? 0 };
  },

  async getActive(tax_type: TaxRateType): Promise<TaxRate | null> {
    const response = await api.get('/tax-rates/active', { params: { tax_type } });
    return response.data.data ?? null;
  },

  async create(input: TaxRateInput): Promise<TaxRate> {
    const response = await api.post('/tax-rates', input);
    return response.data.data;
  },

  async update(id: string, input: Partial<TaxRateInput>): Promise<TaxRate> {
    const response = await api.put(`/tax-rates/${id}`, input);
    return response.data.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/tax-rates/${id}`);
  },
};
