import api from './api';

export interface CurrencyRate {
  id: string;
  from_currency: 'VES' | 'USD' | 'COP';
  to_currency: 'VES' | 'USD' | 'COP';
  rate: number;
  effective_date: string;
  source: string;
  created_at: string;
}

export interface CurrencyRateInput {
  from_currency: 'VES' | 'USD' | 'COP';
  to_currency: 'VES' | 'USD' | 'COP';
  rate: number;
  effective_date: string;
  source?: string;
}

export const currencyRatesService = {
  async list(): Promise<CurrencyRate[]> {
    const response = await api.get('/currency-rates');
    return response.data?.data ?? [];
  },

  async save(data: CurrencyRateInput): Promise<CurrencyRate> {
    const response = await api.post('/currency-rates', data);
    return response.data?.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/currency-rates/${id}`);
  },
};
