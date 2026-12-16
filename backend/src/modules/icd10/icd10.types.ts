/**
 * Tipos del módulo ICD-10
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export interface Icd10Code {
  code: string;
  description: string;
  chapter: string | null;
  is_active: boolean;
}

export interface Icd10Filters {
  search?: string;
  limit?: number;
  offset?: number;
}

export interface Icd10ListResult {
  codes: Icd10Code[];
  total: number;
}
