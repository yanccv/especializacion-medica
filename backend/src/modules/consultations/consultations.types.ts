/**
 * Tipos e interfaces del módulo Consultations (Consultas clínicas)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio ISP: Interfaces específicas para el dominio de consultas clínicas.
 */

export interface VitalSigns {
  temperature?: number;    // Temperatura corporal (°C)
  pulse?: number;          // Pulso (lpm)
  respiratory_rate?: number; // Frecuencia respiratoria (rpm)
  blood_pressure_systolic?: number;  // Presión arterial sistólica (mmHg)
  blood_pressure_diastolic?: number; // Presión arterial diastólica (mmHg)
  weight?: number;         // Peso (kg)
  height?: number;         // Talla (cm)
  spo2?: number;           // Saturación de oxígeno (%)
}

export interface Consultation {
  id: string;
  appointment_id?: string;
  patient_id: string;
  doctor_id: string;
  clinic_consultation_template_id?: string;
  consultation_date: Date; // Zona horaria America/Caracas (UTC-4)
  chief_complaint?: string;      // Motivo de consulta
  history_present_illness?: string; // Historia de la enfermedad actual
  past_medical_history?: string;   // Antecedentes personales
  family_history?: string;       // Antecedentes familiares
  social_history?: string;       // Antecedentes sociales
  physical_exam?: string;        // Examen físico
  vital_signs: VitalSigns;       // Signos vitales (JSONB)
  custom_fields_values?: any;    // Valores de campos personalizados (JSONB)
  treatment_plan?: string;       // Plan de tratamiento
  follow_up_instructions?: string; // Instrucciones de seguimiento
  medical_leave_days: number;    // Días de reposo médico
  medical_leave_start?: Date;    // Fecha de inicio del reposo
  medical_leave_end?: Date;      // Fecha de fin del reposo
  signed: boolean;               // Firma digital del médico
  signed_at?: Date;              // Fecha de firma
  digital_signature_hash?: string; // Hash de la firma digital
  created_at: Date;
  updated_at: Date;
}

export interface CreateConsultationInput {
  appointment_id?: string;
  patient_id: string;
  doctor_id: string;
  clinic_consultation_template_id?: string;
  chief_complaint?: string;
  history_present_illness?: string;
  past_medical_history?: string;
  family_history?: string;
  social_history?: string;
  physical_exam?: string;
  vital_signs?: VitalSigns;
  custom_fields_values?: any;
  treatment_plan?: string;
  follow_up_instructions?: string;
  medical_leave_days?: number;
  medical_leave_start?: string | Date;
  medical_leave_end?: string | Date;
}

export interface UpdateConsultationInput {
  chief_complaint?: string;
  history_present_illness?: string;
  past_medical_history?: string;
  family_history?: string;
  social_history?: string;
  physical_exam?: string;
  vital_signs?: VitalSigns;
  custom_fields_values?: any;
  treatment_plan?: string;
  follow_up_instructions?: string;
  medical_leave_days?: number;
  medical_leave_start?: string | Date;
  medical_leave_end?: string | Date;
}

export interface ConsultationDiagnosis {
  id: string;
  consultation_id: string;
  icd10_code: string;
  icd10_description?: string;
  is_primary: boolean;
  notes?: string;
  created_at: Date;
}

export interface CreateConsultationDiagnosisInput {
  consultation_id: string;
  icd10_code: string;
  is_primary?: boolean;
  notes?: string;
}

export interface ConsultationFilters {
  patient_id?: string;
  doctor_id?: string;
  specialty_id?: string;
  date_from?: string | Date;
  date_to?: string | Date;
  signed?: boolean;
  limit?: number;
  offset?: number;
}

export interface ConsultationListResult {
  consultations: Consultation[];
  total: number;
  limit: number;
  offset: number;
}

export interface ConsultationResult {
  consultation: Consultation | null;
  error?: string;
}