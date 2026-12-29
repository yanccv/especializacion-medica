import api from './api';
import { Invoice, InvoicePayment } from '@/types';

export interface RecordPaymentOptions {
  currency?: 'VES' | 'USD' | 'COP';
  notes?: string;
  exchange_rate?: number;
  paid_at?: string;
}

export interface CreatePaymentData extends RecordPaymentOptions {
  amount: number;
  method: string;
  reference?: string;
}

export interface InvoiceFilters {
  patient_id?: string;
  status?: string;
  currency?: 'VES' | 'USD' | 'COP';
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface InvoiceListResponse {
  invoices: Invoice[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreateInvoiceData {
  appointment_id?: string;
  consultation_id?: string;
  patient_id: string;
  rif_customer?: string;
  customer_name: string;
  customer_address?: string;
  due_date?: string;
  items: Array<{
    medical_service_id?: string | null;
    description?: string;
    quantity: number;
    unit_price: number;
    tax_rate?: number;
    includes_iva?: boolean;
  }>;
  tax_rate?: number;
  retention_rate?: number;
  retention_amount?: number;
  payment_method?: string;
  currency?: 'VES' | 'USD' | 'COP';
}

export const invoicesService = {
  async list(filters: InvoiceFilters = {}): Promise<InvoiceListResponse> {
    const response = await api.get('/invoices', { params: filters });
    const { data, meta } = response.data;
    return {
      invoices: data ?? [],
      total: meta?.total ?? (data?.length ?? 0),
      limit: meta?.limit ?? 50,
      offset: meta?.offset ?? 0,
    };
  },

  async getById(id: string): Promise<Invoice> {
    const response = await api.get(`/invoices/${id}`);
    return response.data.data;
  },

  async getByNumber(invoiceNumber: string): Promise<Invoice> {
    const response = await api.get(`/invoices/number/${invoiceNumber}`);
    return response.data.data;
  },

  async downloadPdf(id: string): Promise<Blob> {
    const response = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    return response.data;
  },

  async create(data: CreateInvoiceData): Promise<Invoice> {
    const response = await api.post('/invoices', data);
    return response.data.data;
  },

  async update(id: string, data: any): Promise<Invoice> {
    const response = await api.put(`/invoices/${id}`, data);
    return response.data.data;
  },

  async annul(id: string, reason: string): Promise<void> {
    await api.post(`/invoices/${id}/annul`, { reason });
  },

  async authorizeSeniat(id: string, authorizationNumber: string, controlCode: string, authorizedAt?: string): Promise<Invoice> {
    const response = await api.post(`/invoices/${id}/authorize-seniat`, {
      authorization_number: authorizationNumber,
      control_code: controlCode,
      authorized_at: authorizedAt,
    });
    return response.data.data;
  },

  async recordPayment(
    id: string,
    amount: number,
    method: string,
    reference?: string,
    options: RecordPaymentOptions = {}
  ): Promise<Invoice> {
    const response = await api.post(`/invoices/${id}/payment`, {
      amount,
      method,
      reference,
      ...options,
    });
    return response.data.data;
  },

  async getPayments(id: string): Promise<InvoicePayment[]> {
    const response = await api.get(`/invoices/${id}/payments`);
    return response.data.data;
  },
};