import api from './api';

export type SeniatLogStatus = 'accepted' | 'rejected' | 'error';

export interface SeniatAuthorizationLog {
  id: string;
  invoice_id: string;
  invoice_number: string;
  request_xml?: string;
  response_xml?: string;
  status_code: number | null;
  response_status: SeniatLogStatus;
  authorization_number: string | null;
  control_code: string | null;
  error_message: string | null;
  requested_at: string;
  authorized_at: string | null;
}

export interface SeniatTraceabilityFilters {
  status?: SeniatLogStatus;
  invoice_id?: string;
  invoice_number?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
}

export interface SeniatTraceabilityResponseMeta {
  total: number;
  limit: number;
  offset: number;
  summary: {
    total: number;
    accepted: number;
    rejected: number;
    error: number;
    success_rate: number;
  };
}

export interface SeniatTraceabilityResponse {
  logs: SeniatAuthorizationLog[];
  meta: SeniatTraceabilityResponseMeta;
}

export const seniatTraceabilityService = {
  async getInvoiceLogs(invoiceId: string): Promise<SeniatAuthorizationLog[]> {
    const response = await api.get(`/invoices/${invoiceId}/seniat-logs`);
    return response.data.data;
  },

  async getAdminLogs(filters: SeniatTraceabilityFilters = {}): Promise<SeniatTraceabilityResponse> {
    const response = await api.get('/admin/seniat-logs', { params: filters });
    return { logs: response.data.data, meta: response.data.meta };
  },

  async getLogDetail(id: string): Promise<SeniatAuthorizationLog> {
    const response = await api.get(`/admin/seniat-logs/${id}`);
    return response.data.data;
  },
};
