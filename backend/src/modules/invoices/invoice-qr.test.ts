/**
 * Pruebas del QR de verificación de facturas SENIAT (Task 4.5) — TDD
 */

import { buildInvoiceQrData, generateInvoiceQrPng } from './invoice-qr';
import { getInvoiceQrController } from './invoices.controller';
import type { Invoice } from './invoices.types';

const invoice: Invoice = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  invoice_number: 'A-00000001',
  patient_id: 'patient-1',
  user_id: 'user-1',
  rif_issuer: 'J-00000000-0',
  rif_customer: 'V-12345678',
  customer_name: 'Juan Pérez',
  issue_date: new Date('2026-12-23T14:00:00Z'),
  subtotal: 100,
  tax_rate: 16,
  tax_amount: 16,
  retention_amount: 0,
  total: 116,
  currency: 'VES',
  status: 'authorized',
  seniat_authorization_number: '00-987654',
  seniat_control_code: 'AB-12-34',
  seniat_authorized_at: new Date('2026-12-23T14:05:00Z'),
  items: [],
  tax_lines: [],
  created_at: new Date('2026-12-23T14:00:00Z'),
  updated_at: new Date('2026-12-23T14:05:00Z'),
};

describe('buildInvoiceQrData', () => {
  it('construye un payload verificable con autorización y código de control', () => {
    const data = buildInvoiceQrData(invoice);
    expect(data).toContain('SENIAT-FE');
    expect(data).toContain('NUMERO=A-00000001');
    expect(data).toContain('RIF=J-00000000-0');
    expect(data).toContain('AUTORIZACION=00-987654');
    expect(data).toContain('CODIGO_CONTROL=AB-12-34');
    expect(data).toContain('TOTAL=116.00');
    expect(data).toContain('MONEDA=VES');
  });

  it('es determinista para la misma factura', () => {
    expect(buildInvoiceQrData(invoice)).toBe(buildInvoiceQrData(invoice));
  });

  it('prefiere qr_data almacenado en la factura', () => {
    expect(buildInvoiceQrData({ ...invoice, qr_data: 'https://seniat.gob.ve/verificar/XYZ' }))
      .toBe('https://seniat.gob.ve/verificar/XYZ');
  });

  it('genera URL de verificación cuando se configura verifyUrl', () => {
    const data = buildInvoiceQrData(invoice, { verifyUrl: 'https://facturas.medical-system.ve/verificar' });
    const url = new URL(data);
    expect(url.origin).toBe('https://facturas.medical-system.ve');
    expect(url.searchParams.get('numero')).toBe('A-00000001');
    expect(url.searchParams.get('autorizacion')).toBe('00-987654');
    expect(url.searchParams.get('codigo_control')).toBe('AB-12-34');
  });

  it('marca facturas sin autorización como pendientes', () => {
    const data = buildInvoiceQrData({ ...invoice, status: 'draft', seniat_authorization_number: undefined, seniat_control_code: undefined });
    expect(data).toContain('ESTATUS=SIN_AUTORIZACION');
    expect(data).not.toContain('AUTORIZACION=');
  });
});

describe('generateInvoiceQrPng', () => {
  it('genera una imagen PNG válida a partir del payload', async () => {
    const png = await generateInvoiceQrPng(buildInvoiceQrData(invoice));
    expect(Buffer.isBuffer(png)).toBe(true);
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.length).toBeGreaterThan(200);
  });

  it('rechaza payload vacío', async () => {
    await expect(generateInvoiceQrPng('   ')).rejects.toMatchObject({
      message: expect.stringMatching(/QR|verificaci/i),
    });
  });
});

describe('getInvoiceQrController', () => {
  function buildRes() {
    return {
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      send: jest.fn(),
      json: jest.fn(),
    };
  }

  function buildReq(invoiceResult: any) {
    return {
      params: { id: invoice.id },
      app: { locals: { invoiceService: { getInvoiceById: jest.fn().mockResolvedValue(invoiceResult) } } },
    };
  }

  it('responde 200 con image/png para factura autorizada', async () => {
    const res = buildRes();
    await getInvoiceQrController(buildReq({ invoice }) as any, res as any);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'image/png');
    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.send.mock.calls[0][0];
    expect(Buffer.isBuffer(body)).toBe(true);
    expect(body.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  it('responde 400 si la factura no está autorizada', async () => {
    const res = buildRes();
    await getInvoiceQrController(buildReq({ invoice: { ...invoice, status: 'draft', seniat_control_code: undefined } }) as any, res as any);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.stringMatching(/autorizada/i) }));
  });

  it('responde 404 si la factura no existe', async () => {
    const res = buildRes();
    await getInvoiceQrController(buildReq({ invoice: null, error: 'Factura no encontrada' }) as any, res as any);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
