import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from './api';
import { invoicesService } from './invoices.service';

vi.mock('./api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

describe('invoicesService.downloadPdf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('solicita el PDF con responseType blob y devuelve el archivo', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    vi.mocked(api.get).mockResolvedValue({ data: blob } as any);

    const result = await invoicesService.downloadPdf('invoice-1');

    expect(api.get).toHaveBeenCalledWith('/invoices/invoice-1/pdf', { responseType: 'blob' });
    expect(result).toBe(blob);
  });
});

describe('invoicesService.create', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envía los datos de la nueva factura y devuelve la factura creada', async () => {
    const created = { id: 'invoice-1', invoice_number: 'A-00000003', status: 'draft' };
    vi.mocked(api.post).mockResolvedValue({ data: { success: true, data: created } } as any);

    const payload = {
      patient_id: 'pat-1',
      customer_name: 'Juan Pérez',
      currency: 'VES' as const,
      items: [{ description: 'Consulta médica', quantity: 1, unit_price: 100 }],
    };
    const result = await invoicesService.create(payload);

    expect(api.post).toHaveBeenCalledWith('/invoices', payload);
    expect(result).toBe(created);
  });
});

describe('invoicesService.recordPayment y getPayments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envía el pago multi-método con moneda, referencia, notas y tasa de cambio', async () => {
    const invoice = { id: 'invoice-1', status: 'partial', paid_amount: 50 };
    vi.mocked(api.post).mockResolvedValue({ data: { success: true, data: invoice } } as any);

    const result = await invoicesService.recordPayment('invoice-1', 10, 'usd_cash', 'REF-1', {
      currency: 'USD',
      notes: 'Pago en divisas',
      exchange_rate: 45.5,
    });

    expect(api.post).toHaveBeenCalledWith('/invoices/invoice-1/payment', {
      amount: 10,
      method: 'usd_cash',
      reference: 'REF-1',
      currency: 'USD',
      notes: 'Pago en divisas',
      exchange_rate: 45.5,
    });
    expect(result).toBe(invoice);
  });

  it('obtiene el historial de pagos de una factura', async () => {
    const payments = [{ id: 'pay-1', method: 'cash', amount: 50 }];
    vi.mocked(api.get).mockResolvedValue({ data: { success: true, data: payments } } as any);

    const result = await invoicesService.getPayments('invoice-1');

    expect(api.get).toHaveBeenCalledWith('/invoices/invoice-1/payments');
    expect(result).toBe(payments);
  });
});
