/**
 * Pruebas TDD del cálculo y validación de pagos multi-método (Task 4.7)
 */

import { calculatePaymentStatus, normalizePaymentInput, PAYMENT_METHODS } from './invoice-payments';

describe('normalizePaymentInput', () => {
  it('normaliza un pago en efectivo en la moneda de la factura', () => {
    const payment = normalizePaymentInput(
      { amount: 50, method: 'cash', reference: '  REC-01  ' },
      'VES'
    );
    expect(payment).toEqual({
      amount: 50,
      currency: 'VES',
      method: 'cash',
      reference: 'REC-01',
      notes: undefined,
      exchange_rate: 1,
      amount_in_invoice_currency: 50,
      paid_at: undefined,
    });
  });

  it('admite los cinco métodos de pago del diseño y el alias card → pos', () => {
    expect(PAYMENT_METHODS).toEqual(['cash', 'transfer', 'mobile_payment', 'pos', 'usd_cash']);
    for (const method of PAYMENT_METHODS) {
      expect(normalizePaymentInput({ amount: 10, method }, 'VES').method).toBe(method);
    }
    expect(normalizePaymentInput({ amount: 10, method: 'CARD' }, 'VES').method).toBe('pos');
  });

  it('convierte pagos en moneda distinta usando exchange_rate', () => {
    const payment = normalizePaymentInput(
      { amount: 10, method: 'usd_cash', currency: 'USD', exchange_rate: 45.5, notes: 'Pago en divisas' },
      'VES'
    );
    expect(payment.currency).toBe('USD');
    expect(payment.exchange_rate).toBe(45.5);
    expect(payment.amount_in_invoice_currency).toBe(455);
    expect(payment.notes).toBe('Pago en divisas');
  });

  it('rechaza montos, métodos, monedas o tasas inválidos', () => {
    expect(() => normalizePaymentInput({ amount: 0, method: 'cash' }, 'VES')).toThrow(/mayor a cero/i);
    expect(() => normalizePaymentInput({ amount: -5, method: 'cash' }, 'VES')).toThrow(/mayor a cero/i);
    expect(() => normalizePaymentInput({ amount: 10, method: 'crypto' }, 'VES')).toThrow(/método de pago/i);
    expect(() => normalizePaymentInput({ amount: 10, method: 'cash', currency: 'EUR' }, 'VES')).toThrow(/moneda/i);
    expect(() => normalizePaymentInput({ amount: 10, method: 'usd_cash', currency: 'USD' }, 'VES')).toThrow(/tasa de cambio/i);
    expect(() => normalizePaymentInput({ amount: 10, method: 'usd_cash', currency: 'USD', exchange_rate: -1 }, 'VES')).toThrow(/tasa de cambio/i);
    expect(() => normalizePaymentInput({ amount: 10, method: 'transfer', reference: 'x'.repeat(101) }, 'VES')).toThrow(/referencia/i);
    expect(() => normalizePaymentInput({ amount: 10, method: 'transfer', notes: 'x'.repeat(501) }, 'VES')).toThrow(/notas/i);
  });

  it('redondea el monto convertido a dos decimales', () => {
    const payment = normalizePaymentInput(
      { amount: 10.33, method: 'usd_cash', currency: 'USD', exchange_rate: 45.123 },
      'VES'
    );
    expect(payment.amount_in_invoice_currency).toBe(466.12);
  });
});

describe('calculatePaymentStatus', () => {
  it('marca paid cuando el total abonado cubre el total de la factura', () => {
    expect(calculatePaymentStatus(100, 100)).toBe('paid');
    expect(calculatePaymentStatus(100.5, 100.5)).toBe('paid');
  });

  it('marca partial cuando aún queda saldo pendiente', () => {
    expect(calculatePaymentStatus(100, 40)).toBe('partial');
    expect(calculatePaymentStatus(100, 0)).toBe('partial');
  });
});
