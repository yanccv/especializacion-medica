/**
 * Conversión de montos de factura a las monedas configuradas para la factura física
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: función pura, sin acceso a BD ni HTTP.
 * Convenio de tasas: `rate` indica cuántas unidades de la moneda destino
 * equivalen a 1 unidad de la moneda origen (from_currency -> to_currency).
 * En `currency_rates` se usa ese mismo convenio; en `payments.exchange_rate`
 * se guarda la inversa (unidades de la moneda de la factura por 1 unidad
 * pagada), por eso al usar pagos como respaldo se invierte el valor.
 */

export const INVOICE_CURRENCIES = ['VES', 'USD', 'COP'] as const;
export type InvoiceDisplayCurrency = typeof INVOICE_CURRENCIES[number];

export type DisplayRateSource =
  | 'invoice_currency'
  | 'currency_rate'
  | 'inverse_currency_rate'
  | 'payment';

export interface ActiveCurrencyRate {
  from_currency: string;
  to_currency: string;
  rate: number;
  effective_date: string;
}

export interface InvoicePaymentRateHint {
  currency: string;
  exchange_rate: number;
  paid_at?: Date | string;
}

export interface InvoiceDisplayAmount {
  currency: InvoiceDisplayCurrency;
  /** Monto convertido, o null si no hay tasa disponible */
  amount: number | null;
  /** Unidades de `currency` por 1 unidad de la moneda de la factura */
  rate: number | null;
  source: DisplayRateSource;
}

export interface ResolvedCurrencyRate {
  rate: number;
  source: DisplayRateSource;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function effectiveDateOf(value: ActiveCurrencyRate): string {
  const date: unknown = value.effective_date;
  return date instanceof Date
    ? date.toISOString().slice(0, 10)
    : String(date).slice(0, 10);
}

function latestRate(
  rates: ActiveCurrencyRate[],
  from: string,
  to: string,
  today: string
): ActiveCurrencyRate | undefined {
  return rates
    .filter(
      (item) =>
        item.from_currency === from &&
        item.to_currency === to &&
        Number(item.rate) > 0 &&
        effectiveDateOf(item) <= today
    )
    .sort((a, b) => effectiveDateOf(b).localeCompare(effectiveDateOf(a)))[0];
}

/**
 * Resuelve la tasa de la moneda de la factura hacia la moneda destino:
 * 1. Tasa vigente directa en `currency_rates` (más reciente).
 * 2. Inversa de la tasa vigente en `currency_rates`.
 * 3. Inversa de la tasa del último pago en esa moneda (fallback).
 */
export function resolveCurrencyRate(
  invoiceCurrency: InvoiceDisplayCurrency,
  targetCurrency: InvoiceDisplayCurrency,
  rates: ActiveCurrencyRate[],
  payments: InvoicePaymentRateHint[] = []
): ResolvedCurrencyRate | null {
  if (invoiceCurrency === targetCurrency) {
    return { rate: 1, source: 'invoice_currency' };
  }

  const today = new Date().toISOString().slice(0, 10);
  const direct = latestRate(rates, invoiceCurrency, targetCurrency, today);
  if (direct) {
    return { rate: Number(direct.rate), source: 'currency_rate' };
  }

  const inverse = latestRate(rates, targetCurrency, invoiceCurrency, today);
  if (inverse) {
    return { rate: 1 / Number(inverse.rate), source: 'inverse_currency_rate' };
  }

  const payment = payments
    .filter(
      (item) =>
        item.currency === targetCurrency &&
        Number(item.exchange_rate) > 0
    )
    .sort((a, b) => {
      const aTime = a.paid_at ? new Date(a.paid_at).getTime() : 0;
      const bTime = b.paid_at ? new Date(b.paid_at).getTime() : 0;
      return bTime - aTime;
    })[0];
  if (payment) {
    return { rate: 1 / Number(payment.exchange_rate), source: 'payment' };
  }

  return null;
}

/**
 * Construye los montos a mostrar para una factura en las monedas configuradas.
 * Siempre incluye la moneda original de la factura en primer lugar.
 */
export function buildInvoiceDisplayAmounts(
  total: number,
  invoiceCurrency: InvoiceDisplayCurrency,
  configuredCurrencies: readonly string[],
  rates: ActiveCurrencyRate[],
  payments: InvoicePaymentRateHint[] = []
): InvoiceDisplayAmount[] {
  const validCurrencies = new Set<string>(INVOICE_CURRENCIES);
  const ordered: InvoiceDisplayCurrency[] = [invoiceCurrency];
  for (const currency of configuredCurrencies) {
    const normalized = String(currency ?? '').trim().toUpperCase();
    if (validCurrencies.has(normalized) && !ordered.includes(normalized as InvoiceDisplayCurrency)) {
      ordered.push(normalized as InvoiceDisplayCurrency);
    }
  }

  return ordered.map((currency) => {
    const resolved = resolveCurrencyRate(invoiceCurrency, currency, rates, payments);
    return {
      currency,
      amount: resolved ? round2(total * resolved.rate) : null,
      rate: resolved ? resolved.rate : null,
      source: resolved ? resolved.source : 'currency_rate',
    };
  });
}
