/**
 * Tipos del módulo Medications (catálogo DCN/MPPS)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export interface Medication {
  id: string;
  dcn: string;
  brand_name: string | null;
  concentration: string | null;
  pharmaceutical_form: string | null;
  mpps_registration_number: string | null;
  is_controlled: boolean;
  controlled_schedule: string | null;
  is_active: boolean;
  created_at: Date;
}

export interface MedicationFilters {
  search?: string;
  controlled?: boolean;
  includeInactive?: boolean;
  limit?: number;
  offset?: number;
}

export interface MedicationListResult {
  medications: Medication[];
  total: number;
}

export interface CreateMedicationInput {
  dcn: string;
  brand_name?: string | null;
  concentration?: string | null;
  pharmaceutical_form?: string | null;
  mpps_registration_number?: string | null;
  is_controlled?: boolean;
  controlled_schedule?: string | null;
  is_active?: boolean;
}

export interface UpdateMedicationInput {
  dcn?: string;
  brand_name?: string | null;
  concentration?: string | null;
  pharmaceutical_form?: string | null;
  mpps_registration_number?: string | null;
  is_controlled?: boolean;
  controlled_schedule?: string | null;
  is_active?: boolean;
}
