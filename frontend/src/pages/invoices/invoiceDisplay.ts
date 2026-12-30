/**
 * Equivalencias de montos en las monedas configuradas para la factura física
 * y vista previa en vivo del pago de una factura.
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { PaymentCurrency, PaymentFormValues } from './payments.form';

export type InvoiceDisplayCurrency = 'VES' | 'USD' | 'COP';

export interface InvoiceDisplayAmount {
  currency: InvoiceDisplayCurrency;
  amount: number | null;
  /** Unidades de `currency` por 1 unidad de la moneda de la factura */
  rate: number | null;
  source: 'invoice_currency' | 'currency_rate' | 'inverse_currency_rate' | 'payment';
}

export interface PaymentPreview {
  amount: number;
  currency: PaymentCurrency;
  exchangeRate: number;
  amountInInvoiceCurrency: number;
  balanceDue: number;
  remainingInInvoiceCurrency: number;
  remainingInPaymentCurrency: number;
  isFullPayment: boolean;
  exceedsBalance: boolean;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Devuelve el equivalente de un monto (en la moneda de la factura) en cada moneda configurada. */
export function amountInDisplayCurrencies(
  amount: number,
  displayAmounts: InvoiceDisplayAmount[] = []
): InvoiceDisplayAmount[] {
  return displayAmounts.map((entry) => ({
    ...entry,
    amount: entry.rate === null || entry.rate <= 0 ? null : round2(amount * entry.rate),
  }));
}

/** Formatea una tasa de la factura a otra moneda con 4 decimales. */
export function formatDisplayRate(
  rate: number,
  fromCurrency: string,
  toCurrency: string
): string {
  return `1 ${fromCurrency} = ${rate.toFixed(4).replace('.', ',')} ${toCurrency}`;
}

/** Calcula en vivo cuánto se debe pagar y cuánto falta tras ingresar monto y tasa de cambio. */
export function computePaymentPreview(
  values: PaymentFormValues,
  invoiceCurrency: PaymentCurrency,
  balanceDue: number
): PaymentPreview | null {
  const amount = Number(values.amount);
  if (!values.amount.trim() || !Number.isFinite(amount) || amount <= 0) return null;

  const needsRate = values.currency !== invoiceCurrency;
  const exchangeRate = needsRate ? Number(values.exchange_rate) : 1;
  if (needsRate && (!values.exchange_rate.trim() || !Number.isFinite(exchangeRate) || exchangeRate <= 0)) {
    return null;
  }

  const amountInInvoiceCurrency = round2(amount * exchangeRate);
  const remainingInInvoiceCurrency = round2(Math.max(0, balanceDue - amountInInvoiceCurrency));
  const remainingInPaymentCurrency = round2(remainingInInvoiceCurrency / exchangeRate);

  return {
    amount: round2(amount),
    currency: values.currency,
    exchangeRate,
    amountInInvoiceCurrency,
    balanceDue,
    remainingInInvoiceCurrency,
    remainingInPaymentCurrency,
    isFullPayment: remainingInInvoiceCurrency <= 0.01,
    exceedsBalance: amountInInvoiceCurrency > balanceDue + 0.01,
  };
}

/**
 * Sugiere el monto a pagar y la tasa (en unidades de la factura por 1 unidad
 * de la moneda elegida) al cambiar la moneda del pago usando las tasas vigentes.
 */
export function suggestPaymentForCurrency(
  balanceDue: number,
  invoiceCurrency: PaymentCurrency,
  targetCurrency: PaymentCurrency,
  displayAmounts: InvoiceDisplayAmount[] = []
): { amount: string; exchange_rate: string } | null {
  if (targetCurrency === invoiceCurrency) {
    return { amount: Math.max(0, balanceDue).toFixed(2), exchange_rate: '' };
  }
  const entry = displayAmounts.find((item) => item.currency === targetCurrency);
  if (!entry?.rate || entry.rate <= 0) return null;

  const paymentExchangeRate = 1 / entry.rate;
  return {
    amount: round2(balanceDue * entry.rate).toFixed(2),
    exchange_rate: String(Number(paymentExchangeRate.toFixed(6))),
  };
}

/**
 * Calcula el saldo pendiente convertido a la moneda del pago usando la tasa
 * ingresada por el usuario (unidades de la factura por 1 unidad pagada).
 */
export function computeBalanceInPaymentCurrency(
  values: PaymentFormValues,
  invoiceCurrency: PaymentCurrency,
  balanceDue: number
): { exchangeRate: number; balanceInPaymentCurrency: number } | null {
  const needsRate = values.currency !== invoiceCurrency;
  const exchangeRate = needsRate ? Number(values.exchange_rate) : 1;
  if (!needsRate && !values.exchange_rate.trim()) {
    return { exchangeRate: 1, balanceInPaymentCurrency: round2(Math.max(0, balanceDue)) };
  }
  if (!values.exchange_rate.trim() || !Number.isFinite(exchangeRate) || exchangeRate <= 0) {
    return null;
  }
  return {
    exchangeRate,
    balanceInPaymentCurrency: round2(Math.max(0, balanceDue) / exchangeRate),
  };
}
