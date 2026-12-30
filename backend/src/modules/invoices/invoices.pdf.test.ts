/**
 * Pruebas del PDF de facturas — TDD
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * RED: la generación del PDF aún no existe.
 * GREEN: `generateInvoicePdf` produce un buffer PDF válido y el controlador
 * responde con los encabezados correctos.
 */

import type { Invoice } from './invoices.types';
import { generateInvoicePdf } from './invoices.pdf';
import { getInvoicePdfController } from './invoices.controller';

function buildInvoiceFixture(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 'invoice-1',
    invoice_number: 'A-000001234',
    patient_id: 'patient-1',
    user_id: 'user-1',
    rif_issuer: 'J-00000000-0',
    rif_customer: 'V-12345678',
    customer_name: 'Juan Pérez',
    customer_address: 'Av. Principal, Caracas',
    issue_date: new Date('2026-12-13T10:00:00Z'),
    subtotal: 100,
    tax_rate: 16,
    tax_amount: 16,
    retention_amount: 0,
    total: 116,
    currency: 'VES',
    status: 'draft',
    items: [
      {
        id: 'item-1',
        invoice_id: 'invoice-1',
        description: 'Consulta médica general',
        quantity: 1,
        unit_price: 100,
        line_total: 100,
        tax_rate: 16,
        tax_amount: 16,
        created_at: new Date('2026-12-13T10:00:00Z'),
      },
    ],
    tax_lines: [],
    created_at: new Date('2026-12-13T10:00:00Z'),
    updated_at: new Date('2026-12-13T10:00:00Z'),
    ...overrides,
  };
}

/** Decodifica los tokens hexadecimales de texto emitidos por PDFKit. */
function pdfVisibleText(pdf: Buffer): string {
  return (pdf.toString('latin1').match(/<([0-9A-Fa-f]{2,})>/g) || [])
    .map((token) => Buffer.from(token.slice(1, -1), 'hex').toString('latin1'))
    .join('');
}

describe('generateInvoicePdf', () => {
  it('debería generar un buffer PDF válido', async () => {
    const pdf = await generateInvoicePdf(buildInvoiceFixture());

    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.subarray(-6).toString()).toContain('%%EOF');
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it('debería incluir los datos del emisor cuando se proporcionan', async () => {
    const pdf = await generateInvoicePdf(buildInvoiceFixture(), {
      name: 'Consultorio Médico Especializado',
      rif: 'J-00000000-0',
      address: 'Caracas, Venezuela',
      phone: '+58 212 000 0000',
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('debería generar el PDF de una factura autorizada con código de control', async () => {
    const pdf = await generateInvoicePdf(
      buildInvoiceFixture({
        status: 'authorized',
        seniat_authorization_number: '00-123456',
        seniat_control_code: 'AB-12-34',
      })
    );

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdfVisibleText(pdf)).toContain('00-123456');
    expect(pdfVisibleText(pdf)).toContain('AB-12-34');
    expect(pdfVisibleText(pdf)).toContain('AUTORIZACIÓN SENIAT');
  });

  it('debería incrustar el código QR de verificación en el PDF autorizado', async () => {
    const pdf = await generateInvoicePdf(
      buildInvoiceFixture({
        status: 'authorized',
        seniat_authorization_number: '00-123456',
        seniat_control_code: 'AB-12-34',
        seniat_authorized_at: new Date('2026-12-13T10:05:00Z'),
      })
    );

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.toString('latin1')).toContain('/Subtype /Image');
    expect(pdfVisibleText(pdf)).toContain('00-123456');
    expect(pdfVisibleText(pdf)).toContain('AB-12-34');
    expect(pdfVisibleText(pdf)).toContain('QR de verificación');
  });

  it('no debería incrustar QR en facturas en borrador', async () => {
    const pdf = await generateInvoicePdf(buildInvoiceFixture());
    expect(pdf.toString('latin1')).not.toContain('/Subtype /Image');
  });

  it('debería mostrar el total en las monedas configuradas para la factura física', async () => {
    const pdf = await generateInvoicePdf(buildInvoiceFixture(), {}, {
      displayAmounts: [
        { currency: 'VES', amount: 116, rate: 1, source: 'invoice_currency' },
        { currency: 'USD', amount: 2.58, rate: 1 / 45, source: 'currency_rate' },
      ],
    });

    const text = pdfVisibleText(pdf);
    expect(text).toContain('VES 116,00');
    expect(text).toContain('USD 2,58');
    expect(text).toContain('1 VES = 0,0222 USD');
  });

  it('no inventa equivalencias si no hay tasa para una moneda configurada', async () => {
    const pdf = await generateInvoicePdf(buildInvoiceFixture(), {}, {
      displayAmounts: [
        { currency: 'VES', amount: 116, rate: 1, source: 'invoice_currency' },
        { currency: 'USD', amount: null, rate: null, source: 'currency_rate' },
      ],
    });

    const text = pdfVisibleText(pdf);
    expect(text).toContain('USD: tasa no configurada');
    expect(text).not.toContain('USD 0,00');
  });
});

describe('getInvoicePdfController', () => {
  function buildRes() {
    return {
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
      json: jest.fn(),
    };
  }

  it('debería responder 200 con application/pdf', async () => {
    const invoice = buildInvoiceFixture();
    const req: any = {
      params: { id: invoice.id },
      app: {
        locals: {
          invoiceService: {
            getInvoiceById: jest.fn().mockResolvedValue({ invoice }),
          },
          clinicService: {
            getActiveConfig: jest.fn().mockResolvedValue({ config: null }),
          },
        },
      },
    };
    const res = buildRes();

    await getInvoicePdfController(req, res as any);

    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf'
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'inline; filename="factura-A-000001234.pdf"'
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(Buffer.isBuffer(res.send.mock.calls[0][0])).toBe(true);
  });

  it('debería responder 404 si la factura no existe', async () => {
    const req: any = {
      params: { id: 'no-existe' },
      app: {
        locals: {
          invoiceService: {
            getInvoiceById: jest
              .fn()
              .mockResolvedValue({ invoice: null, error: 'Factura no encontrada' }),
          },
        },
      },
    };
    const res = buildRes();

    await getInvoicePdfController(req, res as any);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Factura no encontrada' });
  });

  it('debería responder 400 si falta el ID', async () => {
    const req: any = { params: {}, app: { locals: {} } };
    const res = buildRes();

    await getInvoicePdfController(req, res as any);

    expect(res.status).toHaveBeenCalledWith(400);
  });
});
