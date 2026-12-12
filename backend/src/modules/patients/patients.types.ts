/**
 * Tipos e interfaces del módulo Patients
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para el dominio de pacientes.
 */

export type CedulaType = 'V' | 'E';

export interface Patient {
  id: string;
  cedula_type: CedulaType;
  cedula_number: string;
  cedula: string; // V-12345678
  first_name: string;
  last_name: string;
  full_name: string;
  birth_date: Date;
  gender?: string;
  blood_type?: string;
  phone?: string;
  whatsapp?: string; // +58XXXXXXXXXX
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
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

export interface CreatePatientInput {
  cedula_type: CedulaType;
  cedula_number: string;
  first_name: string;
  last_name: string;
  birth_date: string | Date;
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
  consent_data_processing?: boolean;
  consent_marketing?: boolean;
  consent_whatsapp?: boolean;
  created_by?: string;
}

export interface UpdatePatientInput {
  first_name?: string;
  last_name?: string;
  birth_date?: string | Date;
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
  consent_data_processing?: boolean;
  consent_marketing?: boolean;
  consent_whatsapp?: boolean;
}

export interface PatientFilters {
  cedula?: string;
  name?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
}

export interface PatientListResult {
  patients: Patient[];
  total: number;
  limit: number;
  offset: number;
}

export interface PatientResult {
  patient: Patient | null;
  error?: string;
}