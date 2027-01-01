/**
 * Tipos e interfaces del módulo Appointments (Agenda de citas)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para el dominio de citas.
 */

export type AppointmentType =
  | 'first_visit'
  | 'control'
  | 'post_op'
  | 'telemedicine'
  | 'home_visit';

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'completed'
  | 'cancelled_patient'
  | 'cancelled_doctor'
  | 'no_show';

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  specialty_id?: string;
  appointment_date: Date; // Zona horaria America/Caracas (UTC-4)
  duration_min: number;
  type: AppointmentType;
  status: AppointmentStatus;
  reason?: string;
  notes?: string;
  price: number; // Monto en moneda configurada
  currency: 'VES' | 'USD' | 'COP';
  reminder_48h_sent: boolean;
  reminder_24h_sent: boolean;
  confirmation_sent: boolean;
  reminder_day_sent: boolean;
  created_at: Date;
  updated_at: Date;
  cancelled_at?: Date;
  cancelled_reason?: string;
}

export interface CreateAppointmentInput {
  patient_id: string;
  doctor_id: string;
  specialty_id?: string;
  appointment_date: string | Date;
  duration_min?: number;
  type?: AppointmentType;
  reason?: string;
  notes?: string;
  price: number;
  currency?: 'VES' | 'USD' | 'COP';
}

export interface UpdateAppointmentInput {
  patient_id?: string;
  doctor_id?: string;
  specialty_id?: string;
  appointment_date?: string | Date;
  duration_min?: number;
  type?: AppointmentType;
  status?: AppointmentStatus;
  reason?: string;
  notes?: string;
  price?: number;
  currency?: 'VES' | 'USD' | 'COP';
  cancelled_reason?: string;
}

export interface AppointmentFilters {
  doctor_id?: string;
  patient_id?: string;
  specialty_id?: string;
  status?: AppointmentStatus;
  type?: AppointmentType;
  date_from?: string | Date;
  date_to?: string | Date;
  limit?: number;
  offset?: number;
}

export interface AppointmentListResult {
  appointments: Appointment[];
  total: number;
  limit: number;
  offset: number;
}

export interface AppointmentResult {
  appointment: Appointment | null;
  error?: string;
}