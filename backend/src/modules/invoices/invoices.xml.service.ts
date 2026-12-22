/**
 * Servicio de construcción de XML de factura electrónica (Task 4.2)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio SRP: valida y delega la construcción del documento al builder puro.
 * Principio DIP: el controlador depende de este servicio inyectado.
 */

import type { Invoice } from './invoices.types';
import { buildInvoiceXml, InvoiceXmlIssuerInfo, InvoiceXmlOptions } from './invoices.xml';

export interface InvoiceXmlResult {
  xml?: string;
  error?: string;
}

export interface IInvoiceXmlService {
  generate(invoice: Invoice, issuer?: InvoiceXmlIssuerInfo, options?: InvoiceXmlOptions): InvoiceXmlResult;
}

export class InvoiceXmlService implements IInvoiceXmlService {
  generate(
    invoice: Invoice,
    issuer?: InvoiceXmlIssuerInfo,
    options: InvoiceXmlOptions = {}
  ): InvoiceXmlResult {
    try {
      return { xml: buildInvoiceXml(invoice, issuer, options) };
    } catch (error: any) {
      return { xml: undefined, error: error?.message || 'No se pudo generar el XML de la factura' };
    }
  }
}
