/**
 * Interfaz del repositorio de facturas
 * 
 * Principio DIP: Los servicios dependen de esta abstracción.
 * Principio ISP: Solo expone métodos del dominio de facturación.
 * Principio LSP: Cualquier implementación es sustituible.
 */

import {
  Invoice,
  CreateInvoiceInput,
  UpdateInvoiceInput,
  InvoiceFilters,
  InvoiceListResult,
  InvoiceItem,
  InvoiceTaxLine,
} from './invoices.types';

export interface IInvoiceRepository {
  findById(id: string): Promise<Invoice | null>;
  findByNumber(invoice_number: string): Promise<Invoice | null>;
  create(input: CreateInvoiceInput, userId: string, clinicRif: string): Promise<Invoice>;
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
    authorizedAt: Date
  ): Promise<void>;
}