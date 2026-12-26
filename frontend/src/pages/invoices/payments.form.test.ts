import { describe, it, expect } from 'vitest';
import { emptyPaymentForm, toPaymentPayload, validatePaymentForm } from './payments.form';

describe('payments.form', () => {
  it('inicializa el formulario con el saldo y la moneda de la factura', () => {
    const form = emptyPaymentForm(116, 'VES');
    expect(form).toEqual({
      amount: '116.00',
      method: 'cash',
      currency: 'VES',
      reference: '',
      notes: '',
      exchange_rate: '',
    });
  });

  it('construye el payload omitiendo campos opcionales vacíos', () => {
    const form = {
      ...emptyPaymentForm(116, 'VES'),
      amount: '60',
      method: 'mobile_payment',
      reference: ' PM-01 ',
    };
    expect(toPaymentPayload(form)).toEqual({
      amount: 60,
      method: 'mobile_payment',
      reference: 'PM-01',
      currency: 'VES',
    });
  });

  it('incluye exchange_rate cuando la moneda difiere de la factura', () => {
    const form = {
      ...emptyPaymentForm(455, 'VES'),
      amount: '10',
      currency: 'USD' as const,
      method: 'usd_cash' as const,
      exchange_rate: '45.5',
    };
    expect(toPaymentPayload(form)).toEqual({
      amount: 10,
      method: 'usd_cash',
      currency: 'USD',
      exchange_rate: 45.5,
    });
  });

  it('valida monto, saldo pendiente y tasa de cambio requerida', () => {
    const base = emptyPaymentForm(100, 'VES');
    expect(validatePaymentForm({ ...base, amount: '' }, 'VES', 100)).toHaveProperty('amount');
    expect(validatePaymentForm({ ...base, amount: '0' }, 'VES', 100)).toHaveProperty('amount');
    expect(validatePaymentForm({ ...base, amount: '101' }, 'VES', 100)).toHaveProperty('amount');
    expect(validatePaymentForm({ ...base, amount: '50', currency: 'USD' }, 'VES', 100)).toHaveProperty('exchange_rate');
    expect(validatePaymentForm({ ...base, amount: '50', currency: 'USD', exchange_rate: '-1' }, 'VES', 100)).toHaveProperty('exchange_rate');
    expect(validatePaymentForm({ ...base, amount: '50', method: '' }, 'VES', 100)).toHaveProperty('method');
    expect(validatePaymentForm({ ...base, amount: '50' }, 'VES', 100)).toEqual({});
  });
});
