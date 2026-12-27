/**
 * Pruebas del cálculo de IVA configurable y retención ISLR (Task 4.6) — TDD
 */

import { calculateInvoiceTaxes } from './invoices.tax';
import { InvoiceService } from './invoices.service';
import { createInvoiceController } from './invoices.controller';

describe('calculateInvoiceTaxes', () => {
  it('aplica la tasa de IVA configurada del consultorio', () => {
    const result = calculateInvoiceTaxes({
      items: [{ description: 'Consulta', quantity: 1, unit_price: 100 }],
      defaultTaxRate: 8,
    });
    expect(result.subtotal).toBe(100);
    expect(result.taxRate).toBe(8);
    expect(result.taxAmount).toBe(8);
    expect(result.retentionAmount).toBe(0);
    expect(result.total).toBe(108);
    expect(result.itemLines).toEqual([{ lineTotal: 100, taxRate: 8, taxAmount: 8 }]);
    expect(result.taxLines).toEqual([
      expect.objectContaining({ tax_type: 'VAT', rate: 8, base_amount: 100, amount: 8 }),
    ]);
  });

  it('permite override de tasa por factura y por ítem y Consolida el IVA por ítem', () => {
    const result = calculateInvoiceTaxes({
      items: [
        { description: 'Consulta', quantity: 2, unit_price: 50, tax_rate: 16 },
        { description: 'Medicamento exento', quantity: 1, unit_price: 30, tax_rate: 0 },
      ],
      defaultTaxRate: 8,
    });
    expect(result.subtotal).toBe(130);
    expect(result.taxAmount).toBe(16);
    expect(result.taxRate).toBe(12.31);
    expect(result.total).toBe(146);
    expect(result.itemLines).toEqual([
      { lineTotal: 100, taxRate: 16, taxAmount: 16 },
      { lineTotal: 30, taxRate: 0, taxAmount: 0 },
    ]);
  });

  it('calcula retención ISLR como porcentaje del subtotal y genera línea de impuesto', () => {
    const result = calculateInvoiceTaxes({
      items: [{ description: 'Honorarios', quantity: 1, unit_price: 1000 }],
      defaultTaxRate: 16,
      retentionRate: 3,
    });
    expect(result.subtotal).toBe(1000);
    expect(result.taxAmount).toBe(160);
    expect(result.retentionRate).toBe(3);
    expect(result.retentionAmount).toBe(30);
    expect(result.total).toBe(1130);
    expect(result.taxLines).toEqual([
      expect.objectContaining({ tax_type: 'VAT', rate: 16, base_amount: 1000, amount: 160 }),
      expect.objectContaining({ tax_type: 'ISLR_WITHHOLDING', rate: 3, base_amount: 1000, amount: 30 }),
    ]);
  });

  it('acepta monto de retención ISLR explícito con prioridad sobre la tasa', () => {
    const result = calculateInvoiceTaxes({
      items: [{ description: 'Honorarios', quantity: 1, unit_price: 500 }],
      defaultTaxRate: 16,
      retentionRate: 5,
      retentionAmount: 12.34,
    });
    expect(result.retentionAmount).toBe(12.34);
    expect(result.total).toBe(567.66);
  });

  it('redondea a dos decimales montos y totales', () => {
    const result = calculateInvoiceTaxes({
      items: [{ description: 'Servicio', quantity: 3, unit_price: 33.33 }],
      defaultTaxRate: 16,
      retentionRate: 2,
    });
    expect(result.subtotal).toBe(99.99);
    expect(result.taxAmount).toBe(16);
    expect(result.retentionAmount).toBe(2);
    expect(result.total).toBe(113.99);
  });

  it('rechaza tasas inválidas o retención mayor al total', () => {
    expect(() => calculateInvoiceTaxes({
      items: [{ description: 'A', quantity: 1, unit_price: 10 }],
      defaultTaxRate: -1,
    })).toThrow(/IVA/i);
    expect(() => calculateInvoiceTaxes({
      items: [{ description: 'A', quantity: 1, unit_price: 10 }],
      defaultTaxRate: 150,
    })).toThrow(/IVA/i);
    expect(() => calculateInvoiceTaxes({
      items: [{ description: 'A', quantity: 1, unit_price: 10 }],
      defaultTaxRate: 16,
      retentionRate: 3,
      retentionAmount: 200,
    })).toThrow(/retención ISLR/i);
    expect(() => calculateInvoiceTaxes({
      items: [{ description: 'A', quantity: 1, unit_price: 10, tax_rate: -5 }],
      defaultTaxRate: 16,
    })).toThrow(/IVA/i);
  });

  it('acepta lista de ítems vacía con totales en cero', () => {
    const result = calculateInvoiceTaxes({ items: [], defaultTaxRate: 16 });
    expect(result.subtotal).toBe(0);
    expect(result.taxAmount).toBe(0);
    expect(result.total).toBe(0);
    expect(result.taxLines).toEqual([]);
  });
});

