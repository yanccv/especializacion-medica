/**
 * Interfaz del repositorio de facturas
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de facturación.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  Invoice,
  InvoicePayment,
  CreateInvoiceInput,
  UpdateInvoiceInput,
  InvoiceFilters,
  InvoiceListResult,
} from './invoices.types';
import { NormalizedPaymentInput } from './invoice-payments';

export interface IInvoiceRepository {
  findById(id: string): Promise<Invoice | null>;
  findByNumber(invoice_number: string): Promise<Invoice | null>;
  create(
    input: CreateInvoiceInput,
    userId: string,
    clinicRif: string,
    calculation?: import('./invoices.tax').InvoiceTaxCalculation
  ): Promise<Invoice>;
  update(
    id: string,
    input: UpdateInvoiceInput
  ): Promise<Invoice | null>;
  annul(id: string, reason: string): Promise<boolean>;
  list(filters: InvoiceFilters): Promise<InvoiceListResult>;
  updateSeniatAuthorization(
    id: string,
    authorizationNumber: string,
    controlCode: string,
    authorizedAt: Date,
    qrData?: string
  ): Promise<void>;
  findPayments(invoiceId: string): Promise<InvoicePayment[]>;
  recordPayment(
    invoiceId: string,
    payment: NormalizedPaymentInput
  ): Promise<{ payment: InvoicePayment; invoice: Invoice } | null>;
}