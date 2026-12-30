/**
 * Pruebas TDD — Enriquecimiento de facturas con montos en monedas configuradas
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import {
  enrichInvoicesWithDisplayAmounts,
  loadInvoiceDisplayContext,
} from './invoice-display-amounts.helper';

function buildReq(config: any, rates: any[] = []) {
  return {
    app: {
      locals: {
        clinicService: { getActiveConfig: jest.fn().mockResolvedValue(config) },
        currencyRateService: { findActive: jest.fn().mockResolvedValue({ rates }) },
      },
    },
  } as any;
}

describe('loadInvoiceDisplayContext', () => {
  it('lee las monedas configuradas y las tasas vigentes', async () => {
    const req = buildReq(
      { config: { currency: 'VES', invoice_currencies: ['VES', 'USD'] } },
      [{ from_currency: 'VES', to_currency: 'USD', rate: 0.02, effective_date: '2026-12-01' }]
    );
    const ctx = await loadInvoiceDisplayContext(req);
    expect(ctx.currencies).toEqual(['VES', 'USD']);
    expect(ctx.rates).toHaveLength(1);
  });

  it('funciona si no hay configuración ni servicio de tasas', async () => {
    const req = { app: { locals: {} } } as any;
    const ctx = await loadInvoiceDisplayContext(req);
    expect(ctx.currencies).toEqual([]);
    expect(ctx.rates).toEqual([]);
  });
});

describe('enrichInvoicesWithDisplayAmounts', () => {
  it('agrega display_amounts con la moneda de la factura y las configuradas', async () => {
    const req = buildReq(
      { config: { currency: 'VES', invoice_currencies: ['VES', 'USD'] } },
      [
        {
          from_currency: 'VES',
          to_currency: 'USD',
          rate: 1 / 45,
          effective_date: '2026-12-01',
        },
      ]
    );
    const invoices = [{ id: 'inv-1', currency: 'VES', total: 90, payments: [] }];
    const enriched = await enrichInvoicesWithDisplayAmounts(req, invoices);
    expect(enriched[0].display_amounts).toEqual([
      { currency: 'VES', amount: 90, rate: 1, source: 'invoice_currency' },
      { currency: 'USD', amount: 2, rate: 1 / 45, source: 'currency_rate' },
    ]);
  });

  it('usa el pago como respaldo si no hay tasa vigente', async () => {
    const req = buildReq({ config: { currency: 'VES', invoice_currencies: ['VES', 'USD'] } }, []);
    const invoices = [{
      id: 'inv-1',
      currency: 'VES',
      total: 90,
      payments: [{ currency: 'USD', exchange_rate: 45, paid_at: '2026-12-20T10:00:00Z' }],
    }];
    const enriched = await enrichInvoicesWithDisplayAmounts(req, invoices);
    expect(enriched[0].display_amounts[1].amount).toBe(2);
    expect(enriched[0].display_amounts[1].source).toBe('payment');
  });
});
