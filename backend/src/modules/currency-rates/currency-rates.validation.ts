/**
 * Validación de tasas de cambio configurables
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: función pura, sin BD ni HTTP.
 */

import { INVOICE_CURRENCIES } from '../invoices/invoice-currency-conversion';

export interface CurrencyRateInput {
  from_currency: string;
  to_currency: string;
  rate: unknown;
  effective_date: string;
  source?: string;
}

export interface NormalizedCurrencyRateInput extends CurrencyRateInput {
  from_currency: 'VES' | 'USD' | 'COP';
  to_currency: 'VES' | 'USD' | 'COP';
  rate: number;
  effective_date: string;
  source: string;
}

export function normalizeCurrencyRateInput(input: CurrencyRateInput): NormalizedCurrencyRateInput {
  const valid = new Set<string>(INVOICE_CURRENCIES);
  const from = String(input.from_currency ?? '').trim().toUpperCase();
  const to = String(input.to_currency ?? '').trim().toUpperCase();

  if (!valid.has(from)) {
    throw new Error('Moneda de origen no válida. Use VES, USD o COP');
  }
  if (!valid.has(to)) {
    throw new Error('Moneda de destino no válida. Use VES, USD o COP');
  }
  if (from === to) {
    throw new Error('Las monedas de origen y destino deben ser distintas');
  }

  const rate = Number(input.rate);
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new Error('La tasa de cambio debe ser mayor a cero');
  }

  const effectiveDate = String(input.effective_date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) || Number.isNaN(Date.parse(effectiveDate))) {
    throw new Error('Fecha de vigencia no válida (AAAA-MM-DD)');
  }

  return {
    from_currency: from as NormalizedCurrencyRateInput['from_currency'],
    to_currency: to as NormalizedCurrencyRateInput['to_currency'],
    rate,
    effective_date: effectiveDate,
    source: String(input.source ?? 'manual').trim().slice(0, 50) || 'manual',
  };
}
