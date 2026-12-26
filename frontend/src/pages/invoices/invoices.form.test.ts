import { describe, it, expect } from 'vitest';
import {
  emptyInvoiceForm,
  toInvoicePayload,
  validateInvoiceForm,
  estimateInvoiceTotals,
} from './invoices.form';

describe('emptyInvoiceForm', () => {
  it('inicializa un ítem vacío y moneda VES', () => {
    const form = emptyInvoiceForm();
    expect(form.currency).toBe('VES');
    expect(form.tax_rate).toBe('');
    expect(form.items).toEqual([
      { description: '', quantity: '1', unit_price: '', tax_rate: '' },
    ]);
  });
});

describe('validateInvoiceForm', () => {
  it('valida paciente, nombre del cliente y al menos un ítem completo', () => {
    const form = emptyInvoiceForm();
    form.patient_id = 'pat-1';
    form.customer_name = 'Juan Pérez';
    form.items[0] = { description: 'Consulta médica', quantity: '1', unit_price: '100', tax_rate: '' };

    expect(validateInvoiceForm(form)).toEqual({});
  });

  it('reporta errores de campos obligatorios', () => {
    const form = emptyInvoiceForm();
    form.items = [];
    const errors = validateInvoiceForm(form);
    expect(errors.patient_id).toMatch(/paciente/i);
    expect(errors.customer_name).toMatch(/cliente/i);
    expect(errors.items).toMatch(/ítem/i);
  });

  it('rechaza cantidades, precios, tasas y fechas inválidas', () => {
    const form = emptyInvoiceForm();
    form.patient_id = 'pat-1';
    form.customer_name = 'Ana Gómez';
    form.due_date = '2020-01-01';
    form.tax_rate = '120';
    form.retention_rate = '-1';
    form.items[0] = { description: 'Consulta', quantity: '0', unit_price: '-5', tax_rate: '150' };

    const errors = validateInvoiceForm(form);
    expect(errors.due_date).toMatch(/vencimiento|anterior/i);
    expect(errors.tax_rate).toMatch(/iva/i);
    expect(errors.retention_rate).toMatch(/retención/i);
    expect(errors['items.0.quantity']).toMatch(/cantidad/i);
    expect(errors['items.0.unit_price']).toMatch(/precio/i);
    expect(errors['items.0.tax_rate']).toMatch(/iva/i);
  });
});

describe('toInvoicePayload', () => {
  it('convierte montos a números y omite campos opcionales vacíos', () => {
    const form = emptyInvoiceForm();
    form.patient_id = 'pat-1';
    form.customer_name = '  Juan Pérez  ';
    form.currency = 'USD';
    form.rif_customer = ' V-12345678-9 ';
    form.due_date = '2026-12-31';
    form.tax_rate = '16';
    form.items[0] = {
      description: '  Honorarios  ',
      quantity: '2',
      unit_price: '25.50',
      tax_rate: '',
    };

    expect(toInvoicePayload(form)).toEqual({
      patient_id: 'pat-1',
      customer_name: 'Juan Pérez',
      currency: 'USD',
      rif_customer: 'V-12345678-9',
      customer_address: undefined,
      due_date: '2026-12-31',
      tax_rate: 16,
      retention_rate: undefined,
      items: [
        { description: 'Honorarios', quantity: 2, unit_price: 25.5, tax_rate: undefined },
      ],
    });
  });
});

describe('estimateInvoiceTotals', () => {
  it('calcula subtotal, IVA por ítem y retención sobre el subtotal', () => {
    const form = emptyInvoiceForm();
    form.tax_rate = '16';
    form.retention_rate = '3';
    form.items = [
      { description: 'A', quantity: '2', unit_price: '50', tax_rate: '' },
      { description: 'B', quantity: '1', unit_price: '10', tax_rate: '0' },
    ];

    expect(estimateInvoiceTotals(form)).toEqual({
      subtotal: 110,
      tax_amount: 16,
      retention_amount: 3.3,
      total: 122.7,
    });
  });
});
