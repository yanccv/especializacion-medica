/**
 * Tipos del portal del paciente
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export interface PortalLoginInput {
  cedula_type: string;
  cedula_number: string;
  birth_date: string;
}

export interface NormalizedPortalLoginInput {
  cedula_type: 'V' | 'E';
  cedula_number: string;
  birth_date: string;
}

export interface PortalPatientIdentity {
  id: string;
  cedula: string;
  full_name: string;
  first_name: string;
  last_name: string;
  birth_date: string | Date;
}

export interface PortalLoginResult {
  access_token: string;
  expires_in: number;
  patient: {
    id: string;
    full_name: string;
    cedula: string;
  };
}

export interface PortalProfile {
  id: string;
  full_name: string;
  cedula: string;
  email: string | null;
  whatsapp: string | null;
  consent_data_processing: boolean;
  consent_marketing: boolean;
  consent_whatsapp: boolean;
}

export interface PortalAppointment {
  id: string;
  appointment_date: string | Date;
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
  issue_date: string | Date;
  valid_until: string | Date | null;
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
  paid_at: string | Date;
}

export interface PortalInvoice {
  id: string;
  invoice_number: string;
  issue_date: string | Date;
  due_date: string | Date | null;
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
}

export interface PortalConsentUpdate {
  consent_whatsapp?: boolean;
  consent_marketing?: boolean;
}

export interface PortalListOptions {
  scope?: 'upcoming' | 'history' | 'all';
  limit?: number;
  offset?: number;
}

export interface PortalAuditEvent {
  action: string;
  tableName?: string;
  recordId?: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
}
