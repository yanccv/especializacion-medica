/**
 * Pruebas TDD de validación de ítems en InvoiceService (servicios médicos)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { InvoiceService } from './invoices.service';

describe('InvoiceService.createInvoice — descripción de ítems', () => {
  function buildService() {
    const repo: any = {
      create: jest.fn().mockImplementation(async (_input, _userId, _rif, calc) => ({
        id: 'inv-1',
        invoice_number: 'A-00000001',
        patient_id: 'pat-1',
        customer_name: 'Juan Pérez',
        user_id: 'user-1',
        rif_issuer: 'J-00000000-0',
        issue_date: new Date(),
        subtotal: calc?.subtotal ?? 100,
        tax_rate: calc?.taxRate ?? 16,
        tax_amount: calc?.taxAmount ?? 16,
        retention_amount: calc?.retentionAmount ?? 0,
        total: calc?.total ?? 116,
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

  it('permite crear una factura con un servicio médico sin descripción (el nombre se resuelve en el controlador)', async () => {
    const { service, repo } = buildService();
    const result = await service.createInvoice(
      {
        patient_id: 'pat-1',
        customer_name: 'Juan Pérez',
        items: [{ medical_service_id: 'service-1', quantity: 1, unit_price: 116 } as any],
      },
      'user-1',
      'J-00000000-0',
      16
    );
    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalled();
  });

  it('resuelve el nombre del servicio médico cuando no se envía descripción', async () => {
    const { repo } = buildService();
    const medicalServiceRepo: any = {
      findById: jest.fn().mockResolvedValue({ id: 'service-1', name: 'Consulta de traumatología' }),
    };
    const service = new InvoiceService(repo, medicalServiceRepo);
    const result = await service.createInvoice(
      {
        patient_id: 'pat-1',
        customer_name: 'Juan Pérez',
        items: [{ medical_service_id: 'service-1', quantity: 1, unit_price: 116 }],
      },
      'user-1',
      'J-00000000-0',
      16
    );
    expect(result.error).toBeUndefined();
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [expect.objectContaining({ description: 'Consulta de traumatología' })],
      }),
      'user-1',
      'J-00000000-0',
      expect.anything()
    );
  });

  it('sigue exigiendo descripción para conceptos libres', async () => {
    const { service, repo } = buildService();
    const result = await service.createInvoice(
      {
        patient_id: 'pat-1',
        customer_name: 'Juan Pérez',
        items: [{ description: '  ', quantity: 1, unit_price: 100 }],
      },
      'user-1',
      'J-00000000-0',
      16
    );
    expect(result.error).toMatch(/descripción/i);
    expect(repo.create).not.toHaveBeenCalled();
  });
});
