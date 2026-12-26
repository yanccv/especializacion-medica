/**
 * Tipos e interfaces del módulo de reportes de recaudación (Task 4.8)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import type { PaymentMethod } from '../invoices/invoices.types';

export type ReportCurrency = 'VES' | 'USD' | 'COP';
export type ReportGroupBy = 'day' | 'month' | 'method' | 'currency';

export interface CollectionReportFilters {
  date_from?: string;
  date_to?: string;
  currency?: string;
  method?: string;
  group_by?: string;
}

export interface NormalizedCollectionFilters {
  date_from?: string;
  date_to?: string;
  currency?: ReportCurrency;
  method?: PaymentMethod;
  group_by: ReportGroupBy;
}

export interface CollectionRecord {
  paid_at: string;
  invoice_number: string;
  customer_name: string;
  invoice_currency: ReportCurrency;
  payment_currency: ReportCurrency;
  method: PaymentMethod;
  amount: number;
  exchange_rate: number;
  amount_in_invoice_currency: number;
  reference?: string;
  invoice_status: string;
}

export interface InvoiceStatusCount {
  status: string;
  count: number;
  total: number;
}

export interface CollectionGroup {
  key: string;
  total_collected: number;
  payments_count: number;
}

export interface CurrencyGroup {
  currency: string;
  total_collected: number;
  payments_count: number;
}

export interface MethodGroup {
  method: string;
  total_collected: number;
  payments_count: number;
}

export interface CustomerGroup {
  customer_name: string;
  total_collected: number;
  invoices_count: number;
}

export interface CollectionSummary {
  total_collected: number;
  payments_count: number;
  average_payment: number;
  invoices_paid_count: number;
  invoices_partial_count: number;
  invoices_outstanding: number;
}

export interface CollectionReport {
  period: { date_from: string | null; date_to: string | null };
  filters: {
    currency: ReportCurrency | null;
    method: PaymentMethod | null;
    group_by: ReportGroupBy;
  };
  summary: CollectionSummary;
  by_currency: CurrencyGroup[];
  by_method: MethodGroup[];
  by_status: InvoiceStatusCount[];
  series: CollectionGroup[];
  top_customers: CustomerGroup[];
  records: CollectionRecord[];
}

export interface CollectionReportResult {
  report: CollectionReport | null;
  error?: string;
}
