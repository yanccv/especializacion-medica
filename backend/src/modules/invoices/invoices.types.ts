import type { InvoiceDisplayAmount } from './invoice-currency-conversion';

/**
 * Tipos e interfaces del módulo Invoices (Facturación)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para el dominio de facturación.
 */

export type InvoiceStatus =
  | 'draft'
  | 'sent_to_seniat'
  | 'authorized'
  | 'partial'
  | 'annulled'
  | 'paid';

export type PaymentMethod =
  | 'cash'
  | 'transfer'
  | 'mobile_payment'
  | 'pos'
  | 'usd_cash';

export type TaxType = 'VAT' | 'ISLR_WITHHOLDING';

export interface InvoicePayment {
  id: string;
  invoice_id: string;
  amount: number;
  currency: 'VES' | 'USD' | 'COP';
  method: PaymentMethod;
  exchange_rate: number;
  amount_in_invoice_currency: number;
  reference?: string;
  notes?: string;
  paid_at: Date;
  created_at: Date;
}

export interface RecordPaymentInput {
  amount: unknown;
  method: unknown;
  currency?: unknown;
  reference?: unknown;
  notes?: unknown;
  exchange_rate?: unknown;
  paid_at?: unknown;
}

export interface InvoiceTaxLine {
  id: string;
  invoice_id: string;
  tax_type: TaxType;
  rate: number;
  base_amount: number;
  amount: number;
  created_at: Date;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  medical_service_id?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  tax_rate: number;
  tax_amount: number;
  created_at: Date;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  series_id?: string;
  appointment_id?: string;
  consultation_id?: string;
  patient_id: string;
  user_id: string;
  rif_issuer: string;
  rif_customer?: string;
  customer_name: string;
  customer_address?: string;
  issue_date: Date;
  due_date?: Date;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  retention_amount: number;
  total: number;
  currency: 'VES' | 'USD' | 'COP';
  exchange_rate?: number;
  payment_method?: PaymentMethod;
  status: InvoiceStatus;
  seniat_authorization_number?: string;
  seniat_control_code?: string;
  seniat_authorized_at?: Date;
  pdf_url?: string;
  xml_url?: string;
  qr_data?: string;
  annulled_at?: Date;
  annulled_reason?: string;
  items: InvoiceItem[];
  tax_lines: InvoiceTaxLine[];
  payments?: InvoicePayment[];
  /** Montos totales convertidos a las monedas configuradas para la factura física */
  display_amounts?: InvoiceDisplayAmount[];
  /** Suma de pagos convertidos a la moneda de la factura */
  paid_amount?: number;
  balance_due?: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateInvoiceInput {
  appointment_id?: string;
  consultation_id?: string;
  patient_id: string;
  rif_customer?: string;
  customer_name: string;
  customer_address?: string;
  due_date?: string | Date;
  items: Array<{
    medical_service_id?: string | null;
    /** Opcional para servicios médicos: el controlador resuelve el nombre del catálogo */
    description?: string;
    quantity: number;
    unit_price: number;
    tax_rate?: number;
    /** TRUE si el precio unitario ya incluye IVA */
    includes_iva?: boolean;
  }>;
  /** Override de la tasa de IVA del consultorio para esta factura */
  tax_rate?: number;
  /** Porcentaje de retención ISLR aplicado sobre el subtotal */
  retention_rate?: number;
  /** Monto de retención ISLR explícito (tiene prioridad sobre retention_rate) */
  retention_amount?: number;
  payment_method?: PaymentMethod;
  currency?: 'VES' | 'USD' | 'COP';
}

export interface UpdateInvoiceInput {
  rif_customer?: string;
  customer_name?: string;
  customer_address?: string;
  due_date?: string | Date;
  payment_method?: PaymentMethod;
  status?: InvoiceStatus;
  annulled_reason?: string;
}

export interface InvoiceFilters {
  patient_id?: string;
  user_id?: string;
  status?: InvoiceStatus;
  currency?: 'VES' | 'USD' | 'COP';
  date_from?: string | Date;
  date_to?: string | Date;
  limit?: number;
  offset?: number;
}

export interface InvoiceListResult {
  invoices: Invoice[];
  total: number;
  limit: number;
  offset: number;
}

export interface InvoiceResult {
  invoice: Invoice | null;
  error?: string;
  payment?: InvoicePayment;
}