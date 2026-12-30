/**
 * Pruebas TDD — Validación de monedas configuradas para la factura física
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { normalizeInvoiceCurrencies } from './clinic-currency-config';

describe('normalizeInvoiceCurrencies', () => {
  it('normaliza, deduplica y conserva el orden de las monedas válidas', () => {
    expect(
      normalizeInvoiceCurrencies([' usd ', 'VES', 'COP', 'USD'], 'VES')
    ).toEqual(['USD', 'VES', 'COP']);
  });

  it('incluye siempre la moneda principal de la factura/configuración', () => {
    expect(normalizeInvoiceCurrencies(['USD'], 'VES')).toEqual(['USD', 'VES']);
  });

  it('usa la moneda principal si no se configuró ninguna lista', () => {
    expect(normalizeInvoiceCurrencies(undefined, 'USD')).toEqual(['USD']);
    expect(normalizeInvoiceCurrencies([], 'COP')).toEqual(['COP']);
  });

  it('rechaza monedas no soportadas', () => {
    expect(() => normalizeInvoiceCurrencies(['EUR'], 'VES')).toThrow(/Monedas no válidas/);
    expect(() => normalizeInvoiceCurrencies('USD' as any, 'VES')).toThrow(/lista de monedas/);
  });
});
