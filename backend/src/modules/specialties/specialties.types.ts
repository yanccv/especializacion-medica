/**
 * Tipos e interfaces del módulo Specialties (catálogo de especialidades)
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 *
 * Principio ISP: tipos específicos para el dominio del catálogo base.
 */

export type PrescriptionTypeCode = 'COMMON' | 'NARCOTIC' | 'PSYCHOTROPIC';

/**
 * Configuración clínica asociada a una especialidad (spec §9.1).
 * Viaja en la columna JSONB `specialties.config`.
 */
export interface SpecialtyConfig {
  fields: string[];
  vital_signs: string[];
  icd10_frequent: string[];
  handles_controlled: boolean;
  default_fee: number;
  reminder_messages: {
    confirmation: string;
    reminder_48h: string;
    reminder_24h: string;
  };
  /** Tipos de receta permitidos (Task 2.8). Derivado de handles_controlled. */
  allowed_prescription_types: PrescriptionTypeCode[];
}

export interface Specialty {
  id: string;
  code: string;
  name: string;
  description: string | null;
  handles_controlled_substances: boolean;
  default_duration_min: number;
  is_active: boolean;
  config: SpecialtyConfig;
  created_at: Date;
  updated_at: Date;
}

export interface SpecialtyFilters {
  search?: string;
  includeInactive?: boolean;
  limit?: number;
  offset?: number;
}

export interface SpecialtyListResult {
  specialties: Specialty[];
  total: number;
}

export interface CreateSpecialtyInput {
  code: string;
  name: string;
  description?: string | null;
  handles_controlled_substances?: boolean;
  default_duration_min?: number;
  is_active?: boolean;
  config?: Partial<SpecialtyConfig>;
}

export interface UpdateSpecialtyInput {
  code?: string;
  name?: string;
  description?: string | null;
  handles_controlled_substances?: boolean;
  default_duration_min?: number;
  is_active?: boolean;
  config?: Partial<SpecialtyConfig>;
}
