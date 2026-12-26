import api from './api';

export interface CollectionReportFilters {
  date_from?: string;
  date_to?: string;
  currency?: 'VES' | 'USD' | 'COP';
  method?: string;
  group_by?: 'day' | 'month' | 'method' | 'currency';
}

export interface CollectionGroup {
  key: string;
  total_collected: number;
  payments_count: number;
}

export interface CollectionReport {
  period: { date_from: string | null; date_to: string | null };
  filters: {
    currency: 'VES' | 'USD' | 'COP' | null;
    method: string | null;
    group_by: 'day' | 'month' | 'method' | 'currency';
  };
  summary: {
    total_collected: number;
    payments_count: number;
    average_payment: number;
    invoices_paid_count: number;
    invoices_partial_count: number;
    invoices_outstanding: number;
  };
  by_currency: Array<{ currency: string; total_collected: number; payments_count: number }>;
  by_method: Array<{ method: string; total_collected: number; payments_count: number }>;
  by_status: Array<{ status: string; count: number; total: number }>;
  series: CollectionGroup[];
  top_customers: Array<{ customer_name: string; total_collected: number; invoices_count: number }>;
  records: Array<{
    paid_at: string;
    invoice_number: string;
    customer_name: string;
    invoice_currency: string;
    payment_currency: string;
    method: string;
    amount: number;
    exchange_rate: number;
    amount_in_invoice_currency: number;
    reference?: string;
    invoice_status: string;
  }>;
}

export const reportsService = {
  async getCollectionReport(filters: CollectionReportFilters = {}): Promise<CollectionReport> {
    const response = await api.get('/invoices/reports', { params: filters });
    return response.data.data;
  },

  async exportCsv(filters: CollectionReportFilters = {}): Promise<Blob> {
    const response = await api.get('/invoices/reports/export', {
      params: filters,
      responseType: 'blob',
    });
    return response.data;
  },
};
