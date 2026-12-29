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
      {
        medical_service_id: '',
        description: '',
        quantity: '1',
        unit_price: '',
        tax_rate: '',
        includes_iva: false,
      },
    ]);
  });
});

describe('validateInvoiceForm', () => {
  it('valida paciente, nombre del cliente y al menos un ítem completo', () => {
    const form = emptyInvoiceForm();
    form.patient_id = 'pat-1';
    form.customer_name = 'Juan Pérez';
    form.items[0] = {
      medical_service_id: '',
      description: 'Consulta médica',
      quantity: '1',
      unit_price: '100',
      tax_rate: '',
      includes_iva: false,
    };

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
    form.items[0] = {
      medical_service_id: '',
      description: 'Consulta',
      quantity: '0',
      unit_price: '-5',
      tax_rate: '150',
      includes_iva: false,
    };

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
      medical_service_id: '',
      description: '  Honorarios  ',
      quantity: '2',
      unit_price: '25.50',
      tax_rate: '',
      includes_iva: true,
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
        {
          medical_service_id: undefined,
          description: 'Honorarios',
          quantity: 2,
          unit_price: 25.5,
          tax_rate: undefined,
          includes_iva: true,
        },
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
      { medical_service_id: '', description: 'A', quantity: '2', unit_price: '50', tax_rate: '', includes_iva: false },
      { medical_service_id: '', description: 'B', quantity: '1', unit_price: '10', tax_rate: '0', includes_iva: false },
    ];

    expect(estimateInvoiceTotals(form)).toEqual({
      subtotal: 110,
      tax_amount: 16,
      retention_amount: 3.3,
      total: 122.7,
    });
  });
});

describe('servicios con IVA incluido en el formulario', () => {
  it('desglosa el IVA cuando el servicio incluye IVA', () => {
    const form = emptyInvoiceForm();
    form.tax_rate = '16';
    form.items = [
      {
        medical_service_id: 'service-1',
        description: 'Consulta con IVA incluido',
        quantity: '1',
        unit_price: '116',
        tax_rate: '',
        includes_iva: true,
      },
    ];

    expect(estimateInvoiceTotals(form)).toEqual({
      subtotal: 100,
      tax_amount: 16,
      retention_amount: 0,
      total: 116,
    });
  });
});

describe('servicios médicos: solo nombre del servicio, sin descripción', () => {
  it('no exige descripción en la validación cuando el ítem es un servicio médico', () => {
    const form = emptyInvoiceForm();
    form.patient_id = 'pat-1';
    form.customer_name = 'Juan Pérez';
    form.items[0] = {
      medical_service_id: 'service-1',
      description: '',
      quantity: '1',
      unit_price: '116',
      tax_rate: '',
      includes_iva: true,
    };
    expect(validateInvoiceForm(form)).toEqual({});
  });

  it('omite description del payload para servicios médicos', () => {
    const form = emptyInvoiceForm();
    form.patient_id = 'pat-1';
    form.customer_name = 'Juan Pérez';
    form.items[0] = {
      medical_service_id: 'service-1',
      description: ' descrición editada por el cliente ',
      quantity: '1',
      unit_price: '116',
      tax_rate: '',
      includes_iva: true,
    };
    const payload = toInvoicePayload(form);
    expect(payload.items[0]).not.toHaveProperty('description');
    expect(payload.items[0].medical_service_id).toBe('service-1');
  });
});
