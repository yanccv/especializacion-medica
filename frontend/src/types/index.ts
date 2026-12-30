export interface User {
  id: string;
  email: string;
  full_name: string;
  cedula: string;
  role_id: string;
  role_name: string;
  clinic_config_id?: string;
  license_number?: string;
  mpps_registration?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  time_zone: string;
  is_active: boolean;
  email_verified_at?: Date;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  cedula_type: 'V' | 'E';
  cedula_number: string;
  cedula: string;
  first_name: string;
  last_name: string;
  full_name: string;
  birth_date: string;
  gender?: string;
  blood_type?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  state?: string;
  city?: string;
  parish?: string;
  ivss_number?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  allergies?: string;
  chronic_conditions?: string;
  current_medications?: string;
  consent_data_processing: boolean;
  consent_marketing: boolean;
  consent_whatsapp: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

/** Datos enviados al crear/actualizar un paciente. */
export interface PatientInput {
  cedula_type: 'V' | 'E';
  cedula_number: string;
  first_name: string;
  last_name: string;
  birth_date: string;
  gender?: string;
  blood_type?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  state?: string;
  city?: string;
  parish?: string;
  ivss_number?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  allergies?: string;
  chronic_conditions?: string;
  current_medications?: string;
  consent_data_processing: boolean;
  consent_marketing?: boolean;
  consent_whatsapp?: boolean;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  specialty_id?: string;
  appointment_date: string;
  duration_min: number;
  type: 'first_visit' | 'control' | 'post_op' | 'telemedicine' | 'home_visit';
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled_patient' | 'cancelled_doctor' | 'no_show';
  reason?: string;
  notes?: string;
  price: number;
  currency: 'VES' | 'USD' | 'COP';
  reminder_48h_sent: boolean;
  reminder_24h_sent: boolean;
  confirmation_sent: boolean;
  created_at: string;
  updated_at: string;
}

export interface Consultation {
  id: string;
  appointment_id?: string;
  patient_id: string;
  doctor_id: string;
  clinic_consultation_template_id?: string;
  consultation_date: string;
  chief_complaint?: string;
  history_present_illness?: string;
  past_medical_history?: string;
  family_history?: string;
  social_history?: string;
  physical_exam?: string;
  vital_signs: VitalSigns;
  custom_fields_values?: any;
  treatment_plan?: string;
  follow_up_instructions?: string;
  medical_leave_days: number;
  medical_leave_start?: string;
  medical_leave_end?: string;
  signed: boolean;
  signed_at?: string;
  digital_signature_hash?: string;
  created_at: string;
  updated_at: string;
}

export interface VitalSigns {
  temperature?: number;
  pulse?: number;
  respiratory_rate?: number;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  weight?: number;
  height?: number;
  spo2?: number;
}

export type PaymentMethod = 'cash' | 'transfer' | 'mobile_payment' | 'pos' | 'usd_cash';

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
  created_at: string;
}

export interface InvoiceDisplayAmount {
  currency: 'VES' | 'USD' | 'COP';
  amount: number | null;
  rate: number | null;
  source: 'invoice_currency' | 'currency_rate' | 'inverse_currency_rate' | 'payment';
}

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
  paid_at: string;
  created_at: string;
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
  issue_date: string;
  due_date?: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  retention_amount: number;
  total: number;
  currency: 'VES' | 'USD' | 'COP';
  exchange_rate?: number;
  payment_method?: PaymentMethod;
  status: 'draft' | 'sent_to_seniat' | 'authorized' | 'partial' | 'annulled' | 'paid';
  seniat_authorization_number?: string;
  seniat_control_code?: string;
  seniat_authorized_at?: string;
  pdf_url?: string;
  xml_url?: string;
  qr_data?: string;
  items?: InvoiceItem[];
  payments?: InvoicePayment[];
  display_amounts?: InvoiceDisplayAmount[];
  paid_amount?: number;
  balance_due?: number;
  created_at: string;
  updated_at: string;
}

export interface ClinicConfig {
  id: string;
  name: string;
  rif: string;
  address: string;
  city?: string;
  state?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  specialty_id?: string;
  consultation_fee: number;
  currency: 'VES' | 'USD' | 'COP';
  invoice_currencies?: Array<'VES' | 'USD' | 'COP'>;
  tax_rate: number;
  mpps_registration?: string;
  license_number?: string;
  establishment_code?: string;
  point_of_sale?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  register: (userData: any) => Promise<void>;
}