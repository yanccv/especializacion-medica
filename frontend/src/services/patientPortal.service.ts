import axios, { AxiosError, AxiosInstance } from 'axios';

/**
 * Cliente API del portal del paciente (Task 5.5).
 * Usa un almacenamiento y token independientes de la sesión del personal.
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';
const PORTAL_TOKEN_KEY = 'portal_token';
const PORTAL_PATIENT_KEY = 'portal_patient';

export const portalApi: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

portalApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(PORTAL_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

portalApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(PORTAL_TOKEN_KEY);
      localStorage.removeItem(PORTAL_PATIENT_KEY);
    }
    return Promise.reject(error);
  }
);

export interface PortalLoginCredentials {
  cedula_type: 'V' | 'E';
  cedula_number: string;
  birth_date: string;
}

export interface PortalPatient {
  id: string;
  full_name: string;
  cedula: string;
}

export interface PortalLoginResponse {
  access_token: string;
  expires_in: number;
  patient: PortalPatient;
}

export interface PortalProfile extends PortalPatient {
  email: string | null;
  whatsapp: string | null;
  consent_data_processing: boolean;
  consent_marketing: boolean;
  consent_whatsapp: boolean;
}

export interface PortalAppointment {
  id: string;
  appointment_date: string;
  duration_min: number;
  type: string;
  status: string;
  reason: string | null;
  doctor_name: string | null;
  specialty_name: string | null;
}

export interface PortalPrescriptionItem {
  id: string;
  medication_name: string;
  dosage: string | null;
  route: string | null;
  frequency: string | null;
  duration_days: number | null;
  quantity: number | null;
  instructions: string | null;
}

export interface PortalPrescription {
  id: string;
  prescription_number: string | null;
  issue_date: string;
  valid_until: string | null;
  diagnosis_summary: string | null;
  instructions: string | null;
  signed: boolean;
  doctor_name: string | null;
  prescription_type_name: string | null;
  items: PortalPrescriptionItem[];
}

export interface PortalPayment {
  id: string;
  amount: number;
  currency: string;
  amount_in_invoice_currency: number;
  method: string;
  paid_at: string;
}

export interface PortalDisplayAmount {
  currency: string;
  amount: number;
  rate?: number | null;
  source?: string | null;
}

export interface PortalInvoice {
  id: string;
  invoice_number: string;
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  tax_amount: number;
  retention_amount: number;
  total: number;
  currency: string;
  status: string;
  seniat_authorization_number: string | null;
  seniat_control_code: string | null;
  paid_amount: number;
  balance_due: number;
  payments: PortalPayment[];
  display_amounts?: PortalDisplayAmount[];
}

export interface PortalConsentUpdate {
  consent_whatsapp?: boolean;
  consent_marketing?: boolean;
}

export type PortalScope = 'upcoming' | 'history' | 'all';

export function getPortalSession(): PortalPatient | null {
  const raw = localStorage.getItem(PORTAL_PATIENT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isPortalAuthenticated(): boolean {
  return Boolean(localStorage.getItem(PORTAL_TOKEN_KEY));
}

export function portalLogout(): void {
  localStorage.removeItem(PORTAL_TOKEN_KEY);
  localStorage.removeItem(PORTAL_PATIENT_KEY);
}

export const patientPortalService = {
  async login(credentials: PortalLoginCredentials): Promise<PortalLoginResponse> {
    const response = await portalApi.post('/patient-portal/login', credentials);
    const data: PortalLoginResponse = response.data?.data ?? response.data;
    localStorage.setItem(PORTAL_TOKEN_KEY, data.access_token);
    localStorage.setItem(PORTAL_PATIENT_KEY, JSON.stringify(data.patient));
    return data;
  },

  async getMe(): Promise<PortalProfile> {
    const response = await portalApi.get('/patient-portal/me');
    return response.data.data;
  },

  async getAppointments(scope: PortalScope = 'all'): Promise<PortalAppointment[]> {
    const response = await portalApi.get('/patient-portal/appointments', { params: { scope } });
    return response.data.data;
  },

  async getPrescriptions(): Promise<PortalPrescription[]> {
    const response = await portalApi.get('/patient-portal/prescriptions');
    return response.data.data;
  },

  async downloadPrescriptionPdf(id: string): Promise<Blob> {
    const response = await portalApi.get(`/patient-portal/prescriptions/${id}/pdf`, {
      responseType: 'blob',
    });
    return response.data;
  },

  async getInvoices(): Promise<PortalInvoice[]> {
    const response = await portalApi.get('/patient-portal/invoices');
    return response.data.data;
  },

  async downloadInvoicePdf(id: string): Promise<Blob> {
    const response = await portalApi.get(`/patient-portal/invoices/${id}/pdf`, {
      responseType: 'blob',
    });
    return response.data;
  },

  async updateConsents(update: PortalConsentUpdate): Promise<PortalProfile> {
    const response = await portalApi.patch('/patient-portal/consents', update);
    return response.data.data;
  },
};

export default portalApi;

export const portalLogin = patientPortalService.login;
export const portalGetMe = patientPortalService.getMe;
export const portalGetAppointments = patientPortalService.getAppointments;
export const portalGetPrescriptions = patientPortalService.getPrescriptions;
export const portalDownloadPrescriptionPdf = patientPortalService.downloadPrescriptionPdf;
export const portalGetInvoices = patientPortalService.getInvoices;
export const portalDownloadInvoicePdf = patientPortalService.downloadInvoicePdf;
export const portalUpdateConsents = patientPortalService.updateConsents;
