import { CreatePaymentData } from '@/services/invoices.service';

export type PaymentCurrency = 'VES' | 'USD' | 'COP';

export interface PaymentFormValues {
  amount: string;
  method: string;
  currency: PaymentCurrency;
  exchange_rate: string;
  reference: string;
  notes: string;
}

export const PAYMENT_METHOD_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'transfer', label: 'Transferencia bancaria' },
  { value: 'mobile_payment', label: 'Pago Móvil' },
  { value: 'pos', label: 'Tarjeta / POS' },
  { value: 'usd_cash', label: 'USD en efectivo' },
];

export function emptyPaymentForm(
  balanceDue: number,
  currency: PaymentCurrency = 'VES'
): PaymentFormValues {
  return {
    amount: Math.max(0, balanceDue).toFixed(2),
    method: 'cash',
    currency,
    exchange_rate: '',
    reference: '',
    notes: '',
  };
}

export function toPaymentPayload(values: PaymentFormValues): CreatePaymentData {
  return {
    amount: Number(values.amount),
    method: values.method,
    currency: values.currency,
    reference: values.reference.trim() || undefined,
    notes: values.notes.trim() || undefined,
    exchange_rate: values.exchange_rate.trim() ? Number(values.exchange_rate) : undefined,
  };
}

export function validatePaymentForm(
  values: PaymentFormValues,
  invoiceCurrency: PaymentCurrency,
  balanceDue: number
): Record<string, string> {
  const errors: Record<string, string> = {};
  const amount = Number(values.amount);

  if (!values.amount.trim() || !Number.isFinite(amount) || amount <= 0) {
    errors.amount = 'Ingrese un monto mayor a cero.';
  }
  if (!values.method) {
    errors.method = 'Seleccione un método de pago.';
  }
  if (!['VES', 'USD', 'COP'].includes(values.currency)) {
    errors.currency = 'Seleccione una moneda válida.';
  }

  let exchangeRate = 1;
  if (values.currency !== invoiceCurrency) {
    exchangeRate = Number(values.exchange_rate);
    if (!values.exchange_rate.trim() || !Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      errors.exchange_rate = 'Ingrese la tasa de cambio a la moneda de la factura.';
      exchangeRate = 1;
    }
  }

  if (!errors.amount && amount * exchangeRate > balanceDue + 0.01) {
    errors.amount = `El monto supera el saldo pendiente (${balanceDue.toFixed(2)} ${invoiceCurrency}).`;
  }
  if (values.reference.trim().length > 100) {
    errors.reference = 'La referencia no puede exceder 100 caracteres.';
  }
  if (values.notes.trim().length > 500) {
    errors.notes = 'Las notas no pueden exceder 500 caracteres.';
  }

  return errors;
}
