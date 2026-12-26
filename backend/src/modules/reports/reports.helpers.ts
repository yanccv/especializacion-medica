/**
 * Funciones puras de normalización, agregación y exportación CSV (Task 4.8)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: cálculo y formato sin acceso a BD ni HTTP.
 */

import { PAYMENT_METHODS, PAYMENT_CURRENCIES } from '../invoices/invoice-payments';
import type { PaymentMethod } from '../invoices/invoices.types';
import type {
  CollectionGroup,
  CollectionRecord,
  CollectionReport,
  CollectionReportFilters,
  CustomerGroup,
  InvoiceStatusCount,
  NormalizedCollectionFilters,
  ReportCurrency,
  ReportGroupBy,
} from './reports.types';

const GROUPINGS: readonly ReportGroupBy[] = ['day', 'month', 'method', 'currency'];

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function parseDate(value: string, endOfDay: boolean): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new Error('Fecha de reporte inválida');
    }
    if (endOfDay) {
      return `${value}T23:59:59.999Z`;
    }
    return `${value}T00:00:00.000Z`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Fecha de reporte inválida');
  }
  return date.toISOString();
}

export function normalizeCollectionFilters(
  filters: CollectionReportFilters = {}
): NormalizedCollectionFilters {
  const result: NormalizedCollectionFilters = { group_by: 'day' };

  if (filters.date_from) {
    result.date_from = parseDate(filters.date_from, false);
  }
  if (filters.date_to) {
    result.date_to = parseDate(filters.date_to, true);
  }
  if (result.date_from && result.date_to && result.date_from > result.date_to) {
    throw new Error('El rango de fechas es inválido: date_from debe ser anterior a date_to');
  }

  if (filters.currency) {
    const currency = filters.currency.trim().toUpperCase() as ReportCurrency;
    if (!PAYMENT_CURRENCIES.includes(currency)) {
      throw new Error('Moneda de reporte no válida. Use VES, USD o COP');
    }
    result.currency = currency;
  }

  if (filters.method) {
    const method = filters.method.trim().toLowerCase() as PaymentMethod;
    if (!PAYMENT_METHODS.includes(method)) {
      throw new Error('Método de pago no válido para el reporte');
    }
    result.method = method;
  }

  if (filters.group_by) {
    const groupBy = filters.group_by.trim().toLowerCase() as ReportGroupBy;
    if (!GROUPINGS.includes(groupBy)) {
      throw new Error('Agrupamiento no válido. Use day, month, method o currency');
    }
    result.group_by = groupBy;
  }

  return result;
}

function seriesKey(record: CollectionRecord, groupBy: ReportGroupBy): string {
  switch (groupBy) {
    case 'month':
      return String(record.paid_at).slice(0, 7);
    case 'method':
      return record.method;
    case 'currency':
      return record.invoice_currency;
    case 'day':
    default:
      return String(record.paid_at).slice(0, 10);
  }
}

export function buildCollectionReport(
  records: CollectionRecord[],
  statuses: InvoiceStatusCount[],
  filters: NormalizedCollectionFilters,
  outstanding = 0
): CollectionReport {
  let totalCollected = 0;
  const byCurrency = new Map<string, { currency: string; total_collected: number; payments_count: number }>();
  const byMethod = new Map<string, { method: string; total_collected: number; payments_count: number }>();
  const series = new Map<string, CollectionGroup>();
  const customers = new Map<string, { total: number; invoices: Set<string> }>();

  for (const record of records) {
    const amount = round2(record.amount_in_invoice_currency);
    totalCollected = round2(totalCollected + amount);

    const currency = byCurrency.get(record.invoice_currency) ?? {
      currency: record.invoice_currency,
      total_collected: 0,
      payments_count: 0,
    };
    currency.total_collected = round2(currency.total_collected + amount);
    currency.payments_count += 1;
    byCurrency.set(record.invoice_currency, currency);

    const method = byMethod.get(record.method) ?? {
      method: record.method,
      total_collected: 0,
      payments_count: 0,
    };
    method.total_collected = round2(method.total_collected + amount);
    method.payments_count += 1;
    byMethod.set(record.method, method);

    const key = seriesKey(record, filters.group_by);
    const point = series.get(key) ?? { key, total_collected: 0, payments_count: 0 };
    point.total_collected = round2(point.total_collected + amount);
    point.payments_count += 1;
    series.set(key, point);

    const customer = customers.get(record.customer_name) ?? {
      total: 0,
      invoices: new Set<string>(),
    };
    customer.total = round2(customer.total + amount);
    customer.invoices.add(record.invoice_number);
    customers.set(record.customer_name, customer);
  }

  const summary = {
    total_collected: totalCollected,
    payments_count: records.length,
    average_payment: records.length > 0 ? round2(totalCollected / records.length) : 0,
    invoices_paid_count: statuses.find((s) => s.status === 'paid')?.count ?? 0,
    invoices_partial_count: statuses.find((s) => s.status === 'partial')?.count ?? 0,
    invoices_outstanding: round2(outstanding),
  };

  const topCustomers: CustomerGroup[] = [...customers.entries()]
    .map(([customer_name, data]) => ({
      customer_name,
      total_collected: data.total,
      invoices_count: data.invoices.size,
    }))
    .sort((a, b) => b.total_collected - a.total_collected)
    .slice(0, 10);

  return {
    period: { date_from: filters.date_from ?? null, date_to: filters.date_to ?? null },
    filters: {
      currency: filters.currency ?? null,
      method: filters.method ?? null,
      group_by: filters.group_by,
    },
    summary,
    by_currency: [...byCurrency.values()].sort((a, b) => b.total_collected - a.total_collected),
    by_method: [...byMethod.values()].sort((a, b) => b.total_collected - a.total_collected),
    by_status: statuses,
    series: [...series.values()].sort((a, b) => a.key.localeCompare(b.key)),
    top_customers: topCustomers,
    records,
  };
}

function csvCell(value: unknown): string {
  const raw = value === undefined || value === null ? '' : String(value);
  return `"${raw.replace(/"/g, '""')}"`;
}

export function toCollectionCsv(records: CollectionRecord[]): string {
  const header = [
    'fecha_pago',
    'invoice_number',
    'customer_name',
    'invoice_status',
    'invoice_currency',
    'method',
    'payment_currency',
    'amount',
    'exchange_rate',
    'amount_in_invoice_currency',
    'reference',
  ].join(',');

  const rows = records.map((record) =>
    [
      record.paid_at,
      record.invoice_number,
      record.customer_name,
      record.invoice_status,
      record.invoice_currency,
      record.method,
      record.payment_currency,
      record.amount.toFixed(2),
      record.exchange_rate,
      record.amount_in_invoice_currency.toFixed(2),
      record.reference,
    ]
      .map(csvCell)
      .join(',')
  );

  return [header, ...rows].join('\r\n') + '\r\n';
}
