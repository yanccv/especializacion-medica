/**
 * Pruebas TDD de normalización, agregación y exportación CSV (Task 4.8)
 */

import {
  buildCollectionReport,
  normalizeCollectionFilters,
  toCollectionCsv,
} from './reports.helpers';
import type { CollectionRecord, InvoiceStatusCount } from './reports.types';

const records: CollectionRecord[] = [
  {
    paid_at: '2026-12-24T10:00:00.000Z',
    invoice_number: 'A-00000001',
    customer_name: 'Juan Pérez',
    invoice_currency: 'VES',
    payment_currency: 'VES',
    method: 'cash',
    amount: 50,
    exchange_rate: 1,
    amount_in_invoice_currency: 50,
    reference: 'EF-01',
    invoice_status: 'partial',
  },
  {
    paid_at: '2026-12-24T11:00:00.000Z',
    invoice_number: 'A-00000001',
    customer_name: 'Juan Pérez',
    invoice_currency: 'VES',
    payment_currency: 'USD',
    method: 'usd_cash',
    amount: 1,
    exchange_rate: 45.5,
    amount_in_invoice_currency: 45.5,
    invoice_status: 'paid',
  },
  {
    paid_at: '2026-12-25T09:00:00.000Z',
    invoice_number: 'A-00000002',
    customer_name: 'Ana Gómez',
    invoice_currency: 'USD',
    payment_currency: 'USD',
    method: 'transfer',
    amount: 20,
    exchange_rate: 1,
    amount_in_invoice_currency: 20,
    invoice_status: 'paid',
  },
];

const statuses: InvoiceStatusCount[] = [
  { status: 'paid', count: 2, total: 136 },
  { status: 'partial', count: 1, total: 50 },
];

describe('normalizeCollectionFilters', () => {
  it('normaliza fechas simples a rangos inclusivos y groupings por defecto', () => {
    const filters = normalizeCollectionFilters({
      date_from: '2026-12-01',
      date_to: '2026-12-25',
    });
    expect(filters.date_from).toBe('2026-12-01T00:00:00.000Z');
    expect(filters.date_to).toBe('2026-12-25T23:59:59.999Z');
    expect(filters.group_by).toBe('day');
  });

  it('acepta monedas, métodos y todos los agrupamientos válidos', () => {
    const filters = normalizeCollectionFilters({
      currency: 'usd',
      method: 'MOBILE_PAYMENT',
      group_by: 'month',
    });
    expect(filters).toEqual({
      currency: 'USD',
      method: 'mobile_payment',
      group_by: 'month',
    });
  });

  it('rechaza fechas, monedas, métodos o agrupamientos inválidos', () => {
    expect(() => normalizeCollectionFilters({ date_from: 'no-fecha' })).toThrow(/fecha/i);
    expect(() => normalizeCollectionFilters({ date_from: '2026-12-20', date_to: '2026-12-10' })).toThrow(/rango/i);
    expect(() => normalizeCollectionFilters({ currency: 'EUR' })).toThrow(/moneda/i);
    expect(() => normalizeCollectionFilters({ method: 'crypto' })).toThrow(/método/i);
    expect(() => normalizeCollectionFilters({ group_by: 'week' })).toThrow(/agrupamiento/i);
  });
});

describe('buildCollectionReport', () => {
  it('agrega totales por moneda, método, estado, cliente y día', () => {
    const report = buildCollectionReport(records, statuses, {
      date_from: '2026-12-01T00:00:00.000Z',
      date_to: '2026-12-31T23:59:59.999Z',
      group_by: 'day',
    });

    expect(report.summary).toEqual({
      total_collected: 115.5,
      payments_count: 3,
      average_payment: 38.5,
      invoices_paid_count: 2,
      invoices_partial_count: 1,
      invoices_outstanding: 0,
    });
    expect(report.by_currency).toEqual([
      { currency: 'VES', total_collected: 95.5, payments_count: 2 },
      { currency: 'USD', total_collected: 20, payments_count: 1 },
    ]);
    expect(report.by_method).toEqual([
      expect.objectContaining({ method: 'cash', total_collected: 50, payments_count: 1 }),
      expect.objectContaining({ method: 'usd_cash', total_collected: 45.5, payments_count: 1 }),
      expect.objectContaining({ method: 'transfer', total_collected: 20, payments_count: 1 }),
    ]);
    expect(report.by_status).toEqual(statuses);
    expect(report.series).toEqual([
      { key: '2026-12-24', total_collected: 95.5, payments_count: 2 },
      { key: '2026-12-25', total_collected: 20, payments_count: 1 },
    ]);
    expect(report.top_customers).toEqual([
      { customer_name: 'Juan Pérez', total_collected: 95.5, invoices_count: 1 },
      { customer_name: 'Ana Gómez', total_collected: 20, invoices_count: 1 },
    ]);
  });

  it('permite agrupar por mes, método y moneda', () => {
    expect(buildCollectionReport(records, statuses, { group_by: 'month' }).series).toEqual([
      { key: '2026-12', total_collected: 115.5, payments_count: 3 },
    ]);
    expect(buildCollectionReport(records, statuses, { group_by: 'currency' }).series).toEqual([
      { key: 'USD', total_collected: 20, payments_count: 1 },
      { key: 'VES', total_collected: 95.5, payments_count: 2 },
    ]);
    expect(buildCollectionReport(records, statuses, { group_by: 'method' }).series).toHaveLength(3);
  });

  it('devuelve totales en cero cuando no hay pagos', () => {
    const report = buildCollectionReport([], [], { group_by: 'day' });
    expect(report.summary.total_collected).toBe(0);
    expect(report.summary.average_payment).toBe(0);
    expect(report.series).toEqual([]);
    expect(report.top_customers).toEqual([]);
  });
});

describe('toCollectionCsv', () => {
  it('genera encabezado, filas y escapa comas, comillas y saltos de línea', () => {
    const csv = toCollectionCsv([
      {
        ...records[0],
        customer_name: 'Pérez, "Juan"\nSr.',
      },
    ]);
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toContain('fecha_pago,invoice_number,customer_name');
    expect(lines[0]).toContain('amount_in_invoice_currency');
    expect(csv).toContain('"Pérez, ""Juan""\nSr."');
    expect(lines.length).toBe(2);
  });
});
