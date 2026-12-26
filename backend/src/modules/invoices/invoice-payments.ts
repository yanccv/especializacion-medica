/**
 * Validación y cálculo de pagos multi-método (Task 4.7)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: función pura, sin acceso a BD ni HTTP.
 * Soporta efectivo, transferencia, Pago Móvil, POS/tarjeta y USD en efectivo,
 * con conversión opcional a la moneda de la factura mediante exchange_rate
 * (unidades de la moneda de la factura por 1 unidad de la moneda pagada).
 */

import type { InvoiceStatus, PaymentMethod } from './invoices.types';

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'cash',
  'transfer',
  'mobile_payment',
  'pos',
  'usd_cash',
];

export const PAYMENT_CURRENCIES = ['VES', 'USD', 'COP'] as const;
export type PaymentCurrency = typeof PAYMENT_CURRENCIES[number];

const METHOD_ALIASES: Record<string, PaymentMethod> = {
  card: 'pos',
  debit_card: 'pos',
  credit_card: 'pos',
  tarjeta: 'pos',
  'pago_movil': 'mobile_payment',
};

export interface PaymentInput {
  amount: unknown;
  method: unknown;
  currency?: unknown;
  reference?: unknown;
  notes?: unknown;
  exchange_rate?: unknown;
  paid_at?: unknown;
}

export interface NormalizedPaymentInput {
  amount: number;
  currency: PaymentCurrency;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  exchange_rate: number;
  amount_in_invoice_currency: number;
  paid_at?: Date;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function optionalText(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new Error(`El campo ${field} debe ser texto`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new Error(`El campo ${field} no puede exceder ${maxLength} caracteres`);
  }
  return trimmed || undefined;
}

export function normalizePaymentInput(
  input: PaymentInput,
  invoiceCurrency: PaymentCurrency
): NormalizedPaymentInput {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Monto de pago debe ser mayor a cero');
  }

  const rawMethod = typeof input.method === 'string' ? input.method.trim().toLowerCase() : '';
  const method = METHOD_ALIASES[rawMethod] ?? (rawMethod as PaymentMethod);
  if (!PAYMENT_METHODS.includes(method)) {
    throw new Error('Método de pago no válido. Use cash, transfer, mobile_payment, pos o usd_cash');
  }

  const currency = (input.currency === undefined || input.currency === null || input.currency === ''
    ? invoiceCurrency
    : String(input.currency).trim().toUpperCase()) as PaymentCurrency;
  if (!PAYMENT_CURRENCIES.includes(currency)) {
    throw new Error('Moneda de pago no válida. Use VES, USD o COP');
  }

  let exchangeRate = 1;
  if (currency !== invoiceCurrency) {
    const rate = Number(input.exchange_rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new Error(`Se requiere una tasa de cambio válida para pagos en ${currency}`);
    }
    exchangeRate = rate;
  }

  const amountInInvoiceCurrency = round2(amount * exchangeRate);
  if (amountInInvoiceCurrency <= 0) {
    throw new Error('El monto convertido debe ser mayor a cero');
  }

  const reference = optionalText(input.reference, 'referencia', 100);
  const notes = optionalText(input.notes, 'notas', 500);

  let paidAt: Date | undefined;
  if (input.paid_at !== undefined && input.paid_at !== null && input.paid_at !== '') {
    const parsed = new Date(String(input.paid_at));
    if (Number.isNaN(parsed.getTime())) {
      throw new Error('Fecha de pago no válida');
    }
    paidAt = parsed;
  }

  return {
    amount: round2(amount),
    currency,
    method,
    reference,
    notes,
    exchange_rate: exchangeRate,
    amount_in_invoice_currency: amountInInvoiceCurrency,
    paid_at: paidAt,
  };
}

export function calculatePaymentStatus(total: number, paidAmount: number): Extract<InvoiceStatus, 'paid' | 'partial'> {
  return paidAmount >= round2(total) - 0.005 ? 'paid' : 'partial';
}
