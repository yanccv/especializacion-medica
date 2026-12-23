/**
 * Servicio de envío de factura al SENIAT y recepción de autorización (Task 4.4)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: orquesta construcción, firma, envío, log y registración.
 * Principio DIP: depende de abstracciones (IInvoiceXmlService,
 * IInvoiceXmlSignatureService, ISeniatClient, SeniatSubmissionLogger).
 */

import type { Invoice } from './invoices.types';
import type { IInvoiceXmlService } from './invoices.xml.service';
import type { IInvoiceXmlSignatureService } from './invoices.xml-signature.service';
import type { ISeniatClient, SeniatSubmissionResult } from './seniat.client';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface SeniatSubmissionServiceDeps {
  getInvoiceById(id: string): Promise<{ invoice: Invoice | null; error?: string }>;
  authorizeWithSeniat(
    id: string,
    authorizationNumber: string,
    controlCode: string,
    authorizedAt: Date
  ): Promise<{ invoice: Invoice | null; error?: string }>;
}

export interface SeniatSubmissionLogEntry {
  invoiceId: string;
  requestXml?: string;
  responseXml?: string;
  statusCode?: number;
  responseStatus: 'accepted' | 'rejected' | 'error';
  authorizationNumber?: string;
  controlCode?: string;
  errorMessage?: string;
  authorizedAt?: Date;
}

export type SeniatSubmissionLogger = (entry: SeniatSubmissionLogEntry) => Promise<void>;

export interface SeniatSubmissionOutcome {
  success: boolean;
  /** true cuando el fallo proviene del web service del SENIAT (rechazo o comunicación) */
  external?: boolean;
  invoice?: Invoice | null;
  authorization?: SeniatSubmissionResult;
  signedXml?: string;
  error?: string;
}

export class SeniatSubmissionService {
  constructor(
    private readonly invoiceService: SeniatSubmissionServiceDeps,
    private readonly xmlService: IInvoiceXmlService,
    private readonly signatureService: IInvoiceXmlSignatureService,
    private readonly seniatClient: ISeniatClient,
    private readonly logSubmission?: SeniatSubmissionLogger
  ) {}

  private async recordLog(entry: SeniatSubmissionLogEntry): Promise<void> {
    if (!this.logSubmission) return;
    try {
      await this.logSubmission(entry);
    } catch (error: any) {
      console.warn(`No se pudo registrar el log de autorización SENIAT: ${error?.message || 'desconocido'}`);
    }
  }

  async submit(
    invoiceId: string,
    issuer?: any,
    options?: { establishmentCode?: string; pointOfSale?: string }
  ): Promise<SeniatSubmissionOutcome> {
    const id = (invoiceId || '').trim();
    if (!UUID_REGEX.test(id)) {
      return { success: false, error: 'ID de factura inválido' };
    }

    const invoiceResult = await this.invoiceService.getInvoiceById(id);
    if (invoiceResult.error || !invoiceResult.invoice) {
      return { success: false, error: invoiceResult.error || 'Factura no encontrada' };
    }
    const invoice = invoiceResult.invoice;
    if (invoice.status === 'authorized') {
      return { success: false, error: 'La factura ya está autorizada por SENIAT' };
    }
    if (invoice.status === 'annulled') {
      return { success: false, error: 'No se puede enviar una factura anulada' };
    }

    const xmlResult = this.xmlService.generate(invoice, issuer, options);
    if (xmlResult.error || !xmlResult.xml) {
      return { success: false, error: xmlResult.error || 'No se pudo generar el XML' };
    }

    const signed = this.signatureService.sign(xmlResult.xml);
    if (signed.error || !signed.signedXml) {
      return { success: false, error: signed.error || 'No se pudo firmar el XML' };
    }

    const response = await this.seniatClient.submit(signed.signedXml, {
      invoiceNumber: invoice.invoice_number,
      rifIssuer: issuer?.rif || invoice.rif_issuer,
    });

    if (!response.approved) {
      await this.recordLog({
        invoiceId: id,
        requestXml: signed.signedXml,
        responseXml: response.rawResponse,
        statusCode: response.statusCode,
        responseStatus: response.errorType === 'rejected' ? 'rejected' : 'error',
        errorMessage: response.error,
      });
      return {
        success: false,
        external: true,
        authorization: response,
        error: response.error || 'SENIAT rechazó la factura',
      };
    }

    const authorizedAt = response.authorizedAt || new Date();
    const authorized = await this.invoiceService.authorizeWithSeniat(
      id,
      response.authorizationNumber!,
      response.controlCode!,
      authorizedAt
    );
    if (authorized.error || !authorized.invoice) {
      await this.recordLog({
        invoiceId: id,
        requestXml: signed.signedXml,
        responseXml: response.rawResponse,
        statusCode: response.statusCode,
        responseStatus: 'error',
        authorizationNumber: response.authorizationNumber,
        controlCode: response.controlCode,
        errorMessage: authorized.error || 'No se pudo registrar la autorización',
      });
      return { success: false, error: authorized.error || 'No se pudo registrar la autorización', authorization: response };
    }

    await this.recordLog({
      invoiceId: id,
      requestXml: signed.signedXml,
      responseXml: response.rawResponse,
      statusCode: response.statusCode,
      responseStatus: 'accepted',
      authorizationNumber: response.authorizationNumber,
      controlCode: response.controlCode,
      authorizedAt,
    });

    return {
      success: true,
      invoice: authorized.invoice,
      authorization: response,
      signedXml: signed.signedXml,
    };
  }
}
