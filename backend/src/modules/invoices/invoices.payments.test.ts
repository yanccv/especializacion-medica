/**
 * Pruebas TDD de la orquestación de pagos multi-método (Task 4.7)
 */

import { InvoiceService } from './invoices.service';
import { getInvoicePaymentsController, recordPaymentController } from './invoices.controller';
import type { Invoice, InvoicePayment } from './invoices.types';

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 'inv-1',
    invoice_number: 'A-00000001',
    patient_id: 'pat-1',
    user_id: 'usr-1',
    rif_issuer: 'J-00000000-0',
    customer_name: 'Juan Pérez',
    issue_date: new Date(),
    subtotal: 100,
    tax_rate: 16,
    tax_amount: 16,
    retention_amount: 0,
    total: 116,
    currency: 'VES',
    status: 'authorized',
    items: [],
    tax_lines: [],
    payments: [],
    paid_amount: 0,
    balance_due: 116,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

function makePayment(overrides: Partial<InvoicePayment> = {}): InvoicePayment {
  return {
    id: 'pay-1',
    invoice_id: 'inv-1',
    amount: 50,
    currency: 'VES',
    method: 'cash',
    exchange_rate: 1,
    amount_in_invoice_currency: 50,
    paid_at: new Date(),
    created_at: new Date(),
    ...overrides,
  };
}

describe('InvoiceService.recordPayment', () => {
  function buildService(invoice: Invoice = makeInvoice(), payments: InvoicePayment[] = []) {
    const repo: any = {
      findById: jest.fn().mockResolvedValue(invoice),
      findPayments: jest.fn().mockResolvedValue(payments),
      recordPayment: jest.fn().mockImplementation(async (_id, normalized) => ({
        payment: makePayment({
          amount: normalized.amount,
          currency: normalized.currency,
          method: normalized.method,
          exchange_rate: normalized.exchange_rate,
          amount_in_invoice_currency: normalized.amount_in_invoice_currency,
          reference: normalized.reference,
          notes: normalized.notes,
        }),
        invoice: makeInvoice({ status: 'partial', paid_amount: normalized.amount_in_invoice_currency }),
      })),
    };
    return { service: new InvoiceService(repo), repo };
  }

  it('registra un pago parcial y delega la persistencia al repositorio', async () => {
    const { service, repo } = buildService();
    const result = await service.recordPayment('inv-1', 50, 'mobile_payment', 'REF-42', {
      notes: 'Pago móvil',
    });

    expect(result.error).toBeUndefined();
    expect(result.payment?.method).toBe('mobile_payment');
    expect(result.payment?.reference).toBe('REF-42');
    expect(result.payment?.notes).toBe('Pago móvil');
    expect(repo.recordPayment).toHaveBeenCalledWith(
      'inv-1',
      expect.objectContaining({ amount: 50, amount_in_invoice_currency: 50, method: 'mobile_payment' })
    );
  });

  it('rechaza pagos que exceden el saldo pendiente', async () => {
    const { service, repo } = buildService(makeInvoice(), [makePayment({ amount_in_invoice_currency: 100 })]);
    const result = await service.recordPayment('inv-1', 20, 'cash');
    expect(result.error).toMatch(/excede/i);
    expect(repo.recordPayment).not.toHaveBeenCalled();
  });

  it('rechaza pagos sobre facturas anuladas o ya pagadas', async () => {
    const { service: annulledService } = buildService(makeInvoice({ status: 'annulled' }));
    expect((await annulledService.recordPayment('inv-1', 20, 'cash')).error).toMatch(/anulada/i);

    const { service: paidService } = buildService(makeInvoice({ status: 'paid' }));
    expect((await paidService.recordPayment('inv-1', 20, 'cash')).error).toMatch(/ya está pagada/i);
  });

  it('convierte pagos en USD a la moneda de la factura y valida el saldo', async () => {
    const { service, repo } = buildService(makeInvoice({ total: 460, currency: 'VES' }));
    const result = await service.recordPayment('inv-1', 10, 'usd_cash', undefined, {
      currency: 'USD',
      exchange_rate: 45.5,
    });
    expect(result.error).toBeUndefined();
    expect(result.payment?.amount_in_invoice_currency).toBe(455);
    expect(repo.recordPayment).toHaveBeenCalledWith(
      'inv-1',
      expect.objectContaining({ currency: 'USD', amount_in_invoice_currency: 455 })
    );
  });

  it('devuelve error controlado por datos inválidos sin tocar el repositorio', async () => {
    const { service, repo } = buildService();
    const result = await service.recordPayment('inv-1', -10, 'cash');
    expect(result.error).toMatch(/mayor a cero/i);
    expect(repo.recordPayment).not.toHaveBeenCalled();
  });
});

describe('recordPaymentController y getInvoicePaymentsController', () => {
  it('extrae los campos multi-método y responde 201 con el pago', async () => {
    const payment = makePayment({ amount: 25, method: 'transfer', reference: 'TRX-9' });
    const invoice = makeInvoice({ status: 'partial', paid_amount: 25, balance_due: 91 });
    const recordPayment = jest.fn().mockResolvedValue({ invoice, payment });
    const req: any = {
      params: { id: 'inv-1' },
      body: {
        amount: 25,
        method: 'transfer',
        reference: 'TRX-9',
        currency: 'VES',
        notes: 'Transferencia bancaria',
      },
      app: { locals: { invoiceService: { recordPayment } } },
    };
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await recordPaymentController(req, res);

    expect(recordPayment).toHaveBeenCalledWith('inv-1', 25, 'transfer', 'TRX-9', {
      currency: 'VES',
      notes: 'Transferencia bancaria',
      exchange_rate: undefined,
      paid_at: undefined,
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: expect.objectContaining({ id: invoice.id, balance_due: 91 }),
      payment,
    }));
  });

  it('devuelve 400 si el servicio reporta error de validación', async () => {
    const req: any = {
      params: { id: 'inv-1' },
      body: { amount: 5, method: 'cash' },
      app: { locals: { invoiceService: { recordPayment: jest.fn().mockResolvedValue({ invoice: null, error: 'No se puede pagar' }) } } },
    };
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await recordPaymentController(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('lista los pagos registrados de una factura', async () => {
    const payments = [makePayment()];
    const getInvoicePayments = jest.fn().mockResolvedValue({ payments });
    const req: any = {
      params: { id: 'inv-1' },
      app: { locals: { invoiceService: { getInvoicePayments } } },
    };
    const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await getInvoicePaymentsController(req, res);
    expect(getInvoicePayments).toHaveBeenCalledWith('inv-1');
    expect(res.json).toHaveBeenCalledWith({ success: true, data: payments });
  });
});