describe('InvoiceService.createInvoice con IVA configurable y retención ISLR', () => {
  const baseInput = {
    patient_id: 'patient-1',
    customer_name: 'Juan Pérez',
    items: [{ description: 'Honorarios', quantity: 1, unit_price: 200 }],
  };

  function buildService() {
    const repo: any = {
      create: jest.fn().mockImplementation(async (_input, _userId, _rif, calc) => ({
        ...baseInput,
        id: 'inv-1',
        invoice_number: 'A-00000001',
        user_id: 'user-1',
        rif_issuer: 'J-00000000-0',
        issue_date: new Date(),
        subtotal: calc?.subtotal ?? 200,
        tax_rate: calc?.taxRate ?? 16,
        tax_amount: calc?.taxAmount ?? 32,
        retention_amount: calc?.retentionAmount ?? 0,
        total: calc?.total ?? 232,
        currency: 'VES',
        status: 'draft',
        items: [],
        tax_lines: calc?.taxLines ?? [],
        created_at: new Date(),
        updated_at: new Date(),
      })),
    };
    return { service: new InvoiceService(repo), repo };
  }

  it('usa la tasa configurable del consultorio y calcula la retención ISLR', async () => {
    const { service, repo } = buildService();
    const result = await service.createInvoice(
      { ...baseInput, retention_rate: 5 },
      'user-1',
      'J-00000000-0',
      10
    );
    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ retention_rate: 5 }),
      'user-1',
      'J-00000000-0',
      expect.objectContaining({
        subtotal: 200,
        taxRate: 10,
        taxAmount: 20,
        retentionAmount: 10,
        total: 210,
      })
    );
  });

  it('devuelve error controlado si la tasa de IVA o retención es inválida', async () => {
    const { service, repo } = buildService();
    const result = await service.createInvoice(
      { ...baseInput, tax_rate: 120 },
      'user-1',
      'J-00000000-0',
      16
    );
    expect(result.error).toMatch(/IVA/i);
    expect(repo.create).not.toHaveBeenCalled();
  });
});

describe('createInvoiceController con tax_rate del consultorio', () => {
  it('toma la tasa de IVA activa del consultorio y la pasa al servicio', async () => {
    const createInvoice = jest.fn().mockResolvedValue({ invoice: { id: 'inv-1' } });
    const req: any = {
      user: { id: 'user-1' },
      body: {
        patient_id: 'patient-1',
        customer_name: 'Juan Pérez',
        items: [{ description: 'Consulta', quantity: 1, unit_price: 100 }],
        retention_rate: 3,
      },
      app: {
        locals: {
          invoiceService: { createInvoice },
          clinicService: { getActiveConfig: jest.fn().mockResolvedValue({ config: { tax_rate: 9 } }) },
        },
      },
    };
    const res: any = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    await createInvoiceController(req, res);

    expect(createInvoice).toHaveBeenCalledWith(
      expect.objectContaining({ retention_rate: 3 }),
      'user-1',
      undefined,
      9
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

describe('precios con IVA incluido (servicios médicos)', () => {
  it('desglosa el IVA cuando el servicio incluye IVA en el precio', () => {
    const result = calculateInvoiceTaxes({
      items: [{ description: 'Consulta', quantity: 1, unit_price: 116, includes_iva: true }],
      defaultTaxRate: 16,
    });
    expect(result.subtotal).toBe(100);
    expect(result.taxAmount).toBe(16);
    expect(result.total).toBe(116);
    expect(result.itemLines).toEqual([{ lineTotal: 100, taxRate: 16, taxAmount: 16 }]);
  });

  it('mezcla servicios con IVA incluido y conceptos sin incluir', () => {
    const result = calculateInvoiceTaxes({
      items: [
        { description: 'Servicio con IVA incluido', quantity: 2, unit_price: 58, includes_iva: true },
        { description: 'Concepto sin IVA incluido', quantity: 1, unit_price: 50, includes_iva: false },
      ],
      defaultTaxRate: 16,
      retentionRate: 3,
    });
    expect(result.subtotal).toBe(150);
    expect(result.taxAmount).toBe(24);
    expect(result.retentionAmount).toBe(4.5);
    expect(result.total).toBe(169.5);
  });
});
