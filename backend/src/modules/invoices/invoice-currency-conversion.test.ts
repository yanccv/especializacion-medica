/**
 * Pruebas TDD — Conversión de montos de factura a las monedas configuradas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  buildInvoiceDisplayAmounts,
  resolveCurrencyRate,
  ActiveCurrencyRate,
  InvoicePaymentRateHint,
} from './invoice-currency-conversion';

const rates: ActiveCurrencyRate[] = [
  {
    from_currency: 'VES',
    to_currency: 'USD',
    rate: 0.02,
    effective_date: '2026-12-01',
  },
  {
    from_currency: 'VES',
    to_currency: 'USD',
    rate: 0.022,
    effective_date: '2026-12-20',
  },
  {
    from_currency: 'COP',
    to_currency: 'VES',
    rate: 0.004,
    effective_date: '2026-12-15',
  },
];

describe('resolveCurrencyRate', () => {
  it('devuelve tasa 1 para la moneda de la factura', () => {
    expect(resolveCurrencyRate('VES', 'VES', rates)).toEqual({
      rate: 1,
      source: 'invoice_currency',
    });
  });

  it('usa la tasa vigente más reciente en dirección directa', () => {
    expect(resolveCurrencyRate('VES', 'USD', rates)).toEqual({
      rate: 0.022,
      source: 'currency_rate',
    });
  });

  it('invierte la tasa vigente cuando solo existe en dirección contraria', () => {
    const resolved = resolveCurrencyRate('VES', 'COP', rates);
    expect(resolved?.source).toBe('inverse_currency_rate');
    expect(resolved?.rate).toBeCloseTo(250, 6);
  });

  it('usa la tasa del último pago como respaldo si no hay tasa vigente', () => {
    const payments: InvoicePaymentRateHint[] = [
      { currency: 'USD', exchange_rate: 40, paid_at: '2026-12-01T10:00:00Z' },
      { currency: 'USD', exchange_rate: 45, paid_at: '2026-12-20T10:00:00Z' },
    ];
    const resolved = resolveCurrencyRate('VES', 'USD', [], payments);
    expect(resolved?.source).toBe('payment');
    expect(resolved?.rate).toBeCloseTo(1 / 45, 6);
  });

  it('devuelve null cuando no existe ninguna tasa', () => {
    expect(resolveCurrencyRate('VES', 'USD', [])).toBeNull();
  });
});

describe('buildInvoiceDisplayAmounts', () => {
  it('incluye siempre la moneda de la factura y las configuradas, sin duplicados', () => {
    const amounts = buildInvoiceDisplayAmounts(100, 'VES', ['VES', 'USD', 'USD', 'COP'], rates);
    expect(amounts.map((a) => a.currency)).toEqual(['VES', 'USD', 'COP']);
    expect(amounts[0]).toEqual({
      currency: 'VES',
      amount: 100,
      rate: 1,
      source: 'invoice_currency',
    });
    expect(amounts[1].amount).toBe(2.2);
    expect(amounts[2].amount).toBe(25000);
  });

  it('devuelve amount null para monedas sin tasa en lugar de inventar un valor', () => {
    const amounts = buildInvoiceDisplayAmounts(100, 'VES', ['VES', 'USD'], []);
    expect(amounts[1]).toEqual({
      currency: 'USD',
      amount: null,
      rate: null,
      source: 'currency_rate',
    });
  });

  it('respeta el orden de las monedas configuradas', () => {
    const amounts = buildInvoiceDisplayAmounts(50, 'USD', ['COP', 'VES'], [
      { from_currency: 'USD', to_currency: 'COP', rate: 4000, effective_date: '2026-12-01' },
      { from_currency: 'USD', to_currency: 'VES', rate: 45, effective_date: '2026-12-01' },
    ]);
    expect(amounts.map((a) => a.currency)).toEqual(['USD', 'COP', 'VES']);
    expect(amounts.map((a) => a.amount)).toEqual([50, 200000, 2250]);
  });
});
