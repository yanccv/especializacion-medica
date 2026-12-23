/**
 * Pruebas del servicio de envío al SENIAT (Task 4.4) — TDD
 */

import { SeniatSubmissionService } from './seniat-submission.service';
import { IInvoiceXmlService } from './invoices.xml.service';
import { IInvoiceXmlSignatureService } from './invoices.xml-signature.service';
import { ISeniatClient } from './seniat.client';
import type { Invoice } from './invoices.types';

const invoiceId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function buildInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: invoiceId,
    invoice_number: 'A-00000001',
    patient_id: 'patient-1',
    user_id: 'user-1',
    rif_issuer: 'J-00000000-0',
    customer_name: 'Juan Pérez',
    issue_date: new Date('2026-12-23T10:00:00Z'),
    subtotal: 100,
    tax_rate: 16,
    tax_amount: 16,
    retention_amount: 0,
    total: 116,
    currency: 'VES',
    status: 'draft',
    items: [],
    tax_lines: [],
    created_at: new Date('2026-12-23T10:00:00Z'),
    updated_at: new Date('2026-12-23T10:00:00Z'),
    ...overrides,
  };
}

describe('SeniatSubmissionService', () => {
  let invoiceService: any;
  let xmlService: jest.Mocked<IInvoiceXmlService>;
  let signatureService: jest.Mocked<IInvoiceXmlSignatureService>;
  let client: jest.Mocked<ISeniatClient>;
  let service: SeniatSubmissionService;

  beforeEach(() => {
    invoiceService = {
      getInvoiceById: jest.fn().mockResolvedValue({ invoice: buildInvoice() }),
      authorizeWithSeniat: jest.fn().mockResolvedValue({ invoice: buildInvoice({ status: 'authorized' }) }),
    };
    xmlService = { generate: jest.fn().mockReturnValue({ xml: '<FacturaElectronica/>' }) };
    signatureService = { sign: jest.fn().mockReturnValue({ signedXml: '<FacturaElectronica><Signature/></FacturaElectronica>' }) };
    client = { submit: jest.fn().mockResolvedValue({
      approved: true,
      authorizationNumber: 'AUT-1',
      controlCode: 'CC-1',
      authorizedAt: new Date('2026-12-23T10:00:00Z'),
      rawResponse: '<Respuesta>AUTORIZADA</Respuesta>',
    }) };
    service = new SeniatSubmissionService(invoiceService, xmlService, signatureService, client);
  });

  it('registra el log de aceptación con XML de solicitud y respuesta', async () => {
    const logSubmission = jest.fn().mockResolvedValue(undefined);
    service = new SeniatSubmissionService(invoiceService, xmlService, signatureService, client, logSubmission);

    await service.submit(invoiceId);

    expect(logSubmission).toHaveBeenCalledWith(
      expect.objectContaining({
        invoiceId,
        requestXml: '<FacturaElectronica><Signature/></FacturaElectronica>',
        responseStatus: 'accepted',
        authorizationNumber: 'AUT-1',
        controlCode: 'CC-1',
      })
    );
  });

  it('registra el log de rechazo y marca el error como externo', async () => {
    const logSubmission = jest.fn().mockResolvedValue(undefined);
    client.submit.mockResolvedValue({
      approved: false,
      error: 'RIF inválido',
      errorType: 'rejected',
      rawResponse: '<Error>RIF</Error>',
    });
    service = new SeniatSubmissionService(invoiceService, xmlService, signatureService, client, logSubmission);

    const result = await service.submit(invoiceId);

    expect(result.external).toBe(true);
    expect(logSubmission).toHaveBeenCalledWith(
      expect.objectContaining({
        invoiceId,
        responseStatus: 'rejected',
        responseXml: '<Error>RIF</Error>',
        errorMessage: 'RIF inválido',
      })
    );
  });

  it('genera, firma, envía y autoriza la factura ante el SENIAT', async () => {
    const result = await service.submit(invoiceId);
    expect(result.error).toBeUndefined();
    expect(result.success).toBe(true);
    expect(xmlService.generate).toHaveBeenCalled();
    expect(signatureService.sign).toHaveBeenCalledWith('<FacturaElectronica/>');
    expect(client.submit).toHaveBeenCalledWith(
      '<FacturaElectronica><Signature/></FacturaElectronica>',
      expect.objectContaining({ invoiceNumber: 'A-00000001' })
    );
    expect(invoiceService.authorizeWithSeniat).toHaveBeenCalledWith(
      invoiceId, 'AUT-1', 'CC-1', new Date('2026-12-23T10:00:00Z')
    );
    expect(result.invoice?.status).toBe('authorized');
  });

  it('rechaza ID inválido', async () => {
    const result = await service.submit('bad-id');
    expect(result.error).toMatch(/inválido/i);
    expect(client.submit).not.toHaveBeenCalled();
  });

  it('rechaza factura no encontrada', async () => {
    invoiceService.getInvoiceById.mockResolvedValue({ invoice: null, error: 'Factura no encontrada' });
    const result = await service.submit(invoiceId);
    expect(result.error).toMatch(/no encontrada/i);
    expect(client.submit).not.toHaveBeenCalled();
  });

  it('evita reenviar facturas ya autorizadas o anuladas', async () => {
    invoiceService.getInvoiceById.mockResolvedValue({ invoice: buildInvoice({ status: 'authorized' }) });
    const result = await service.submit(invoiceId);
    expect(result.error).toMatch(/ya está autorizada/i);
    expect(client.submit).not.toHaveBeenCalled();

    invoiceService.getInvoiceById.mockResolvedValue({ invoice: buildInvoice({ status: 'annulled' }) });
    const result2 = await service.submit(invoiceId);
    expect(result2.error).toMatch(/anulada/i);
    expect(client.submit).not.toHaveBeenCalled();
  });

  it('propaga error de firma sin enviar al SENIAT', async () => {
    signatureService.sign.mockReturnValue({ error: 'No hay clave privada' });
    const result = await service.submit(invoiceId);
    expect(result.error).toMatch(/clave privada/i);
    expect(client.submit).not.toHaveBeenCalled();
  });

  it('devuelve error de rechazo del SENIAT sin autorizar factura', async () => {
    client.submit.mockResolvedValue({ approved: false, error: 'RIF inválido', rawResponse: '<Error/>' });
    const result = await service.submit(invoiceId);
    expect(result.success).toBe(false);
    expect(result.external).toBe(true);
    expect(result.error).toMatch(/RIF inválido/i);
    expect(invoiceService.authorizeWithSeniat).not.toHaveBeenCalled();
  });

  it('registra log de error de comunicación y marca error externo', async () => {
    const logSubmission = jest.fn().mockResolvedValue(undefined);
    client.submit.mockResolvedValue({ approved: false, error: 'ETIMEDOUT' });
    service = new SeniatSubmissionService(invoiceService, xmlService, signatureService, client, logSubmission);

    const result = await service.submit(invoiceId);

    expect(result.external).toBe(true);
    expect(logSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ responseStatus: 'error', errorMessage: 'ETIMEDOUT' })
    );
  });
});
