/**
 * Pruebas TDD — Validación de tasas de cambio configurables
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { normalizeCurrencyRateInput } from './currency-rates.validation';

describe('normalizeCurrencyRateInput', () => {
  it('normaliza monedas y fecha de vigencia', () => {
    expect(
      normalizeCurrencyRateInput({
        from_currency: 'ves',
        to_currency: 'usd',
        rate: '45.5',
        effective_date: '2026-12-29',
      })
    ).toEqual({
      from_currency: 'VES',
      to_currency: 'USD',
      rate: 45.5,
      effective_date: '2026-12-29',
      source: 'manual',
    });
  });

  it('acepta tasa de la inversa con source personalizado', () => {
    expect(
      normalizeCurrencyRateInput({
        from_currency: 'USD',
        to_currency: 'VES',
        rate: 45.5,
        effective_date: '2026-12-29',
        source: 'BCV',
      }).source
    ).toBe('BCV');
  });

  it('rechaza monedas inválidas, iguales o tasa no positiva', () => {
    expect(() =>
      normalizeCurrencyRateInput({ from_currency: 'EUR', to_currency: 'VES', rate: 1, effective_date: '2026-12-29' })
    ).toThrow(/Moneda de origen/);
    expect(() =>
      normalizeCurrencyRateInput({ from_currency: 'VES', to_currency: 'VES', rate: 1, effective_date: '2026-12-29' })
    ).toThrow(/deben ser distintas/);
    expect(() =>
      normalizeCurrencyRateInput({ from_currency: 'VES', to_currency: 'USD', rate: -1, effective_date: '2026-12-29' })
    ).toThrow(/mayor a cero/);
    expect(() =>
      normalizeCurrencyRateInput({ from_currency: 'VES', to_currency: 'USD', rate: 1, effective_date: 'no-fecha' })
    ).toThrow(/vigencia/i);
  });
});
