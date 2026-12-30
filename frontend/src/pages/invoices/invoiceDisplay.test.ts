import { describe, it, expect } from 'vitest';
import {
  amountInDisplayCurrencies,
  computePaymentPreview,
  formatDisplayRate,
  suggestPaymentForCurrency,
  computeBalanceInPaymentCurrency,
} from './invoiceDisplay';
import { emptyPaymentForm } from './payments.form';

const displayAmounts = [
  { currency: 'VES' as const, amount: 116, rate: 1, source: 'invoice_currency' as const },
  { currency: 'USD' as const, amount: 2.58, rate: 1 / 45, source: 'currency_rate' as const },
  { currency: 'COP' as const, amount: null, rate: null, source: 'currency_rate' as const },
];

describe('amountInDisplayCurrencies', () => {
  it('convierte cualquier monto usando las tasas configuradas', () => {
    expect(amountInDisplayCurrencies(90, displayAmounts)).toEqual([
      { currency: 'VES', amount: 90, rate: 1, source: 'invoice_currency' },
      { currency: 'USD', amount: 2, rate: 1 / 45, source: 'currency_rate' },
      { currency: 'COP', amount: null, rate: null, source: 'currency_rate' },
    ]);
  });

  it('no inventa montos si no hay tasa configurada', () => {
    expect(amountInDisplayCurrencies(90, [displayAmounts[2]])[0].amount).toBeNull();
  });
});

describe('formatDisplayRate', () => {
  it('muestra la tasa con 4 decimales', () => {
    expect(formatDisplayRate(1 / 45, 'VES', 'USD')).toBe('1 VES = 0,0222 USD');
  });
});

describe('computePaymentPreview', () => {
  it('calcula cuánto se debe pagar en la moneda de la factura al ingresar la tasa', () => {
    const form = {
      ...emptyPaymentForm(90, 'VES'),
      currency: 'USD' as const,
      amount: '2',
      exchange_rate: '45',
    };
    expect(computePaymentPreview(form, 'VES', 90)).toEqual({
      amount: 2,
      currency: 'USD',
      exchangeRate: 45,
      amountInInvoiceCurrency: 90,
      balanceDue: 90,
      remainingInInvoiceCurrency: 0,
      remainingInPaymentCurrency: 0,
      isFullPayment: true,
      exceedsBalance: false,
    });
  });

  it('muestra el saldo restante en ambas monedas para pagos parciales', () => {
    const form = {
      ...emptyPaymentForm(90, 'VES'),
      currency: 'USD' as const,
      amount: '1',
      exchange_rate: '45',
    };
    const preview = computePaymentPreview(form, 'VES', 90);
    expect(preview?.amountInInvoiceCurrency).toBe(45);
    expect(preview?.remainingInInvoiceCurrency).toBe(45);
    expect(preview?.remainingInPaymentCurrency).toBe(1);
    expect(preview?.isFullPayment).toBe(false);
  });

  it('usa tasa 1 cuando la moneda del pago es la de la factura', () => {
    const form = { ...emptyPaymentForm(90, 'VES'), amount: '30' };
    const preview = computePaymentPreview(form, 'VES', 90);
    expect(preview?.amountInInvoiceCurrency).toBe(30);
    expect(preview?.remainingInInvoiceCurrency).toBe(60);
    expect(preview?.remainingInPaymentCurrency).toBe(60);
  });

  it('detecta sobrepago y devuelve null si la tasa es inválida', () => {
    const overpay = { ...emptyPaymentForm(90, 'VES'), currency: 'USD' as const, amount: '3', exchange_rate: '45' };
    expect(computePaymentPreview(overpay, 'VES', 90)?.exceedsBalance).toBe(true);

    const noRate = { ...emptyPaymentForm(90, 'VES'), currency: 'USD' as const, amount: '2', exchange_rate: '' };
    expect(computePaymentPreview(noRate, 'VES', 90)).toBeNull();
  });
});

describe('suggestPaymentForCurrency', () => {
  it('sugiere el monto y la tasa inversa al cambiar a otra moneda configurada', () => {
    expect(suggestPaymentForCurrency(90, 'VES', 'USD', displayAmounts)).toEqual({
      amount: '2.00',
      exchange_rate: '45',
    });
  });

  it('devuelve el saldo tal cual para la moneda de la factura', () => {
    expect(suggestPaymentForCurrency(90, 'VES', 'VES', displayAmounts)).toEqual({
      amount: '90.00',
      exchange_rate: '',
    });
  });

  it('devuelve null si no hay tasa para la moneda elegida', () => {
    expect(suggestPaymentForCurrency(90, 'VES', 'COP', displayAmounts)).toBeNull();
  });
});

describe('computeBalanceInPaymentCurrency', () => {
  it('calcula cuánto se debe pagar en la moneda elegida al ingresar la tasa', () => {
    expect(
      computeBalanceInPaymentCurrency({ ...emptyPaymentForm(90, 'VES'), currency: 'USD', exchange_rate: '45' }, 'VES', 90)
    ).toEqual({ exchangeRate: 45, balanceInPaymentCurrency: 2 });
  });

  it('devuelve null si la tasa aún no es válida', () => {
    expect(
      computeBalanceInPaymentCurrency({ ...emptyPaymentForm(90, 'VES'), currency: 'USD', exchange_rate: '' }, 'VES', 90)
    ).toBeNull();
  });
});
