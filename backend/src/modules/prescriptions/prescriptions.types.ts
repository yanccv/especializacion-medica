/**
 * Tipos del módulo Prescriptions
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export interface PrescriptionItemInput {
  medication_id: string;
  dosage: string;
  route: string;
  frequency: string;
  duration_days?: number | null;
  quantity?: number | null;
  refills?: number;
  instructions?: string | null;
}

export interface PrescriptionItem extends PrescriptionItemInput {
  id: string;
  prescription_id: string;
  medication_name: string;
  dcn: string | null;
  created_at: Date;
}

export interface Prescription {
  id: string;
  consultation_id: string | null;
  patient_id: string;
  doctor_id: string;
  prescription_type_id: string | null;
  prescription_number: string | null;
  issue_date: Date;
  valid_until: Date | string | null;
  renewal_count: number;
  max_renewals: number;
  diagnosis_summary: string | null;
  instructions: string | null;
  signed: boolean;
  signed_at: Date | null;
  digital_signature_hash: string | null;
  sent_email: boolean;
  sent_whatsapp: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface PrescriptionDetail extends Prescription {
  items: PrescriptionItem[];
}

export interface PrescriptionFilters {
  patient_id?: string;
  consultation_id?: string;
  limit?: number;
  offset?: number;
}

export interface PrescriptionListResult {
  prescriptions: Prescription[];
  total: number;
}

export interface MedicationHistoryItem {
  prescription_id: string;
  prescription_number: string | null;
  issue_date: Date;
  doctor_id: string;
  diagnosis_summary: string | null;
  medication_id: string;
  medication_name: string;
  dcn: string | null;
  dosage: string;
  route: string;
  frequency: string;
  duration_days: number | null;
  quantity: number | null;
  instructions: string | null;
}

export interface MedicationHistoryResult {
  patient_id: string;
  items: MedicationHistoryItem[];
  total: number;
}

export interface CreatePrescriptionInput {
  consultation_id?: string | null;
  patient_id: string;
  doctor_id: string;
  prescription_type_id: string;
  diagnosis_summary?: string | null;
  instructions?: string | null;
  valid_until?: string | null;
  max_renewals?: number;
  items: PrescriptionItemInput[];
}

/** Item tal como se persiste: incluye el snapshot del medicamento. */
export type PrescriptionItemRecordInput = PrescriptionItemInput & {
  medication_name: string;
  dcn: string | null;
};

/**
 * Entrada del repositorio. `prescription_number_series` es interna: la API no
 * permite elegir la serie; la deriva el servicio desde el tipo de receta.
 */
export interface CreatePrescriptionRecordInput extends CreatePrescriptionInput {
  items: PrescriptionItemRecordInput[];
  prescription_number_series?: 'E' | 'P' | null;
}
